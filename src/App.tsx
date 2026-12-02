import { useState } from 'react'
import { CheckCircle2, Dumbbell, Volume2, VolumeX } from 'lucide-react'
import { BackupView } from './components/backup/BackupView'
import { HomeView } from './components/home/HomeView'
import { MobileShell } from './components/layout/MobileShell'
import { ManagePlansView } from './components/manage/ManagePlansView'
import { RestTimerBar } from './components/workout/RestTimerBar'
import { WorkoutView } from './components/workout/WorkoutView'
import { useRestTimer } from './hooks/useRestTimer'
import { useTapFeedback } from './hooks/useTapFeedback'
import { useWakeLock } from './hooks/useWakeLock'
import { useWorkoutStore } from './hooks/useWorkoutStore'
import type { AppTab } from './types/workout'
import { unlockAudio } from './utils/audio'

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('home')
  const [savedToast, setSavedToast] = useState<string | null>(null)
  const [homeEntryKey, setHomeEntryKey] = useState(0)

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
    setActiveTab(tab)
  }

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
          title: 'Backup & iPhone',
          subtitle: 'Offline-first · Esporta / Importa JSON',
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
          {activeTab === 'home' ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Dumbbell className="h-4 w-4" />
            </div>
          ) : null}
        </div>
      }
      floatingBottom={
        showRestTimerBar ? (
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
            activeWorkout={store.activeWorkout}
            getPlanLastSessionDate={store.getPlanLastSessionDate}
            onStartPlan={handleStartPlan}
            onResumeWorkout={() => setActiveTab('workout')}
            onDeleteSession={store.deleteSession}
            onOpenManage={() => setActiveTab('manage')}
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
        <ManagePlansView
          plans={store.plans}
          onAddPlan={store.addPlan}
          onUpdatePlan={store.updatePlan}
          onDeletePlan={store.deletePlan}
          onReorderPlan={store.reorderPlan}
          onAddExercise={store.addExercise}
          onUpdateExercise={store.updateExercise}
          onDeleteExercise={store.deleteExercise}
          onReorderExercise={store.reorderExercise}
        />
      ) : null}

      {activeTab === 'backup' ? (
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
      ) : null}
    </MobileShell>
  )
}

export default App
