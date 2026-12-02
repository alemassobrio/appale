import { useState } from 'react'
import { Check, History, Minus, Plus, StickyNote } from 'lucide-react'
import type { ExerciseSessionLog } from '../../types/workout'
import { formatShortDate } from '../../utils/date'
import { formatWeight, type LastExerciseRecord } from '../../utils/workoutHelpers'

interface ExerciseCardProps {
  exercise: ExerciseSessionLog
  exerciseIndex: number
  lastRecord: LastExerciseRecord | null
  onUpdateSet: (
    exerciseIndex: number,
    setIndex: number,
    weight: number,
    reps: number,
  ) => void
  onToggleSetCompleted: (exerciseIndex: number, setIndex: number) => void
  onAddSet: (exerciseIndex: number) => void
  onRemoveSet: (exerciseIndex: number) => void
}

export function ExerciseCard({
  exercise,
  exerciseIndex,
  lastRecord,
  onUpdateSet,
  onToggleSetCompleted,
  onAddSet,
  onRemoveSet,
}: ExerciseCardProps) {
  const [editingField, setEditingField] = useState<{
    setIndex: number
    field: 'weight' | 'reps'
    draft: string
  } | null>(null)

  const completedCount = exercise.sets.filter((s) => s.completed).length
  const allCompleted =
    exercise.sets.length > 0 && completedCount === exercise.sets.length

  const commitInlineEdit = () => {
    if (!editingField) return
    const currentSet = exercise.sets[editingField.setIndex]
    if (!currentSet) {
      setEditingField(null)
      return
    }
    const normalized = editingField.draft.replace(',', '.')
    const parsed = Number.parseFloat(normalized)
    if (Number.isFinite(parsed) && parsed >= 0) {
      if (editingField.field === 'weight') {
        onUpdateSet(exerciseIndex, editingField.setIndex, parsed, currentSet.reps)
      } else {
        onUpdateSet(
          exerciseIndex,
          editingField.setIndex,
          currentSet.weight,
          Math.round(parsed),
        )
      }
    }
    setEditingField(null)
  }

  return (
    <section
      className={`rounded-[var(--theme-radius-lg)] border p-4 shadow-[var(--theme-shadow-card)] transition-colors ${
        allCompleted
          ? 'border-accent-border bg-surface'
          : 'border-border-default bg-surface'
      }`}
    >
      {/* Exercise Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-snug text-text-primary">
            {exercise.exerciseName}
          </h3>
          <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
            {exercise.sets.length} serie · {exercise.targetReps} rip ·{' '}
            {exercise.restSeconds}s rec
          </p>
        </div>

        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
            allCompleted
              ? 'bg-accent-soft text-accent'
              : 'bg-interactive text-text-secondary'
          }`}
        >
          {completedCount}/{exercise.sets.length}
        </span>
      </div>

      {/* Previous Session History */}
      <div className="mt-2.5 flex items-start gap-2 rounded-[var(--theme-radius-sm)] border border-border-subtle bg-elevated px-3 py-2">
        <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-info" />
        <div className="min-w-0 text-xs leading-relaxed">
          {lastRecord ? (
            <p className="text-text-secondary tabular-nums">
              <span className="font-semibold text-text-primary">
                Ultima ({formatShortDate(lastRecord.completedAt)}):
              </span>{' '}
              {lastRecord.sets
                .map((s) => `${formatWeight(s.weight)}kg×${s.reps}`)
                .join(' · ')}
            </p>
          ) : (
            <p className="text-text-muted">
              Nessuno storico precedente per questo esercizio
            </p>
          )}
        </div>
      </div>

      {/* Exercise Notes */}
      {exercise.notes ? (
        <div className="mt-2 flex items-start gap-2 rounded-[var(--theme-radius-sm)] bg-app/60 px-3 py-2 text-xs text-text-secondary">
          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
          <p className="leading-relaxed">{exercise.notes}</p>
        </div>
      ) : null}

      {/* Sets List */}
      <div className="mt-3 space-y-2.5">
        {exercise.sets.map((set, setIndex) => {
          const prevSet =
            lastRecord?.sets[setIndex] ??
            lastRecord?.sets[lastRecord.sets.length - 1]

          const isEditingWeight =
            editingField?.setIndex === setIndex &&
            editingField.field === 'weight'
          const isEditingReps =
            editingField?.setIndex === setIndex && editingField.field === 'reps'

          return (
            <div
              key={set.setNumber}
              className={`rounded-[var(--theme-radius-md)] border p-2.5 transition-colors ${
                set.completed
                  ? 'border-accent-border bg-accent-soft'
                  : 'border-border-subtle bg-elevated'
              }`}
            >
              {/* Top line: Set index + previous hint */}
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span
                  className={`font-bold uppercase tracking-wider ${
                    set.completed ? 'text-accent' : 'text-text-secondary'
                  }`}
                >
                  Serie {set.setNumber}
                </span>
                {prevSet ? (
                  <span className="text-text-muted tabular-nums">
                    Prec: {formatWeight(prevSet.weight)} kg × {prevSet.reps}
                  </span>
                ) : (
                  <span className="text-text-muted">Target: {exercise.targetReps}</span>
                )}
              </div>

              {/* One-Handed Controls Row */}
              <div className="flex items-center gap-2">
                {/* Weight Stepper */}
                <div className="flex flex-1 items-center justify-between rounded-[var(--theme-radius-sm)] border border-border-default bg-surface p-1">
                  <button
                    type="button"
                    aria-label={`Diminuisci peso serie ${set.setNumber}`}
                    onClick={() =>
                      onUpdateSet(
                        exerciseIndex,
                        setIndex,
                        set.weight - exercise.weightStep,
                        set.reps,
                      )
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary active:scale-95"
                  >
                    <Minus className="h-4 w-4" />
                  </button>

                  <div className="min-w-0 flex-1 px-1 text-center">
                    {isEditingWeight ? (
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        autoFocus
                        value={editingField.draft}
                        onChange={(e) =>
                          setEditingField({
                            setIndex,
                            field: 'weight',
                            draft: e.target.value,
                          })
                        }
                        onBlur={commitInlineEdit}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitInlineEdit()
                        }}
                        className="w-full rounded bg-app px-1 py-0.5 text-center text-sm font-bold text-text-primary tabular-nums outline-none ring-1 ring-accent"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingField({
                            setIndex,
                            field: 'weight',
                            draft: String(set.weight),
                          })
                        }
                        className="w-full py-0.5 text-center"
                      >
                        <span className="block text-sm font-bold text-text-primary tabular-nums">
                          {formatWeight(set.weight)}
                        </span>
                        <span className="block text-[10px] leading-none text-text-muted">
                          kg
                        </span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={`Aumenta peso serie ${set.setNumber}`}
                    onClick={() =>
                      onUpdateSet(
                        exerciseIndex,
                        setIndex,
                        set.weight + exercise.weightStep,
                        set.reps,
                      )
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Reps Stepper */}
                <div className="flex flex-1 items-center justify-between rounded-[var(--theme-radius-sm)] border border-border-default bg-surface p-1">
                  <button
                    type="button"
                    aria-label={`Diminuisci ripetizioni serie ${set.setNumber}`}
                    onClick={() =>
                      onUpdateSet(
                        exerciseIndex,
                        setIndex,
                        set.weight,
                        set.reps - 1,
                      )
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary active:scale-95"
                  >
                    <Minus className="h-4 w-4" />
                  </button>

                  <div className="min-w-0 flex-1 px-1 text-center">
                    {isEditingReps ? (
                      <input
                        type="number"
                        inputMode="numeric"
                        autoFocus
                        value={editingField.draft}
                        onChange={(e) =>
                          setEditingField({
                            setIndex,
                            field: 'reps',
                            draft: e.target.value,
                          })
                        }
                        onBlur={commitInlineEdit}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitInlineEdit()
                        }}
                        className="w-full rounded bg-app px-1 py-0.5 text-center text-sm font-bold text-text-primary tabular-nums outline-none ring-1 ring-accent"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingField({
                            setIndex,
                            field: 'reps',
                            draft: String(set.reps),
                          })
                        }
                        className="w-full py-0.5 text-center"
                      >
                        <span className="block text-sm font-bold text-text-primary tabular-nums">
                          {set.reps}
                        </span>
                        <span className="block text-[10px] leading-none text-text-muted">
                          rip
                        </span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={`Aumenta ripetizioni serie ${set.setNumber}`}
                    onClick={() =>
                      onUpdateSet(
                        exerciseIndex,
                        setIndex,
                        set.weight,
                        set.reps + 1,
                      )
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Big Thumb Checkmark */}
                <button
                  type="button"
                  aria-label={
                    set.completed
                      ? `Annulla completamento serie ${set.setNumber}`
                      : `Completa serie ${set.setNumber}`
                  }
                  onClick={() => onToggleSetCompleted(exerciseIndex, setIndex)}
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--theme-radius-md)] border transition-all active:scale-90 ${
                    set.completed
                      ? 'border-accent bg-accent text-text-on-accent shadow-sm'
                      : 'border-border-strong bg-surface text-text-secondary hover:border-accent hover:text-accent'
                  }`}
                >
                  <Check className="h-5 w-5" strokeWidth={2.75} />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Add / Remove Set Footer */}
      <div className="mt-3 flex items-center justify-end gap-2">
        {exercise.sets.length > 1 ? (
          <button
            type="button"
            onClick={() => onRemoveSet(exerciseIndex)}
            className="min-h-9 rounded-[var(--theme-radius-sm)] px-2.5 text-xs font-medium text-text-muted hover:bg-interactive hover:text-text-secondary"
          >
            - Rimuovi serie
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onAddSet(exerciseIndex)}
          className="min-h-9 rounded-[var(--theme-radius-sm)] bg-interactive px-3 text-xs font-semibold text-text-primary hover:bg-interactive-hover active:scale-95"
        >
          + Aggiungi serie
        </button>
      </div>
    </section>
  )
}
