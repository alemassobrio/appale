export interface Exercise {
  id: string
  name: string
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
  mode?: 'sets' | 'timed'
  targetReps: string
  restSeconds: number
  weightStep: number
  notes: string
  timerSeconds?: number
  repeatCount?: number
  changeSeconds?: number
  transitionLabel?: 'change' | 'rest'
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
