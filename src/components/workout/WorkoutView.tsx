import { useEffect, useState } from 'react'
import { CheckCircle2, Dumbbell, Play, Sun, SunDim, Trash2 } from 'lucide-react'
import type { ActiveWorkout, WorkoutPlan } from '../../types/workout'
import { formatDurationMinutes } from '../../utils/date'
import { getWorkoutProgress, type LastExerciseRecord } from '../../utils/workoutHelpers'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { ExerciseCard } from './ExerciseCard'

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
  onToggleSetCompleted: (exerciseIndex: number, setIndex: number) => void
  onAddSet: (exerciseIndex: number) => void
  onRemoveSet: (exerciseIndex: number) => void
  onFinishWorkout: () => void
  onDiscardWorkout: () => void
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
  onToggleSetCompleted,
  onAddSet,
  onRemoveSet,
  onFinishWorkout,
  onDiscardWorkout,
}: WorkoutViewProps) {
  const [nowTick, setNowTick] = useState(() => Date.now())
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false)
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false)

  useEffect(() => {
    if (!activeWorkout) return
    const id = window.setInterval(() => setNowTick(Date.now()), 30000)
    return () => window.clearInterval(id)
  }, [activeWorkout])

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

      {/* Exercise Cards */}
      <div className="space-y-3.5">
        {activeWorkout.exercises.map((exercise, exIndex) => (
          <ExerciseCard
            key={`${exercise.exerciseId}-${exIndex}`}
            exercise={exercise}
            exerciseIndex={exIndex}
            lastRecord={getExerciseHistory(
              exercise.exerciseId,
              exercise.exerciseName,
            )}
            onUpdateSet={onUpdateSet}
            onToggleSetCompleted={onToggleSetCompleted}
            onAddSet={onAddSet}
            onRemoveSet={onRemoveSet}
          />
        ))}
      </div>

      {/* Bottom Workout Completion Controls */}
      <div className="space-y-2.5 pt-2">
        <button
          type="button"
          onClick={() => setConfirmFinishOpen(true)}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-lg)] bg-accent px-5 py-3.5 text-base font-bold text-text-on-accent shadow-sm active:scale-[0.99]"
        >
          <CheckCircle2 className="h-5 w-5" />
          Termina e salva allenamento
        </button>

        <button
          type="button"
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
            : 'Non hai ancora spuntato nessuna serie completata. Se confermi, la sessione verrà chiusa senza essere salvata.'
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
