import type { GameMode, Player } from './types'

export const MILESTONE_THRESHOLDS = [200, 100, 50] as const
export type MilestoneThreshold = (typeof MILESTONE_THRESHOLDS)[number]

export interface StandingRow {
  player: Player
  index: number
  place: number
  /** Lower is better for countdown / smoke; higher is better otherwise. */
  sortValue: number
}

export interface MilestoneClaim {
  playerId: string
  playerName: string
}

export type ClaimedMilestones = Partial<Record<MilestoneThreshold, MilestoneClaim>>

export interface MilestoneEvent {
  id: string
  threshold: MilestoneThreshold
  playerId: string
  playerName: string
}

function placeLabel(place: number): string {
  if (place === 1) return '1st'
  if (place === 2) return '2nd'
  if (place === 3) return '3rd'
  return `${place}th`
}

export { placeLabel }

/** Sort key for live standings. Higher `better` means this value should sort first. */
function standingMetric(player: Player, mode: GameMode): { value: number; better: 'low' | 'high' } {
  switch (mode) {
    case 'x01':
    case 'pub-night':
    case 'card-table':
      return { value: player.score, better: 'low' }
    case 'around-the-clock':
      return { value: player.atcTarget, better: 'high' }
    case 'smoke-session':
      return { value: player.score, better: 'low' }
    case 'cricket':
    case 'shanghai':
    default:
      return { value: player.score, better: 'high' }
  }
}

export function buildStandings(players: Player[], mode: GameMode): StandingRow[] {
  const decorated = players.map((player, index) => {
    const metric = standingMetric(player, mode)
    return { player, index, metric }
  })

  decorated.sort((a, b) => {
    if (a.metric.better === 'low') {
      if (a.metric.value !== b.metric.value) return a.metric.value - b.metric.value
    } else if (a.metric.value !== b.metric.value) {
      return b.metric.value - a.metric.value
    }
    // X01: more legs won breaks ties toward the lead.
    if (mode === 'x01' && a.player.legsWon !== b.player.legsWon) {
      return b.player.legsWon - a.player.legsWon
    }
    return a.index - b.index
  })

  const rows: StandingRow[] = []
  for (let i = 0; i < decorated.length; i++) {
    const current = decorated[i]
    const prev = rows[i - 1]
    const sameAsPrev =
      prev &&
      standingMetric(prev.player, mode).value === current.metric.value &&
      (mode !== 'x01' || prev.player.legsWon === current.player.legsWon)
    const place = sameAsPrev ? prev.place : i + 1
    rows.push({
      player: current.player,
      index: current.index,
      place,
      sortValue: current.metric.value,
    })
  }
  return rows
}

export function supportsCountdownMilestones(mode: GameMode, startingScore: number): boolean {
  return (mode === 'x01' || mode === 'pub-night' || mode === 'card-table') && startingScore >= 50
}

/** Thresholds that matter for this match's starting score. */
export function activeMilestoneThresholds(startingScore: number): MilestoneThreshold[] {
  return MILESTONE_THRESHOLDS.filter((t) => startingScore > t)
}

/**
 * Find newly crossed first-under milestones for one player dart.
 * Awards every unclaimed threshold they crossed on this throw.
 */
export function detectMilestoneClaims(
  prevScore: number,
  nextScore: number,
  claimed: ClaimedMilestones,
  startingScore: number,
  playerId: string,
  playerName: string,
): { claimed: ClaimedMilestones; events: MilestoneEvent[] } {
  const nextClaimed = { ...claimed }
  const events: MilestoneEvent[] = []
  if (nextScore >= prevScore) return { claimed: nextClaimed, events }

  for (const threshold of activeMilestoneThresholds(startingScore)) {
    if (nextClaimed[threshold]) continue
    if (prevScore >= threshold && nextScore < threshold) {
      nextClaimed[threshold] = { playerId, playerName }
      events.push({
        id: crypto.randomUUID(),
        threshold,
        playerId,
        playerName,
      })
    }
  }
  return { claimed: nextClaimed, events }
}
