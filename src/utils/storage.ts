import type {
  ActiveWorkout,
  AppBackupPayload,
  PlanImportNotice,
  RestTimerState,
  WorkoutPlan,
  WorkoutPlanSharePayload,
  WorkoutSession,
} from '../types/workout'

export const STORAGE_KEYS = {
  PLANS: 'gymtrack.v1.plans',
  HISTORY: 'gymtrack.v1.history',
  PLAN_IMPORT_NOTICES: 'gymtrack.v1.planImportNotices',
  ACTIVE_WORKOUT: 'gymtrack.v1.activeWorkout',
  REST_TIMER: 'gymtrack.v1.restTimer',
  WAKE_LOCK_PREF: 'gymtrack.v1.wakeLockEnabled',
  FEEDBACK_PREFS: 'gymtrack.v1.feedbackPrefs',
} as const

export const BACKUP_VERSION = 1

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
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
        ex.changeSeconds === 5 || ex.changeSeconds === 10 ? ex.changeSeconds : 0,
    })),
  }))

  return {
    version: typeof obj.version === 'number' ? obj.version : BACKUP_VERSION,
    exportedAt:
      typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    plans: normalizedPlans,
    history: obj.history,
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
