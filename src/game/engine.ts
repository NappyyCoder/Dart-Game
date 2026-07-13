import type { DartHit, FinishRule, GameSettings, Player } from './types'

export interface ApplyDartResult {
  players: Player[]
  bust: boolean
  legWon: boolean
  checkoutPoints: number
  turnComplete: boolean
  pointsApplied: number
}

function isDouble(hit: DartHit): boolean {
  if (hit.segment === 0) return false
  if (hit.segment === 25) return hit.multiplier === 2
  return hit.multiplier === 2
}

export function evaluateDart(
  player: Player,
  hit: DartHit,
  settings: GameSettings,
  scoreAtTurnStart: number,
): { nextScore: number; opened: boolean; bust: boolean; legWon: boolean; pointsApplied: number } {
  let opened = player.hasOpened
  let pointsApplied = 0

  // Double-in: ignore scoring until a double is hit
  if (settings.doubleIn && !opened) {
    if (isDouble(hit)) {
      opened = true
      pointsApplied = hit.points
    } else {
      return {
        nextScore: player.score,
        opened: false,
        bust: false,
        legWon: false,
        pointsApplied: 0,
      }
    }
  } else {
    pointsApplied = hit.points
  }

  const nextScore = player.score - pointsApplied

  if (nextScore < 0) {
    return { nextScore: scoreAtTurnStart, opened: player.hasOpened, bust: true, legWon: false, pointsApplied: 0 }
  }

  if (nextScore === 0) {
    const finishOk =
      settings.finishRule === 'straight-out' || isDouble(hit)
    if (!finishOk) {
      return { nextScore: scoreAtTurnStart, opened: player.hasOpened, bust: true, legWon: false, pointsApplied: 0 }
    }
    return { nextScore: 0, opened, bust: false, legWon: true, pointsApplied }
  }

  // Double-out: cannot leave 1
  if (settings.finishRule === 'double-out' && nextScore === 1) {
    return { nextScore: scoreAtTurnStart, opened: player.hasOpened, bust: true, legWon: false, pointsApplied: 0 }
  }

  return { nextScore, opened, bust: false, legWon: false, pointsApplied }
}

export function applyDartToPlayer(
  players: Player[],
  playerIndex: number,
  hit: DartHit,
  settings: GameSettings,
  scoreAtTurnStart: number,
): ApplyDartResult {
  const player = players[playerIndex]
  const evaluation = evaluateDart(player, hit, settings, scoreAtTurnStart)
  const nextPlayers = players.map((p) => ({ ...p, stats: { ...p.stats }, currentTurnDarts: [...p.currentTurnDarts] }))
  const target = nextPlayers[playerIndex]

  target.currentTurnDarts = [...target.currentTurnDarts, hit]
  target.stats.dartsThrown += 1

  if (evaluation.bust) {
    target.score = scoreAtTurnStart
    target.hasOpened = players[playerIndex].hasOpened
    target.stats.busts += 1
    target.lastTurnTotal = 0
    const turnTotal = target.currentTurnDarts.reduce((s, d) => s + d.points, 0)
    // turn scored 0 due to bust
    void turnTotal
    return {
      players: nextPlayers,
      bust: true,
      legWon: false,
      checkoutPoints: 0,
      turnComplete: true,
      pointsApplied: 0,
    }
  }

  target.score = evaluation.nextScore
  target.hasOpened = evaluation.opened

  if (evaluation.legWon) {
    const checkoutPoints = scoreAtTurnStart
    target.stats.checkouts += 1
    target.stats.highestCheckout = Math.max(target.stats.highestCheckout, checkoutPoints)
    target.stats.totalScored += checkoutPoints
    target.stats.turnsPlayed += 1
    target.lastTurnTotal = target.currentTurnDarts.reduce((s, d) => s + d.points, 0)
    return {
      players: nextPlayers,
      bust: false,
      legWon: true,
      checkoutPoints,
      turnComplete: true,
      pointsApplied: evaluation.pointsApplied,
    }
  }

  const turnComplete = target.currentTurnDarts.length >= 3
  if (turnComplete) {
    const turnTotal = target.currentTurnDarts.reduce((s, d) => s + d.points, 0)
    // More accurate: difference from turn start
    const scored = scoreAtTurnStart - target.score
    target.lastTurnTotal = scored
    target.stats.totalScored += scored
    target.stats.turnsPlayed += 1
    if (turnTotal === 180 || scored === 180) {
      target.stats.oneEighties += 1
    }
  }

  return {
    players: nextPlayers,
    bust: false,
    legWon: false,
    checkoutPoints: 0,
    turnComplete,
    pointsApplied: evaluation.pointsApplied,
  }
}

export function legsToWin(matchLength: number): number {
  return Math.ceil(matchLength / 2)
}

export function averagePerTurn(player: Player): number {
  if (player.stats.turnsPlayed === 0) return 0
  return player.stats.totalScored / player.stats.turnsPlayed
}

export function threeDartAverage(player: Player): number {
  if (player.stats.dartsThrown === 0) return 0
  return (player.stats.totalScored / player.stats.dartsThrown) * 3
}

export function formatFinishRule(rule: FinishRule): string {
  return rule === 'double-out' ? 'Double Out' : 'Straight Out'
}
