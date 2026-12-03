import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Dumbbell, Play, Sun, SunDim, Trash2 } from 'lucide-react'
import type {
  ActiveWorkout,
  TimedExerciseDisplay,
  WorkoutPlan,
} from '../../types/workout'
import { formatDurationMinutes } from '../../utils/date'
import { getWorkoutProgress, type LastExerciseRecord } from '../../utils/workoutHelpers'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { ExerciseCard } from './ExerciseCard'

interface CompleteSetOutcome {
  isExerciseNowCompleted: boolean
}

interface WorkoutViewProps {
  activeWorkout: ActiveWorkout | null
  plans: WorkoutPlan[]
  getExerciseHistory: (
    exerciseId: string,
    exerciseName: string,
  ) => LastExerciseRecord | null
  wakeLockSupported: boolean
  wakeLockEnabled: boolean
  wakeLockActive: boolean
  onToggleWakeLock: () => void
  onStartPlan: (planId: string) => void
  onUpdateSet: (
    exerciseIndex: number,
    setIndex: number,
    weight: number,
    reps: number,
  ) => void
  onCompleteTimedSet: (exerciseIndex: number) => CompleteSetOutcome | null
  onFinishTimedExercise: (exerciseIndex: number) => CompleteSetOutcome | null
  onRestoreTimedExercise: (exerciseIndex: number) => void
  onTimedExerciseStart: () => void
  onTimerDisplayChange: (display: TimedExerciseDisplay | null) => void
  onCompleteNextSet: (exerciseIndex: number) => CompleteSetOutcome | null
  onUndoLastSet: (exerciseIndex: number) => void
  onAddSet: (exerciseIndex: number) => void
  onRemoveSet: (exerciseIndex: number) => void
  onFinishWorkout: () => void
  onDiscardWorkout: () => void
}

function findFirstIncompleteIndex(workout: ActiveWorkout | null): number {
  if (!workout) return 0
  const idx = workout.exercises.findIndex((ex) =>
    ex.sets.some((s) => !s.completed),
  )
  return idx >= 0 ? idx : 0
}

function findNextIncompleteIndex(
  workout: ActiveWorkout,
  justCompletedIndex: number,
): number {
  for (let i = justCompletedIndex + 1; i < workout.exercises.length; i++) {
    if (workout.exercises[i].sets.some((s) => !s.completed)) {
      return i
    }
  }
  for (let i = 0; i < justCompletedIndex; i++) {
    if (workout.exercises[i].sets.some((s) => !s.completed)) {
      return i
    }
  }
  return -1
}

