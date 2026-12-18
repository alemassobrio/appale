import { useCallback, useState } from 'react'
import {
  CheckCircle2,
  ChevronRight,
  MessageSquarePlus,
  Share2,
  SquareCheckBig,
  Timer,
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
import type { AppTab, TimedExerciseDisplay } from './types/workout'
import { formatSeconds } from './utils/date'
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
  const [timedExerciseActive, setTimedExerciseActive] = useState(false)
  const [timedExerciseDisplay, setTimedExerciseDisplay] =
    useState<TimedExerciseDisplay | null>(null)
  const [openTimedTimerRequest, setOpenTimedTimerRequest] = useState(0)

  const store = useWorkoutStore()
  const feedback = useTapFeedback()
  const restTimer = useRestTimer(feedback.soundEnabled)
  const wakeLock = useWakeLock()

  const handleStartPlan = (planId: string) => {
    unlockAudio()
    setTimedExerciseActive(false)
    setTimedExerciseDisplay(null)
    const started = store.startWorkout(planId)
    if (started) {
      restTimer.stop()
      setActiveTab('workout')
    }
  }

  const handleSelectTab = (tab: AppTab) => {
    if (tab === 'workout') {
      unlockAudio()
    }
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

  const handleTimerDisplayChange = useCallback(
    (display: TimedExerciseDisplay | null) => {
      setTimedExerciseDisplay(display)
      setTimedExerciseActive(display !== null)
    },
    [],
  )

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

  const completeSet = (
    exerciseIndex: number,
    isTimedSet: boolean,
    finishTimedExercise = false,
  ) => {
    if (!isTimedSet) unlockAudio()
    const workoutBefore = store.activeWorkout
    // Il tipo del risultato è unione di due forme (serie singole / esercizio
    // a tempo completo): lo normalizziamo qui con campi opzionali, così il
    // resto della funzione può leggere i valori della struttura "a serie".
    const result: {
      completedSetNumber: number
      totalSets: number
      isExerciseNowCompleted: boolean
      restSeconds: number
      exerciseName: string
      timedStructure?: 'rounds' | 'sets'
      roundsPerSet?: number
      isTimedSetCompleted?: boolean
      isLastSetOfExercise?: boolean
    } | null = finishTimedExercise
      ? store.completeTimedExercise(exerciseIndex)
      : store.completeNextSet(exerciseIndex)
    if (!result || !workoutBefore) return null

    let nextExercise: (typeof workoutBefore.exercises)[number] | null = null
    if (result.isExerciseNowCompleted) {
      for (let i = exerciseIndex + 1; i < workoutBefore.exercises.length; i++) {
        if (workoutBefore.exercises[i].sets.some((s) => !s.completed)) {
          nextExercise = workoutBefore.exercises[i]
          break
        }
      }
      if (!nextExercise) {
        for (let i = 0; i < exerciseIndex; i++) {
          if (workoutBefore.exercises[i].sets.some((s) => !s.completed)) {
            nextExercise = workoutBefore.exercises[i]
            break
          }
        }
      }
    }

    const timerIntervalFinished = isTimedSet && !finishTimedExercise
    // Collezioniamo gli esercizi con round ancora da completare (nell'ordine
    // dell'allenamento), così il recupero viene proposto sempre tra esercizi
    // consecutivi e non salta quelli già conclusi.
    const remainingExerciseIndexes = workoutBefore.exercises
      .map((exercise, index) => ({ exercise, index }))
      .filter(({ exercise }) => exercise.sets.some((set) => !set.completed))
      .map(({ index }) => index)
    const currentIsRemaining = remainingExerciseIndexes.includes(exerciseIndex)
    const nextRemainingExerciseIndex = currentIsRemaining
      ? remainingExerciseIndexes.find((index) => index > exerciseIndex)
      : remainingExerciseIndexes[0]
    const nextRemainingExercise =
      nextRemainingExerciseIndex === undefined
        ? null
        : workoutBefore.exercises[nextRemainingExerciseIndex]
    const allWorkoutCompleted = nextRemainingExercise === null

    // Modalità "a serie": il recupero va proposto quando termina l'ultimo
    // round di una serie e ne segue un'altra. Il numero di serie totali è
    // `sets / round per serie`, non `sets` (che conta i round).
    const isBetweenSets =
      timerIntervalFinished &&
      result.isTimedSetCompleted === true &&
      result.isLastSetOfExercise !== true
    const totalSetsCount =
      result.timedStructure === 'sets'
        ? Math.ceil(result.totalSets / Math.max(1, result.roundsPerSet ?? 1))
        : result.totalSets
    const completedSetsCount = Math.ceil(
      result.completedSetNumber / Math.max(1, result.roundsPerSet ?? 1),
    )
    const setLabel = isBetweenSets
      ? `Serie ${completedSetsCount}/${totalSetsCount}`
      : `Serie ${result.completedSetNumber + 1}/${result.totalSets}`

    if (result.isExerciseNowCompleted) {
      if (timerIntervalFinished) {
        // Con la struttura "a serie" il recupero è in corso: la barra del
        // timer resta nascosta finché non riprende l'utente.
        setTimedExerciseActive(isTimedSet ? isBetweenSets : true)
        if (isTimedSet && isBetweenSets) setTimedExerciseDisplay(null)
      } else {
        const nextIsTimed = nextRemainingExercise?.mode === 'timed'
        setTimedExerciseActive(nextIsTimed)
        setTimedExerciseDisplay(null)
      }
    } else if (isTimedSet) {
      setTimedExerciseActive(isBetweenSets)
      setTimedExerciseDisplay(null)
    }

    const restSeconds = Math.round(result.restSeconds ?? 0)
    if (isTimedSet) {
      if (isBetweenSets && restSeconds > 0) {
        restTimer.start(
          restSeconds,
          `${result.exerciseName} · ${setLabel}`,
        )
      } else if (restSeconds > 0 && nextRemainingExercise) {
        restTimer.start(
          restSeconds,
          `Prossimo: ${nextRemainingExercise.exerciseName}`,
        )
      } else {
        restTimer.stop()
      }
    } else if (result.isExerciseNowCompleted && nextRemainingExercise) {
      restTimer.start(
        restSeconds,
        `Prossimo: ${nextRemainingExercise.exerciseName}`,
      )
    } else if (allWorkoutCompleted || restSeconds <= 0) {
      restTimer.stop()
    } else {
      restTimer.start(
        restSeconds,
        `${result.exerciseName} · ${setLabel}`,
      )
    }

    return { isExerciseNowCompleted: result.isExerciseNowCompleted }
  }

  const handleCompleteNextSet = (exerciseIndex: number) =>
    completeSet(exerciseIndex, false)

  const handleCompleteTimedSet = (exerciseIndex: number) =>
    completeSet(exerciseIndex, true)

  const handleFinishTimedExercise = (exerciseIndex: number) =>
    completeSet(exerciseIndex, true, true)

  const handleTimedExerciseStart = () => {
    // Il recupero tra le serie (struttura "a serie") deve restare visibile:
    // la scheda avvisa che è pronto il blocco di round successivo.
    if (restTimer.isActive || restTimer.justFinished) return
    setTimedExerciseActive(true)
    restTimer.stop()
  }

  const handleRestoreTimedExercise = (exerciseIndex: number) => {
    store.resetTimedExercise(exerciseIndex)
    restTimer.stop()
    setTimedExerciseDisplay(null)
    setTimedExerciseActive(true)
  }

  const handleFinishWorkout = () => {
    const saved = store.finishWorkout()
    restTimer.stop()
    setTimedExerciseActive(false)
    setTimedExerciseDisplay(null)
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
    setTimedExerciseActive(false)
    setTimedExerciseDisplay(null)
    handleSelectTab('home')
  }

  const handleDeleteAllData = () => {
    store.deleteAllData()
    restTimer.stop()
    wakeLock.setEnabled(true)
    feedback.reset()
    setTimedExerciseActive(false)
    setTimedExerciseDisplay(null)
    setSavedToast(null)
    setPlanSelectionMode(false)
    setSelectedPlanIds([])
    setHighlightPlanIds([])
    setActiveTab('backup')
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
    (activeTab === 'workout' &&
      store.activeWorkout !== null &&
      !timedExerciseActive) ||
    restTimer.isActive ||
    restTimer.justFinished
  const showTimedExerciseBar =
    store.activeWorkout !== null &&
    timedExerciseDisplay !== null &&
    !timedExerciseDisplay.isPopupOpen

  const handleOpenTimedTimer = () => {
    setOpenTimedTimerRequest((request) => request + 1)
    if (activeTab !== 'workout') handleSelectTab('workout')
  }

  return (
    <MobileShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      onBackHome={() => handleSelectTab('home')}
      hasActiveWorkout={store.activeWorkout !== null}
      headerTitle={headerMeta.title}
      headerSubtitle={headerMeta.subtitle}
      headerRight={
        <div className="flex w-[11.25rem] shrink-0 items-center justify-between">
          <a
            href="https://docs.google.com/document/d/1mOdEiac9ir6KdoOGWGI4-FT-JEEJ5_2CP4tWbOxPV9M/edit?usp=sharing"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Invia un feedback o suggerisci un miglioramento"
            className="flex h-9 items-center gap-1.5 rounded-full border border-accent-border bg-accent-soft px-3 text-[10px] font-bold tracking-wide text-accent transition-colors active:scale-95"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            FEEDBACK
          </a>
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
        showTimedExerciseBar ||
        (activeTab === 'manage' && planSelectionMode) ? (
          <div className="space-y-2">
            {showTimedExerciseBar && timedExerciseDisplay ? (
              <button
                type="button"
                data-feedback="step"
                onClick={handleOpenTimedTimer}
                className="flex min-h-16 w-full items-center justify-between gap-3 rounded-[var(--theme-radius-lg)] border border-accent-border bg-surface px-4 py-3 text-left shadow-[var(--theme-shadow-floating)] active:scale-[0.99]"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Timer className="h-5 w-5 shrink-0 text-accent" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-text-primary">
                      {timedExerciseDisplay.exerciseName}
                    </span>
                    <span className="block truncate text-xs text-text-secondary">
                      {timedExerciseDisplay.isCompleted
                        ? 'Esercizio completato · Apri timer'
                        : `${timedExerciseDisplay.phase === 'change' ? (timedExerciseDisplay.transitionLabel === 'rest' ? 'Recupero intervallo' : 'Cambio lato') : 'Lavoro'}${
                            timedExerciseDisplay.timedStructure === 'sets' &&
                            timedExerciseDisplay.setNumber !== undefined &&
                            timedExerciseDisplay.totalSets !== undefined
                              ? ` · Serie ${timedExerciseDisplay.setNumber}/${timedExerciseDisplay.totalSets} · Round ${timedExerciseDisplay.roundNumber}/${timedExerciseDisplay.totalRounds}`
                              : ` · Round ${timedExerciseDisplay.roundNumber}/${timedExerciseDisplay.totalRounds}`
                          } · ${timedExerciseDisplay.isPaused ? 'in pausa' : 'in corso'}`}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`text-xl font-bold tabular-nums ${
                      timedExerciseDisplay.phase === 'change'
                        ? 'text-warning'
                        : 'text-accent'
                    }`}
                  >
                    {formatSeconds(timedExerciseDisplay.remainingSeconds)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-text-muted" />
                </span>
              </button>
            ) : null}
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

      {activeTab === 'workout' || store.activeWorkout ? (
        <div
          className={
            activeTab === 'workout' ? 'live-entry__content' : 'hidden'
          }
        >
          <WorkoutView
            activeWorkout={store.activeWorkout}
            plans={store.plans}
            getExerciseHistory={store.getExerciseHistory}
            wakeLockSupported={wakeLock.isSupported}
            wakeLockEnabled={wakeLock.isEnabled}
            wakeLockActive={wakeLock.isActive}
            openTimedTimerRequest={openTimedTimerRequest}
            onToggleWakeLock={wakeLock.toggle}
            onStartPlan={handleStartPlan}
            onUpdateSet={store.updateSetValues}
            onCompleteNextSet={handleCompleteNextSet}
            onCompleteTimedSet={handleCompleteTimedSet}
            onFinishTimedExercise={handleFinishTimedExercise}
            onRestoreTimedExercise={handleRestoreTimedExercise}
            onTimedExerciseStart={handleTimedExerciseStart}
            onTimerDisplayChange={handleTimerDisplayChange}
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
            savedExerciseSuggestions={store.savedExerciseSuggestions}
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
            onCreateSuperset={store.createSuperset}
            onUngroupSuperset={store.ungroupSuperset}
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
            onTestTimerEnd={feedback.testTimerEnd}
            onTestSideChange={feedback.testSideChange}
            onToggleHaptics={feedback.toggleHaptics}
            onExportBackup={store.exportBackup}
            onImportBackup={store.importBackupFromJson}
            onAddTestPlans={store.addTestPlans}
            onDeleteAllData={handleDeleteAllData}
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
