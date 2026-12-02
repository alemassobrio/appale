const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric',
  month: 'short',
})

const FULL_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatRelativeDate(timestamp: number | null): string {
  if (!timestamp) return 'Mai svolto'

  const target = new Date(timestamp)
  const now = new Date()

  const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate())
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  const diffDays = Math.round((today.getTime() - targetDay.getTime()) / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return 'Oggi'
  if (diffDays === 1) return 'Ieri'
  if (diffDays > 1 && diffDays <= 6) {
    return `${diffDays} giorni fa · ${SHORT_DATE_FORMATTER.format(target)}`
  }

  return SHORT_DATE_FORMATTER.format(target)
}

export function formatShortDate(timestamp: number): string {
  return SHORT_DATE_FORMATTER.format(new Date(timestamp))
}

export function formatDateTime(timestamp: number): string {
  return FULL_DATE_TIME_FORMATTER.format(new Date(timestamp))
}

export function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function formatDurationMinutes(startedAt: number, endedAt: number): string {
  const diffMin = Math.max(1, Math.round((endedAt - startedAt) / 60000))
  if (diffMin < 60) return `${diffMin} min`
  const hours = Math.floor(diffMin / 60)
  const mins = diffMin % 60
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}
