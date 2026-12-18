export interface Exercise {
  id: string
  name: string
  /** Identificativo condiviso dagli esercizi di uno stesso superset.
   * L'ordine all'interno del superset è l'ordine nella lista `exercises`. */
  supersetId?: string
  mode?: 'sets' | 'timed'
  sets: number
  targetReps: string
  restSeconds: number
  defaultWeight: number
  weightStep: number
  notes: string
  timerSeconds?: number
  repeatCount?: number
  changeSeconds?: number
  transitionLabel?: 'change' | 'rest'
  /** 'rounds' (default): ciclo unico di round con transizione tra i round.
   * 'sets': ogni serie contiene repeatCount round; riposo tra le serie. */
  timedStructure?: 'rounds' | 'sets'
}

export interface WorkoutPlan {
  id: string
  name: string
  subtitle?: string
  exercises: Exercise[]
  createdAt: string
  updatedAt: string
}

export interface CompletedSetLog {
  setNumber: number
  weight: number
  reps: number
  completed: boolean
  completedAt?: number
}

export interface ExerciseSessionLog {
  exerciseId: string
  exerciseName: string
  /** Presente quando l'esercizio fa parte di un superset: stesso valore per
   * tutti gli esercizi del gruppo. */
  supersetId?: string
  mode?: 'sets' | 'timed'
  targetReps: string
  restSeconds: number
  weightStep: number
  notes: string
  timerSeconds?: number
  repeatCount?: number
  changeSeconds?: number
  transitionLabel?: 'change' | 'rest'
  timedStructure?: 'rounds' | 'sets'
  sets: CompletedSetLog[]
}

export interface WorkoutSession {
  id: string
  planId: string
  planName: string
  startedAt: number
  completedAt: number
  exercises: ExerciseSessionLog[]
}

export interface PlanImportNotice {
  id: string
  importedCount: number
  importedAt: number
  planIds?: string[]
}

export interface ActiveWorkout {
  sessionId: string
  planId: string
  planName: string
  startedAt: number
  exercises: ExerciseSessionLog[]
}

export interface TimedExerciseDisplay {
  exerciseId: string
  exerciseName: string
  phase: 'change' | 'timer'
  remainingSeconds: number
  isPaused: boolean
  isCompleted: boolean
  isPopupOpen: boolean
  roundNumber: number
  totalRounds: number
  transitionLabel: 'change' | 'rest'
  timedStructure?: 'rounds' | 'sets'
  /** Presente solo con timedStructure 'sets': numero della serie in corso. */
  setNumber?: number
  /** Presente solo con timedStructure 'sets': numero totale di serie. */
  totalSets?: number
}

export interface RestTimerState {
  isRunning: boolean
  isPaused: boolean
  durationSeconds: number
  endTime: number | null
  remainingWhenPaused: number | null
  label?: string
}

export interface AppBackupPayload {
  version: number
  exportedAt: string
  plans: WorkoutPlan[]
  history: WorkoutSession[]
  planImportNotices?: PlanImportNotice[]
}

export interface WorkoutPlanSharePayload {
  format: 'appale-plans'
  version: 1
  plans: WorkoutPlan[]
}

export type AppTab = 'home' | 'workout' | 'manage' | 'backup'
