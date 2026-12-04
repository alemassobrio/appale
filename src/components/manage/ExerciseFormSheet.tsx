import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus, X } from 'lucide-react'
import type { ExerciseDraft } from '../../hooks/useWorkoutStore'
import { usePopupTransition } from '../../hooks/usePopupTransition'
import type { Exercise } from '../../types/workout'
import { formatSeconds } from '../../utils/date'

interface ExerciseFormSheetProps {
  initialExercise?: Exercise | null
  onSave: (draft: ExerciseDraft) => void
  onClose: () => void
}

const REST_PRESETS = [60, 90, 120, 180]
const STEP_PRESETS = [1, 2, 2.5, 5]
const TIMER_PRESETS = [15, 30, 45, 60, 90]
const CHANGE_PRESETS = [0, 5, 10]
const INTERVAL_PRESETS = [
  {
    label: 'Tabata classico · 20/10 × 8',
    timerSeconds: 20,
    changeSeconds: 10,
    repeatCount: 8,
    transitionLabel: 'rest',
  },
  {
    label: 'Cambio lato · 45/10 × 2',
    timerSeconds: 45,
    changeSeconds: 10,
    repeatCount: 2,
    transitionLabel: 'change',
  },
  {
    label: 'Cambio lato · 60/10 × 2',
    timerSeconds: 60,
    changeSeconds: 10,
    repeatCount: 2,
    transitionLabel: 'change',
  },
] as const
const PRESET_GROUPS = [
  'interval',
  'timer',
  'change',
  'transition',
  'rest',
  'weightStep',
] as const

