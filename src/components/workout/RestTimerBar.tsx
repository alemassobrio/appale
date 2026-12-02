import { BellRing, Pause, Play, RotateCcw, Timer, X } from 'lucide-react'
import { formatSeconds } from '../../utils/date'

const PRESET_SECONDS = [60, 90, 120, 180] as const

interface RestTimerBarProps {
  isActive: boolean
  isPaused: boolean
  remainingSeconds: number
  progress: number
  label?: string
  justFinished: boolean
  onStartPreset: (seconds: number) => void
  onAdjust: (deltaSeconds: number) => void
  onTogglePause: () => void
  onStop: () => void
  onDismissFinished: () => void
}

export function RestTimerBar({
  isActive,
  isPaused,
  remainingSeconds,
  progress,
  label,
  justFinished,
  onStartPreset,
  onAdjust,
  onTogglePause,
  onStop,
  onDismissFinished,
}: RestTimerBarProps) {
  if (justFinished) {
    return (
      <div className="rounded-[var(--theme-radius-lg)] border border-accent-border bg-elevated p-3.5 shadow-[var(--theme-shadow-floating)]">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onDismissFinished}
            className="flex flex-1 items-center gap-3 text-left"
          >
            <div className="flex h-10 w-10 shrink-0 animate-bounce items-center justify-center rounded-full bg-accent text-text-on-accent">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-accent">
                Recupero terminato!
              </p>
              <p className="text-xs text-text-secondary">
                {label ? `${label} · ` : ''}Tocca per chiudere
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onDismissFinished}
            aria-label="Chiudi avviso recupero"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-interactive text-text-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2">
          {PRESET_SECONDS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onStartPreset(sec)}
              className="min-h-10 rounded-[var(--theme-radius-sm)] border border-border-default bg-interactive text-xs font-semibold text-text-primary active:scale-95"
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (!isActive) {
    return (
      <div className="rounded-[var(--theme-radius-lg)] border border-border-default bg-surface/95 p-2.5 shadow-[var(--theme-shadow-floating)] backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-1.5 text-xs font-medium text-text-secondary">
            <Timer className="h-4 w-4 text-accent" />
            <span className="hidden xs:inline">Rec</span>
          </div>
          <div className="grid flex-1 grid-cols-4 gap-1.5">
            {PRESET_SECONDS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onStartPreset(sec)}
                className="min-h-10 rounded-[var(--theme-radius-sm)] border border-border-subtle bg-interactive text-xs font-semibold text-text-primary hover:bg-interactive-hover active:scale-95"
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-[var(--theme-radius-lg)] border border-border-strong bg-elevated/95 shadow-[var(--theme-shadow-floating)] backdrop-blur-md">
      {/* Progress Bar */}
      <div className="h-1 w-full bg-interactive">
        <div
          className="h-full bg-accent transition-[width] duration-200 ease-linear"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      <div className="p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-text-primary tabular-nums">
                {formatSeconds(remainingSeconds)}
              </span>
              <span className="text-xs font-medium text-text-secondary">
                {isPaused ? 'In pausa' : 'Recupero'}
              </span>
            </div>
            {label ? (
              <p className="truncate text-xs text-text-muted">{label}</p>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-feedback="step"
              onClick={() => onAdjust(-15)}
              className="min-h-10 rounded-[var(--theme-radius-sm)] bg-interactive px-2.5 text-xs font-semibold text-text-primary active:scale-95"
            >
              -15s
            </button>
            <button
              type="button"
              data-feedback="step"
              onClick={() => onAdjust(15)}
              className="min-h-10 rounded-[var(--theme-radius-sm)] bg-interactive px-2.5 text-xs font-semibold text-text-primary active:scale-95"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={isPaused ? 'Riprendi timer' : 'Metti in pausa timer'}
              className="flex h-10 w-10 items-center justify-center rounded-[var(--theme-radius-sm)] bg-accent text-text-on-accent active:scale-95"
            >
              {isPaused ? (
                <Play className="h-4 w-4 translate-x-0.5" fill="currentColor" />
              ) : (
                <Pause className="h-4 w-4" fill="currentColor" />
              )}
            </button>
            <button
              type="button"
              data-feedback="danger"
              onClick={onStop}
              aria-label="Annulla timer"
              className="flex h-10 w-10 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-secondary hover:text-danger active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Quick Switch Presets */}
        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          {PRESET_SECONDS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onStartPreset(sec)}
              className="flex min-h-9 items-center justify-center gap-1 rounded-[var(--theme-radius-sm)] border border-border-subtle bg-surface text-xs font-semibold text-text-secondary hover:text-text-primary active:scale-95"
            >
              <RotateCcw className="h-3 w-3" />
              {sec}s
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
