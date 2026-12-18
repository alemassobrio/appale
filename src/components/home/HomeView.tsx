import { useState } from 'react'
import {
  Calendar,
  ChevronRight,
  Clock,
  Download,
  Dumbbell,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import type {
  ActiveWorkout,
  PlanImportNotice,
  WorkoutPlan,
  WorkoutSession,
} from '../../types/workout'
import { formatDurationMinutes, formatRelativeDate, formatShortDate } from '../../utils/date'
import { getWorkoutProgress } from '../../utils/workoutHelpers'
import { triggerFeedbackHaptic } from '../../utils/audio'
import { ConfirmDialog } from '../ui/ConfirmDialog'

interface HomeViewProps {
  plans: WorkoutPlan[]
  history: WorkoutSession[]
  planImportNotices: PlanImportNotice[]
  activeWorkout: ActiveWorkout | null
  hapticsEnabled: boolean
  getPlanLastSessionDate: (planId: string) => number | null
  onStartPlan: (planId: string) => void
  onResumeWorkout: () => void
  onDiscardWorkout: () => void
  onOpenImportedPlans: (planIds: string[]) => void
  onDeleteSession: (sessionId: string) => void
  onOpenManage: () => void
}

export function HomeView({
  plans,
  history,
  planImportNotices,
  activeWorkout,
  hapticsEnabled,
  getPlanLastSessionDate,
  onStartPlan,
  onResumeWorkout,
  onDiscardWorkout,
  onOpenImportedPlans,
  onDeleteSession,
  onOpenManage,
}: HomeViewProps) {
  const [pendingStartPlan, setPendingStartPlan] = useState<WorkoutPlan | null>(null)
  const [pendingDeleteSessionId, setPendingDeleteSessionId] = useState<string | null>(null)
  const [confirmDiscardWorkout, setConfirmDiscardWorkout] = useState(false)
  const [discardArmedSessionId, setDiscardArmedSessionId] = useState<string | null>(null)

  const activeProgress = activeWorkout ? getWorkoutProgress(activeWorkout) : null
  const recentHistory = [
    ...history.slice(0, 6).map((session) => ({
      type: 'workout' as const,
      id: session.id,
      timestamp: session.completedAt,
      session,
    })),
    ...planImportNotices.slice(0, 6).map((notice) => ({
      type: 'plan-import' as const,
      id: notice.id,
      timestamp: notice.importedAt,
      notice,
    })),
  ]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 6)

  const handlePlanTap = (plan: WorkoutPlan) => {
    if (activeWorkout) {
      if (activeWorkout.planId === plan.id) {
        onResumeWorkout()
        return
      }
      setPendingStartPlan(plan)
      return
    }
    onStartPlan(plan.id)
  }

  return (
    <div className="space-y-6">
      {/* Active Workout Resume Banner */}
      {activeWorkout && activeProgress ? (
        <section
          aria-label="Allenamento in corso"
          className="rounded-[var(--theme-radius-lg)] border border-accent-border bg-accent-soft p-4 shadow-[var(--theme-shadow-card)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Allenamento in corso
                </span>
              </div>
              <h2 className="mt-1 truncate text-lg font-bold text-text-primary">
                {activeWorkout.planName}
              </h2>
              <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                {activeProgress.completedSets} / {activeProgress.totalSets} completati
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (discardArmedSessionId !== activeWorkout.sessionId) {
                    setDiscardArmedSessionId(activeWorkout.sessionId)
                    if (hapticsEnabled) triggerFeedbackHaptic('danger')
                    return
                  }
                  setConfirmDiscardWorkout(true)
                }}
                aria-label="Annulla allenamento"
                title="Annulla allenamento"
                data-feedback={
                  discardArmedSessionId === activeWorkout.sessionId
                    ? 'danger'
                    : 'none'
                }
                className={`flex h-10 w-10 items-center justify-center rounded-[var(--theme-radius-md)] border border-danger/30 bg-danger-soft text-danger shadow-sm hover:bg-danger/20 active:scale-95 ${
                  discardArmedSessionId === activeWorkout.sessionId
                    ? 'discard-workout-shake'
                    : ''
                }`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onResumeWorkout}
                className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-[var(--theme-radius-md)] bg-accent px-4 py-2.5 text-sm font-bold text-text-on-accent shadow-sm active:scale-95"
              >
                <RotateCcw className="h-4 w-4" />
                Riprendi
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Quick Plan Selector */}
      <section aria-label="Schede di allenamento" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
            Le tue schede
          </h2>
          <button
            type="button"
            onClick={onOpenManage}
            className="text-xs font-medium text-accent hover:underline"
          >
            Modifica schede
          </button>
        </div>

        {plans.length === 0 ? (
          <div className="rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-6 text-center">
            <p className="text-sm text-text-secondary">
              Nessuna scheda configurata.
            </p>
            <button
              type="button"
              onClick={onOpenManage}
              className="mt-3 min-h-11 rounded-[var(--theme-radius-md)] bg-accent px-4 py-2 text-sm font-semibold text-text-on-accent"
            >
              Crea la prima scheda
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {plans.map((plan) => {
              const lastDate = getPlanLastSessionDate(plan.id)
              const totalSets = plan.exercises.reduce((acc, ex) => {
                // I piani a tempo contengono sempre round per serie: la serie
                // visualizzata è `sets / round per serie`, anche in "ciclo unico"
                // (una sola serie).
                if (ex.mode === 'timed') {
                  const roundsPerSet = Math.max(1, Math.round(ex.repeatCount ?? 1))
                  return acc + Math.max(1, Math.ceil(ex.sets / roundsPerSet))
                }
                return ex.mode === 'timed' ? 0 : ex.sets
              }, 0)
              const totalRounds = plan.exercises.reduce(
                (acc, ex) =>
                  acc + (ex.mode === 'timed' ? ex.repeatCount ?? ex.sets : 0),
                0,
              )
              const workloadSummary =
                [
                  totalSets > 0 ? `${totalSets} serie` : null,
                  totalRounds > 0 ? `${totalRounds} round` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || '0 serie'
              const isCurrentActive = activeWorkout?.planId === plan.id

              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => handlePlanTap(plan)}
                  disabled={plan.exercises.length === 0}
                  className="group flex w-full items-center justify-between gap-4 rounded-[var(--theme-radius-lg)] border border-border-default bg-surface p-4 text-left shadow-[var(--theme-shadow-card)] transition-colors hover:border-border-strong hover:bg-elevated active:scale-[0.99] disabled:opacity-50"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-lg font-bold text-text-primary">
                        {plan.name}
                      </h3>
                      {isCurrentActive ? (
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                          Attiva
                        </span>
                      ) : null}
                    </div>

                    {plan.subtitle ? (
                      <p className="truncate text-xs text-text-secondary">
                        {plan.subtitle}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Dumbbell className="h-3.5 w-3.5" />
                        {plan.exercises.length} esercizi · {workloadSummary}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          lastDate ? 'text-text-secondary' : 'text-text-muted'
                        }`}
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        Ultimo: {formatRelativeDate(lastDate)}
                      </span>
                    </div>
                  </div>

                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-text-on-accent transition-transform group-active:scale-95">
                    {isCurrentActive ? (
                      <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
                    ) : (
                      <Play className="h-5 w-5 translate-x-0.5" fill="currentColor" />
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* Recent Workout Sessions */}
      {recentHistory.length > 0 ? (
        <section aria-label="Storico recente" className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
            Storico recente
          </h2>

          <div className="divide-y divide-border-subtle overflow-hidden rounded-[var(--theme-radius-lg)] border border-border-default bg-surface">
            {recentHistory.map((entry) => {
              if (entry.type === 'plan-import') {
                const noticeContent = (
                  <>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                      <Download className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-text-primary">
                        Importate {entry.notice.importedCount}{' '}
                        {entry.notice.importedCount === 1 ? 'scheda' : 'schede'}
                      </p>
                      <p className="text-xs text-text-muted">
                        {formatShortDate(entry.notice.importedAt)}
                      </p>
                    </div>
                    {entry.notice.planIds?.length ? (
                      <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-text-muted" />
                    ) : null}
                  </>
                )

                if (entry.notice.planIds?.length) {
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() =>
                        onOpenImportedPlans(entry.notice.planIds ?? [])
                      }
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-elevated active:bg-interactive"
                    >
                      {noticeContent}
                    </button>
                  )
                }

                return (
                  <div key={entry.id} className="flex items-center gap-3 px-4 py-3">
                    {noticeContent}
                  </div>
                )
              }

              const { session } = entry
              const completedSets = session.exercises.reduce(
                (acc, ex) => acc + (ex.mode === 'timed' ? 0 : ex.sets.length),
                0,
              )
              const completedRounds = session.exercises.reduce(
                (acc, ex) => acc + (ex.mode === 'timed' ? ex.sets.length : 0),
                0,
              )
              const totalVolume = Math.round(
                session.exercises.reduce(
                  (acc, ex) =>
                    acc +
                    (ex.mode === 'timed'
                      ? 0
                      : ex.sets.reduce((sAcc, s) => sAcc + s.weight * s.reps, 0)),
                  0,
                ),
              )

              return (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-text-primary">
                        {session.planName}
                      </span>
                      <span className="text-xs text-text-muted">
                        · {formatShortDate(session.completedAt)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-3 text-xs text-text-secondary tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-text-muted" />
                        {formatDurationMinutes(session.startedAt, session.completedAt)}
                      </span>
                      {completedSets > 0 ? <span>{completedSets} serie</span> : null}
                      {completedRounds > 0 ? <span>{completedRounds} round</span> : null}
                      <span>{totalVolume.toLocaleString('it-IT')} kg</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPendingDeleteSessionId(session.id)}
                    aria-label={`Elimina sessione ${session.planName}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      {/* Confirm Overwrite Active Workout */}
      <ConfirmDialog
        open={confirmDiscardWorkout}
        title="Sei sicuro di voler annullare l'allenamento?"
        description="L'allenamento in corso e le serie non salvate verranno perse."
        confirmLabel="Annulla allenamento"
        variant="danger"
        placement="center"
        onCancel={() => {
          setConfirmDiscardWorkout(false)
          setDiscardArmedSessionId(null)
        }}
        onConfirm={() => {
          onDiscardWorkout()
          setConfirmDiscardWorkout(false)
          setDiscardArmedSessionId(null)
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingStartPlan)}
        title="Sostituire l'allenamento attivo?"
        description={`Hai già "${activeWorkout?.planName ?? ''}" in corso. Avviando "${pendingStartPlan?.name ?? ''}" perderai le serie non ancora salvate.`}
        confirmLabel="Inizia nuova scheda"
        variant="danger"
        onCancel={() => setPendingStartPlan(null)}
        onConfirm={() => {
          if (pendingStartPlan) {
            onStartPlan(pendingStartPlan.id)
          }
          setPendingStartPlan(null)
        }}
      />

      {/* Confirm Delete History Session */}
      <ConfirmDialog
        open={Boolean(pendingDeleteSessionId)}
        title="Eliminare questa sessione?"
        description="La sessione verrà rimossa dallo storico locale."
        confirmLabel="Elimina"
        variant="danger"
        onCancel={() => setPendingDeleteSessionId(null)}
        onConfirm={() => {
          if (pendingDeleteSessionId) {
            onDeleteSession(pendingDeleteSessionId)
          }
          setPendingDeleteSessionId(null)
        }}
      />
    </div>
  )
}