type PresetGroup = (typeof PRESET_GROUPS)[number]
type PresetFeedback = {
  id: string
  phase: 'flashing' | 'settled'
  sequence: number
}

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
  const [restSeconds, setRestSeconds] = useState(initialExercise?.restSeconds ?? 60)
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
  const [transitionLabel, setTransitionLabel] = useState<'change' | 'rest'>(
    initialExercise?.transitionLabel ?? 'change',
  )
  const [defaultWeight, setDefaultWeight] = useState(
    initialExercise?.defaultWeight ?? 20,
  )
  const [weightStep, setWeightStep] = useState(initialExercise?.weightStep ?? 2.5)
  const [notes, setNotes] = useState(initialExercise?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [presetFeedback, setPresetFeedback] = useState<
    Partial<Record<PresetGroup, PresetFeedback>>
  >({})
  const presetTimersRef = useRef<Partial<Record<PresetGroup, number>>>({})
  const presetSequenceRef = useRef(0)
  const previewRepeatCount = Math.max(1, Math.round(repeatCount || 1))
  const previewTimerSeconds = Math.max(1, Math.round(timerSeconds || 1))
  const previewChangeSeconds = Math.max(0, Math.round(changeSeconds || 0))
  const totalIntervalSeconds =
    previewRepeatCount * previewTimerSeconds +
    Math.max(0, previewRepeatCount - 1) * previewChangeSeconds

  const cancelPresetTimer = (group: PresetGroup) => {
    const timerId = presetTimersRef.current[group]
    if (timerId !== undefined) {
      window.clearTimeout(timerId)
      delete presetTimersRef.current[group]
    }
  }

  const clearPresetFeedback = (...groups: PresetGroup[]) => {
    groups.forEach(cancelPresetTimer)
    setPresetFeedback((current) => {
      let next = current
      groups.forEach((group) => {
        if (!next[group]) return
        if (next === current) next = { ...current }
        delete next[group]
      })
      return next
    })
  }

  const activatePreset = (
    group: PresetGroup,
    id: string,
    invalidatedGroups: PresetGroup[] = [],
  ) => {
    const groupsToClear = [...new Set([group, ...invalidatedGroups])]
    groupsToClear.forEach(cancelPresetTimer)
    const sequence = ++presetSequenceRef.current
    setPresetFeedback((current) => {
      const next = { ...current }
      groupsToClear.forEach((presetGroup) => {
        delete next[presetGroup]
      })
      next[group] = { id, phase: 'flashing', sequence }
      return next
    })
    presetTimersRef.current[group] = window.setTimeout(() => {
      setPresetFeedback((current) => {
        const activeFeedback = current[group]
        if (
          activeFeedback?.id !== id ||
          activeFeedback.sequence !== sequence
        ) {
          return current
        }
        return {
          ...current,
          [group]: { ...activeFeedback, phase: 'settled' },
        }
      })
      delete presetTimersRef.current[group]
    }, 5000)
  }

  const presetFeedbackClass = (
    group: PresetGroup,
    id: string,
    matchesPreset: boolean,
  ) => {
    const feedback = presetFeedback[group]
    if (!matchesPreset || feedback?.id !== id) return ''
    if (feedback.phase === 'settled') return 'preset-feedback-settled'
    return feedback.sequence % 2 === 0
      ? 'preset-feedback-flash-b'
      : 'preset-feedback-flash-a'
  }

  useEffect(
    () => () => {
      Object.values(presetTimersRef.current).forEach((timerId) => {
        if (timerId !== undefined) window.clearTimeout(timerId)
      })
    },
    [],
  )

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
      transitionLabel,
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
        className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[var(--theme-radius-xl)] border border-border-default bg-surface p-5 shadow-[var(--theme-shadow-floating)] sm:rounded-[var(--theme-radius-xl)] safe-bottom-sheet ${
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
                    onClick={() => {
                      clearPresetFeedback(...PRESET_GROUPS)
                      setMode(value)
                    }}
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
                          aria-pressed={weightStep === step}
                          onClick={() => {
                            setWeightStep(step)
                            activatePreset('weightStep', String(step))
                          }}
                          className={`min-h-11 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated text-xs font-semibold tabular-nums text-text-secondary transition-colors ${presetFeedbackClass(
                            'weightStep',
                            String(step),
                            weightStep === step,
                          )}`}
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
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    Preset intervalli
                  </p>
                  <div className="grid gap-2">
                    {INTERVAL_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        data-feedback="tap"
                        aria-pressed={
                          timerSeconds === preset.timerSeconds &&
                          changeSeconds === preset.changeSeconds &&
                          repeatCount === preset.repeatCount &&
                          transitionLabel === preset.transitionLabel
                        }
                        onClick={() => {
                          setTimerSeconds(preset.timerSeconds)
                          setChangeSeconds(preset.changeSeconds)
                          setRepeatCount(preset.repeatCount)
                          setTransitionLabel(preset.transitionLabel)
                          activatePreset('interval', preset.label, [
                            'timer',
                            'change',
                            'transition',
                          ])
                        }}
                        className={`min-h-11 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated px-3 text-left text-xs font-semibold text-text-secondary transition-colors ${presetFeedbackClass(
                          'interval',
                          preset.label,
                          timerSeconds === preset.timerSeconds &&
                            changeSeconds === preset.changeSeconds &&
                            repeatCount === preset.repeatCount &&
                            transitionLabel === preset.transitionLabel,
                        )}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    Durata lavoro (secondi)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {TIMER_PRESETS.map((seconds) => (
                      <button
                        key={seconds}
                        type="button"
                        aria-pressed={timerSeconds === seconds}
                        onClick={() => {
                          setTimerSeconds(seconds)
                          activatePreset('timer', String(seconds), ['interval'])
                        }}
                        className={`min-h-10 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated text-xs font-semibold text-text-secondary transition-colors ${presetFeedbackClass(
                          'timer',
                          String(seconds),
                          timerSeconds === seconds,
                        )}`}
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
                      onChange={(e) => {
                        clearPresetFeedback('timer', 'interval')
                        setTimerSeconds(Number(e.target.value))
                      }}
                      aria-label="Durata lavoro in secondi"
                      className="min-h-10 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated px-2 text-center text-xs font-semibold text-text-primary tabular-nums focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Numero di round
                    </label>
                    <div className="flex min-h-11 items-center justify-between rounded-[var(--theme-radius-md)] border border-border-default bg-elevated p-1">
                      <button
                        type="button"
                        aria-label="Diminuisci ripetizioni timer"
                        disabled={repeatCount <= 1}
                        onClick={() => {
                          clearPresetFeedback('interval')
                          setRepeatCount((current) => Math.max(1, current - 1))
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="text-base font-bold text-text-primary tabular-nums">
                        {repeatCount}
                      </span>
                      <button
                        type="button"
                        aria-label="Aumenta ripetizioni timer"
                        onClick={() => {
                          clearPresetFeedback('interval')
                          setRepeatCount((current) => current + 1)
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <fieldset>
                    <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Transizione round
                    </legend>
                    <div className="grid grid-cols-3 gap-1">
                      {CHANGE_PRESETS.map((seconds) => (
                        <button
                          key={seconds}
                          type="button"
                          aria-pressed={changeSeconds === seconds}
                          onClick={() => {
                            setChangeSeconds(seconds)
                            activatePreset('change', String(seconds), [
                              'interval',
                              'transition',
                            ])
                          }}
                          className={`min-h-11 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated px-1 text-xs font-semibold text-text-secondary transition-colors ${presetFeedbackClass(
                            'change',
                            String(seconds),
                            changeSeconds === seconds,
                          )}`}
                        >
                          {seconds === 0 ? 'No' : `${seconds}s`}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>

                {changeSeconds > 0 ? (
                  <fieldset>
                    <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Tipo di transizione
                    </legend>
                    <div className="grid grid-cols-2 gap-2">
                      {([
                        ['change', 'Cambio lato'],
                        ['rest', 'Recupero'],
                      ] as const).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          data-feedback="tap"
                          aria-pressed={transitionLabel === value}
                          onClick={() => {
                            setTransitionLabel(value)
                            activatePreset('transition', value, ['interval'])
                          }}
                          className={`min-h-11 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated px-2 text-xs font-semibold text-text-secondary transition-colors ${presetFeedbackClass(
                            'transition',
                            value,
                            transitionLabel === value,
                          )}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                ) : null}

                <div
                  aria-live="polite"
                  className="rounded-[var(--theme-radius-sm)] border border-accent-border bg-accent-soft px-3 py-2.5 text-xs text-text-primary"
                >
                  <p className="font-semibold">
                    {previewRepeatCount} round × {previewTimerSeconds}s lavoro
                    {previewRepeatCount > 1 && previewChangeSeconds > 0
                      ? ` + ${previewChangeSeconds}s ${
                          transitionLabel === 'rest' ? 'recupero' : 'cambio lato'
                        } tra i round`
                      : ''}
                    {' = Totale '}
                    {formatSeconds(totalIntervalSeconds)}
                  </p>
                  <p className="mt-1 text-text-secondary">
                    Il primo round parte subito; la transizione avviene solo tra
                    i round, non dopo l’ultimo.
                  </p>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Recupero dopo l’esercizio (secondi)
              </label>
              <div className="grid grid-cols-5 gap-2">
                {REST_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    aria-pressed={restSeconds === sec}
                    onClick={() => {
                      setRestSeconds(sec)
                      activatePreset('rest', String(sec))
                    }}
                    className={`min-h-10 rounded-[var(--theme-radius-sm)] border border-border-default bg-elevated text-xs font-semibold text-text-secondary transition-colors ${presetFeedbackClass(
                      'rest',
                      String(sec),
                      restSeconds === sec,
                    )}`}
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
                  onChange={(e) => {
                    clearPresetFeedback('rest')
                    setRestSeconds(Number(e.target.value))
                  }}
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
