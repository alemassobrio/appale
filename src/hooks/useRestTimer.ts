import { useCallback, useEffect, useRef, useState } from 'react'
import type { RestTimerState } from '../types/workout'
import { triggerHaptic, unlockAudio } from '../utils/audio'
import { playTimerEndSound } from '../utils/soundPlayer'
import { loadRestTimer, removeStorage, STORAGE_KEYS, writeStorage } from '../utils/storage'

const IDLE_STATE: RestTimerState = {
  isRunning: false,
  isPaused: false,
  durationSeconds: 60,
  endTime: null,
  remainingWhenPaused: null,
  label: undefined,
}

function computeRemainingSeconds(state: RestTimerState): number {
  if (state.isPaused && state.remainingWhenPaused !== null) {
    return Math.max(0, state.remainingWhenPaused)
  }
  if (state.isRunning && state.endTime !== null) {
    return Math.max(0, Math.ceil((state.endTime - Date.now()) / 1000))
  }
  return 0
}

export function useRestTimer(soundEnabled = true) {
  const [timer, setTimer] = useState<RestTimerState>(() => {
    const saved = loadRestTimer()
    if (!saved) return IDLE_STATE
    if (saved.isRunning && saved.endTime !== null && saved.endTime <= Date.now()) {
      return IDLE_STATE
    }
    return saved
  })

  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    computeRemainingSeconds(timer),
  )
  const [justFinished, setJustFinished] = useState(false)
  const hasAlertedForEndTimeRef = useRef<number | null>(null)

  useEffect(() => {
    if (timer.isRunning || timer.isPaused) {
      writeStorage(STORAGE_KEYS.REST_TIMER, timer)
    } else {
      removeStorage(STORAGE_KEYS.REST_TIMER)
    }
  }, [timer])

  const completeTimer = useCallback((endTimeMarker: number | null) => {
    if (endTimeMarker && hasAlertedForEndTimeRef.current === endTimeMarker) {
      return
    }
    hasAlertedForEndTimeRef.current = endTimeMarker

    setTimer((prev) => ({
      ...IDLE_STATE,
      durationSeconds: prev.durationSeconds,
      label: prev.label,
    }))
    setRemainingSeconds(0)
    setJustFinished(true)
    if (soundEnabled) playTimerEndSound()
    triggerHaptic([180, 90, 180, 90, 260])
  }, [soundEnabled])

  const syncWithClock = useCallback(() => {
    if (!timer.isRunning || timer.isPaused || timer.endTime === null) {
      setRemainingSeconds(computeRemainingSeconds(timer))
      return
    }

    const diffMs = timer.endTime - Date.now()
    if (diffMs <= 0) {
      completeTimer(timer.endTime)
    } else {
      setRemainingSeconds(Math.ceil(diffMs / 1000))
    }
  }, [timer, completeTimer])

  useEffect(() => {
    if (!timer.isRunning || timer.isPaused) return

    const intervalId = window.setInterval(syncWithClock, 250)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncWithClock()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', syncWithClock)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', syncWithClock)
    }
  }, [timer.isRunning, timer.isPaused, timer.endTime, syncWithClock])

  const start = useCallback((seconds: number, label?: string) => {
    unlockAudio()
    const safeSeconds = Math.max(5, Math.round(seconds))
    const endTime = Date.now() + safeSeconds * 1000
    hasAlertedForEndTimeRef.current = null
    setJustFinished(false)
    setRemainingSeconds(safeSeconds)
    setTimer({
      isRunning: true,
      isPaused: false,
      durationSeconds: safeSeconds,
      endTime,
      remainingWhenPaused: null,
      label,
    })
  }, [])

  const adjust = useCallback((deltaSeconds: number) => {
    unlockAudio()
    setTimer((prev) => {
      if (!prev.isRunning && !prev.isPaused) return prev

      if (prev.isPaused && prev.remainingWhenPaused !== null) {
        const nextRem = Math.max(5, prev.remainingWhenPaused + deltaSeconds)
        setRemainingSeconds(nextRem)
        return {
          ...prev,
          durationSeconds: Math.max(prev.durationSeconds, nextRem),
          remainingWhenPaused: nextRem,
        }
      }

      if (prev.endTime !== null) {
        const nextEnd = Math.max(Date.now() + 1000, prev.endTime + deltaSeconds * 1000)
        const nextRem = Math.ceil((nextEnd - Date.now()) / 1000)
        setRemainingSeconds(nextRem)
        return {
          ...prev,
          durationSeconds: Math.max(prev.durationSeconds, nextRem),
          endTime: nextEnd,
        }
      }

      return prev
    })
  }, [])

  const togglePause = useCallback(() => {
    unlockAudio()
    setTimer((prev) => {
      if (!prev.isRunning && !prev.isPaused) return prev

      if (prev.isPaused && prev.remainingWhenPaused !== null) {
        const endTime = Date.now() + prev.remainingWhenPaused * 1000
        setRemainingSeconds(prev.remainingWhenPaused)
        return {
          ...prev,
          isRunning: true,
          isPaused: false,
          endTime,
          remainingWhenPaused: null,
        }
      }

      const rem = computeRemainingSeconds(prev)
      setRemainingSeconds(rem)
      return {
        ...prev,
        isRunning: false,
        isPaused: true,
        endTime: null,
        remainingWhenPaused: rem,
      }
    })
  }, [])

  const stop = useCallback(() => {
    hasAlertedForEndTimeRef.current = null
    setJustFinished(false)
    setRemainingSeconds(0)
    setTimer(IDLE_STATE)
  }, [])

  const dismissFinished = useCallback(() => {
    setJustFinished(false)
  }, [])

  const isActive = timer.isRunning || timer.isPaused
  const progress =
    isActive && timer.durationSeconds > 0
      ? Math.min(1, Math.max(0, remainingSeconds / timer.durationSeconds))
      : 0

  return {
    isActive,
    isRunning: timer.isRunning,
    isPaused: timer.isPaused,
    remainingSeconds,
    durationSeconds: timer.durationSeconds,
    progress,
    label: timer.label,
    justFinished,
    start,
    adjust,
    togglePause,
    stop,
    dismissFinished,
  }
}
