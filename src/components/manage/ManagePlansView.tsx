import { useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronRight,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react'
import type { ExerciseDraft } from '../../hooks/useWorkoutStore'
import type { Exercise, WorkoutPlan } from '../../types/workout'
import { formatWeight } from '../../utils/workoutHelpers'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { ExerciseFormSheet } from './ExerciseFormSheet'

interface ManagePlansViewProps {
  plans: WorkoutPlan[]
  onAddPlan: (name: string, subtitle?: string) => WorkoutPlan
  onUpdatePlan: (planId: string, name: string, subtitle?: string) => void
  onDeletePlan: (planId: string) => void
  onReorderPlan: (index: number, direction: -1 | 1) => void
  onAddExercise: (planId: string, draft: ExerciseDraft) => void
  onUpdateExercise: (
    planId: string,
    exerciseId: string,
    draft: ExerciseDraft,
  ) => void
  onDeleteExercise: (planId: string, exerciseId: string) => void
  onReorderExercise: (
    planId: string,
    index: number,
    direction: -1 | 1,
  ) => void
}

export function ManagePlansView({
  plans,
  onAddPlan,
  onUpdatePlan,
  onDeletePlan,
  onReorderPlan,
  onAddExercise,
  onUpdateExercise,
  onDeleteExercise,
  onReorderExercise,
}: ManagePlansViewProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
  const [planForm, setPlanForm] = useState<{
    mode: 'create' | 'edit'
    planId?: string
    name: string
    subtitle: string
  } | null>(null)
  const [exerciseModal, setExerciseModal] = useState<{
    planId: string
    exercise: Exercise | null
  } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'plan'; plan: WorkoutPlan }
    | { kind: 'exercise'; planId: string; exercise: Exercise }
    | null
  >(null)

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? null

  const handleSavePlanForm = (e: FormEvent) => {
    e.preventDefault()
    if (!planForm || !planForm.name.trim()) return

    if (planForm.mode === 'create') {
      const created = onAddPlan(planForm.name, planForm.subtitle)
      setSelectedPlanId(created.id)
    } else if (planForm.planId) {
      onUpdatePlan(planForm.planId, planForm.name, planForm.subtitle)
    }
    setPlanForm(null)
  }

  // --- Detail View: Exercises inside selected plan ---
  if (selectedPlan) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedPlanId(null)}
            className="flex min-h-10 items-center gap-1.5 rounded-[var(--theme-radius-md)] bg-interactive px-3 text-sm font-semibold text-text-primary active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            Tutte le schede
          </button>

          <button
            type="button"
            onClick={() =>
              setPlanForm({
                mode: 'edit',
                planId: selectedPlan.id,
                name: selectedPlan.name,
                subtitle: selectedPlan.subtitle ?? '',
              })
            }
            className="flex min-h-10 items-center gap-1.5 rounded-[var(--theme-radius-md)] border border-border-default bg-surface px-3 text-xs font-semibold text-text-secondary hover:text-text-primary"
          >
            <Pencil className="h-3.5 w-3.5" />
            Rinomina
          </button>
        </div>

        <div className="rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-4">
          <h2 className="text-lg font-bold text-text-primary">
            {selectedPlan.name}
          </h2>
          {selectedPlan.subtitle ? (
            <p className="mt-0.5 text-xs text-text-secondary">
              {selectedPlan.subtitle}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-text-muted">
            {selectedPlan.exercises.length} esercizi configurati
          </p>
        </div>

        <div className="space-y-2.5">
          {selectedPlan.exercises.length === 0 ? (
            <div className="rounded-[var(--theme-radius-lg)] border border-dashed border-border-default bg-surface/50 p-6 text-center text-sm text-text-secondary">
              Nessun esercizio in questa scheda. Aggiungine uno qui sotto.
            </div>
          ) : (
            selectedPlan.exercises.map((ex, index) => (
              <div
                key={ex.id}
                className="rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-text-primary">{ex.name}</h3>
                    <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                      {ex.sets} serie · {ex.targetReps} rip · {ex.restSeconds}s rec ·
                      base {formatWeight(ex.defaultWeight)} kg (±{ex.weightStep} kg)
                    </p>
                    {ex.notes ? (
                      <p className="mt-1.5 flex items-start gap-1.5 text-xs text-text-muted">
                        <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                        <span>{ex.notes}</span>
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() =>
                        onReorderExercise(selectedPlan.id, index, -1)
                      }
                      aria-label="Sposta esercizio su"
                      className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-secondary disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === selectedPlan.exercises.length - 1}
                      onClick={() =>
                        onReorderExercise(selectedPlan.id, index, 1)
                      }
                      aria-label="Sposta esercizio giù"
                      className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-secondary disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExerciseModal({
                          planId: selectedPlan.id,
                          exercise: ex,
                        })
                      }
                      className="flex min-h-9 items-center gap-1 rounded-[var(--theme-radius-sm)] bg-interactive px-3 text-xs font-semibold text-text-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Modifica
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          kind: 'exercise',
                          planId: selectedPlan.id,
                          exercise: ex,
                        })
                      }
                      aria-label={`Elimina ${ex.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-muted hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            setExerciseModal({ planId: selectedPlan.id, exercise: null })
          }
          className="flex min-h-13 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-lg)] bg-accent px-4 py-3 text-sm font-bold text-text-on-accent active:scale-[0.99]"
        >
          <Plus className="h-5 w-5" />
          Aggiungi esercizio
        </button>

        {exerciseModal ? (
          <ExerciseFormSheet
            initialExercise={exerciseModal.exercise}
            onClose={() => setExerciseModal(null)}
            onSave={(draft) => {
              if (exerciseModal.exercise) {
                onUpdateExercise(
                  exerciseModal.planId,
                  exerciseModal.exercise.id,
                  draft,
                )
              } else {
                onAddExercise(exerciseModal.planId, draft)
              }
              setExerciseModal(null)
            }}
          />
        ) : null}

        {planForm ? (
          <PlanNameDialog
            mode={planForm.mode}
            name={planForm.name}
            subtitle={planForm.subtitle}
            onChangeName={(val) => setPlanForm({ ...planForm, name: val })}
            onChangeSubtitle={(val) =>
              setPlanForm({ ...planForm, subtitle: val })
            }
            onSubmit={handleSavePlanForm}
            onClose={() => setPlanForm(null)}
          />
        ) : null}

        <ConfirmDialog
          open={deleteTarget?.kind === 'exercise'}
          title="Eliminare l'esercizio?"
          description={
            deleteTarget?.kind === 'exercise'
              ? `"${deleteTarget.exercise.name}" verrà rimosso dalla scheda. Lo storico delle sessioni passate resterà intatto.`
              : ''
          }
          confirmLabel="Elimina"
          variant="danger"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (deleteTarget?.kind === 'exercise') {
              onDeleteExercise(deleteTarget.planId, deleteTarget.exercise.id)
            }
            setDeleteTarget(null)
          }}
        />
      </div>
    )
  }

  // --- List View: All Workout Plans ---
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-text-secondary">
          Tocca una scheda per gestire esercizi e note.
        </p>
        <button
          type="button"
          onClick={() =>
            setPlanForm({ mode: 'create', name: '', subtitle: '' })
          }
          className="flex min-h-10 items-center gap-1.5 rounded-[var(--theme-radius-md)] bg-accent px-3.5 text-xs font-bold text-text-on-accent active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Nuova scheda
        </button>
      </div>

      <div className="space-y-2.5">
        {plans.map((plan, index) => (
          <div
            key={plan.id}
            className="rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-3.5"
          >
            <button
              type="button"
              onClick={() => setSelectedPlanId(plan.id)}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-text-primary">
                  {plan.name}
                </h3>
                <p className="mt-0.5 truncate text-xs text-text-secondary">
                  {plan.subtitle ? `${plan.subtitle} · ` : ''}
                  {plan.exercises.length} esercizi
                </p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-text-muted" />
            </button>

            <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => onReorderPlan(index, -1)}
                  aria-label={`Sposta ${plan.name} su`}
                  className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-secondary disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={index === plans.length - 1}
                  onClick={() => onReorderPlan(index, 1)}
                  aria-label={`Sposta ${plan.name} giù`}
                  className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-secondary disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPlanForm({
                      mode: 'edit',
                      planId: plan.id,
                      name: plan.name,
                      subtitle: plan.subtitle ?? '',
                    })
                  }
                  className="flex min-h-9 items-center gap-1 rounded-[var(--theme-radius-sm)] bg-interactive px-3 text-xs font-semibold text-text-primary"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Nome
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: 'plan', plan })}
                  aria-label={`Elimina scheda ${plan.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-muted hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {planForm ? (
        <PlanNameDialog
          mode={planForm.mode}
          name={planForm.name}
          subtitle={planForm.subtitle}
          onChangeName={(val) => setPlanForm({ ...planForm, name: val })}
          onChangeSubtitle={(val) =>
            setPlanForm({ ...planForm, subtitle: val })
          }
          onSubmit={handleSavePlanForm}
          onClose={() => setPlanForm(null)}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget?.kind === 'plan'}
        title="Eliminare la scheda?"
        description={
          deleteTarget?.kind === 'plan'
            ? `La scheda "${deleteTarget.plan.name}" verrà eliminata. Lo storico delle sessioni passate verrà conservato.`
            : ''
        }
        confirmLabel="Elimina scheda"
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget?.kind === 'plan') {
            onDeletePlan(deleteTarget.plan.id)
          }
          setDeleteTarget(null)
        }}
      />
    </div>
  )
}

