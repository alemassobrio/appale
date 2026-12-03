import { useCallback, useState } from 'react'
import {
  CheckCircle2,
  Share2,
  SquareCheckBig,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { BackupView } from './components/backup/BackupView'
import { HomeView } from './components/home/HomeView'
import { MobileShell } from './components/layout/MobileShell'
import { ManagePlansView } from './components/manage/ManagePlansView'
import { ConfirmDialog } from './components/ui/ConfirmDialog'
import { SiteShareDialog } from './components/ui/SiteShareDialog'
import { RestTimerBar } from './components/workout/RestTimerBar'
import { WorkoutView } from './components/workout/WorkoutView'
import { useRestTimer } from './hooks/useRestTimer'
import { useTapFeedback } from './hooks/useTapFeedback'
import { useWakeLock } from './hooks/useWakeLock'
import { useWorkoutStore } from './hooks/useWorkoutStore'
import type { AppTab } from './types/workout'
import { unlockAudio } from './utils/audio'
import { createPlanSharePayload } from './utils/storage'

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('home')
  const [savedToast, setSavedToast] = useState<string | null>(null)
  const [homeEntryKey, setHomeEntryKey] = useState(0)
  const [manageEntryDirection, setManageEntryDirection] = useState<
    'up' | 'down'
  >('up')
  const [planSelectionMode, setPlanSelectionMode] = useState(false)
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([])
  const [highlightPlanIds, setHighlightPlanIds] = useState<string[]>([])
  const [confirmDeleteSelectedPlans, setConfirmDeleteSelectedPlans] =
    useState(false)
  const [siteShareOpen, setSiteShareOpen] = useState(false)

  const store = useWorkoutStore()
  const restTimer = useRestTimer()
  const wakeLock = useWakeLock()
  const feedback = useTapFeedback()

  const handleStartPlan = (planId: string) => {
    unlockAudio()
    const started = store.startWorkout(planId)
    if (started) {
      restTimer.stop()
      setActiveTab('workout')
    }
  }

  const handleSelectTab = (tab: AppTab) => {
    if (tab === 'home' && activeTab !== 'home') {
      setHomeEntryKey((key) => key + 1)
    }
    if (tab === 'manage') {
      setManageEntryDirection(activeTab === 'backup' ? 'down' : 'up')
    }
    if (tab !== 'manage') {
      setPlanSelectionMode(false)
      setSelectedPlanIds([])
    }
    setActiveTab(tab)
  }

  const handleTogglePlanSelection = (planId: string) => {
    setSelectedPlanIds((current) =>
      current.includes(planId)
        ? current.filter((id) => id !== planId)
        : [...current, planId],
    )
  }

  const handleOpenImportedPlans = (planIds: string[]) => {
    const existingPlanIds = store.plans
      .filter((plan) => planIds.includes(plan.id))
      .map((plan) => plan.id)

    setHighlightPlanIds(existingPlanIds)
    handleSelectTab('manage')
  }

  const clearPlanHighlights = useCallback(() => {
    setHighlightPlanIds([])
  }, [])

  const selectedPlans = store.plans.filter((plan) =>
    selectedPlanIds.includes(plan.id),
  )

  const handleShareSelectedPlans = () => {
    if (selectedPlans.length === 0) return

    try {
      const payload = createPlanSharePayload(selectedPlans)
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `appale-schede-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      const message =
        selectedPlans.length === 1
          ? 'Scheda esportata per la condivisione.'
          : `${selectedPlans.length} schede esportate per la condivisione.`
      setSavedToast(message)
      window.setTimeout(() => {
        setSavedToast((current) => (current === message ? null : current))
      }, 3500)
      setPlanSelectionMode(false)
      setSelectedPlanIds([])
    } catch (error) {
      setSavedToast(
        error instanceof Error
          ? `Esportazione non riuscita: ${error.message}`
          : 'Esportazione delle schede non riuscita.',
      )
    }
  }

  const siteUrl = `${window.location.origin}${window.location.pathname}`

  const handleCompleteNextSet = (
    exerciseIndex: number,
  ): { isExerciseNowCompleted: boolean } | null => {
    unlockAudio()
    const workoutBefore = store.activeWorkout
    const result = store.completeNextSet(exerciseIndex)
    if (!result || !workoutBefore) return null

    let nextExerciseName: string | null = null
    if (result.isExerciseNowCompleted) {
      for (let i = exerciseIndex + 1; i < workoutBefore.exercises.length; i++) {
        if (workoutBefore.exercises[i].sets.some((s) => !s.completed)) {
          nextExerciseName = workoutBefore.exercises[i].exerciseName
          break
        }
      }
      if (!nextExerciseName) {
        for (let i = 0; i < exerciseIndex; i++) {
          if (workoutBefore.exercises[i].sets.some((s) => !s.completed)) {
            nextExerciseName = workoutBefore.exercises[i].exerciseName
            break
          }
        }
      }
    }

    const allWorkoutCompleted =
      result.isExerciseNowCompleted && nextExerciseName === null

    if (allWorkoutCompleted) {
      restTimer.stop()
    } else if (result.isExerciseNowCompleted && nextExerciseName) {
      restTimer.start(result.restSeconds, `Prossimo: ${nextExerciseName}`)
    } else {
      restTimer.start(
        result.restSeconds,
        `${result.exerciseName} · Serie ${result.completedSetNumber + 1}/${result.totalSets}`,
      )
    }

    return { isExerciseNowCompleted: result.isExerciseNowCompleted }
  }

  const handleFinishWorkout = () => {
    const saved = store.finishWorkout()
    restTimer.stop()
    handleSelectTab('home')

    if (saved) {
      setSavedToast(`Allenamento "${saved.planName}" salvato!`)
      window.setTimeout(() => {
        setSavedToast((current) =>
          current === `Allenamento "${saved.planName}" salvato!` ? null : current,
        )
      }, 3500)
    }
  }

  const handleDiscardWorkout = () => {
    store.discardWorkout()
    restTimer.stop()
    handleSelectTab('home')
  }

  const getHeaderMeta = (): { title: string; subtitle?: string } => {
    switch (activeTab) {
      case 'home':
        return {
          title: 'APPALE',
          subtitle: 'Schede & Allenamento',
        }
      case 'workout':
        return {
          title: store.activeWorkout
            ? store.activeWorkout.planName
            : 'Allenamento',
          subtitle: store.activeWorkout
            ? 'Sessione attiva'
            : 'Pronto per iniziare',
        }
      case 'manage':
        return {
          title: 'Gestione Schede',
          subtitle: 'Esercizi, serie, recuperi e note',
        }
      case 'backup':
        return {
          title: 'Impostazioni',
          subtitle: 'Backup, feedback e preferenze',
        }
    }
  }

  const headerMeta = getHeaderMeta()
  const showRestTimerBar =
    (activeTab === 'workout' && store.activeWorkout !== null) ||
    restTimer.isActive ||
    restTimer.justFinished

  return (
    <MobileShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      onBackHome={() => handleSelectTab('home')}
      hasActiveWorkout={store.activeWorkout !== null}
      headerTitle={headerMeta.title}
      headerSubtitle={headerMeta.subtitle}
      headerRight={
        <div className="flex items-center gap-2">
          {activeTab === 'manage' ? (
            <button
              type="button"
              onClick={() => {
                const nextMode = !planSelectionMode
                setPlanSelectionMode(nextMode)
                setSelectedPlanIds([])
              }}
              aria-label={
                planSelectionMode
                  ? 'Annulla selezione schede'
                  : 'Seleziona schede da condividere'
              }
              aria-pressed={planSelectionMode}
              title={
                planSelectionMode
                  ? 'Annulla selezione'
                  : 'Seleziona schede'
              }
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors active:scale-95 ${
                planSelectionMode
                  ? 'border-accent-border bg-accent-soft text-accent'
                  : 'border-border-default bg-interactive text-text-muted'
              }`}
            >
              <SquareCheckBig className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={feedback.toggleSound}
            aria-label={
              feedback.soundEnabled
                ? 'Disattiva suono tasti'
                : 'Attiva suono tasti'
            }
            aria-pressed={feedback.soundEnabled}
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors active:scale-95 ${
              feedback.soundEnabled
                ? 'border-accent-border bg-accent-soft text-accent'
                : 'border-border-default bg-interactive text-text-muted'
            }`}
          >
            {feedback.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>
          {activeTab === 'home' || activeTab === 'backup' ? (
            <button
              type="button"
              onClick={() => setSiteShareOpen(true)}
              aria-label="Condividi il sito"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent active:scale-95"
            >
              <Share2 className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      }
      floatingBottom={
        showRestTimerBar ||
        (activeTab === 'manage' && planSelectionMode) ? (
          <div className="space-y-2">
            {showRestTimerBar ? (
              <RestTimerBar
                isActive={restTimer.isActive}
                isPaused={restTimer.isPaused}
                remainingSeconds={restTimer.remainingSeconds}
                progress={restTimer.progress}
                label={restTimer.label}
                justFinished={restTimer.justFinished}
                onStartPreset={(sec) =>
                  restTimer.start(sec, restTimer.label ?? store.activeWorkout?.planName)
                }
                onAdjust={restTimer.adjust}
                onTogglePause={restTimer.togglePause}
                onStop={restTimer.stop}
                onDismissFinished={restTimer.dismissFinished}
              />
            ) : null}
            {activeTab === 'manage' && planSelectionMode ? (
              <div className="grid grid-cols-[3.25rem_1fr] gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteSelectedPlans(true)}
                  disabled={selectedPlans.length === 0}
                  aria-label="Elimina schede selezionate"
                  title="Elimina schede selezionate"
                  className="flex min-h-12 items-center justify-center rounded-[var(--theme-radius-lg)] bg-danger text-white shadow-[var(--theme-shadow-floating)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleShareSelectedPlans}
                  disabled={selectedPlans.length === 0}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-[var(--theme-radius-lg)] bg-accent px-4 py-3 text-sm font-bold text-text-on-accent shadow-[var(--theme-shadow-floating)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Share2 className="h-4 w-4" />
                  Condividi schede
                  {selectedPlans.length > 0 ? ` (${selectedPlans.length})` : ''}
                </button>
              </div>
            ) : null}
          </div>
        ) : null
      }
    >
      {savedToast ? (
        <div className="mb-4 flex items-center gap-2 rounded-[var(--theme-radius-md)] border border-accent-border bg-accent-soft px-3.5 py-2.5 text-xs font-semibold text-accent">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedToast}</span>
        </div>
      ) : null}

      {activeTab === 'home' ? (
        <div
          key={homeEntryKey}
          className={homeEntryKey > 0 ? 'home-entry__content' : undefined}
        >
          <HomeView
            plans={store.plans}
            history={store.history}
            planImportNotices={store.planImportNotices}
            activeWorkout={store.activeWorkout}
            hapticsEnabled={feedback.hapticsEnabled}
            getPlanLastSessionDate={store.getPlanLastSessionDate}
            onStartPlan={handleStartPlan}
            onResumeWorkout={() => setActiveTab('workout')}
            onDiscardWorkout={handleDiscardWorkout}
            onOpenImportedPlans={handleOpenImportedPlans}
            onDeleteSession={store.deleteSession}
            onOpenManage={() => handleSelectTab('manage')}
          />
        </div>
      ) : null}

      {activeTab === 'workout' ? (
        <div className="live-entry__content">
          <WorkoutView
            activeWorkout={store.activeWorkout}
            plans={store.plans}
            getExerciseHistory={store.getExerciseHistory}
            wakeLockSupported={wakeLock.isSupported}
            wakeLockEnabled={wakeLock.isEnabled}
            wakeLockActive={wakeLock.isActive}
            onToggleWakeLock={wakeLock.toggle}
            onStartPlan={handleStartPlan}
            onUpdateSet={store.updateSetValues}
            onCompleteNextSet={handleCompleteNextSet}
            onUndoLastSet={store.undoLastSet}
            onAddSet={store.addSetToActiveExercise}
            onRemoveSet={store.removeSetFromActiveExercise}
            onFinishWorkout={handleFinishWorkout}
            onDiscardWorkout={handleDiscardWorkout}
          />
        </div>
      ) : null}

      {activeTab === 'manage' ? (
        <div
          className={
            manageEntryDirection === 'down'
              ? 'home-entry__content'
              : 'home-entry-inverse__content'
          }
        >
          <ManagePlansView
            plans={store.plans}
            selectionMode={planSelectionMode}
            selectedPlanIds={selectedPlanIds}
            highlightPlanIds={highlightPlanIds}
            onClearPlanHighlights={clearPlanHighlights}
            onSelectionModeChange={(enabled) => {
              setPlanSelectionMode(enabled)
              if (!enabled) setSelectedPlanIds([])
            }}
            onTogglePlanSelection={handleTogglePlanSelection}
            onImportSharedPlans={store.importSharedPlans}
            onAddPlan={store.addPlan}
            onUpdatePlan={store.updatePlan}
            onDeletePlan={store.deletePlan}
            onReorderPlan={store.reorderPlan}
            onAddExercise={store.addExercise}
            onUpdateExercise={store.updateExercise}
            onDeleteExercise={store.deleteExercise}
            onDuplicateExercise={store.duplicateExercise}
            onReorderExercise={store.reorderExercise}
          />
        </div>
      ) : null}

      {activeTab === 'backup' ? (
        <div className="home-entry-inverse__content">
          <BackupView
            plansCount={store.plans.length}
            historyCount={store.history.length}
            wakeLockSupported={wakeLock.isSupported}
            wakeLockEnabled={wakeLock.isEnabled}
            wakeLockActive={wakeLock.isActive}
            onToggleWakeLock={wakeLock.toggle}
            soundEnabled={feedback.soundEnabled}
            hapticsEnabled={feedback.hapticsEnabled}
            vibrationSupported={feedback.vibrationSupported}
            onToggleSound={feedback.toggleSound}
            onToggleHaptics={feedback.toggleHaptics}
            onExportBackup={store.exportBackup}
            onImportBackup={store.importBackupFromJson}
            onResetDefaults={store.resetDefaultPlans}
          />
        </div>
      ) : null}

      {siteShareOpen ? (
        <SiteShareDialog
          siteUrl={siteUrl}
          onClose={() => setSiteShareOpen(false)}
          onCopied={() => {
            const message = 'Link copiato negli appunti.'
            setSavedToast(message)
            window.setTimeout(() => {
              setSavedToast((current) => (current === message ? null : current))
            }, 3500)
          }}
          onCopyError={() => {
            const message = 'Impossibile copiare il link.'
            setSavedToast(message)
            window.setTimeout(() => {
              setSavedToast((current) => (current === message ? null : current))
            }, 3500)
          }}
        />
      ) : null}

      <ConfirmDialog
        open={confirmDeleteSelectedPlans}
        title="Sicuro di voler eliminare le schede selezionate?"
        description={`Verranno eliminate ${selectedPlans.length} schede. Lo storico degli allenamenti resterà invariato.`}
        confirmLabel="Sì"
        cancelLabel="No"
        variant="danger"
        onCancel={() => setConfirmDeleteSelectedPlans(false)}
        onConfirm={() => {
          selectedPlans.forEach((plan) => store.deletePlan(plan.id))
          setConfirmDeleteSelectedPlans(false)
          setPlanSelectionMode(false)
          setSelectedPlanIds([])
        }}
      />
    </MobileShell>
  )
}

export default App
