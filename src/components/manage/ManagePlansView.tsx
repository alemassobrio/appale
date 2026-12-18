import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronRight,
  Copy,
  Download,
  Layers,
  Pencil,
  Plus,
  Square,
  SquareCheckBig,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react'
import type {
  ExerciseDraft,
  SavedExerciseSuggestion,
} from '../../hooks/useWorkoutStore'
import { usePopupTransition } from '../../hooks/usePopupTransition'
import type { Exercise, WorkoutPlan } from '../../types/workout'
import { formatWeight } from '../../utils/workoutHelpers'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { ExerciseFormSheet } from './ExerciseFormSheet'

interface ManagePlansViewProps {
  plans: WorkoutPlan[]
  savedExerciseSuggestions: SavedExerciseSuggestion[]
  selectionMode: boolean
  selectedPlanIds: string[]
  highlightPlanIds: string[]
  onClearPlanHighlights: () => void
  onSelectionModeChange: (enabled: boolean) => void
  onTogglePlanSelection: (planId: string) => void
  onImportSharedPlans: (jsonText: string) => WorkoutPlan[]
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
  onDuplicateExercise: (planId: string, exerciseId: string) => void
  onReorderExercise: (
    planId: string,
    index: number,
    direction: -1 | 1,
  ) => void
  /** Crea un superset: almeno due esercizi, ordine di esecuzione = ordine in lista. */
  onCreateSuperset: (planId: string, exerciseIds: string[]) => void
  /** Scioglie un superset lasciando gli esercizi nella lista. */
  onUngroupSuperset: (planId: string, supersetId: string) => void
}

