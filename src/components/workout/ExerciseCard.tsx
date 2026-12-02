import { useState } from 'react'
import {
  Check,
  CheckCircle2,
  ChevronRight,
  History,
  Minus,
  Plus,
  StickyNote,
  Undo2,
} from 'lucide-react'
import type { ExerciseSessionLog } from '../../types/workout'
import { formatShortDate } from '../../utils/date'
import { formatWeight, type LastExerciseRecord } from '../../utils/workoutHelpers'

interface ExerciseCardProps {
  exercise: ExerciseSessionLog
  exerciseIndex: number
  isActive: boolean
  cardRef?: (el: HTMLElement | null) => void
  lastRecord: LastExerciseRecord | null
  onSelectExercise: (exerciseIndex: number) => void
  onUpdateSet: (
    exerciseIndex: number,
    setIndex: number,
    weight: number,
    reps: number,
  ) => void
  onCompleteNextSet: (exerciseIndex: number) => void
  onUndoLastSet: (exerciseIndex: number) => void
  onAddSet: (exerciseIndex: number) => void
  onRemoveSet: (exerciseIndex: number) => void
}

export function ExerciseCard({
  exercise,
  exerciseIndex,
  isActive,
  cardRef,
  lastRecord,
  onSelectExercise,
  onUpdateSet,
  onCompleteNextSet,
  onUndoLastSet,
  onAddSet,
  onRemoveSet,
}: ExerciseCardProps) {
  const [editingField, setEditingField] = useState<{
    setIndex: number
    field: 'weight' | 'reps'
    draft: string
  } | null>(null)

  const totalSets = exercise.sets.length
  const completedCount = exercise.sets.filter((s) => s.completed).length
  const allCompleted = totalSets > 0 && completedCount === totalSets
  const nextSetIndex = exercise.sets.findIndex((s) => !s.completed)
  const activeSetIndex = nextSetIndex >= 0 ? nextSetIndex : Math.max(0, totalSets - 1)
  const currentSet = exercise.sets[activeSetIndex]

  if (!currentSet) return null

  const prevSet =
    lastRecord?.sets[activeSetIndex] ??
    lastRecord?.sets[lastRecord.sets.length - 1]

  const isEditingWeight =
    editingField?.setIndex === activeSetIndex && editingField.field === 'weight'
  const isEditingReps =
    editingField?.setIndex === activeSetIndex && editingField.field === 'reps'

  const commitInlineEdit = () => {
    if (!editingField) return
    const targetSet = exercise.sets[editingField.setIndex]
    if (!targetSet) {
      setEditingField(null)
      return
    }
    const normalized = editingField.draft.replace(',', '.')
    const parsed = Number.parseFloat(normalized)
    if (Number.isFinite(parsed) && parsed >= 0) {
      if (editingField.field === 'weight') {
        onUpdateSet(exerciseIndex, editingField.setIndex, parsed, targetSet.reps)
      } else {
        onUpdateSet(
          exerciseIndex,
          editingField.setIndex,
          targetSet.weight,
          Math.round(parsed),
        )
      }
    }
    setEditingField(null)
  }

  // Compact single-box view for non-active exercises (upcoming or already completed)
  if (!isActive) {
    return (
      <section ref={cardRef}>
        <button
          type="button"
          onClick={() => onSelectExercise(exerciseIndex)}
          className={`w-full rounded-[var(--theme-radius-lg)] border p-3.5 text-left shadow-[var(--theme-shadow-card)] transition-colors active:scale-[0.99] ${
            allCompleted
              ? 'border-accent-border bg-accent-soft/40'
              : 'border-border-default bg-surface hover:border-border-strong'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {allCompleted ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                ) : null}
                <h3 className="truncate text-sm font-bold text-text-primary">
                  {exercise.exerciseName}
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                {allCompleted
                  ? `Completato · ${completedCount}/${totalSets} serie`
                  : `${completedCount}/${totalSets} serie · ${formatWeight(currentSet.weight)} kg × ${currentSet.reps} rip · ${exercise.restSeconds}s rec`}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                  allCompleted
                    ? 'bg-accent-soft text-accent'
                    : 'bg-interactive text-text-secondary'
                }`}
              >
                {completedCount}/{totalSets}
              </span>
              <ChevronRight className="h-4 w-4 text-text-muted" />
            </div>
          </div>

          {/* Mini segmented set indicator */}
          <div className="mt-2.5 flex gap-1">
            {exercise.sets.map((s) => (
              <span
                key={s.setNumber}
                className={`h-1 flex-1 rounded-full ${
                  s.completed ? 'bg-accent' : 'bg-interactive'
                }`}
              />
            ))}
          </div>
        </button>
      </section>
    )
  }

  // Expanded single-box view for the active exercise
  return (
    <section
      ref={cardRef}
      className={`rounded-[var(--theme-radius-lg)] border p-4 shadow-[var(--theme-shadow-card)] transition-colors ${
        allCompleted
          ? 'border-accent-border bg-surface'
          : 'border-accent-border bg-surface ring-1 ring-accent/20'
      }`}
    >
      {/* Exercise Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
              {allCompleted ? 'Completato' : `Serie ${activeSetIndex + 1} di ${totalSets}`}
            </span>
            <span className="text-[11px] text-text-muted tabular-nums">
              {exercise.restSeconds}s rec
            </span>
          </div>
          <h3 className="mt-1.5 text-base font-bold leading-snug text-text-primary">
            {exercise.exerciseName}
          </h3>
          <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
            Target: {totalSets} serie · {exercise.targetReps} rip
          </p>
        </div>

        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
            allCompleted
              ? 'bg-accent-soft text-accent'
              : 'bg-interactive text-text-primary'
          }`}
        >
          {completedCount}/{totalSets}
        </span>
      </div>

      {/* Segmented Set Progress Bar */}
      <div className="mt-3 flex gap-1.5" aria-label={`Progresso serie ${completedCount} di ${totalSets}`}>
        {exercise.sets.map((s, idx) => {
          const isCurrent = !allCompleted && idx === activeSetIndex
          return (
            <span
              key={s.setNumber}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                s.completed
                  ? 'bg-accent'
                  : isCurrent
                    ? 'bg-accent/45 ring-1 ring-accent'
                    : 'bg-interactive'
              }`}
            />
          )
        })}
      </div>

      {/* Previous Session History */}
      <div className="mt-3 flex items-start gap-2 rounded-[var(--theme-radius-sm)] border border-border-subtle bg-elevated px-3 py-2">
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

      {/* Single Set Controls Box OR Completed Summary */}
      {allCompleted ? (
        <div className="mt-3 rounded-[var(--theme-radius-md)] border border-accent-border bg-accent-soft p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-accent">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div>
                <p className="text-sm font-bold">Esercizio completato!</p>
                <p className="text-xs text-text-secondary tabular-nums">
                  {exercise.sets
                    .map((s) => `${formatWeight(s.weight)}kg×${s.reps}`)
                    .join(' · ')}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              data-feedback="danger"
              onClick={() => onUndoLastSet(exerciseIndex)}
              className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[var(--theme-radius-sm)] border border-border-default bg-surface px-3 text-xs font-semibold text-text-primary active:scale-95"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Annulla ultima serie
            </button>
            <button
              type="button"
              data-feedback="step"
              onClick={() => onAddSet(exerciseIndex)}
              className="flex min-h-10 items-center justify-center gap-1 rounded-[var(--theme-radius-sm)] bg-interactive px-3 text-xs font-semibold text-text-primary active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              1 serie
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-[var(--theme-radius-md)] border border-border-subtle bg-elevated p-3">
          <div className="mb-2.5 flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-accent">
              Serie {currentSet.setNumber} / {totalSets}
            </span>
            {prevSet ? (
              <span className="text-text-muted tabular-nums">
                Prec: {formatWeight(prevSet.weight)} kg × {prevSet.reps}
              </span>
            ) : (
              <span className="text-text-muted">Target: {exercise.targetReps} rip</span>
            )}
          </div>

          {/* Weight & Reps Steppers */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Weight Stepper */}
            <div className="flex items-center justify-between rounded-[var(--theme-radius-sm)] border border-border-default bg-surface p-1">
              <button
                type="button"
                data-feedback="step"
                aria-label="Diminuisci peso"
                onClick={() =>
                  onUpdateSet(
                    exerciseIndex,
                    activeSetIndex,
                    currentSet.weight - exercise.weightStep,
                    currentSet.reps,
                  )
                }
                className="flex h-11 w-10 shrink-0 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary active:scale-95"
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
                        setIndex: activeSetIndex,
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
                        setIndex: activeSetIndex,
                        field: 'weight',
                        draft: String(currentSet.weight),
                      })
                    }
                    className="w-full py-0.5 text-center"
                  >
                    <span className="block text-base font-bold text-text-primary tabular-nums">
                      {formatWeight(currentSet.weight)}
                    </span>
                    <span className="block text-[10px] leading-none text-text-muted">
                      kg
                    </span>
                  </button>
                )}
              </div>

              <button
                type="button"
                data-feedback="step"
                aria-label="Aumenta peso"
                onClick={() =>
                  onUpdateSet(
                    exerciseIndex,
                    activeSetIndex,
                    currentSet.weight + exercise.weightStep,
                    currentSet.reps,
                  )
                }
                className="flex h-11 w-10 shrink-0 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Reps Stepper */}
            <div className="flex items-center justify-between rounded-[var(--theme-radius-sm)] border border-border-default bg-surface p-1">
              <button
                type="button"
                data-feedback="step"
                aria-label="Diminuisci ripetizioni"
                onClick={() =>
                  onUpdateSet(
                    exerciseIndex,
                    activeSetIndex,
                    currentSet.weight,
                    currentSet.reps - 1,
                  )
                }
                className="flex h-11 w-10 shrink-0 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary active:scale-95"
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
                        setIndex: activeSetIndex,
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
                        setIndex: activeSetIndex,
                        field: 'reps',
                        draft: String(currentSet.reps),
                      })
                    }
                    className="w-full py-0.5 text-center"
                  >
                    <span className="block text-base font-bold text-text-primary tabular-nums">
                      {currentSet.reps}
                    </span>
                    <span className="block text-[10px] leading-none text-text-muted">
                      rip
                    </span>
                  </button>
                )}
              </div>

              <button
                type="button"
                data-feedback="step"
                aria-label="Aumenta ripetizioni"
                onClick={() =>
                  onUpdateSet(
                    exerciseIndex,
                    activeSetIndex,
                    currentSet.weight,
                    currentSet.reps + 1,
                  )
                }
                className="flex h-11 w-10 shrink-0 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-primary active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Primary Complete Button */}
          <button
            type="button"
            data-feedback="success"
            onClick={() => onCompleteNextSet(exerciseIndex)}
            className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-md)] bg-accent px-4 py-3 text-base font-bold text-text-on-accent shadow-sm active:scale-[0.98]"
          >
            <Check className="h-5 w-5" strokeWidth={2.75} />
            Completato
          </button>

          {/* Subtle Secondary Actions (Undo / Adjust Total Sets) */}
          <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
            <div>
              {completedCount > 0 ? (
                <button
                  type="button"
                  data-feedback="danger"
                  onClick={() => onUndoLastSet(exerciseIndex)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-[var(--theme-radius-sm)] px-2 text-text-muted hover:bg-interactive hover:text-text-primary"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Annulla serie {completedCount}
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              {totalSets > 1 && completedCount < totalSets - 1 ? (
                <button
                  type="button"
                  data-feedback="step"
                  onClick={() => onRemoveSet(exerciseIndex)}
                  className="min-h-8 rounded-[var(--theme-radius-sm)] px-2 font-medium text-text-muted hover:bg-interactive hover:text-text-secondary"
                >
                  -1 serie
                </button>
              ) : null}
              <button
                type="button"
                data-feedback="step"
                onClick={() => onAddSet(exerciseIndex)}
                className="min-h-8 rounded-[var(--theme-radius-sm)] bg-interactive px-2.5 font-semibold text-text-secondary hover:text-text-primary active:scale-95"
              >
                +1 serie
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
