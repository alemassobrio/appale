import { useCallback, useEffect, useRef, useState } from 'react'
import {
  isVibrationSupported,
  playFeedbackSound,
  triggerFeedbackHaptic,
  unlockAudio,
  type FeedbackKind,
  type FeedbackPrefs,
} from '../utils/audio'
import { readStorage, STORAGE_KEYS, writeStorage } from '../utils/storage'
import {
  playSideChangeSound,
  playTimerEndSound,
  setSoundEnabled,
} from '../utils/soundPlayer'

const DEFAULT_PREFS: FeedbackPrefs = {
  soundEnabled: true,
  hapticsEnabled: true,
}

const VALID_KINDS = new Set<FeedbackKind>(['tap', 'step', 'success', 'danger', 'none'])

function resolveFeedbackKind(raw: string | undefined): FeedbackKind {
  if (raw && VALID_KINDS.has(raw as FeedbackKind)) {
    return raw as FeedbackKind
  }
  return 'tap'
}

export function useTapFeedback() {
  const [prefs, setPrefs] = useState<FeedbackPrefs>(() =>
    readStorage<FeedbackPrefs>(STORAGE_KEYS.FEEDBACK_PREFS, DEFAULT_PREFS),
  )

  const prefsRef = useRef(prefs)

  useEffect(() => {
    prefsRef.current = prefs
    writeStorage(STORAGE_KEYS.FEEDBACK_PREFS, prefs)
    setSoundEnabled(prefs.soundEnabled)
  }, [prefs])

  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return

      const control = target.closest<HTMLElement>(
        'button, [role="button"], a[href], input[type="checkbox"], input[type="radio"]',
      )
      if (!control) return

      if (control instanceof HTMLButtonElement && control.disabled) return
      if (control instanceof HTMLInputElement && control.disabled) return
      if (control.getAttribute('aria-disabled') === 'true') return

      const kind = resolveFeedbackKind(control.dataset.feedback)
      if (kind === 'none') return

      const { soundEnabled, hapticsEnabled } = prefsRef.current
      if (soundEnabled) {
        unlockAudio()
        playFeedbackSound(kind)
      }
      if (hapticsEnabled) {
        triggerFeedbackHaptic(kind)
      }
    }

    document.addEventListener('click', handleGlobalClick, { capture: true })
    return () => {
      document.removeEventListener('click', handleGlobalClick, { capture: true })
    }
  }, [])

  const toggleSound = useCallback(() => {
    const nextSound = !prefs.soundEnabled
    const next = { ...prefs, soundEnabled: nextSound }
    prefsRef.current = next
    setPrefs(next)
    setSoundEnabled(nextSound)
    if (nextSound) {
      unlockAudio()
      playFeedbackSound('tap')
    }
  }, [prefs])

  const toggleHaptics = useCallback(() => {
    const nextHaptics = !prefs.hapticsEnabled
    const next = { ...prefs, hapticsEnabled: nextHaptics }
    prefsRef.current = next
    setPrefs(next)
    if (nextHaptics) {
      triggerFeedbackHaptic('tap')
    }
  }, [prefs])

  const reset = useCallback(() => {
    prefsRef.current = DEFAULT_PREFS
    setPrefs(DEFAULT_PREFS)
    setSoundEnabled(DEFAULT_PREFS.soundEnabled)
  }, [])

  const testTimerEnd = useCallback(() => {
    if (!prefsRef.current.soundEnabled) return
    unlockAudio()
    playTimerEndSound()
  }, [])

  const testSideChange = useCallback(() => {
    if (!prefsRef.current.soundEnabled) return
    unlockAudio()
    playSideChangeSound()
  }, [])

  return {
    soundEnabled: prefs.soundEnabled,
    hapticsEnabled: prefs.hapticsEnabled,
    vibrationSupported: isVibrationSupported(),
    toggleSound,
    toggleHaptics,
    testTimerEnd,
    testSideChange,
    reset,
  }
}
