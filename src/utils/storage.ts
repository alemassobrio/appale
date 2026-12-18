import type {
  ActiveWorkout,
  AppBackupPayload,
  CompletedSetLog,
  ExerciseSessionLog,
  PlanImportNotice,
  RestTimerState,
  WorkoutPlan,
  WorkoutPlanSharePayload,
  WorkoutSession,
} from '../types/workout'

export const STORAGE_KEYS = {
  PLANS: 'appale.v1.plans',
  HISTORY: 'appale.v1.history',
  PLAN_IMPORT_NOTICES: 'appale.v1.planImportNotices',
  ACTIVE_WORKOUT: 'appale.v1.activeWorkout',
  REST_TIMER: 'appale.v1.restTimer',
  WAKE_LOCK_PREF: 'appale.v1.wakeLockEnabled',
  FEEDBACK_PREFS: 'appale.v1.feedbackPrefs',
} as const

const STORAGE_PREFIX = 'appale.v1.'
const LEGACY_STORAGE_PREFIX = 'gymtrack.v1.'

export const BACKUP_VERSION = 1

function readStorageValue(key: string): string | null {
  const currentValue = window.localStorage.getItem(key)
  if (currentValue !== null || !key.startsWith(STORAGE_PREFIX)) {
    return currentValue
  }

  const legacyKey = `${LEGACY_STORAGE_PREFIX}${key.slice(STORAGE_PREFIX.length)}`
  const legacyValue = window.localStorage.getItem(legacyKey)
  if (legacyValue === null) return null

  const migratedValue = normalizeLegacyStorageValue(key, legacyValue)
  try {
    window.localStorage.setItem(key, migratedValue)
  } catch {
    return migratedValue
  }

  return migratedValue
}

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = readStorageValue(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeStorage<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore storage removal errors in private browsing
  }
}

export function clearLegacyStorage(): void {
  for (const key of Object.values(STORAGE_KEYS)) {
    removeStorage(`${LEGACY_STORAGE_PREFIX}${key.slice(STORAGE_PREFIX.length)}`)
  }
}

export function createBackupPayload(
  plans: WorkoutPlan[],
  history: WorkoutSession[],
  planImportNotices: PlanImportNotice[] = [],
): AppBackupPayload {
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    plans,
    history,
    planImportNotices,
  }
}

export function createPlanSharePayload(
  plans: WorkoutPlan[],
): WorkoutPlanSharePayload {
  return {
    format: 'appale-plans',
    version: 1,
    plans,
  }
}

function isValidExercise(item: unknown): boolean {
  if (!item || typeof item !== 'object') return false
  const ex = item as Record<string, unknown>
  return (
    typeof ex.id === 'string' &&
    typeof ex.name === 'string' &&
    typeof ex.sets === 'number' &&
    typeof ex.targetReps === 'string' &&
    typeof ex.restSeconds === 'number'
  )
}

function isValidPlan(item: unknown): item is WorkoutPlan {
  if (!item || typeof item !== 'object') return false
  const plan = item as Record<string, unknown>
  return (
    typeof plan.id === 'string' &&
    typeof plan.name === 'string' &&
    Array.isArray(plan.exercises) &&
    plan.exercises.every(isValidExercise)
  )
}

function isValidSession(item: unknown): item is WorkoutSession {
  if (!item || typeof item !== 'object') return false
  const session = item as Record<string, unknown>
  return (
    typeof session.id === 'string' &&
    typeof session.planId === 'string' &&
    typeof session.planName === 'string' &&
    typeof session.completedAt === 'number' &&
    Array.isArray(session.exercises)
  )
}

function isValidPlanImportNotice(item: unknown): item is PlanImportNotice {
  if (!item || typeof item !== 'object') return false
  const notice = item as Record<string, unknown>
  return (
    typeof notice.id === 'string' &&
    typeof notice.importedCount === 'number' &&
    Number.isInteger(notice.importedCount) &&
    notice.importedCount > 0 &&
    typeof notice.importedAt === 'number' &&
    Number.isFinite(notice.importedAt) &&
    (notice.planIds === undefined ||
      (Array.isArray(notice.planIds) &&
        notice.planIds.every((planId) => typeof planId === 'string')))
  )
}

