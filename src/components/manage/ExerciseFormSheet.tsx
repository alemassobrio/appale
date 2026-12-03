import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus, X } from 'lucide-react'
import type { ExerciseDraft } from '../../hooks/useWorkoutStore'
import { usePopupTransition } from '../../hooks/usePopupTransition'
import type { Exercise } from '../../types/workout'

interface ExerciseFormSheetProps {
  initialExercise?: Exercise | null
  onSave: (draft: ExerciseDraft) => void
  onClose: () => void
}

const REST_PRESETS = [60, 90, 120, 180]
const STEP_PRESETS = [1, 2, 2.5, 5]
const TIMER_PRESETS = [15, 30, 45, 60, 90]
const CHANGE_PRESETS = [0, 5, 10]

export function ExerciseFormSheet({
  initialExercise,
  onSave,
  onClose,
}: ExerciseFormSheetProps) {
  const { isClosing, close } = usePopupTransition(onClose)
  const [name, setName] = useState(initialExercise?.name ?? '')
  const [mode, setMode] = useState<'sets' | 'timed'>(initialExercise?.mode ?? 'sets')
  const [sets, setSets] = useState(
    Math.max(1, Math.min(10, initialExercise?.sets ?? 3)),
  )
  const [targetReps, setTargetReps] = useState(initialExercise?.targetReps ?? '8-10')
  const [restSeconds, setRestSeconds] = useState(initialExercise?.restSeconds ?? 90)
  const [timerSeconds, setTimerSeconds] = useState(
    Math.max(1, Math.min(600, initialExercise?.timerSeconds ?? 30)),
  )
  const [repeatCount, setRepeatCount] = useState(
    initialExercise?.repeatCount ?? 3,
  )
  const [changeSeconds, setChangeSeconds] = useState(
    initialExercise?.changeSeconds === 5 || initialExercise?.changeSeconds === 10
      ? initialExercise.changeSeconds
      : 0,
  )
  const [defaultWeight, setDefaultWeight] = useState(
    initialExercise?.defaultWeight ?? 20,
  )
  const [weightStep, setWeightStep] = useState(initialExercise?.weightStep ?? 2.5)
  const [notes, setNotes] = useState(initialExercise?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Inserisci il nome dell’esercizio.')
      return
    }
    const draft: ExerciseDraft = {
      name: name.trim(),
      mode,
      sets: Math.max(1, Math.min(10, Math.round(sets))),
      targetReps: targetReps.trim() || '10',
      restSeconds: Math.max(10, Math.min(600, Math.round(restSeconds))),
      defaultWeight: Math.max(0, Number(defaultWeight) || 0),
      weightStep: Number(weightStep) > 0 ? Number(weightStep) : 2.5,
      notes: notes.trim(),
      timerSeconds: Math.max(1, Math.min(600, Math.round(timerSeconds))),
      repeatCount: Math.max(1, Math.round(repeatCount)),
      changeSeconds,
    }
    close(() => onSave(draft))
  }

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-overlay backdrop-blur-xs sm:items-center sm:p-4 ${
        isClosing ? 'popup-backdrop-exit' : 'popup-backdrop-enter'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={initialExercise ? 'Modifica esercizio' : 'Nuovo esercizio'}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div
        className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[var(--theme-radius-xl)] border border-border-default bg-surface p-5 shadow-[var(--theme-shadow-floating)] sm:rounded-[var(--theme-radius-xl)] safe-bottom ${
          isClosing ? 'popup-panel-exit' : 'popup-panel-enter'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-text-primary">
            {initialExercise ? 'Modifica esercizio' : 'Nuovo esercizio'}
          </h3>
          <button
            type="button"
            onClick={() => close()}
            aria-label="Chiudi"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-interactive text-text-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error ? (
            <p className="rounded-[var(--theme-radius-sm)] bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
              {error}
            </p>
          ) : null}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Nome esercizio
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setError(null)
              }}
              placeholder="Es. Panca Piana Bilanciere"
              className="min-h-11 w-full rounded-[var(--theme-radius-md)] border border-border-default bg-elevated px-3.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Note (facoltative)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Aggiungi indicazioni o promemoria..."
              className="w-full rounded-[var(--theme-radius-md)] border border-border-default bg-elevated p-3 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <section className="space-y-4 rounded-[var(--theme-radius-lg)] border border-border-default bg-app/40 p-3.5">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Tipologia di esercizio
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-[var(--theme-radius-md)] bg-elevated p-1">
                {([
                  ['sets', 'A serie'],
                  ['timed', 'A tempo'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={mode === value}
                    onClick={() => setMode(value)}
                    className={`min-h-10 rounded-[var(--theme-radius-sm)] px-3 text-sm font-semibold transition-colors ${
                      mode === value
                        ? 'bg-accent text-text-on-accent shadow-sm'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'sets' ? (
              <>
                <div className="grid grid-cols-2 items-start gap-3">
                  <div>
                    <label className="mb-1.5 flex min-h-8 items-end text-xs font-semibold uppercase leading-4 tracking-wider text-text-secondary">
                      Serie
                    </label>
                    <div className="flex min-h-11 items-center justify-between rounded-[var(--theme-radius-md)] border border-border-default bg-elevated p-1">
                      <button
                        type="button"
                        aria-label="Diminuisci serie"
                        disabled={sets <= 1}
                        onClick={() => setSets((current) => Math.max(1, current - 1))}
                        className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span
                        className="min-w-8 text-center text-base font-bold text-text-primary tabular-nums"
                        aria-live="polite"
                      >
                        {sets}
                      </span>
                      <button
                        type="button"
                        aria-label="Aumenta serie"
                        disabled={sets >= 10}
                        onClick={() => setSets((current) => Math.min(10, current + 1))}
                        className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-text-muted">Da 1 a 10</p>
                  </div>
                  <div>
                    <label className="mb-1.5 flex min-h-8 items-end text-xs font-semibold uppercase leading-4 tracking-wider text-text-secondary">
                      Ripetizioni target
                    </label>
                    <input
                      type="text"
                      inputMode="text"
                      value={targetReps}
                      onChange={(e) => setTargetReps(e.target.value)}
                      placeholder="8-10"
                      className="min-h-11 w-full rounded-[var(--theme-radius-md)] border border-border-default bg-elevated px-3.5 text-sm text-text-primary focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Peso base (kg)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min={0}
                      value={defaultWeight}
                      onChange={(e) => setDefaultWeight(Number(e.target.value))}
                      className="min-h-11 w-full rounded-[var(--theme-radius-md)] border border-border-default bg-elevated px-3.5 text-sm text-text-primary tabular-nums focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Step +/- (kg)
                    </label>
                    <div className="grid grid-cols-4 gap-1">
                      {STEP_PRESETS.map((step) => (
                        <button
                          key={step}
                          type="button"
                          onClick={() => setWeightStep(step)}
                          className={`min-h-11 rounded-[var(--theme-radius-sm)] border text-xs font-semibold tabular-nums ${
                            weightStep === step
                              ? 'border-accent bg-accent-soft text-accent'
                              : 'border-border-default bg-elevated text-text-secondary'
                          }`}
                        >
                          {step}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    Timer (secondi)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {TIMER_PRESETS.map((seconds) => (
                      <button
                        key={seconds}
                        type="button"
                        aria-pressed={timerSeconds === seconds}
                        onClick={() => setTimerSeconds(seconds)}
                        className={`min-h-10 rounded-[var(--theme-radius-sm)] border text-xs font-semibold ${
                          timerSeconds === seconds
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-border-default bg-elevated text-text-secondary'
                        }`}
                      >
                        {seconds}s
                      </button>
                    ))}
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={600}
                      value={timerSeconds}
                      onChange={(e) => setTimerSeconds(Number(e.target.value))}
                      aria-label="Durata timer in secondi"
                      className="min-h-10 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated px-2 text-center text-xs font-semibold text-text-primary tabular-nums focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Ripeti
                    </label>
                    <div className="flex min-h-11 items-center justify-between rounded-[var(--theme-radius-md)] border border-border-default bg-elevated p-1">
                      <button
                        type="button"
                        aria-label="Diminuisci ripetizioni timer"
                        disabled={repeatCount <= 1}
                        onClick={() =>
                          setRepeatCount((current) => Math.max(1, current - 1))
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="text-base font-bold text-text-primary tabular-nums">
                        × {repeatCount}
                      </span>
                      <button
                        type="button"
                        aria-label="Aumenta ripetizioni timer"
                        onClick={() => setRepeatCount((current) => current + 1)}
                        className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <fieldset>
                    <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Cambio prima del timer
                    </legend>
                    <div className="grid grid-cols-3 gap-1">
                      {CHANGE_PRESETS.map((seconds) => (
                        <button
                          key={seconds}
                          type="button"
                          aria-pressed={changeSeconds === seconds}
                          onClick={() => setChangeSeconds(seconds)}
                          className={`min-h-11 rounded-[var(--theme-radius-sm)] border px-1 text-xs font-semibold ${
                            changeSeconds === seconds
                              ? 'border-accent bg-accent-soft text-accent'
                              : 'border-border-default bg-elevated text-text-secondary'
                          }`}
                        >
                          {seconds === 0 ? 'No' : `+${seconds}s`}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Riposo a fine serie (secondi)
              </label>
              <div className="grid grid-cols-5 gap-2">
                {REST_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setRestSeconds(sec)}
                    className={`min-h-10 rounded-[var(--theme-radius-sm)] border text-xs font-semibold ${
                      restSeconds === sec
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border-default bg-elevated text-text-secondary'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
                <input
                  type="number"
                  inputMode="numeric"
                  min={10}
                  max={600}
                  value={restSeconds}
                  onChange={(e) => setRestSeconds(Number(e.target.value))}
                  aria-label="Riposo personalizzato in secondi"
                  className="min-h-10 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated px-2 text-center text-xs font-semibold text-text-primary tabular-nums focus:border-accent focus:outline-none"
                />
              </div>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => close()}
              className="min-h-12 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive text-sm font-semibold text-text-primary"
            >
              Annulla
            </button>
            <button
              type="submit"
              className="min-h-12 rounded-[var(--theme-radius-md)] bg-accent text-sm font-bold text-text-on-accent"
            >
              Salva esercizio
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
