type SoundId = 'timerEnd' | 'sideChange'

const SOUND_URLS: Record<SoundId, string> = {
  timerEnd: '/sounds/timer-end.mp3',
  sideChange: '/sounds/side-change.mp3',
}

const sounds = new Map<SoundId, HTMLAudioElement>()
const unavailableSounds = new Set<SoundId>()
const activePlaybackFinishes = new Map<SoundId, () => void>()
const pendingUnlocks = new Map<SoundId, Promise<void>>()
let soundEnabled = true
let fallbackAudioContext: AudioContext | null = null

function preloadSounds(): void {
  if (typeof Audio === 'undefined' || sounds.size > 0) return

  for (const [id, url] of Object.entries(SOUND_URLS) as [SoundId, string][]) {
    const audio = new Audio(url)
    audio.preload = 'auto'
    audio.addEventListener(
      'error',
      () => {
        unavailableSounds.add(id)
        console.warn(`Audio file could not be loaded: ${url}`)
      },
      { once: true },
    )
    audio.load()
    sounds.set(id, audio)
  }
}

function getFallbackAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null

  const AudioContextConstructor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!AudioContextConstructor) return null

  fallbackAudioContext ??= new AudioContextConstructor()
  return fallbackAudioContext
}

function playHarmonicFallback(): Promise<void> {
  const context = getFallbackAudioContext()
  if (!context) return Promise.resolve()

  return new Promise((resolve) => {
    const playChord = () => {
      try {
        const start = context.currentTime
        for (const frequency of [523, 784]) {
          const oscillator = context.createOscillator()
          const envelope = context.createGain()

          oscillator.type = 'sine'
          oscillator.frequency.setValueAtTime(frequency, start)
          envelope.gain.setValueAtTime(0.0001, start)
          envelope.gain.exponentialRampToValueAtTime(0.28, start + 0.025)
          envelope.gain.exponentialRampToValueAtTime(0.12, start + 0.09)
          envelope.gain.setValueAtTime(0.12, start + 0.1)
          envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.3)

          oscillator.connect(envelope)
          envelope.connect(context.destination)
          oscillator.start(start)
          oscillator.stop(start + 0.31)
        }
        window.setTimeout(resolve, 300)
      } catch (error) {
        console.warn('Harmonic audio fallback could not play.', error)
        resolve()
      }
    }

    if (context.state === 'suspended') {
      void context.resume().then(playChord).catch((error: unknown) => {
        console.warn('Harmonic audio fallback could not start.', error)
        resolve()
      })
    } else {
      playChord()
    }
  })
}

function playSound(id: SoundId, playbackRate = 1): Promise<void> {
  if (!soundEnabled) return Promise.resolve()
  preloadSounds()

  const audio = sounds.get(id)
  if (!audio || unavailableSounds.has(id) || audio.error) {
    return playHarmonicFallback()
  }

  const pendingUnlock = pendingUnlocks.get(id)
  if (pendingUnlock) {
    return pendingUnlock.then(() => playSound(id, playbackRate))
  }

  activePlaybackFinishes.get(id)?.()

  return new Promise((resolve) => {
    let settled = false

    const cleanup = () => {
      audio.removeEventListener('ended', finish)
      audio.removeEventListener('error', playFallback)
      if (activePlaybackFinishes.get(id) === finish) {
        activePlaybackFinishes.delete(id)
      }
    }

    const finish = () => {
      if (settled) return
      settled = true
      cleanup()
      audio.playbackRate = 1
      resolve()
    }

    const playFallback = () => {
      if (settled) return
      settled = true
      cleanup()
      audio.playbackRate = 1
      void playHarmonicFallback().then(resolve)
    }

    const handlePlaybackFailure = (error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') {
        finish()
        return
      }
      if (audio.error) unavailableSounds.add(id)
      console.warn(`Audio playback failed for ${SOUND_URLS[id]}.`, error)
      playFallback()
    }

    activePlaybackFinishes.set(id, finish)
    audio.addEventListener('ended', finish, { once: true })
    audio.addEventListener('error', playFallback, { once: true })

    try {
      audio.pause()
      audio.currentTime = 0
      audio.volume = 1
      audio.muted = false
      audio.playbackRate = playbackRate

      const playback = audio.play()
      if (playback) {
        void playback.catch(handlePlaybackFailure)
      }
    } catch (error) {
      handlePlaybackFailure(error)
    }
  })
}

export function unlockSoundFiles(): void {
  preloadSounds()

  const fallbackContext = getFallbackAudioContext()
  if (fallbackContext?.state === 'suspended') {
    void fallbackContext.resume().catch((error: unknown) => {
      console.warn('Harmonic audio fallback could not be unlocked.', error)
    })
  }

  for (const [id, audio] of sounds) {
    if (unavailableSounds.has(id) || pendingUnlocks.has(id)) continue
    try {
      audio.muted = true
      audio.volume = 0
      const unlockPlayback = audio.play()
      if (!unlockPlayback) {
        audio.muted = false
        audio.volume = 1
        continue
      }

      const unlockPromise = unlockPlayback
        .then(() => {
          audio.pause()
          audio.currentTime = 0
          audio.muted = false
          audio.volume = 1
        })
        .catch(() => {
          audio.muted = false
          audio.volume = 1
        })
        .finally(() => pendingUnlocks.delete(id))
      pendingUnlocks.set(id, unlockPromise)
    } catch (error) {
      audio.muted = false
      audio.volume = 1
      console.warn(`Audio file could not be unlocked: ${SOUND_URLS[id]}`, error)
    }
  }
}

export function cancelSideChangeSound(): void {
  const audio = sounds.get('sideChange')
  if (!audio) return

  audio.pause()
  audio.currentTime = 0
  audio.playbackRate = 1
  activePlaybackFinishes.get('sideChange')?.()
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled
}

export function getSideChangeSoundDurationMs(): number {
  if (!soundEnabled) return 0
  preloadSounds()

  const audio = sounds.get('sideChange')
  if (!audio || unavailableSounds.has('sideChange') || audio.error) return 300
  return Number.isFinite(audio.duration) && audio.duration > 0
    ? audio.duration * 1000
    : 300
}

export function playTimerEndSound(): Promise<void> {
  return playSound('timerEnd')
}

export function playSideChangeSound(playbackRate = 1): Promise<void> {
  return playSound('sideChange', playbackRate)
}