export function WorkoutView({
  activeWorkout,
  plans,
  getExerciseHistory,
  wakeLockSupported,
  wakeLockEnabled,
  wakeLockActive,
  onToggleWakeLock,
  onStartPlan,
  onUpdateSet,
  onCompleteTimedSet,
  onFinishTimedExercise,
  onRestoreTimedExercise,
  onTimedExerciseStart,
  onTimerDisplayChange,
  onCompleteNextSet,
  onUndoLastSet,
  onAddSet,
  onRemoveSet,
  onFinishWorkout,
  onDiscardWorkout,
}: WorkoutViewProps) {
  const [nowTick, setNowTick] = useState(() => Date.now())
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false)
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false)
  const [selection, setSelection] = useState<{
    sessionId: string
    index: number
  } | null>(null)
  const [timedExerciseFlow, setTimedExerciseFlow] = useState<{
    sessionId: string
    restorableIds: string[]
    dismissedIds: string[]
  }>({ sessionId: '', restorableIds: [], dismissedIds: [] })

  const cardRefs = useRef<Array<HTMLElement | null>>([])
  const sessionId = activeWorkout?.sessionId ?? null

  const activeExerciseIndex =
    sessionId && selection && selection.sessionId === sessionId
      ? Math.min(
          selection.index,
          Math.max(0, (activeWorkout?.exercises.length ?? 1) - 1),
        )
      : findFirstIncompleteIndex(activeWorkout)
  const activeExercise = activeWorkout?.exercises[activeExerciseIndex]

  useEffect(() => {
    if (!activeWorkout) return
    const id = window.setInterval(() => setNowTick(Date.now()), 30000)
    return () => window.clearInterval(id)
  }, [activeWorkout])

  useEffect(() => {
    if (!activeExercise || activeExercise.mode !== 'timed') {
      onTimerDisplayChange(null)
    }
  }, [activeExercise, onTimerDisplayChange])

  if (!activeWorkout) {
    return (
      <div className="space-y-5 py-4">
        <div className="rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-interactive text-accent">
            <Dumbbell className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-lg font-bold text-text-primary">
            Nessun allenamento attivo
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Scegli una scheda qui sotto per iniziare subito.
          </p>
        </div>

        <div className="space-y-2.5">
          {plans.map((plan) => (
            <button
              key={plan.id}
              type="button"
              disabled={plan.exercises.length === 0}
              onClick={() => onStartPlan(plan.id)}
              className="flex min-h-14 w-full items-center justify-between rounded-[var(--theme-radius-lg)] border border-border-default bg-surface px-4 py-3 text-left active:scale-[0.99] disabled:opacity-50"
            >
              <div>
                <p className="font-semibold text-text-primary">{plan.name}</p>
                <p className="text-xs text-text-muted">
                  {plan.exercises.length} esercizi
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-text-on-accent">
                <Play className="h-4 w-4 translate-x-0.5" fill="currentColor" />
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const progress = getWorkoutProgress(activeWorkout)
  const pct =
    progress.totalSets > 0
      ? Math.round((progress.completedSets / progress.totalSets) * 100)
      : 0
  const allExercisesDone =
    progress.totalSets > 0 && progress.completedSets === progress.totalSets

  const handleSetCompletion = (
    exerciseIndex: number,
    outcome: CompleteSetOutcome | null,
  ) => {
    if (!outcome) return

    if (outcome.isExerciseNowCompleted) {
      const nextIdx = findNextIncompleteIndex(activeWorkout, exerciseIndex)
      if (nextIdx !== -1) {
        setSelection({ sessionId: activeWorkout.sessionId, index: nextIdx })
        window.requestAnimationFrame(() => {
          cardRefs.current[nextIdx]?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          })
        })
      }
    }
  }

  const handleCompleteSet = (exerciseIndex: number) => {
    handleSetCompletion(exerciseIndex, onCompleteNextSet(exerciseIndex))
  }

  const handleCompleteTimedSet = (exerciseIndex: number) => {
    setSelection({ sessionId: activeWorkout.sessionId, index: exerciseIndex })
    onCompleteTimedSet(exerciseIndex)
  }

  const handleFinishTimedExercise = (exerciseIndex: number) => {
    const outcome = onFinishTimedExercise(exerciseIndex)
    if (!outcome) return

    const exercise = activeWorkout.exercises[exerciseIndex]
    if (exercise?.mode === 'timed') {
      setTimedExerciseFlow((current) => {
        const flow =
          current.sessionId === activeWorkout.sessionId
            ? current
            : { sessionId: activeWorkout.sessionId, restorableIds: [], dismissedIds: [] }
        return {
          sessionId: activeWorkout.sessionId,
          restorableIds: flow.restorableIds.includes(exercise.exerciseId)
            ? flow.restorableIds
            : [...flow.restorableIds, exercise.exerciseId],
          dismissedIds: flow.dismissedIds.includes(exercise.exerciseId)
            ? flow.dismissedIds
            : [...flow.dismissedIds, exercise.exerciseId],
        }
      })
    }

    handleSetCompletion(exerciseIndex, outcome)
  }

  const handleRestoreTimedExercise = (exerciseIndex: number) => {
    const exercise = activeWorkout.exercises[exerciseIndex]
    if (!exercise || exercise.mode !== 'timed') return

    setTimedExerciseFlow((current) => {
      const flow =
        current.sessionId === activeWorkout.sessionId
          ? current
          : { sessionId: activeWorkout.sessionId, restorableIds: [], dismissedIds: [] }
      return {
        sessionId: activeWorkout.sessionId,
        restorableIds: flow.restorableIds.filter((id) => id !== exercise.exerciseId),
        dismissedIds: flow.dismissedIds.filter((id) => id !== exercise.exerciseId),
      }
    })
    onRestoreTimedExercise(exerciseIndex)
  }

  const renderExerciseCard = (
    exercise: ActiveWorkout['exercises'][number],
    exerciseIndex: number,
    isFullScreenTimer = false,
  ) => (
    <ExerciseCard
      key={`${exercise.exerciseId}-${exerciseIndex}`}
      exercise={exercise}
      exerciseIndex={exerciseIndex}
      isActive={exerciseIndex === activeExerciseIndex}
      isFullScreenTimer={isFullScreenTimer}
      canRestoreTimedExercise={
        timedExerciseFlow.sessionId === activeWorkout.sessionId &&
        timedExerciseFlow.restorableIds.includes(exercise.exerciseId)
      }
      cardRef={(el) => {
        cardRefs.current[exerciseIndex] = el
      }}
      lastRecord={getExerciseHistory(
        exercise.exerciseId,
        exercise.exerciseName,
      )}
      onSelectExercise={(idx) => {
        setSelection({ sessionId: activeWorkout.sessionId, index: idx })
        const selectedExercise = activeWorkout.exercises[idx]
        if (
          selectedExercise?.mode === 'timed' &&
          selectedExercise.sets.every((set) => set.completed)
        ) {
          setTimedExerciseFlow((current) => {
            const flow =
              current.sessionId === activeWorkout.sessionId
                ? current
                : {
                    sessionId: activeWorkout.sessionId,
                    restorableIds: [],
                    dismissedIds: [],
                  }
            return {
              ...flow,
              dismissedIds: flow.dismissedIds.filter(
                (id) => id !== selectedExercise.exerciseId,
              ),
            }
          })
        }
        window.requestAnimationFrame(() => {
          cardRefs.current[idx]?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          })
        })
      }}
      onUpdateSet={onUpdateSet}
      onCompleteNextSet={handleCompleteSet}
      onCompleteTimedSet={handleCompleteTimedSet}
      onFinishTimedExercise={handleFinishTimedExercise}
      onRestoreTimedExercise={handleRestoreTimedExercise}
      onTimedExerciseStart={onTimedExerciseStart}
      onTimerDisplayChange={onTimerDisplayChange}
      onUndoLastSet={onUndoLastSet}
      onAddSet={onAddSet}
      onRemoveSet={onRemoveSet}
    />
  )

  const isTimedExerciseDismissed =
    activeExercise?.mode === 'timed' &&
    timedExerciseFlow.sessionId === activeWorkout.sessionId &&
    timedExerciseFlow.dismissedIds.includes(activeExercise.exerciseId)
  const isFullScreenTimer =
    activeExercise?.mode === 'timed' &&
    !(allExercisesDone && isTimedExerciseDismissed)

  if (isFullScreenTimer && activeExercise) {
    return (
      <div className="-mt-4">
        {renderExerciseCard(activeExercise, activeExerciseIndex, true)}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Compact Session Status & Wake Lock Strip */}
      <div className="rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-4 text-xs tabular-nums">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-text-muted">
                Serie
              </span>
              <span className="text-sm font-bold text-text-primary">
                {progress.completedSets}/{progress.totalSets}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-text-muted">
                Volume
              </span>
              <span className="text-sm font-bold text-text-primary">
                {Math.round(progress.totalVolumeKg).toLocaleString('it-IT')} kg
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-text-muted">
                Durata
              </span>
              <span className="text-sm font-bold text-text-primary">
                {formatDurationMinutes(activeWorkout.startedAt, nowTick)}
              </span>
            </div>
          </div>

          {wakeLockSupported ? (
            <button
              type="button"
              onClick={onToggleWakeLock}
              aria-pressed={wakeLockEnabled}
              className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors active:scale-95 ${
                wakeLockEnabled && wakeLockActive
                  ? 'border-accent-border bg-accent-soft text-accent'
                  : 'border-border-default bg-interactive text-text-secondary'
              }`}
            >
              {wakeLockEnabled && wakeLockActive ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <SunDim className="h-3.5 w-3.5" />
              )}
              {wakeLockEnabled ? 'Schermo ON' : 'Schermo OFF'}
            </button>
          ) : null}
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-interactive">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Single-Box Exercise Cards */}
      <div className="space-y-3">
        {activeWorkout.exercises.map((exercise, exIndex) => (
          renderExerciseCard(exercise, exIndex)
        ))}
      </div>

      {/* All Completed Banner */}
      {allExercisesDone ? (
        <div className="rounded-[var(--theme-radius-lg)] border border-accent-border bg-accent-soft p-3.5 text-center">
          <p className="text-sm font-bold text-accent">
            Scheda completata! Ottimo lavoro.
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            Premi qui sotto per salvare la sessione nello storico.
          </p>
        </div>
      ) : null}

      {/* Bottom Workout Completion Controls */}
      <div className="space-y-2.5 pt-2">
        <button
          type="button"
          data-feedback="success"
          onClick={() => setConfirmFinishOpen(true)}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-lg)] bg-accent px-5 py-3.5 text-base font-bold text-text-on-accent shadow-sm active:scale-[0.99]"
        >
          <CheckCircle2 className="h-5 w-5" />
          Termina e salva allenamento
        </button>

        <button
          type="button"
          data-feedback="danger"
          onClick={() => setConfirmDiscardOpen(true)}
          className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[var(--theme-radius-md)] border border-border-subtle bg-surface px-4 py-2.5 text-xs font-semibold text-text-muted hover:border-danger hover:text-danger active:scale-[0.99]"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Annulla allenamento senza salvare
        </button>
      </div>

      <ConfirmDialog
        open={confirmFinishOpen}
        title="Terminare l'allenamento?"
        description={
          progress.completedSets > 0
            ? `Verranno salvate ${progress.completedSets} serie completate (${Math.round(progress.totalVolumeKg).toLocaleString('it-IT')} kg totali) nello storico.`
            : 'Non hai ancora completato nessuna serie. Se confermi, la sessione verrà chiusa senza essere salvata.'
        }
        confirmLabel={
          progress.completedSets > 0 ? 'Salva e termina' : 'Chiudi sessione'
        }
        variant={progress.completedSets > 0 ? 'accent' : 'danger'}
        onCancel={() => setConfirmFinishOpen(false)}
        onConfirm={() => {
          setConfirmFinishOpen(false)
          onFinishWorkout()
        }}
      />

      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Annullare l'allenamento?"
        description="Tutte le serie registrate in questa sessione andranno perse."
        confirmLabel="Annulla sessione"
        variant="danger"
        onCancel={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false)
          onDiscardWorkout()
        }}
      />
    </div>
  )
}
