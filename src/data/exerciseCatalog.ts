import exerciseCatalogCsv from '../../Petto-Schiena-Spalle-Braccia-Quadricipiti-Femorali.csv?raw'
import type { Exercise } from '../types/workout'

export const EXERCISE_FILTERS = [
  'Tutti',
  'I miei',
  'Petto',
  'Schiena',
  'Spalle',
  'Braccia',
  'Gambe',
  'Addome',
  'Cardio',
] as const

export type ExerciseFilter = (typeof EXERCISE_FILTERS)[number]

export type ExerciseCatalogGroup =
  | 'Petto'
  | 'Schiena'
  | 'Spalle'
  | 'Bicipiti'
  | 'Tricipiti'
  | 'Gambe e Glutei'
  | 'Polpacci'
  | 'Addome e Core'
  | 'Cardio e Funzionali'

export type ExerciseCatalogItem = Omit<
  Pick<
    Exercise,
    | 'mode'
    | 'sets'
    | 'targetReps'
    | 'restSeconds'
    | 'defaultWeight'
    | 'weightStep'
    | 'timerSeconds'
    | 'repeatCount'
    | 'changeSeconds'
    | 'transitionLabel'
  >,
  'mode'
> & {
  name: string
  group: ExerciseCatalogGroup
  mode: 'sets' | 'timed'
}

const TIMED_EXERCISES = new Set([
  'Plank',
  'Side plank',
  'Burpees',
  'Jumping jack',
  "Farmer's walk",
  'Mountain climber',
  'Tapis roulant',
  'Cyclette',
  'Ellittica',
  'Vogatore',
  'Corda',
])

const COMPOUND_EXERCISES = new Set([
  'Panca piana',
  'Panca inclinata',
  'Panca declinata',
  'Trazioni',
  'Rematore',
  'Rematore a T',
  'Stacco',
  'Military press',
  'Shoulder press',
  'Squat',
  'Front squat',
  'Stacco rumeno',
  'Stacco gambe tese',
  'Stacco sumo',
  'Pressa 45°',
  'Pressa orizzontale',
  'Hip thrust',
  'Affondi',
])

function parseCsvLine(line: string): string[] {
  const fields: string[] = []
  let field = ''
  let insideQuotes = false

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    if (character === '"') {
      if (insideQuotes && line[index + 1] === '"') {
        field += '"'
        index += 1
      } else {
        insideQuotes = !insideQuotes
      }
    } else if (character === ',' && !insideQuotes) {
      fields.push(field.trim())
      field = ''
    } else {
      field += character
    }
  }

  if (insideQuotes) {
    throw new Error('Il catalogo esercizi CSV contiene una riga non valida.')
  }

  fields.push(field.trim())
  return fields
}

function getCatalogGroup(
  column: string,
  name: string,
): ExerciseCatalogGroup {
  switch (column.trim().toLocaleLowerCase('it-IT')) {
    case 'petto':
      return 'Petto'
    case 'schiena':
      return 'Schiena'
    case 'spalle':
      return 'Spalle'
    case 'braccia':
      return /^curl\b/i.test(name) ? 'Bicipiti' : 'Tricipiti'
    case 'quadricipiti':
    case 'femorali':
    case 'glutei':
      return 'Gambe e Glutei'
    case 'polpacci e adduttori':
      return /^calf\b/i.test(name) ? 'Polpacci' : 'Gambe e Glutei'
    case 'core':
      return 'Addome e Core'
    case 'funzionali e cardio':
      return 'Cardio e Funzionali'
    default:
      throw new Error(`Gruppo esercizi CSV non riconosciuto: ${column}`)
  }
}

function createCatalogItem(
  name: string,
  group: ExerciseCatalogGroup,
): ExerciseCatalogItem {
  const isTimed = TIMED_EXERCISES.has(name)
  const isCompound = COMPOUND_EXERCISES.has(name)
  const isCalfExercise = group === 'Polpacci'
  const isCoreExercise = group === 'Addome e Core'
  const isCardioMachine = [
    'Tapis roulant',
    'Cyclette',
    'Ellittica',
    'Vogatore',
  ].includes(name)

  return {
    name,
    group,
    mode: isTimed ? 'timed' : 'sets',
    sets: isCardioMachine ? 1 : isCompound ? 4 : 3,
    targetReps: isTimed
      ? 'A tempo'
      : isCoreExercise
        ? '12-15'
        : isCalfExercise
          ? '10-15'
          : isCompound
            ? '6-10'
            : '10-12',
    restSeconds: isTimed ? 45 : isCompound ? 120 : isCoreExercise ? 60 : 90,
    defaultWeight: 0,
    weightStep: isCalfExercise ? 1 : 2.5,
    ...(isTimed
      ? {
          timerSeconds: isCardioMachine ? 600 : 30,
          repeatCount: isCardioMachine ? 1 : 3,
          changeSeconds: isCardioMachine ? 0 : 10,
          transitionLabel: 'rest' as const,
        }
      : {}),
  }
}

function parseExerciseCatalog(csv: string): ExerciseCatalogItem[] {
  const [headerLine, ...rows] = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  if (!headerLine) {
    throw new Error('Il catalogo esercizi CSV è vuoto.')
  }

  const headers = parseCsvLine(headerLine)
  const items: ExerciseCatalogItem[] = []

  for (const row of rows) {
    const values = parseCsvLine(row)
    headers.forEach((header, index) => {
      const name = values[index]?.trim()
      if (!name) return
      items.push(createCatalogItem(name, getCatalogGroup(header, name)))
    })
  }

  return items
}

export const EXERCISE_CATALOG = parseExerciseCatalog(exerciseCatalogCsv)
