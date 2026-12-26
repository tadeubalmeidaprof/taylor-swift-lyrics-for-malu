import { expireIfNeeded, type LocalGame } from './offline/localGame'

export type Mode = 'daily' | 'training'
export type Round = LocalGame & { day: string; completedBefore?: number; elapsed?: number }
const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bahia' })
export const today = () => date.format(new Date())
export const previousDay = (day: string) => date.format(Date.parse(day + 'T12:00Z') - 86400000)
const key = (mode: Mode) => 'swifter-modes-v1-' + mode

// Older saves counted attempts. Only the last result can be verified.
export function dailyStreak(round: Round | null, day = today()) {
  if (!round || round.training) return 0
  const before = round.completedBefore ?? 0
  if (round.status === 'completed' && round.foundPositions.length === round.song.wordCount) {
    return round.day === day || round.day === previousDay(day) ? before + 1 : 0
  }
  return round.day === day && current(round).status === 'active' ? before : 0
}

export function read(mode: Mode): Round | null {
  try {
    const raw = localStorage.getItem(key(mode))
    const round = raw && JSON.parse(raw)
    return round?.id &&
      Array.isArray(round.song?.normalizedTokens) &&
      Array.isArray(round.foundPositions)
      ? round
      : null
  } catch {
    return null
  }
}

export function current(round: Round): Round {
  if (round.status !== 'active') return round
  const checked = expireIfNeeded(round)
  if (!round.training && round.day !== today()) {
    return { ...round, status: 'expired', pausedAt: null }
  }
  return checked as Round
}

export function save(round: Round) {
  const mode = round.training ? 'training' : 'daily'
  const old = read(mode)
  if (
    mode === 'daily' &&
    old &&
    old.day >= round.day &&
    (old.id !== round.id ||
      old.status !== 'active' ||
      old.foundPositions.length > round.foundPositions.length)
  ) {
    return current(old)
  }
  const next = current(round)
  if (next.status !== 'active' && next.elapsed === undefined) {
    next.elapsed =
      next.song.timeLimitSeconds - Math.max(0, Math.ceil((next.expiresAt - Date.now()) / 1000))
  }
  localStorage.setItem(key(mode), JSON.stringify(next))
  return next
}
