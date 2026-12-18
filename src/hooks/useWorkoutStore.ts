import { useCallback, useEffect, useMemo, useState } from 'react'
import { cloneTestPlans } from '../data/testPlans'
import type {
  ActiveWorkout,
  AppBackupPayload,
  Exercise,
  PlanImportNotice,
  WorkoutPlan,
  WorkoutSession,
} from '../types/workout'
import {
  createBackupPayload,
  clearLegacyStorage,
  loadActiveWorkout,
  readStorage,
  removeStorage,
  STORAGE_KEYS,
  validateAndParseBackup,
  validateAndParsePlanShare,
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

export interface SavedExerciseSuggestion {
  planId: string
  exercise: Exercise
}

export function useWorkoutStore() {
  const [plans, setPlans] = useState<WorkoutPlan[]>(() =>
    readStorage<WorkoutPlan[]>(STORAGE_KEYS.PLANS, []),
  )
  const [history, setHistory] = useState<WorkoutSession[]>(() =>
    readStorage<WorkoutSession[]>(STORAGE_KEYS.HISTORY, []),
  )
  const [planImportNotices, setPlanImportNotices] = useState<PlanImportNotice[]>(
    () => readStorage<PlanImportNotice[]>(STORAGE_KEYS.PLAN_IMPORT_NOTICES, []),
  )
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkout | null>(() =>
    loadActiveWorkout(),
  )
  const savedExerciseSuggestions = useMemo(
    () =>
      plans.flatMap((plan) =>
        plan.exercises.map((exercise) => ({ planId: plan.id, exercise })),
      ),
    [plans],
  )

  useEffect(() => {
    writeStorage(STORAGE_KEYS.PLANS, plans)
  }, [plans])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.HISTORY, history)
  }, [history])

  useEffect(() => {
    writeStorage(STORAGE_KEYS.PLAN_IMPORT_NOTICES, planImportNotices)
  }, [planImportNotices])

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
            const targetSet = ex.sets[setIndex]
            if (!targetSet) return ex

            const oldWeight = targetSet.weight
            const oldReps = targetSet.reps

            return {
              ...ex,
              sets: ex.sets.map((s, sIdx) => {
                if (sIdx === setIndex) {
                  return { ...s, weight: safeWeight, reps: safeReps }
                }
                if (sIdx > setIndex && !s.completed) {
                  return {
                    ...s,
                    weight: s.weight === oldWeight ? safeWeight : s.weight,
                    reps: s.reps === oldReps ? safeReps : s.reps,
                  }
                }
                return s
              }),
            }
          }),
        }
      })
    },
    [],
  )

  const completeNextSet = useCallback(
    (
      exerciseIndex: number,
    ): {
      completedSetNumber: number
      totalSets: number
      isExerciseNowCompleted: boolean
      restSeconds: number
      exerciseName: string
      timedStructure?: 'rounds' | 'sets'
      /** Round per serie nella struttura "a serie" (altrimenti 1). */
      roundsPerSet: number
      /** True se è terminato un blocco di round (una serie) in modalità "a serie". */
      isTimedSetCompleted: boolean
      /** True se la serie terminata è anche l'ultima dell'esercizio. */
      isLastSetOfExercise: boolean
    } | null => {
      if (!activeWorkout) return null
      const currentEx = activeWorkout.exercises[exerciseIndex]
      if (!currentEx) return null

      const nextSetIndex = currentEx.sets.findIndex((s) => !s.completed)
      if (nextSetIndex === -1) return null

      const targetSet = currentEx.sets[nextSetIndex]
      const completedAfter =
        currentEx.sets.filter((s) => s.completed).length + 1
      const isExerciseNowCompleted = completedAfter >= currentEx.sets.length

      const isTimedExercise = currentEx.mode === 'timed'
      const timedStructure = isTimedExercise
        ? currentEx.timedStructure ?? 'rounds'
        : undefined
      const roundsPerSet = isTimedExercise
        ? Math.max(1, Math.round(currentEx.repeatCount ?? 1))
        : 1
      // Con la struttura "a serie" il recupero si inserisce quando termina
      // l'ultimo round di una serie, non a ogni singolo round.
      const isTimedSetCompleted =
        timedStructure === 'sets' && (nextSetIndex + 1) % roundsPerSet === 0

      const outcome = {
        completedSetNumber: targetSet.setNumber,
        totalSets: currentEx.sets.length,
        isExerciseNowCompleted,
        restSeconds: currentEx.restSeconds,
        exerciseName: currentEx.exerciseName,
        timedStructure,
        roundsPerSet,
        isTimedSetCompleted,
        isLastSetOfExercise: isTimedSetCompleted && isExerciseNowCompleted,
      }

      setActiveWorkout((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          exercises: prev.exercises.map((ex, eIdx) => {
            if (eIdx !== exerciseIndex) return ex
            const idx = ex.sets.findIndex((s) => !s.completed)
            if (idx === -1) return ex
            return {
              ...ex,
              sets: ex.sets.map((s, sIdx) =>
                sIdx === idx
                  ? { ...s, completed: true, completedAt: Date.now() }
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

  const completeTimedExercise = useCallback(
    (
      exerciseIndex: number,
    ): {
      completedSetNumber: number
      totalSets: number
      isExerciseNowCompleted: boolean
      restSeconds: number
      exerciseName: string
    } | null => {
      if (!activeWorkout) return null
      const currentExercise = activeWorkout.exercises[exerciseIndex]
      if (
        !currentExercise ||
        currentExercise.mode !== 'timed'
      ) {
        return null
      }

      if (currentExercise.sets.some((set) => !set.completed)) {
        const completedAt = Date.now()
        setActiveWorkout((prev) => {
          if (!prev) return prev
          return {
            ...prev,
            exercises: prev.exercises.map((exercise, index) =>
              index === exerciseIndex
                ? {
                    ...exercise,
                    sets: exercise.sets.map((set) =>
                      set.completed
                        ? set
                        : { ...set, completed: true, completedAt },
                    ),
                  }
                : exercise,
            ),
          }
        })
      }

      return {
        completedSetNumber: currentExercise.sets.length,
        totalSets: currentExercise.sets.length,
        isExerciseNowCompleted: true,
        restSeconds: currentExercise.restSeconds,
        exerciseName: currentExercise.exerciseName,
      }
    },
    [activeWorkout],
  )

  const resetTimedExercise = useCallback((exerciseIndex: number) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        exercises: prev.exercises.map((exercise, index) =>
          index === exerciseIndex && exercise.mode === 'timed'
            ? {
                ...exercise,
                sets: exercise.sets.map((set) => ({
                  ...set,
                  completed: false,
                  completedAt: undefined,
                })),
              }
            : exercise,
        ),
      }
    })
  }, [])

  const undoLastSet = useCallback((exerciseIndex: number) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        exercises: prev.exercises.map((ex, eIdx) => {
          if (eIdx !== exerciseIndex) return ex
          let lastCompletedIdx = -1
          for (let i = ex.sets.length - 1; i >= 0; i--) {
            if (ex.sets[i].completed) {
              lastCompletedIdx = i
              break
            }
          }
          if (lastCompletedIdx === -1) return ex
          return {
            ...ex,
            sets: ex.sets.map((s, sIdx) =>
              sIdx === lastCompletedIdx
                ? { ...s, completed: false, completedAt: undefined }
                : s,
            ),
          }
        }),
      }
    })
  }, [])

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
          let removeIdx = -1
          for (let i = ex.sets.length - 1; i >= 0; i--) {
            if (!ex.sets[i].completed) {
              removeIdx = i
              break
            }
          }
          if (removeIdx === -1) {
            removeIdx = ex.sets.length - 1
          }
          const nextSets = ex.sets
            .filter((_, idx) => idx !== removeIdx)
            .map((s, idx) => ({ ...s, setNumber: idx + 1 }))
          return {
            ...ex,
            sets: nextSets,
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

  const duplicateExercise = useCallback(
    (planId: string, exerciseId: string) => {
      const now = new Date().toISOString()
      setPlans((prev) =>
        prev.map((p) => {
          if (p.id !== planId) return p

          const exerciseIndex = p.exercises.findIndex(
            (exercise) => exercise.id === exerciseId,
          )
          if (exerciseIndex === -1) return p

          const exerciseToDuplicate = p.exercises[exerciseIndex]
          // La copia non appartiene al superset dell'originale: è un esercizio
          // nuovo e autonomo.
          const duplicatedExercise: Exercise = {
            ...exerciseToDuplicate,
            id: createId('ex'),
          }
          delete duplicatedExercise.supersetId
          const exercises = [...p.exercises]
          exercises.splice(exerciseIndex + 1, 0, duplicatedExercise)

          return { ...p, exercises, updatedAt: now }
        }),
      )
    },
    [],
  )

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

  /**
   * Superset: raggruppa gli esercizi selezionati (almeno 2) assegnando loro lo
   * stesso `supersetId`. L'ordine di esecuzione dentro il gruppo è l'ordine in
   * cui gli esercizi appaiono nella lista `exercises`; l'utente puòriordinarli
   * con le frecce su/giù e il gruppo si aggiorna di conseguenza.
   */
  const createSuperset = useCallback(
    (planId: string, exerciseIds: string[]) => {
      if (exerciseIds.length < 2) return
      const now = new Date().toISOString()
      setPlans((prev) =>
        prev.map((p) => {
          if (p.id !== planId) return p
          if (!exerciseIds.every((id) => p.exercises.some((ex) => ex.id === id)))
            return p

          const supersetId = createId('ss')
          return {
            ...p,
            updatedAt: now,
            exercises: p.exercises.map((ex) => {
              if (exerciseIds.includes(ex.id)) return { ...ex, supersetId }
              // un esercizio che entra in un gruppo esce dal precedente
              if (!ex.supersetId) return ex
              const copy: Exercise = { ...ex }
              delete copy.supersetId
              return copy
            }),
          }
        }),
      )
    },
    [],
  )

  /** Scioglie un superset: gli esercizi restano nella lista ma senza gruppo. */
  const ungroupSuperset = useCallback((planId: string, supersetId: string) => {
    const now = new Date().toISOString()
    setPlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? {
              ...p,
              updatedAt: now,
              exercises: p.exercises.map((ex) => {
                if (ex.supersetId !== supersetId) return ex
                // Il campo va rimosso, non impostato a undefined.
                const copy: Exercise = { ...ex }
                delete copy.supersetId
                return copy
              }),
            }
          : p,
      ),
    )
  }, [])

  // --- Backup & Reset ---
  const exportBackup = useCallback((): AppBackupPayload => {
    return createBackupPayload(plans, history, planImportNotices)
  }, [plans, history, planImportNotices])

  const importBackupFromJson = useCallback((jsonText: string): AppBackupPayload => {
    const parsed = validateAndParseBackup(jsonText)
    setPlans(parsed.plans)
    setHistory(parsed.history)
    setPlanImportNotices(parsed.planImportNotices ?? [])
    setActiveWorkout(null)
    return parsed
  }, [])

  const importSharedPlans = useCallback((jsonText: string): WorkoutPlan[] => {
    const sharedPlans = validateAndParsePlanShare(jsonText)
    const importedPlans = sharedPlans.map((plan) => ({
      ...plan,
      id: createId('plan'),
      exercises: plan.exercises.map((exercise) => ({
        ...exercise,
        id: createId('ex'),
      })),
    }))
    setPlans((prev) => [...prev, ...importedPlans])
    setPlanImportNotices((prev) => [
      {
        id: createId('plan-import'),
        importedCount: importedPlans.length,
        importedAt: Date.now(),
        planIds: importedPlans.map((plan) => plan.id),
      },
      ...prev,
    ])
    return importedPlans
  }, [])

  const deleteSession = useCallback((sessionId: string) => {
    setHistory((prev) => prev.filter((s) => s.id !== sessionId))
  }, [])

  const addTestPlans = useCallback(() => {
    const existingIds = new Set(plans.map((plan) => plan.id))
    const plansToAdd = cloneTestPlans().filter((plan) => !existingIds.has(plan.id))
    if (plansToAdd.length === 0) return 0

    setPlans((current) => {
      const currentIds = new Set(current.map((plan) => plan.id))
      const newPlans = plansToAdd.filter((plan) => !currentIds.has(plan.id))
      return newPlans.length > 0 ? [...current, ...newPlans] : current
    })
    return plansToAdd.length
  }, [plans])

  const deleteAllData = useCallback(() => {
    setPlans([])
    setHistory([])
    setPlanImportNotices([])
    setActiveWorkout(null)
    clearLegacyStorage()
  }, [])

  return {
    plans,
    savedExerciseSuggestions,
    history,
    planImportNotices,
    activeWorkout,
    getPlanLastSessionDate,
    getExerciseHistory,
    startWorkout,
    updateSetValues,
    completeNextSet,
    completeTimedExercise,
    resetTimedExercise,
    undoLastSet,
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
    duplicateExercise,
    reorderExercise,
    createSuperset,
    ungroupSuperset,
    exportBackup,
    importBackupFromJson,
    importSharedPlans,
    deleteSession,
    addTestPlans,
    deleteAllData,
  }
}