export function ManagePlansView({
  plans,
  savedExerciseSuggestions,
  selectionMode,
  selectedPlanIds,
  highlightPlanIds,
  onClearPlanHighlights,
  onSelectionModeChange,
  onTogglePlanSelection,
  onImportSharedPlans,
  onAddPlan,
  onUpdatePlan,
  onDeletePlan,
  onReorderPlan,
  onAddExercise,
  onUpdateExercise,
  onDeleteExercise,
  onDuplicateExercise,
  onReorderExercise,
  onCreateSuperset,
  onUngroupSuperset,
}: ManagePlansViewProps) {
  const importInputRef = useRef<HTMLInputElement | null>(null)
  const importHighlightTimerRef = useRef<number | null>(null)
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
  const [recentlyImportedPlanIds, setRecentlyImportedPlanIds] = useState<
    string[]
  >([])
  const [importError, setImportError] = useState<string | null>(null)
  const [importStatus, setImportStatus] = useState<string | null>(null)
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
  // Selezione multipla degli esercizi per creare un superset: l'ordine di
  // selezione è l'ordine di esecuzione del gruppo.
  const [supersetSelectionMode, setSupersetSelectionMode] = useState(false)
  const [supersetSelectedIds, setSupersetSelectedIds] = useState<string[]>([])

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? null

  useEffect(
    () => () => {
      if (importHighlightTimerRef.current !== null) {
        window.clearTimeout(importHighlightTimerRef.current)
      }
    },
    [],
  )

  useEffect(() => {
    if (highlightPlanIds.length === 0) return

    const firstPlanId = highlightPlanIds[0]
    const frameId = window.requestAnimationFrame(() => {
      document
        .getElementById(`manage-plan-${firstPlanId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
    const timeoutId = window.setTimeout(onClearPlanHighlights, 1800)

    return () => {
      window.cancelAnimationFrame(frameId)
      window.clearTimeout(timeoutId)
    }
  }, [highlightPlanIds, onClearPlanHighlights])

  const handleSharedPlansFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    try {
      const importedPlans = onImportSharedPlans(await file.text())
      setRecentlyImportedPlanIds(importedPlans.map((plan) => plan.id))
      if (importHighlightTimerRef.current !== null) {
        window.clearTimeout(importHighlightTimerRef.current)
      }
      importHighlightTimerRef.current = window.setTimeout(() => {
        setRecentlyImportedPlanIds([])
        importHighlightTimerRef.current = null
      }, 1800)
      setImportError(null)
      setImportStatus(
        importedPlans.length === 1
          ? 'È stata aggiunta 1 scheda condivisa.'
          : `Sono state aggiunte ${importedPlans.length} schede condivise.`,
      )
      setPlanForm(null)
    } catch (error) {
      setImportError(
        error instanceof Error
          ? error.message
          : 'Impossibile importare le schede dal file selezionato.',
      )
      setImportStatus(null)
    }
  }

  const handleSavePlanForm = () => {
    if (!planForm || !planForm.name.trim()) return

    if (planForm.mode === 'create') {
      const created = onAddPlan(planForm.name, planForm.subtitle)
      setSelectedPlanId(created.id)
      setImportStatus(null)
    } else if (planForm.planId) {
      onUpdatePlan(planForm.planId, planForm.name, planForm.subtitle)
    }
    setPlanForm(null)
  }

  const handleOpenPlan = (planId: string) => {
    if (selectionMode) {
      onTogglePlanSelection(planId)
      return
    }
    setSelectedPlanId(planId)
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
          {selectedPlan.exercises.length >= 2 && !supersetSelectionMode ? (
            <button
              type="button"
              onClick={() => {
                setSupersetSelectionMode(true)
                setSupersetSelectedIds([])
              }}
              className="mt-2.5 flex min-h-9 items-center gap-1.5 rounded-[var(--theme-radius-sm)] bg-interactive px-3 text-xs font-semibold text-text-primary active:scale-95"
            >
              <Layers className="h-3.5 w-3.5" />
              Crea superset
            </button>
          ) : null}
          {supersetSelectionMode ? (
            <div className="mt-2.5 space-y-2 rounded-[var(--theme-radius-md)] border border-accent-border bg-accent-soft/40 p-3">
              <p className="text-xs font-semibold text-accent">
                Tocca gli esercizi in ordine: il primo che tocchi sarà il primo
                da eseguire.
              </p>
              {supersetSelectedIds.length > 0 ? (
                <p className="text-xs text-text-secondary">
                  Selezionati:{' '}
                  {supersetSelectedIds
                    .map(
                      (id) =>
                        selectedPlan.exercises.find((ex) => ex.id === id)?.name,
                    )
                    .filter(Boolean)
                    .join(' → ')}
                </p>
              ) : null}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={supersetSelectedIds.length < 2}
                  onClick={() => {
                    onCreateSuperset(selectedPlan.id, supersetSelectedIds)
                    setSupersetSelectionMode(false)
                    setSupersetSelectedIds([])
                  }}
                  className="flex min-h-9 items-center gap-1.5 rounded-[var(--theme-radius-sm)] bg-accent px-3 text-xs font-bold text-text-on-accent disabled:opacity-40"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Crea superset
                  {supersetSelectedIds.length >= 2
                    ? ` (${supersetSelectedIds.length})`
                    : ''}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSupersetSelectionMode(false)
                    setSupersetSelectedIds([])
                  }}
                  className="flex min-h-9 items-center rounded-[var(--theme-radius-sm)] bg-interactive px-3 text-xs font-semibold text-text-secondary"
                >
                  Annulla
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-2.5">
          {selectedPlan.exercises.length === 0 ? (
            <div className="rounded-[var(--theme-radius-lg)] border border-dashed border-border-default bg-surface/50 p-6 text-center text-sm text-text-secondary">
              Nessun esercizio in questa scheda. Aggiungine uno qui sotto.
            </div>
          ) : (
            selectedPlan.exercises.map((ex, index) => {
              const supersetMembers = ex.supersetId
                ? selectedPlan.exercises.filter(
                    (candidate) => candidate.supersetId === ex.supersetId,
                  )
                : []
              const isFirstOfSuperset =
                ex.supersetId !== undefined &&
                supersetMembers[0]?.id === ex.id
              const supersetPosition = ex.supersetId
                ? supersetMembers.findIndex((m) => m.id === ex.id) + 1
                : 0
              return (
              <div
                key={ex.id}
                className={`relative rounded-[var(--theme-radius-lg)] border bg-surface p-3.5 ${
                  supersetSelectionMode
                    ? supersetSelectedIds.includes(ex.id)
                      ? 'border-accent ring-1 ring-accent'
                      : 'border-border-default opacity-80'
                    : ex.supersetId
                      ? 'border-accent-border'
                      : 'border-border-default'
                }`}
              >
                {supersetSelectionMode ? (
                  <button
                    type="button"
                    aria-pressed={supersetSelectedIds.includes(ex.id)}
                    aria-label={`Seleziona ${ex.name} per il superset`}
                    onClick={() =>
                      setSupersetSelectedIds((prev) =>
                        prev.includes(ex.id)
                          ? prev.filter((id) => id !== ex.id)
                          : [...prev, ex.id],
                      )
                    }
                    className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-interactive text-text-muted"
                  >
                    {supersetSelectedIds.includes(ex.id) ? (
                      <span className="text-xs font-bold text-accent">
                        {supersetSelectedIds.indexOf(ex.id) + 1}
                      </span>
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                  </button>
                ) : null}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {ex.supersetId ? (
                      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent">
                        <Layers className="h-3.5 w-3.5" />
                        Superset · {supersetPosition}/{supersetMembers.length}
                        {isFirstOfSuperset ? (
                          <button
                            type="button"
                            onClick={() =>
                              onUngroupSuperset(
                                selectedPlan.id,
                                ex.supersetId as string,
                              )
                            }
                            className="ml-1 flex items-center gap-0.5 rounded-full bg-interactive px-1.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-text-secondary"
                          >
                            <X className="h-3 w-3" />
                            Sciogli
                          </button>
                        ) : null}
                      </p>
                    ) : null}
                    <h3 className="font-semibold text-text-primary">{ex.name}</h3>
                    <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                      {ex.mode === 'timed' ? (
                        <>
                          {ex.timedStructure === 'sets' ? (
                            <>
                              {ex.sets} serie × {ex.repeatCount ?? ex.sets} round da{' '}
                              {ex.timerSeconds ?? 30}s
                            </>
                          ) : (
                            <>
                              {ex.repeatCount ?? ex.sets} round · {ex.timerSeconds ?? 30}s
                              lavoro
                            </>
                          )}
                          {' · '}
                          {ex.changeSeconds
                            ? `${ex.changeSeconds}s ${
                                ex.transitionLabel === 'rest'
                                  ? 'recupero'
                                  : 'cambio lato'
                              } tra i round`
                            : 'senza transizione'}
                          {ex.timedStructure === 'sets' &&
                          Math.max(1, ex.sets) > 1 &&
                          ex.restSeconds > 0 ? (
                            <>
                              {' · '}
                              {ex.restSeconds}s recupero tra le serie
                            </>
                          ) : null}
                        </>
                      ) : (
                        <>
                          {ex.sets} serie · {ex.targetReps} rip · {ex.restSeconds}s
                          rec · base {formatWeight(ex.defaultWeight)} kg (±
                          {ex.weightStep} kg)
                        </>
                      )}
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
                    <button
                      type="button"
                      onClick={() =>
                        onDuplicateExercise(selectedPlan.id, ex.id)
                      }
                      aria-label={`Duplica ${ex.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-[var(--theme-radius-sm)] bg-interactive text-text-muted hover:text-text-primary"
                    >
                      <Copy className="h-4 w-4" />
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
              )
            })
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
            userExercises={savedExerciseSuggestions.filter(
              ({ planId }) => planId !== exerciseModal.planId,
            )}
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
            onImportClick={
              planForm.mode === 'create'
                ? () => {
                    setImportError(null)
                    importInputRef.current?.click()
                  }
                : undefined
            }
            importError={planForm.mode === 'create' ? importError : null}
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
      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleSharedPlansFile}
        className="hidden"
      />

      {importStatus ? (
        <p
          role="status"
          className="rounded-[var(--theme-radius-md)] border border-accent-border bg-accent-soft px-3 py-2 text-xs font-medium text-accent"
        >
          {importStatus}
        </p>
      ) : null}

      <div className="flex items-center justify-between">
        <p className="text-xs text-text-secondary">
          {selectionMode
            ? 'Seleziona le schede da condividere.'
            : 'Tocca una scheda per gestire esercizi e note.'}
        </p>
        <button
          type="button"
          onClick={() => {
            onSelectionModeChange(false)
            setImportError(null)
            setImportStatus(null)
            setPlanForm({ mode: 'create', name: '', subtitle: '' })
          }}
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
            id={`manage-plan-${plan.id}`}
            className={`relative isolate overflow-hidden rounded-[var(--theme-radius-lg)] border bg-surface p-3.5 ${
              selectedPlanIds.includes(plan.id)
                ? 'border-accent-border'
                : 'border-border-default'
            } ${
              recentlyImportedPlanIds.includes(plan.id) ||
              highlightPlanIds.includes(plan.id)
                ? 'imported-plan-highlight'
                : ''
            }`}
          >
            {recentlyImportedPlanIds.includes(plan.id) ||
            highlightPlanIds.includes(plan.id) ? (
              <span className="imported-plan-glow" aria-hidden="true" />
            ) : null}
            <button
              type="button"
              onClick={() => handleOpenPlan(plan.id)}
              aria-pressed={selectionMode ? selectedPlanIds.includes(plan.id) : undefined}
              className="relative z-10 flex w-full items-center justify-between gap-3 text-left"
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
              {selectionMode ? (
                selectedPlanIds.includes(plan.id) ? (
                  <SquareCheckBig className="h-5 w-5 shrink-0 text-accent" />
                ) : (
                  <Square className="h-5 w-5 shrink-0 text-text-muted" />
                )
              ) : (
                <ChevronRight className="h-5 w-5 shrink-0 text-text-muted" />
              )}
            </button>

            <div className="relative z-10 mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5">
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
          onImportClick={
            planForm.mode === 'create'
              ? () => {
                  setImportError(null)
                  importInputRef.current?.click()
                }
              : undefined
          }
          importError={planForm.mode === 'create' ? importError : null}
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
  importError?: string | null
  onImportClick?: () => void
  onChangeName: (value: string) => void
  onChangeSubtitle: (value: string) => void
  onSubmit: () => void
  onClose: () => void
}

function PlanNameDialog({
  mode,
  name,
  subtitle,
  importError,
  onImportClick,
  onChangeName,
  onChangeSubtitle,
  onSubmit,
  onClose,
}: PlanNameDialogProps) {
  const { isClosing, close } = usePopupTransition(onClose)

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-overlay p-4 backdrop-blur-xs sm:items-center ${
        isClosing ? 'popup-backdrop-exit' : 'popup-backdrop-enter'
      }`}
      role="dialog"
      aria-modal="true"
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          close(onSubmit)
        }}
        className={`w-full max-w-md space-y-4 rounded-[var(--theme-radius-xl)] border border-border-default bg-surface p-5 shadow-[var(--theme-shadow-floating)] safe-bottom-card ${
          isClosing ? 'popup-panel-exit' : 'popup-panel-enter'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-text-primary">
            {mode === 'create' ? 'Nuova scheda' : 'Modifica scheda'}
          </h3>
          {onImportClick ? (
            <button
              type="button"
              onClick={onImportClick}
              aria-label="Importa schede da file"
              title="Importa schede da file"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-default bg-interactive text-text-secondary transition-colors hover:text-text-primary active:scale-95"
            >
              <Download className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {importError ? (
          <p
            role="alert"
            className="rounded-[var(--theme-radius-sm)] bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
          >
            {importError}
          </p>
        ) : null}

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Nome scheda
          </label>
          <input
            type="text"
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
            onClick={() => close()}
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
    </div>,
    document.body,
  )
}