function normalizeExerciseSessionLog(
  value: unknown,
  completedByDefault: boolean,
): ExerciseSessionLog {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Dati esercizio legacy non validi.')
  }

  const exercise = value as Record<string, unknown>
  if (
    typeof exercise.exerciseId !== 'string' ||
    typeof exercise.exerciseName !== 'string' ||
    !Array.isArray(exercise.sets)
  ) {
    throw new Error('Struttura esercizio legacy non valida.')
  }

  const sets: CompletedSetLog[] = exercise.sets.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Dati serie legacy non validi.')
    }

    const set = value as Record<string, unknown>
    return {
      setNumber:
        typeof set.setNumber === 'number' &&
        Number.isInteger(set.setNumber) &&
        set.setNumber > 0
          ? set.setNumber
          : index + 1,
      weight:
        typeof set.weight === 'number' &&
        Number.isFinite(set.weight) &&
        set.weight >= 0
          ? set.weight
          : 0,
      reps:
        typeof set.reps === 'number' &&
        Number.isFinite(set.reps) &&
        set.reps >= 0
          ? Math.round(set.reps)
          : 0,
      completed:
        typeof set.completed === 'boolean'
          ? set.completed
          : completedByDefault,
      ...(typeof set.completedAt === 'number' &&
      Number.isFinite(set.completedAt)
        ? { completedAt: set.completedAt }
        : {}),
    }
  })

  const positiveNumber = (candidate: unknown, fallback: number) =>
    typeof candidate === 'number' &&
    Number.isFinite(candidate) &&
    candidate > 0
      ? candidate
      : fallback

  return {
    exerciseId: exercise.exerciseId,
    exerciseName: exercise.exerciseName,
    mode: exercise.mode === 'timed' ? 'timed' : 'sets',
    targetReps:
      typeof exercise.targetReps === 'string' && exercise.targetReps
        ? exercise.targetReps
        : '10',
    restSeconds: Math.max(
      10,
      Math.min(600, Math.round(positiveNumber(exercise.restSeconds, 60))),
    ),
    weightStep: positiveNumber(exercise.weightStep, 2.5),
    notes: typeof exercise.notes === 'string' ? exercise.notes : '',
    timerSeconds: Math.max(
      1,
      Math.min(600, Math.round(positiveNumber(exercise.timerSeconds, 30))),
    ),
    repeatCount: Math.max(
      1,
      Math.min(20, Math.round(positiveNumber(exercise.repeatCount, sets.length || 3))),
    ),
    changeSeconds:
      typeof exercise.changeSeconds === 'number' &&
      Number.isFinite(exercise.changeSeconds) &&
      exercise.changeSeconds >= 0 &&
      exercise.changeSeconds <= 30
        ? Math.round(exercise.changeSeconds)
        : 0,
    transitionLabel: exercise.transitionLabel === 'rest' ? 'rest' : 'change',
    timedStructure: exercise.timedStructure === 'sets' ? 'sets' : 'rounds',
    ...(typeof exercise.supersetId === 'string' && exercise.supersetId
      ? { supersetId: exercise.supersetId }
      : {}),
    sets,
  }
}

function normalizeWorkoutHistory(value: unknown): WorkoutSession[] {
  if (!Array.isArray(value)) throw new Error('Storico legacy non valido.')

  return value.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('Dati sessione legacy non validi.')
    }

    const session = item as Record<string, unknown>
    if (
      typeof session.id !== 'string' ||
      typeof session.planId !== 'string' ||
      typeof session.planName !== 'string' ||
      typeof session.completedAt !== 'number' ||
      !Number.isFinite(session.completedAt) ||
      !Array.isArray(session.exercises)
    ) {
      throw new Error('Struttura sessione legacy non valida.')
    }

    return {
      id: session.id,
      planId: session.planId,
      planName: session.planName,
      startedAt:
        typeof session.startedAt === 'number' &&
        Number.isFinite(session.startedAt)
          ? session.startedAt
          : session.completedAt,
      completedAt: session.completedAt,
      exercises: session.exercises.map((exercise) =>
        normalizeExerciseSessionLog(exercise, true),
      ),
    }
  })
}

function normalizeLegacyStorageValue(key: string, rawValue: string): string {
  const value: unknown = JSON.parse(rawValue)

  if (key === STORAGE_KEYS.PLANS) {
    if (!Array.isArray(value)) throw new Error('Elenco schede legacy non valido.')
    const normalized = validateAndParseBackup(
      JSON.stringify({ plans: value, history: [] }),
    )
    return JSON.stringify(normalized.plans)
  }

  if (key === STORAGE_KEYS.HISTORY) {
    return JSON.stringify(normalizeWorkoutHistory(value))
  }

  if (key === STORAGE_KEYS.ACTIVE_WORKOUT) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Allenamento attivo legacy non valido.')
    }

    const workout = value as Record<string, unknown>
    if (
      typeof workout.sessionId !== 'string' ||
      typeof workout.planId !== 'string' ||
      typeof workout.planName !== 'string' ||
      !Array.isArray(workout.exercises)
    ) {
      throw new Error('Struttura allenamento legacy non valida.')
    }

    const activeWorkout: ActiveWorkout = {
      sessionId: workout.sessionId,
      planId: workout.planId,
      planName: workout.planName,
      startedAt:
        typeof workout.startedAt === 'number' &&
        Number.isFinite(workout.startedAt)
          ? workout.startedAt
          : Date.now(),
      exercises: workout.exercises.map((exercise) =>
        normalizeExerciseSessionLog(exercise, false),
      ),
    }
    return JSON.stringify(activeWorkout)
  }

  if (key === STORAGE_KEYS.FEEDBACK_PREFS) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Preferenze feedback legacy non valide.')
    }
    const prefs = value as Record<string, unknown>
    return JSON.stringify({
      soundEnabled:
        typeof prefs.soundEnabled === 'boolean' ? prefs.soundEnabled : true,
      hapticsEnabled:
        typeof prefs.hapticsEnabled === 'boolean' ? prefs.hapticsEnabled : true,
    })
  }

  return JSON.stringify(value)
}

