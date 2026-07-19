const ROSTER_KEY = 'dartboard-roster-v1'

export function loadRoster(): string[] {
  try {
    const raw = localStorage.getItem(ROSTER_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((n) => String(n).trim())
      .filter(Boolean)
      .slice(0, 8)
  } catch {
    return []
  }
}

export function saveRoster(names: string[]) {
  try {
    const cleaned = names.map((n) => n.trim()).filter(Boolean).slice(0, 8)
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
  } catch {
    // ignore
  }
}
