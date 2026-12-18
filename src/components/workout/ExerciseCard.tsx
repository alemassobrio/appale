import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import {
  Check,
  CheckCircle2,
  ChevronRight,
  History,
  Layers,
  Minus,
  Pause,
  Plus,
  Play,
  RotateCcw,
  StickyNote,
  Undo2,
  X,
} from 'lucide-react'
import type {
  ExerciseSessionLog,
  TimedExerciseDisplay,
} from '../../types/workout'
import { formatSeconds, formatShortDate } from '../../utils/date'
import { formatWeight, type LastExerciseRecord } from '../../utils/workoutHelpers'
import { triggerHaptic } from '../../utils/audio'
import {
  cancelSideChangeSound,
  getSideChangeSoundDurationMs,
  playSideChangeSound,
  playTimerEndSound,
} from '../../utils/soundPlayer'
import { usePopupTransition } from '../../hooks/usePopupTransition'

type TimerPhase = 'change' | 'timer'

interface TimerDisplay {
  key: string
  phase: TimerPhase
  remainingSeconds: number
  durationSeconds: number
  isPaused: boolean
  isComplete: boolean
  hasStarted: boolean
}

interface TimerSession extends TimerDisplay {
  endsAt: number | null
  sideChangeCueStarted: boolean
}

interface TimerPopupProps {
  onClose: () => void
  children: ReactNode
}