interface PlanNameDialogProps {
  mode: 'create' | 'edit'
  name: string
  subtitle: string
  onChangeName: (value: string) => void
  onChangeSubtitle: (value: string) => void
  onSubmit: (e: FormEvent) => void
  onClose: () => void
}

function PlanNameDialog({
  mode,
  name,
  subtitle,
  onChangeName,
  onChangeSubtitle,
  onSubmit,
  onClose,
}: PlanNameDialogProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-overlay p-4 backdrop-blur-xs sm:items-center"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md space-y-4 rounded-[var(--theme-radius-xl)] border border-border-default bg-surface p-5 shadow-[var(--theme-shadow-floating)] safe-bottom"
      >
        <h3 className="text-lg font-bold text-text-primary">
          {mode === 'create' ? 'Nuova scheda' : 'Modifica scheda'}
        </h3>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Nome scheda
          </label>
          <input
            type="text"
            autoFocus
            required
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="Es. Schiena & Bicipiti"
            className="min-h-11 w-full rounded-[var(--theme-radius-md)] border border-border-default bg-elevated px-3.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Descrizione breve (opzionale)
          </label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => onChangeSubtitle(e.target.value)}
            placeholder="Es. Tirata & Richiamo"
            className="min-h-11 w-full rounded-[var(--theme-radius-md)] border border-border-default bg-elevated px-3.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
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
            Salva
          </button>
        </div>
      </form>
    </div>
  )
}
