import type {
  ActiveWorkout,
  CompletedSetLog,
  Exercise,
  ExerciseSessionLog,
  WorkoutPlan,
  WorkoutSession,
} from '../types/workout'

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function parseTargetRepsDefault(targetReps: string): number {
  const match = targetReps.match(/\d+/)
  if (!match) return 10
  const parsed = Number.parseInt(match[0], 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 10
}

export function getLastSessionForPlan(
  planId: string,
  history: WorkoutSession[],
): WorkoutSession | null {
  let latest: WorkoutSession | null = null
  for (const session of history) {
    if (session.planId === planId) {
      if (!latest || session.completedAt > latest.completedAt) {
        latest = session
      }
    }
  }
  return latest
}

export interface LastExerciseRecord {
  completedAt: number
  sets: CompletedSetLog[]
}

export function getLastExerciseRecord(
  exerciseId: string,
  exerciseName: string,
  history: WorkoutSession[],
): LastExerciseRecord | null {
  const normalizedName = exerciseName.trim().toLowerCase()
  let latestRecord: LastExerciseRecord | null = null
  let latestCompletedAt = Number.NEGATIVE_INFINITY

  for (const session of history) {
    if (session.completedAt <= latestCompletedAt) continue
    const match = session.exercises.find(
      (ex) =>
        ex.exerciseId === exerciseId ||
        ex.exerciseName.trim().toLowerCase() === normalizedName,
    )
    if (match) {
      const completedSets = match.sets.filter((s) => s.completed)
      const setsToUse = completedSets.length > 0 ? completedSets : match.sets
      if (setsToUse.length > 0) {
        latestRecord = {
          completedAt: session.completedAt,
          sets: setsToUse,
        }
        latestCompletedAt = session.completedAt
      }
    }
  }
  return latestRecord
}

export function buildActiveWorkoutFromPlan(
  plan: WorkoutPlan,
  history: WorkoutSession[],
): ActiveWorkout {
  const exercises: ExerciseSessionLog[] = plan.exercises.map((ex: Exercise) => {
    const last = getLastExerciseRecord(ex.id, ex.name, history)
    const fallbackReps = parseTargetRepsDefault(ex.targetReps)
    const repeatCount = Math.max(
      1,
      Math.round(ex.repeatCount ?? ex.sets),
    )
    // Struttura "a serie": ogni serie contiene repeatCount round e il numero
    // di serie è ex.sets; quindi i record-log sono sets × repeatCount.
    const isStructuredSets = ex.mode === 'timed' && ex.timedStructure === 'sets'
    const setCount = isStructuredSets ? ex.sets * repeatCount : ex.mode === 'timed' ? repeatCount : ex.sets

    const sets: CompletedSetLog[] = Array.from({ length: setCount }, (_, index) => {
      const prevSet = last?.sets[index] ?? last?.sets[last.sets.length - 1]
      return {
        setNumber: index + 1,
        weight: prevSet ? prevSet.weight : ex.defaultWeight,
        reps: prevSet ? prevSet.reps : fallbackReps,
        completed: false,
      }
    })

    return {
      exerciseId: ex.id,
      exerciseName: ex.name,
      ...(ex.supersetId ? { supersetId: ex.supersetId } : {}),
      mode: ex.mode ?? 'sets',
      targetReps: ex.targetReps,
      restSeconds: ex.restSeconds,
      weightStep: ex.weightStep,
      notes: ex.notes,
      timerSeconds: ex.timerSeconds ?? 30,
      repeatCount,
      changeSeconds: ex.changeSeconds ?? 0,
      transitionLabel: ex.transitionLabel ?? 'change',
      timedStructure: isStructuredSets ? 'sets' : 'rounds',
      sets,
    }
  })

  return {
    sessionId: createId('session'),
    planId: plan.id,
    planName: plan.name,
    startedAt: Date.now(),
    exercises,
  }
}

export function getWorkoutProgress(workout: ActiveWorkout): {
  completedSets: number
  totalSets: number
  totalVolumeKg: number
} {
  let completedSets = 0
  let totalSets = 0
  let totalVolumeKg = 0

  for (const ex of workout.exercises) {
    for (const set of ex.sets) {
      totalSets += 1
      if (set.completed) {
        completedSets += 1
        if (ex.mode !== 'timed') {
          totalVolumeKg += set.weight * set.reps
        }
      }
    }
  }

  return { completedSets, totalSets, totalVolumeKg }
}

export function formatWeight(weight: number): string {
  const rounded = Math.round(weight * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '')
}

export function moveArrayItem<T>(items: T[], fromIndex: number, direction: -1 | 1): T[] {
  const toIndex = fromIndex + direction
  if (toIndex < 0 || toIndex >= items.length) return items
  const copy = [...items]
  const [moved] = copy.splice(fromIndex, 1)
  copy.splice(toIndex, 0, moved)
  return copy
}