function TimerPopup({ onClose, children }: TimerPopupProps) {
  const { isClosing, close } = usePopupTransition(onClose)

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-xs ${
        isClosing ? 'popup-backdrop-exit' : 'popup-backdrop-enter'
      }`}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Timer esercizio"
        className={`relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[var(--theme-radius-xl)] border border-border-default bg-surface px-4 pb-3 pt-16 shadow-[var(--theme-shadow-floating)] ${
          isClosing ? 'popup-panel-exit' : 'popup-panel-enter'
        }`}
      >
        <button
          type="button"
          data-feedback="step"
          onClick={() => close()}
          aria-label="Riduci timer"
          title="Riduci timer"
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-danger/30 bg-danger-soft text-danger shadow-sm transition-colors hover:bg-danger/20 active:scale-95"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        {children}
      </section>
    </div>,
    document.body,
  )
}

interface ExerciseCardProps {
  exercise: ExerciseSessionLog
  exerciseIndex: number
  /** Ordine di esecuzione all'interno del superset (1-based), o null se
   * l'esercizio non è in un gruppo. Serve a mostrare l'ordine dei nomi. */
  supersetPosition: number | null
  /** Nomi degli esercizi del superset in ordine di esecuzione. */
  supersetNames: string[] | null
  isActive: boolean
  openTimerRequest: number
  canRestoreTimedExercise?: boolean
  cardRef?: (el: HTMLElement | null) => void
  lastRecord: LastExerciseRecord | null
  onSelectExercise: (exerciseIndex: number) => void
  onTimedExerciseStart: () => void
  onUpdateSet: (
    exerciseIndex: number,
    setIndex: number,
    weight: number,
    reps: number,
  ) => void
  onCompleteNextSet: (exerciseIndex: number) => void
  onCompleteTimedSet: (exerciseIndex: number) => void
  onFinishTimedExercise: (exerciseIndex: number) => void
  onRestoreTimedExercise: (exerciseIndex: number) => void
  onTimerDisplayChange: (display: TimedExerciseDisplay | null) => void
  onUndoLastSet: (exerciseIndex: number) => void
  onAddSet: (exerciseIndex: number) => void
  onRemoveSet: (exerciseIndex: number) => void
}

export function ExerciseCard({
  exercise,
  exerciseIndex,
  supersetPosition,
  supersetNames,
  isActive,
  openTimerRequest,
  canRestoreTimedExercise = false,
  cardRef,
  lastRecord,
  onSelectExercise,
  onTimedExerciseStart,
  onUpdateSet,
  onCompleteNextSet,
  onCompleteTimedSet,
  onFinishTimedExercise,
  onRestoreTimedExercise,
  onTimerDisplayChange,
  onUndoLastSet,
  onAddSet,
  onRemoveSet,
}: ExerciseCardProps) {
  const [editingField, setEditingField] = useState<{
    setIndex: number
    field: 'weight' | 'reps'
    draft: string
  } | null>(null)
  const [timerPopupState, setTimerPopupState] = useState({
    isOpen: false,
    request: openTimerRequest,
  })
  const [pendingAutoStartKey, setPendingAutoStartKey] = useState('')
  const [timerDisplay, setTimerDisplay] = useState<TimerDisplay>({
    key: '',
    phase: 'timer',
    remainingSeconds: 0,
    durationSeconds: 0,
    isPaused: true,
    isComplete: false,
    hasStarted: false,
  })
  const timerSessionRef = useRef<TimerSession | null>(null)
  const autoStartNextRepeatRef = useRef(false)
  const startCueGenerationRef = useRef(0)
  const pendingSideChangeCueRef = useRef<Promise<void> | null>(null)
  const timedExerciseStartRef = useRef(onTimedExerciseStart)
  const timedSetCompleteRef = useRef(onCompleteTimedSet)
  const timerDisplayChangeRef = useRef(onTimerDisplayChange)
  const closeTimerPopup = useCallback(
    () => setTimerPopupState({ isOpen: false, request: openTimerRequest }),
    [openTimerRequest],
  )
  const updateTimerSession = useCallback((session: TimerSession) => {
    timerSessionRef.current = session
    setTimerDisplay({
      key: session.key,
      phase: session.phase,
      remainingSeconds: session.remainingSeconds,
      durationSeconds: session.durationSeconds,
      isPaused: session.isPaused,
      isComplete: session.isComplete,
      hasStarted: session.hasStarted,
    })
  }, [])
  const startWorkAfterSideChange = useCallback(
    (
      session: TimerSession,
      durationSeconds: number,
      sideChangeCue?: Promise<void>,
    ) => {
      const cueGeneration = ++startCueGenerationRef.current
      const waitingForCue: TimerSession = {
        ...session,
        phase: 'timer',
        endsAt: null,
        remainingSeconds: durationSeconds,
        durationSeconds,
        isPaused: false,
        isComplete: false,
        hasStarted: false,
        sideChangeCueStarted: false,
      }
      updateTimerSession(waitingForCue)
      triggerHaptic([20, 25, 20])

      void (sideChangeCue ?? playSideChangeSound()).then(() => {
        if (cueGeneration !== startCueGenerationRef.current) return
        const current = timerSessionRef.current
        if (
          !current ||
          current.key !== waitingForCue.key ||
          current.phase !== 'timer' ||
          current.isPaused ||
          current.isComplete ||
          current.endsAt !== null
        ) {
          return
        }

        updateTimerSession({
          ...current,
          endsAt: Date.now() + current.remainingSeconds * 1000,
          hasStarted: true,
        })
      })
    },
    [updateTimerSession],
  )

  const totalSets = exercise.sets.length
  const completedCount = exercise.sets.filter((s) => s.completed).length
  const allCompleted = totalSets > 0 && completedCount === totalSets
  const nextSetIndex = exercise.sets.findIndex((s) => !s.completed)
  const activeSetIndex = nextSetIndex >= 0 ? nextSetIndex : Math.max(0, totalSets - 1)
  const currentSet = exercise.sets[activeSetIndex]
  const isTimed = exercise.mode === 'timed'
  // Struttura "a serie": ogni serie contiene `roundsPerSet` round e tra le
  // serie interviene il recupero `exercise.restSeconds` (gestito dall'App).
  const roundsPerSet = isTimed
    ? Math.max(1, Math.round(exercise.repeatCount ?? 1))
    : 1
  const isStructuredSets = isTimed && exercise.timedStructure === 'sets'
  const totalSetsCount = isTimed ? Math.max(1, Math.ceil(totalSets / roundsPerSet)) : totalSets
  const activeRoundIndex = isStructuredSets
    ? ((activeSetIndex % roundsPerSet) + roundsPerSet) % roundsPerSet
    : 0
  // True quando il round in corso è l'ultimo di una serie: al termine tocca
  // il recupero (gestito dall'App), non il round successivo.
  const isLastRoundOfSet = isStructuredSets
    ? activeRoundIndex + 1 >= roundsPerSet
    : false
  const currentSetNumber = activeSetIndex + 1
  const setDisplayNumber = isStructuredSets
    ? Math.floor(activeSetIndex / roundsPerSet) + 1
    : currentSetNumber
  const isLastSet = isStructuredSets
    ? Math.floor(activeSetIndex / roundsPerSet) + 1 >= totalSetsCount
    : currentSetNumber >= totalSetsCount
  // True quando il round in corso è l'ultimo della sessione (dopo tocca il
  // riposo finale o la chiusura dell'esercizio).
  const isLastRoundOverall = isLastSet
  // La transizione (cambio lato / recupero intervallo) si inserisce tra round
  // consecutivi, mai dopo l'ultimo: tra due serie il recupero è già gestito
  // dall'App, non serve un secondo cambio lato.
  const transitionBetweenRounds =
    isTimed && !isLastRoundOverall && (exercise.changeSeconds ?? 0) > 0
  // Il cue di transizione (cambio lato / recupero intervallo) suona solo se
  // dopo il round in corso esiste una transizione interna. Vive a scope
  // componente perché compare anche nella dependency array dell'effect del
  // timer: se restasse dentro la callback, la evaluation della dependency
  // array (che avviene fuori, a ogni render) lancerebbe un ReferenceError.
  const needsCue = isStructuredSets
    ? activeRoundIndex + 1 < roundsPerSet ||
      exercise.sets
        .slice(activeSetIndex + 1)
        .some((set) => !set.completed)
    : exercise.sets
        .slice(activeSetIndex + 1)
        .some((set) => !set.completed)
  // Il recupero tra le serie è gestito dall'App: dopo l'ultimo round di una
  // serie il timer non deve proporre alcuna transizione interna.
  const cueAfterRound = needsCue && !isLastRoundOfSet
  const restBetweenSets = isStructuredSets
    ? Math.max(0, Math.round(exercise.restSeconds ?? 0))
    : 0
  const isTimerPopupOpen =
    isActive &&
    isTimed &&
    (timerPopupState.isOpen || timerPopupState.request !== openTimerRequest)
  const timerKey = currentSet
    ? `${exercise.exerciseId}:${exerciseIndex}:${currentSet.setNumber}:${currentSet.completed ? 'complete' : 'active'}`
    : ''

  useEffect(() => {
    timedExerciseStartRef.current = onTimedExerciseStart
    timedSetCompleteRef.current = onCompleteTimedSet
    timerDisplayChangeRef.current = onTimerDisplayChange
  }, [onCompleteTimedSet, onTimedExerciseStart, onTimerDisplayChange])

  useEffect(() => {
    if (!isActive || !isTimed || allCompleted || !currentSet) return

    const timerSeconds = Math.max(1, Math.round(exercise.timerSeconds ?? 30))
    const changeSeconds = transitionBetweenRounds
      ? Math.max(0, Math.round(exercise.changeSeconds ?? 0))
      : 0
    const shouldAutoStart = autoStartNextRepeatRef.current
    const nextIndex = activeSetIndex + 1
    const hasNextRound = isStructuredSets
      ? nextIndex % roundsPerSet !== 0 &&
        exercise.sets.slice(nextIndex).some((set) => !set.completed)
      : exercise.sets
          .slice(nextIndex)
          .some((set) => !set.completed)
    const phase: TimerPhase =
      shouldAutoStart && changeSeconds > 0 ? 'change' : 'timer'
    const initialSeconds = phase === 'change' ? changeSeconds : timerSeconds
    autoStartNextRepeatRef.current = false
    const initialSession: TimerSession = {
      key: timerKey,
      phase,
      endsAt:
        shouldAutoStart && phase === 'change'
          ? Date.now() + initialSeconds * 1000
          : null,
      remainingSeconds: initialSeconds,
      durationSeconds: initialSeconds,
      isPaused: !shouldAutoStart,
      isComplete: false,
      hasStarted: shouldAutoStart && phase === 'change',
      sideChangeCueStarted: false,
    }
    updateTimerSession(initialSession)

    timedExerciseStartRef.current()
    if (shouldAutoStart && phase === 'timer') {
      const sideChangeCue =
        pendingSideChangeCueRef.current ?? Promise.resolve()
      pendingSideChangeCueRef.current = null
      startWorkAfterSideChange(initialSession, timerSeconds, sideChangeCue)
    }

    const updateTimer = () => {
      let current = timerSessionRef.current
      if (
        !current ||
        current.key !== timerKey ||
        current.isPaused ||
        current.isComplete ||
        current.endsAt === null
      ) {
        return
      }

      const endTime = current.endsAt
      const remainingSeconds = Math.max(
        0,
        Math.ceil((endTime - Date.now()) / 1000),
      )

      let sessionChanged = false
      if (remainingSeconds !== current.remainingSeconds) {
        current = { ...current, remainingSeconds }
        sessionChanged = true
      }

      // Il suono di preavviso suona solo quando dopo questo round esiste una
      // transizione interna (cambio lato / recupero intervallo).
      const nextRound =
        current.phase === 'timer' && cueAfterRound
          ? (exercise.sets[activeSetIndex + 1] ?? undefined)
          : undefined
      const shouldCueBeforeEnd =
        current.phase === 'change' || nextRound !== undefined
      const timeUntilEndMs = endTime - Date.now()
      const sideChangeDurationMs = getSideChangeSoundDurationMs()
      if (
        shouldCueBeforeEnd &&
        !current.sideChangeCueStarted &&
        timeUntilEndMs > 0 &&
        timeUntilEndMs <= sideChangeDurationMs
      ) {
        const playbackRate = Math.max(1, sideChangeDurationMs / timeUntilEndMs)
        pendingSideChangeCueRef.current = playSideChangeSound(playbackRate)
        current = { ...current, sideChangeCueStarted: true }
        sessionChanged = true
      }
      if (sessionChanged) updateTimerSession(current)
      if (remainingSeconds > 0) return
      if (current.phase === 'change') {
        const sideChangeCue =
          pendingSideChangeCueRef.current ?? Promise.resolve()
        pendingSideChangeCueRef.current = null
        startWorkAfterSideChange(current, timerSeconds, sideChangeCue)
        return
      }

      // Con la struttura a serie il recupero è gestito dall'App, quindi il
      // suono di "fine esercizio" non suona qui; per il resto vale il solo
      // ciclo di round senza transizione.
      const hasNext = isStructuredSets ? false : hasNextRound
      autoStartNextRepeatRef.current = hasNext
      setPendingAutoStartKey(
        hasNext && nextRound
          ? `${exercise.exerciseId}:${exerciseIndex}:${nextRound.setNumber}:active`
          : '',
      )
      updateTimerSession({
        ...current,
        endsAt: null,
        remainingSeconds: 0,
        isPaused: true,
        isComplete: true,
      })
      timedSetCompleteRef.current(exerciseIndex)
      if (hasNext) {
        if (changeSeconds > 0) {
          triggerHaptic(15)
        }
      } else {
        void playTimerEndSound()
        triggerHaptic([70, 40, 70])
      }
    }

    updateTimer()
    const intervalId = window.setInterval(updateTimer, 50)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') updateTimer()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (timerSessionRef.current?.key === timerKey) {
        timerSessionRef.current = null
      }
    }
  }, [
    allCompleted,
    activeSetIndex,
    cueAfterRound,
    isLastRoundOfSet,
    currentSet,
    exercise.changeSeconds,
    exercise.exerciseId,
    exercise.sets,
    exercise.timerSeconds,
    exerciseIndex,
    isActive,
    isStructuredSets,
    isTimed,
    roundsPerSet,
    startWorkAfterSideChange,
    timerKey,
    updateTimerSession,
  ])

  const startsWithChange =
    pendingAutoStartKey === timerKey &&
    timerDisplay.key !== timerKey &&
    (exercise.changeSeconds ?? 0) > 0
  const initialSeconds = startsWithChange
    ? exercise.changeSeconds ?? 0
    : exercise.timerSeconds ?? 30
  const displayedTimerPhase =
    timerDisplay.key === timerKey
      ? timerDisplay.phase
      : startsWithChange
        ? 'change'
        : 'timer'
  const displayedRemainingSeconds = allCompleted
    ? 0
    : timerDisplay.key === timerKey
      ? timerDisplay.remainingSeconds
      : initialSeconds
  const displayedTimerPaused =
    allCompleted ||
    (timerDisplay.key !== timerKey
      ? pendingAutoStartKey !== timerKey
      : timerDisplay.isPaused)

  useEffect(() => {
    if (!isActive || !isTimed || !currentSet) return
    const roundNumber = allCompleted
      ? totalSets
      : isStructuredSets
        ? activeRoundIndex + 1
        : Math.min(activeSetIndex + 1, totalSets)
    timerDisplayChangeRef.current({
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.exerciseName,
      phase: displayedTimerPhase,
      remainingSeconds: displayedRemainingSeconds,
      isPaused: displayedTimerPaused,
      isCompleted: allCompleted,
      isPopupOpen: isTimerPopupOpen,
      roundNumber,
      totalRounds: totalSets,
      transitionLabel: exercise.transitionLabel ?? 'change',
      setNumber: setDisplayNumber,
      totalSets: totalSetsCount,
      timedStructure: exercise.timedStructure ?? 'rounds',
    })
  }, [
    activeRoundIndex,
    activeSetIndex,
    allCompleted,
    currentSet,
    displayedRemainingSeconds,
    displayedTimerPaused,
    displayedTimerPhase,
    exercise.exerciseId,
    exercise.exerciseName,
    exercise.timedStructure,
    exercise.transitionLabel,
    isActive,
    isStructuredSets,
    isTimed,
    isTimerPopupOpen,
    pendingAutoStartKey,
    setDisplayNumber,
    totalSets,
    totalSetsCount,
  ])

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
              {supersetNames ? (
                <p className="mb-1 flex flex-wrap items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-accent">
                  <Layers className="h-3 w-3 shrink-0" />
                  Superset
                  {supersetNames.map((name, i) => (
                    <span
                      key={name}
                      className={
                        i + 1 === supersetPosition
                          ? 'text-text-primary'
                          : 'text-text-muted'
                      }
                    >
                      {i + 1}. {name}
                    </span>
                  ))}
                </p>
              ) : null}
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
                  ? `Completato · ${completedCount}/${totalSets} ${isTimed ? 'intervalli' : 'serie'}`
                  : isTimed
                    ? `${completedCount}/${totalSets} intervalli · ${exercise.timerSeconds ?? 30}s`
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

  if (isTimed) {
    const remainingSeconds = displayedRemainingSeconds
    const timerPhase = displayedTimerPhase
    const isTimerPaused = displayedTimerPaused
    const transitionName = isStructuredSets
      ? activeRoundIndex + 1 < roundsPerSet
        ? exercise.transitionLabel === 'rest'
          ? 'recupero intervallo'
          : 'cambio lato'
        : 'recupero serie'
      : exercise.transitionLabel === 'rest'
        ? 'recupero intervallo'
        : 'cambio lato'
    const phaseDurationSeconds =
      timerDisplay.key === timerKey
        ? timerDisplay.durationSeconds
        : initialSeconds
    const phaseProgress = Math.max(
      0,
      Math.min(
        100,
        phaseDurationSeconds > 0
          ? ((phaseDurationSeconds - remainingSeconds) / phaseDurationSeconds) *
              100
          : 0,
      ),
    )
    const nextActionText = allCompleted
      ? 'Tutti i round sono stati completati'
      : timerPhase === 'change'
        ? isStructuredSets
          ? activeRoundIndex + 1 < roundsPerSet
            ? `Dopo: Lavoro · Round ${activeRoundIndex + 2} (${exercise.timerSeconds ?? 30}s)`
            : `Dopo: Recupero ${restBetweenSets}s`
          : `Dopo: Lavoro · Round ${activeRoundIndex + 1} (${exercise.timerSeconds ?? 30}s)`
        : isStructuredSets
          ? activeRoundIndex + 1 < roundsPerSet
            ? (exercise.changeSeconds ?? 0) > 0
              ? `Dopo questo round: ${
                  exercise.transitionLabel === 'rest'
                    ? 'recupero intervallo'
                    : 'cambio lato'
                } (${exercise.changeSeconds}s)`
              : `Prossimo: Lavoro · Round ${activeRoundIndex + 2} (${exercise.timerSeconds ?? 30}s)`
            : isLastSet
              ? 'Ultimo round della serie'
              : `Dopo questo round: recupero ${restBetweenSets}s`
          : activeSetIndex + 1 < totalSets
            ? (exercise.changeSeconds ?? 0) > 0
              ? `Dopo questo round: ${transitionName} (${exercise.changeSeconds}s)`
              : `Prossimo: Lavoro · Round ${activeSetIndex + 2} (${exercise.timerSeconds ?? 30}s)`
            : 'Ultimo round'
    const hasStarted =
      timerDisplay.key === timerKey && timerDisplay.hasStarted

    const toggleTimer = () => {
      const current = timerSessionRef.current
      if (!current || current.key !== timerKey || current.isComplete) return

      if (current.isPaused) {
        if (current.phase === 'timer' && !current.hasStarted) {
          startWorkAfterSideChange(current, current.remainingSeconds)
          return
        }
        updateTimerSession({
          ...current,
          endsAt: Date.now() + current.remainingSeconds * 1000,
          isPaused: false,
          hasStarted: true,
        })
        return
      }

      if (current.endsAt === null) {
        startCueGenerationRef.current += 1
        cancelSideChangeSound()
        pendingSideChangeCueRef.current = null
        updateTimerSession({
          ...current,
          isPaused: true,
          sideChangeCueStarted: false,
        })
        return
      }
      const remaining = Math.ceil((current.endsAt - Date.now()) / 1000)
      if (remaining <= 0) return
      if (current.sideChangeCueStarted) {
        cancelSideChangeSound()
        pendingSideChangeCueRef.current = null
      }
      updateTimerSession({
        ...current,
        endsAt: null,
        remainingSeconds: remaining,
        isPaused: true,
        sideChangeCueStarted: false,
      })
    }

    const addTimerSeconds = (seconds: number) => {
      const current = timerSessionRef.current
      if (!current || current.key !== timerKey || current.isComplete) return

      const remaining =
        current.isPaused || current.endsAt === null
          ? current.remainingSeconds
          : Math.max(0, Math.ceil((current.endsAt - Date.now()) / 1000))
      const nextRemaining = Math.max(1, remaining + seconds)
      if (current.sideChangeCueStarted && !current.isPaused) {
        cancelSideChangeSound()
        pendingSideChangeCueRef.current = null
      }
      updateTimerSession({
        ...current,
        endsAt: current.isPaused ? null : Date.now() + nextRemaining * 1000,
        remainingSeconds: nextRemaining,
        durationSeconds: Math.max(current.durationSeconds, nextRemaining),
        sideChangeCueStarted: false,
      })
    }

    const skipCurrentRepeat = () => {
      const nextRound = exercise.sets
        .slice(activeSetIndex + 1)
        .find((set) => !set.completed)
      autoStartNextRepeatRef.current = nextRound !== undefined
      cancelSideChangeSound()
      pendingSideChangeCueRef.current = nextRound
        ? playSideChangeSound()
        : null
      setPendingAutoStartKey(
        nextRound
          ? `${exercise.exerciseId}:${exerciseIndex}:${nextRound.setNumber}:active`
          : '',
      )
      onCompleteTimedSet(exerciseIndex)
    }

    const timerContent = (
      <div className="space-y-5">
        <div className="space-y-2">
          <div
            role="progressbar"
            aria-label={`Avanzamento fase ${Math.round(phaseProgress)}%`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(phaseProgress)}
            className="h-2.5 w-full overflow-hidden rounded-full bg-interactive"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                allCompleted
                  ? 'bg-accent'
                  : timerPhase === 'change'
                    ? 'bg-warning'
                    : 'bg-accent'
              }`}
              style={{ width: `${phaseProgress}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span
              className={`rounded-full px-3 py-1.5 text-sm font-extrabold uppercase tracking-wider ${
                allCompleted
                  ? 'bg-accent-soft text-accent'
                  : timerPhase === 'change'
                    ? 'bg-warning-soft text-warning'
                    : 'bg-accent-soft text-accent'
              }`}
            >
              {allCompleted
                ? 'Completato'
                : timerPhase === 'change'
                  ? transitionName
                  : 'Lavoro'}
            </span>
            <span className="text-sm font-bold tabular-nums text-text-primary">
              {isStructuredSets
                ? allCompleted
                  ? `Serie ${totalSetsCount} di ${totalSetsCount} completate`
                  : `Serie ${setDisplayNumber} di ${totalSetsCount} · Round ${activeRoundIndex + 1} di ${roundsPerSet}`
                : `Round ${allCompleted ? totalSets : activeSetIndex + 1} di ${totalSets}`}
            </span>
          </div>
          <p className="text-center text-xs font-medium text-text-secondary">
            {nextActionText}
          </p>
        </div>

        <div
          role="progressbar"
          aria-label={`Round completati ${exercise.exerciseName}`}
          aria-valuemin={0}
          aria-valuemax={totalSets}
          aria-valuenow={completedCount}
          className="flex w-full gap-1.5"
        >
          {(isStructuredSets
            ? Array.from({ length: totalSetsCount }, (_, i) => i + 1)
            : exercise.sets.map((s) => s.setNumber)
          ).map((setNumber, groupIndex) => {
            const isCurrent = isStructuredSets
              ? groupIndex === Math.floor(activeSetIndex / roundsPerSet) &&
                !isLastSet
              : !exercise.sets[groupIndex]?.completed &&
                groupIndex === activeSetIndex
            return (
              <span
                key={setNumber}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  isStructuredSets
                    ? exercise.sets
                        .slice(
                          groupIndex * roundsPerSet,
                          groupIndex * roundsPerSet + roundsPerSet,
                        )
                        .every((s) => s.completed)
                      ? 'bg-accent'
                      : isCurrent
                        ? 'bg-accent/45 ring-1 ring-accent'
                        : 'bg-interactive'
                    : exercise.sets[groupIndex]?.completed
                      ? 'bg-accent'
                      : isCurrent
                        ? 'bg-accent/45 ring-1 ring-accent'
                        : 'bg-interactive'
                }`}
              />
            )
          })}
        </div>

        <div className="flex flex-col items-center">
          <h2 className="mb-1 text-center text-2xl font-bold uppercase tracking-wide text-text-primary">
            {exercise.exerciseName}
          </h2>
          <div className="flex flex-col items-center">
            <p
              role="timer"
              aria-live="off"
              aria-label={`${exercise.exerciseName}: ${timerPhase === 'change' ? transitionName : 'lavoro'}, ${formatSeconds(remainingSeconds)}`}
              className={`py-4 text-center text-[clamp(3.5rem,12vh,5.5rem)] font-bold leading-none tracking-tight tabular-nums ${
                allCompleted
                  ? 'text-accent'
                  : timerPhase === 'change'
                    ? 'text-warning'
                    : 'text-accent'
              }`}
            >
              {formatSeconds(remainingSeconds)}
            </p>
            <p className="text-center text-base font-semibold text-text-primary">
              {allCompleted
                ? 'Esercizio completato'
                : isStructuredSets
                  ? activeRoundIndex + 1 < roundsPerSet
                    ? `Serie ${setDisplayNumber} di ${totalSetsCount} · Round ${activeRoundIndex + 1} di ${roundsPerSet}`
                    : `Ultimo round · Serie ${setDisplayNumber} di ${totalSetsCount}`
                  : `Round ${activeSetIndex + 1} di ${totalSets}`}
            </p>
            {allCompleted && canRestoreTimedExercise ? (
              <button
                type="button"
                onClick={() => onRestoreTimedExercise(exerciseIndex)}
                className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-3 text-xs font-semibold text-text-primary active:scale-[0.98]"
              >
                <RotateCcw className="h-4 w-4" />
                Ripristina esercizio
              </button>
            ) : null}
          </div>
        </div>

        {!allCompleted ? (
          <div className="mx-auto w-full max-w-sm space-y-3">
            <button
              type="button"
              onClick={toggleTimer}
              aria-label={
                isTimerPaused
                  ? timerDisplay.key === timerKey && timerDisplay.hasStarted
                    ? 'Riprendi timer'
                    : 'Avvia timer'
                  : 'Metti in pausa timer'
              }
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-md)] bg-accent px-4 py-3 text-base font-bold text-text-on-accent shadow-sm active:scale-[0.98]"
            >
              {isTimerPaused ? (
                <Play className="h-5 w-5" fill="currentColor" />
              ) : (
                <Pause className="h-5 w-5" fill="currentColor" />
              )}
              {isTimerPaused
                ? timerDisplay.key === timerKey && timerDisplay.hasStarted
                  ? 'Riprendi'
                  : 'Avvia'
                : 'Pausa'}
            </button>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: '-5', seconds: -5 },
                { label: '+10', seconds: 10 },
              ].map(({ label, seconds }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => addTimerSeconds(seconds)}
                  className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-3 text-sm font-semibold text-text-primary active:scale-[0.98]"
                >
                  {seconds < 0 ? (
                    <Minus className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {label} sec
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                isTimerPaused
                  ? onFinishTimedExercise(exerciseIndex)
                  : skipCurrentRepeat()
              }
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-4 py-2.5 text-sm font-semibold text-text-secondary active:scale-[0.98]"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isTimerPaused ? 'Termina esercizio' : 'Salta ripetizione'}
            </button>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-sm">
            <button
              type="button"
              onClick={() => onFinishTimedExercise(exerciseIndex)}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-md)] border border-border-default bg-interactive px-4 py-2.5 text-sm font-semibold text-text-secondary active:scale-[0.98]"
            >
              <CheckCircle2 className="h-4 w-4" />
              Termina esercizio
            </button>
          </div>
        )}
      </div>
    )
    return (
      <>
        <section
          ref={cardRef}
          className={`rounded-[var(--theme-radius-lg)] border p-4 shadow-[var(--theme-shadow-card)] ${
            allCompleted
              ? 'border-accent-border bg-accent-soft/40'
              : 'border-border-default bg-surface'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {supersetNames ? (
                <p className="mb-1 flex flex-wrap items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-accent">
                  <Layers className="h-3 w-3 shrink-0" />
                  Superset
                  {supersetNames.map((name, i) => (
                    <span
                      key={name}
                      className={
                        i + 1 === supersetPosition
                          ? 'text-text-primary'
                          : 'text-text-muted'
                      }
                    >
                      {i + 1}. {name}
                    </span>
                  ))}
                </p>
              ) : null}
              <h3 className="truncate text-base font-bold text-text-primary">
                {exercise.exerciseName}
              </h3>
              <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                {allCompleted
                  ? `Completato · ${completedCount}/${totalSets} ripetizioni`
                    : `${completedCount}/${totalSets} round · ${exercise.timerSeconds ?? 30}s lavoro`}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
                allCompleted
                  ? 'bg-accent-soft text-accent'
                  : 'bg-interactive text-text-secondary'
              }`}
            >
              {completedCount}/{totalSets}
            </span>
          </div>

          <div
            className="mt-3 flex gap-1.5"
            aria-label={`Progresso ripetizioni ${completedCount} di ${totalSets}`}
          >
            {exercise.sets.map((set) => (
              <span
                key={set.setNumber}
                className={`h-1.5 flex-1 rounded-full ${
                  set.completed ? 'bg-accent' : 'bg-interactive'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            data-feedback="step"
            onClick={() => {
              if (allCompleted) {
                if (canRestoreTimedExercise) {
                  onRestoreTimedExercise(exerciseIndex)
                } else {
                  onFinishTimedExercise(exerciseIndex)
                }
                return
              }
              setTimerPopupState({ isOpen: true, request: openTimerRequest })
              if (!hasStarted) toggleTimer()
            }}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-[var(--theme-radius-md)] bg-accent px-4 py-3 text-sm font-bold text-text-on-accent shadow-sm active:scale-[0.98]"
          >
            {allCompleted ? (
              canRestoreTimedExercise ? (
                <RotateCcw className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )
            ) : (
              <Play className="h-4 w-4" fill="currentColor" />
            )}
            {allCompleted
              ? canRestoreTimedExercise
                ? 'Ripristina esercizio'
                : 'Termina esercizio'
              :               hasStarted
                ? 'Apri timer'
                : 'Inizia esercizio'}
          </button>
        </section>

        {isTimerPopupOpen ? (
          <TimerPopup onClose={closeTimerPopup}>{timerContent}</TimerPopup>
        ) : null}
      </>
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
          {supersetNames ? (
            <p className="mb-1 flex flex-wrap items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-accent">
              <Layers className="h-3 w-3 shrink-0" />
              Superset
              {supersetNames.map((name, i) => (
                <span
                  key={name}
                  className={
                    i + 1 === supersetPosition
                      ? 'text-text-primary'
                      : 'text-text-muted'
                  }
                >
                  {i + 1}. {name}
                </span>
              ))}
            </p>
          ) : null}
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
