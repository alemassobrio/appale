import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { ExerciseDraft } from '../../hooks/useWorkoutStore'
import type { Exercise } from '../../types/workout'

interface ExerciseFormSheetProps {
  initialExercise?: Exercise | null
  onSave: (draft: ExerciseDraft) => void
  onClose: () => void
}

const REST_PRESETS = [60, 90, 120, 180]
const STEP_PRESETS = [1, 2, 2.5, 5]

export function ExerciseFormSheet({
  initialExercise,
  onSave,
  onClose,
}: ExerciseFormSheetProps) {
  const [name, setName] = useState(initialExercise?.name ?? '')
  const [sets, setSets] = useState(initialExercise?.sets ?? 3)
  const [targetReps, setTargetReps] = useState(initialExercise?.targetReps ?? '8-10')
  const [restSeconds, setRestSeconds] = useState(initialExercise?.restSeconds ?? 90)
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
    onSave({
      name: name.trim(),
      sets: Math.max(1, Math.min(20, Math.round(sets))),
      targetReps: targetReps.trim() || '10',
      restSeconds: Math.max(10, Math.min(600, Math.round(restSeconds))),
      defaultWeight: Math.max(0, Number(defaultWeight) || 0),
      weightStep: Number(weightStep) > 0 ? Number(weightStep) : 2.5,
      notes: notes.trim(),
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-overlay backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={initialExercise ? 'Modifica esercizio' : 'Nuovo esercizio'}
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[var(--theme-radius-xl)] border border-border-default bg-surface p-5 shadow-[var(--theme-shadow-floating)] sm:rounded-[var(--theme-radius-xl)] safe-bottom">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-text-primary">
            {initialExercise ? 'Modifica esercizio' : 'Nuovo esercizio'}
          </h3>
          <button
            type="button"
            onClick={onClose}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Serie
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={20}
                value={sets}
                onChange={(e) => setSets(Number(e.target.value))}
                className="min-h-11 w-full rounded-[var(--theme-radius-md)] border border-border-default bg-elevated px-3.5 text-sm text-text-primary tabular-nums focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Ripetizioni target
              </label>
              <input
                type="text"
                value={targetReps}
                onChange={(e) => setTargetReps(e.target.value)}
                placeholder="8-10"
                className="min-h-11 w-full rounded-[var(--theme-radius-md)] border border-border-default bg-elevated px-3.5 text-sm text-text-primary focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Recupero (secondi)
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
                aria-label="Recupero personalizzato in secondi"
                className="min-h-10 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated px-2 text-center text-xs font-semibold text-text-primary tabular-nums focus:border-accent focus:outline-none"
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

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Note esercizio
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Es. Altezza sedile 4, fermo 1s in basso, scapole addotte..."
              className="w-full rounded-[var(--theme-radius-md)] border border-border-default bg-elevated p-3 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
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
    </div>
  )
}
