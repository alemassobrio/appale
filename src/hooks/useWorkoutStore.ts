import { useCallback, useEffect, useState } from 'react'
import { cloneDefaultPlans } from '../data/defaultPlans'
import type {
  ActiveWorkout,
  AppBackupPayload,
  Exercise,
  WorkoutPlan,
  WorkoutSession,
} from '../types/workout'
import {
  createBackupPayload,
  loadActiveWorkout,
  readStorage,
  removeStorage,
  STORAGE_KEYS,
  validateAndParseBackup,
  writeStorage,
} from '../utils/storage'
import {
  buildActiveWorkoutFromPlan,
  createId,
  getLastExerciseRecord,
  getLastSessionForPlan,
  moveArrayItem,
  type LastExerciseRecord,
} from '../utils/workoutHelpers'

export type ExerciseDraft = Omit<Exercise, 'id'>

export function useWorkoutStore() {
  const [plans, setPlans] = useState<WorkoutPlan[]>(() =>
    readStorage<WorkoutPlan[]>(STORAGE_KEYS.PLANS, cloneDefaultPlans()),
  )
  const [history, setHistory] = useState<WorkoutSession[]>(() =>
    readStorage<WorkoutSession[]>(STORAGE_KEYS.HISTORY, []),
  )
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkout | null>(() =>
    loadActiveWorkout(),
  )

  useEffect(() => {
    writeStorage(STORAGE_KEYS.PLANS, plans)
  }, [plans])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.HISTORY, history)
  }, [history])

  useEffect(() => {
    if (activeWorkout) {
      writeStorage(STORAGE_KEYS.ACTIVE_WORKOUT, activeWorkout)
    } else {
      removeStorage(STORAGE_KEYS.ACTIVE_WORKOUT)
    }
  }, [activeWorkout])

  // --- Queries ---
  const getPlanLastSessionDate = useCallback(
    (planId: string): number | null => {
      const session = getLastSessionForPlan(planId, history)
      return session ? session.completedAt : null
    },
    [history],
  )

  const getExerciseHistory = useCallback(
    (exerciseId: string, exerciseName: string): LastExerciseRecord | null => {
      return getLastExerciseRecord(exerciseId, exerciseName, history)
    },
    [history],
  )

  // --- Active Workout Actions ---
  const startWorkout = useCallback(
    (planId: string): ActiveWorkout | null => {
      const plan = plans.find((p) => p.id === planId)
      if (!plan) return null
      const next = buildActiveWorkoutFromPlan(plan, history)
      setActiveWorkout(next)
      return next
    },
    [plans, history],
  )

  const updateSetValues = useCallback(
    (exerciseIndex: number, setIndex: number, weight: number, reps: number) => {
      setActiveWorkout((prev) => {
        if (!prev) return prev
        const safeWeight = Math.max(0, Math.round(weight * 100) / 100)
        const safeReps = Math.max(0, Math.round(reps))

        return {
          ...prev,
          exercises: prev.exercises.map((ex, eIdx) => {
            if (eIdx !== exerciseIndex) return ex
            return {
              ...ex,
              sets: ex.sets.map((s, sIdx) =>
                sIdx === setIndex ? { ...s, weight: safeWeight, reps: safeReps } : s,
              ),
            }
          }),
        }
      })
    },
    [],
  )

  const toggleSetCompleted = useCallback(
    (
      exerciseIndex: number,
      setIndex: number,
    ): {
      completedNow: boolean
      restSeconds: number
      exerciseName: string
    } | null => {
      if (!activeWorkout) return null
      const currentEx = activeWorkout.exercises[exerciseIndex]
      const currentSet = currentEx?.sets[setIndex]
      if (!currentEx || !currentSet) return null

      const nextCompleted = !currentSet.completed
      const outcome = {
        completedNow: nextCompleted,
        restSeconds: currentEx.restSeconds,
        exerciseName: currentEx.exerciseName,
      }

      setActiveWorkout((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          exercises: prev.exercises.map((ex, eIdx) => {
            if (eIdx !== exerciseIndex) return ex
            return {
              ...ex,
              sets: ex.sets.map((s, sIdx) =>
                sIdx === setIndex
                  ? {
                      ...s,
                      completed: nextCompleted,
                      completedAt: nextCompleted ? Date.now() : undefined,
                    }
                  : s,
              ),
            }
          }),
        }
      })

      return outcome
    },
    [activeWorkout],
  )

  const addSetToActiveExercise = useCallback((exerciseIndex: number) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        exercises: prev.exercises.map((ex, eIdx) => {
          if (eIdx !== exerciseIndex) return ex
          const lastSet = ex.sets[ex.sets.length - 1]
          return {
            ...ex,
            sets: [
              ...ex.sets,
              {
                setNumber: ex.sets.length + 1,
                weight: lastSet ? lastSet.weight : 20,
                reps: lastSet ? lastSet.reps : 10,
                completed: false,
              },
            ],
          }
        }),
      }
    })
  }, [])

  const removeSetFromActiveExercise = useCallback((exerciseIndex: number) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        exercises: prev.exercises.map((ex, eIdx) => {
          if (eIdx !== exerciseIndex || ex.sets.length <= 1) return ex
          return {
            ...ex,
            sets: ex.sets.slice(0, -1),
          }
        }),
      }
    })
  }, [])

  const finishWorkout = useCallback((): WorkoutSession | null => {
    if (!activeWorkout) return null

    const completedExercises = activeWorkout.exercises
      .map((ex) => ({
        ...ex,
        sets: ex.sets.filter((s) => s.completed),
      }))
      .filter((ex) => ex.sets.length > 0)

    if (completedExercises.length === 0) {
      setActiveWorkout(null)
      return null
    }

    const session: WorkoutSession = {
      id: activeWorkout.sessionId,
      planId: activeWorkout.planId,
      planName: activeWorkout.planName,
      startedAt: activeWorkout.startedAt,
      completedAt: Date.now(),
      exercises: completedExercises,
    }

    setHistory((prev) => [session, ...prev])
    setActiveWorkout(null)
    return session
  }, [activeWorkout])

  const discardWorkout = useCallback(() => {
    setActiveWorkout(null)
  }, [])

  // --- Plan Management ---
  const addPlan = useCallback((name: string, subtitle = ''): WorkoutPlan => {
    const now = new Date().toISOString()
    const newPlan: WorkoutPlan = {
      id: createId('plan'),
      name: name.trim(),
      subtitle: subtitle.trim(),
      exercises: [],
      createdAt: now,
      updatedAt: now,
    }
    setPlans((prev) => [...prev, newPlan])
    return newPlan
  }, [])

  const updatePlan = useCallback((planId: string, name: string, subtitle = '') => {
    const now = new Date().toISOString()
    setPlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? { ...p, name: name.trim(), subtitle: subtitle.trim(), updatedAt: now }
          : p,
      ),
    )
  }, [])

  const deletePlan = useCallback((planId: string) => {
    setPlans((prev) => prev.filter((p) => p.id !== planId))
  }, [])

  const reorderPlan = useCallback((index: number, direction: -1 | 1) => {
    setPlans((prev) => moveArrayItem(prev, index, direction))
  }, [])

  // --- Exercise Management ---
  const addExercise = useCallback((planId: string, draft: ExerciseDraft) => {
    const now = new Date().toISOString()
    const newExercise: Exercise = {
      ...draft,
      id: createId('ex'),
      name: draft.name.trim(),
      notes: draft.notes.trim(),
    }
    setPlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? { ...p, exercises: [...p.exercises, newExercise], updatedAt: now }
          : p,
      ),
    )
  }, [])

  const updateExercise = useCallback(
    (planId: string, exerciseId: string, draft: ExerciseDraft) => {
      const now = new Date().toISOString()
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                updatedAt: now,
                exercises: p.exercises.map((ex) =>
                  ex.id === exerciseId
                    ? {
                        ...draft,
                        id: exerciseId,
                        name: draft.name.trim(),
                        notes: draft.notes.trim(),
                      }
                    : ex,
                ),
              }
            : p,
        ),
      )
    },
    [],
  )

  const deleteExercise = useCallback((planId: string, exerciseId: string) => {
    const now = new Date().toISOString()
    setPlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? {
              ...p,
              updatedAt: now,
              exercises: p.exercises.filter((ex) => ex.id !== exerciseId),
            }
          : p,
      ),
    )
  }, [])

  const reorderExercise = useCallback(
    (planId: string, index: number, direction: -1 | 1) => {
      const now = new Date().toISOString()
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                updatedAt: now,
                exercises: moveArrayItem(p.exercises, index, direction),
              }
            : p,
        ),
      )
    },
    [],
  )

  // --- Backup & Reset ---
  const exportBackup = useCallback((): AppBackupPayload => {
    return createBackupPayload(plans, history)
  }, [plans, history])

  const importBackupFromJson = useCallback((jsonText: string): AppBackupPayload => {
    const parsed = validateAndParseBackup(jsonText)
    setPlans(parsed.plans)
    setHistory(parsed.history)
    setActiveWorkout(null)
    return parsed
  }, [])

  const deleteSession = useCallback((sessionId: string) => {
    setHistory((prev) => prev.filter((s) => s.id !== sessionId))
  }, [])

  const resetDefaultPlans = useCallback((clearHistory = false) => {
    setPlans(cloneDefaultPlans())
    if (clearHistory) {
      setHistory([])
      setActiveWorkout(null)
    }
  }, [])

  return {
    plans,
    history,
    activeWorkout,
    getPlanLastSessionDate,
    getExerciseHistory,
    startWorkout,
    updateSetValues,
    toggleSetCompleted,
    addSetToActiveExercise,
    removeSetFromActiveExercise,
    finishWorkout,
    discardWorkout,
    addPlan,
    updatePlan,
    deletePlan,
    reorderPlan,
    addExercise,
    updateExercise,
    deleteExercise,
    reorderExercise,
    exportBackup,
    importBackupFromJson,
    deleteSession,
    resetDefaultPlans,
  }
}