export function validateAndParseBackup(jsonText: string): AppBackupPayload {
  let parsed: unknown
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    throw new Error('Il file selezionato non contiene JSON valido.')
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Struttura del backup non valida.')
  }

  const obj = parsed as Record<string, unknown>

  if (!Array.isArray(obj.plans) || !obj.plans.every(isValidPlan)) {
    throw new Error('Le schede nel file di backup non sono valide.')
  }

  if (!Array.isArray(obj.history) || !obj.history.every(isValidSession)) {
    throw new Error('Lo storico allenamenti nel file di backup non è valido.')
  }
  const normalizedHistory = normalizeWorkoutHistory(obj.history)

  const planImportNotices =
    obj.planImportNotices === undefined
      ? []
      : Array.isArray(obj.planImportNotices) &&
          obj.planImportNotices.every(isValidPlanImportNotice)
        ? obj.planImportNotices
        : null
  if (!planImportNotices) {
    throw new Error('Le notifiche dello storico nel backup non sono valide.')
  }

  const normalizedPlans: WorkoutPlan[] = obj.plans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    subtitle: typeof plan.subtitle === 'string' ? plan.subtitle : '',
    createdAt:
      typeof plan.createdAt === 'string' ? plan.createdAt : new Date().toISOString(),
    updatedAt:
      typeof plan.updatedAt === 'string' ? plan.updatedAt : new Date().toISOString(),
    exercises: plan.exercises.map((ex) => ({
      id: ex.id,
      name: ex.name,
      mode: ex.mode === 'timed' ? 'timed' : 'sets',
      sets: Math.max(1, Math.round(ex.sets)),
      targetReps: ex.targetReps || '10',
      restSeconds: Math.max(10, Math.round(ex.restSeconds)),
      defaultWeight: typeof ex.defaultWeight === 'number' ? ex.defaultWeight : 20,
      weightStep: typeof ex.weightStep === 'number' && ex.weightStep > 0 ? ex.weightStep : 2.5,
      notes: typeof ex.notes === 'string' ? ex.notes : '',
      timerSeconds:
        typeof ex.timerSeconds === 'number'
          ? Math.max(1, Math.min(600, Math.round(ex.timerSeconds)))
          : 30,
      repeatCount:
        typeof ex.repeatCount === 'number' ? Math.max(1, Math.round(ex.repeatCount)) : 3,
      changeSeconds:
        typeof ex.changeSeconds === 'number' &&
        Number.isFinite(ex.changeSeconds) &&
        ex.changeSeconds >= 0 &&
        ex.changeSeconds <= 30
          ? Math.round(ex.changeSeconds)
          : 0,
      transitionLabel: ex.transitionLabel === 'rest' ? 'rest' : 'change',
      timedStructure: ex.timedStructure === 'sets' ? 'sets' : 'rounds',
      ...(typeof ex.supersetId === 'string' && ex.supersetId
        ? { supersetId: ex.supersetId }
        : {}),
    })),
  }))

  return {
    version: typeof obj.version === 'number' ? obj.version : BACKUP_VERSION,
    exportedAt:
      typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    plans: normalizedPlans,
    history: normalizedHistory,
    planImportNotices,
  }
}

export function validateAndParsePlanShare(jsonText: string): WorkoutPlan[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    throw new Error('Il file selezionato non contiene JSON valido.')
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Il file non contiene schede condivise valide.')
  }

  const obj = parsed as Record<string, unknown>
  if (
    obj.format !== 'appale-plans' ||
    obj.version !== 1 ||
    !Array.isArray(obj.plans) ||
    obj.plans.length === 0 ||
    !obj.plans.every(isValidPlan)
  ) {
    throw new Error('Il file non contiene schede Appale valide.')
  }

  return validateAndParseBackup(
    JSON.stringify({ version: BACKUP_VERSION, plans: obj.plans, history: [] }),
  ).plans
}

export function loadActiveWorkout(): ActiveWorkout | null {
  return readStorage<ActiveWorkout | null>(STORAGE_KEYS.ACTIVE_WORKOUT, null)
}

export function loadRestTimer(): RestTimerState | null {
  return readStorage<RestTimerState | null>(STORAGE_KEYS.REST_TIMER, null)
}
