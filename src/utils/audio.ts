let sharedAudioContext: AudioContext | null = null

export type FeedbackKind = 'tap' | 'step' | 'success' | 'danger' | 'none'

export interface FeedbackPrefs {
  soundEnabled: boolean
  hapticsEnabled: boolean
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx()
  }
  return sharedAudioContext
}

/**
 * Must be called during a direct user gesture (tap) so iOS Safari unlocks
 * audio playback for when the rest timer finishes asynchronously.
 */
export function unlockAudio(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {})
  }
  try {
    const buffer = ctx.createBuffer(1, 1, 22050)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    source.start(0)
  } catch {
    // Ignore audio unlock failures on restricted browsers
  }
}

function scheduleTone(
  ctx: AudioContext,
  startOffset: number,
  fromFreq: number,
  toFreq: number,
  duration: number,
  peakGain: number,
  type: OscillatorType = 'sine',
): void {
  const now = ctx.currentTime + startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(fromFreq, now)
  if (toFreq !== fromFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), now + duration)
  }

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + duration + 0.01)
}

function scheduleFeedbackSound(
  ctx: AudioContext,
  kind: Exclude<FeedbackKind, 'none'>,
): void {
  try {
    switch (kind) {
      case 'tap':
        scheduleTone(ctx, 0, 580, 310, 0.024, 0.065, 'sine')
        break
      case 'step':
        scheduleTone(ctx, 0, 820, 520, 0.018, 0.055, 'triangle')
        break
      case 'success':
        scheduleTone(ctx, 0, 659.25, 659.25, 0.05, 0.085, 'sine')
        scheduleTone(ctx, 0.055, 987.77, 987.77, 0.09, 0.095, 'sine')
        break
      case 'danger':
        scheduleTone(ctx, 0, 260, 150, 0.048, 0.07, 'sine')
        break
    }
  } catch {
    // Ignore audio synthesis errors
  }
}

export function playFeedbackSound(
  kind: Exclude<FeedbackKind, 'none'> = 'tap',
): void {
  const ctx = getAudioContext()
  if (!ctx) return

  if (ctx.state === 'suspended') {
    void ctx
      .resume()
      .then(() => scheduleFeedbackSound(ctx, kind))
      .catch(() => {})
    return
  }

  scheduleFeedbackSound(ctx, kind)
}

export function playTimerFinishedSound(): void {
  const ctx = getAudioContext()
  if (!ctx) return

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {})
  }

  try {
    const now = ctx.currentTime
    const notes = [880, 1174.66, 1318.51] // A5 -> D6 -> E6 crisp chime

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.14
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)

      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(start)
      osc.stop(start + 0.34)
    })
  } catch {
    // Ignore audio synthesis errors
  }
}

export function isVibrationSupported(): boolean {
  return (
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
  )
}

export function triggerHaptic(pattern: number | number[] = 30): void {
  if (isVibrationSupported()) {
    try {
      navigator.vibrate(pattern)
    } catch {
      // Ignore vibration failures
    }
  }
}

export function triggerFeedbackHaptic(
  kind: Exclude<FeedbackKind, 'none'> = 'tap',
): void {
  switch (kind) {
    case 'tap':
      triggerHaptic(14)
      break
    case 'step':
      triggerHaptic(10)
      break
    case 'success':
      triggerHaptic([20, 35, 30])
      break
    case 'danger':
      triggerHaptic(28)
      break
  }
}
