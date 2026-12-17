import { normalizeLook } from './profile'
import type { PlayerLook } from './types'

const ROSTER_KEY = 'dartboard-roster-v2'
const ROSTER_KEY_V1 = 'dartboard-roster-v1'

export interface RosterPlayer extends PlayerLook {
  name: string
}

function coerce(item: unknown, index: number): RosterPlayer | null {
  if (typeof item === 'string') {
    const name = item.trim()
    if (!name) return null
    return { name, ...normalizeLook(undefined, index) }
  }
  if (!item || typeof item !== 'object') return null
  const record = item as Partial<RosterPlayer>
  const name = String(record.name ?? '').trim()
  if (!name) return null
  return { name, ...normalizeLook(record, index) }
}

export function loadRoster(): RosterPlayer[] {
  try {
    const raw = localStorage.getItem(ROSTER_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (!Array.isArray(parsed)) return []
      return parsed
        .map((item, index) => coerce(item, index))
        .filter((p): p is RosterPlayer => Boolean(p))
        .slice(0, 8)
    }

    const legacy = localStorage.getItem(ROSTER_KEY_V1)
    if (!legacy) return []
    const parsed = JSON.parse(legacy) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((item, index) => coerce(item, index))
      .filter((p): p is RosterPlayer => Boolean(p))
      .slice(0, 8)
  } catch {
    return []
  }
}

export function saveRoster(players: RosterPlayer[]) {
  try {
    const cleaned = players
      .map((player, index) => {
        const name = player.name.trim()
        if (!name) return null
        return { name, ...normalizeLook(player, index) }
      })
      .filter((p): p is RosterPlayer => Boolean(p))
      .slice(0, 8)
    if (cleaned.length === 0) {
      localStorage.removeItem(ROSTER_KEY)
      return
    }
    localStorage.setItem(ROSTER_KEY, JSON.stringify(cleaned))
  } catch {
    // ignore
  }
}

export function clearRoster() {
  try {
    localStorage.removeItem(ROSTER_KEY)
    localStorage.removeItem(ROSTER_KEY_V1)
  } catch {
    // ignore
  }
}
