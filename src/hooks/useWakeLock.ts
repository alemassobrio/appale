import { useCallback, useEffect, useRef, useState } from 'react'
import { readStorage, STORAGE_KEYS, writeStorage } from '../utils/storage'

export function useWakeLock() {
  const isSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator

  const [isEnabled, setIsEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.WAKE_LOCK_PREF, true),
  )
  const [isActive, setIsActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sentinelRef = useRef<WakeLockSentinel | null>(null)

  useEffect(() => {
    writeStorage(STORAGE_KEYS.WAKE_LOCK_PREF, isEnabled)
  }, [isEnabled])

  useEffect(() => {
    if (!isSupported) return

    let cancelled = false

    const requestLock = async () => {
      if (!isEnabled || document.visibilityState !== 'visible') return
      if (sentinelRef.current && !sentinelRef.current.released) return

      try {
        const sentinel = await navigator.wakeLock.request('screen')
        if (cancelled) {
          await sentinel.release().catch(() => {})
          return
        }
        sentinelRef.current = sentinel
        setIsActive(true)
        setError(null)

        sentinel.addEventListener('release', () => {
          if (!cancelled) {
            setIsActive(false)
          }
        })
      } catch (err) {
        if (!cancelled) {
          setIsActive(false)
          setError(
            err instanceof Error
              ? err.message
              : 'Impossibile mantenere lo schermo acceso',
          )
        }
      }
    }

    const releaseLock = async () => {
      const current = sentinelRef.current
      if (!current) return
      sentinelRef.current = null
      try {
        await current.release()
      } catch {
        // Ignore release errors
      }
      if (!cancelled) {
        setIsActive(false)
      }
    }

    if (isEnabled) {
      void requestLock()
    } else {
      void releaseLock()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isEnabled) {
        void requestLock()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => {})
        sentinelRef.current = null
      }
    }
  }, [isSupported, isEnabled])

  const toggle = useCallback(() => {
    setIsEnabled((prev) => {
      const next = !prev
      if (!next) {
        setIsActive(false)
      }
      return next
    })
  }, [])

  return {
    isSupported,
    isEnabled,
    isActive: isEnabled && isActive,
    error,
    toggle,
    setEnabled: setIsEnabled,
  }
}
