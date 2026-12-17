import type { DartHit, GameMode, ScoreCallKind } from './types'

export interface ScoreDraft {
  kind: ScoreCallKind
  label: string
  detail: string
}

export const SCORE_CALL_MS: Record<ScoreCallKind, number> = {
  nice: 900,
  great: 1200,
  bull: 1500,
  ton: 1700,
  huge: 1900,
  'one-eighty': 2300,
}

const RANK: Record<ScoreCallKind, number> = {
  nice: 1,
  great: 2,
  bull: 3,
  ton: 4,
  huge: 5,
  'one-eighty': 6,
}

export type DartTone = 'max' | 'big' | 'hot' | 'miss' | 'normal'

export function dartTone(hit: DartHit): DartTone {
  if (hit.segment === 0 || hit.points === 0) return 'miss'
  if (hit.segment === 25 && hit.multiplier === 2) return 'max'
  if (hit.multiplier === 3 || hit.points >= 50) return 'big'
  if (hit.multiplier === 2 || hit.segment === 25 || hit.points >= 20) return 'hot'
  return 'normal'
}

export function isBigScoreCall(kind: ScoreCallKind): boolean {
  return RANK[kind] >= RANK.ton
}

function classifyDart(hit: DartHit): ScoreDraft | null {
  if (hit.segment === 0 || hit.points === 0) return null
  if (hit.segment === 25 && hit.multiplier === 2) {
    return { kind: 'bull', label: 'BULL', detail: 'BULLSEYE' }
  }
  if (hit.segment === 25) {
    return { kind: 'nice', label: '25', detail: 'OUTER BULL' }
  }
  if (hit.multiplier === 3 && hit.segment === 20) {
    return { kind: 'great', label: 'T20', detail: 'TREBLE TWENTY' }
  }
  if (hit.multiplier === 3 && hit.points >= 45) {
    return { kind: 'great', label: hit.label, detail: 'TRIPLE' }
  }
  if (hit.multiplier === 2 && hit.segment === 20) {
    return { kind: 'nice', label: 'D20', detail: 'DOUBLE TOP' }
  }
  if (hit.points >= 40) {
    return { kind: 'nice', label: hit.label, detail: 'HIGH DART' }
  }
  return null
}

function classifyVisit(total: number): ScoreDraft | null {
  if (total >= 180) {
    return { kind: 'one-eighty', label: '180', detail: 'ONE HUNDRED AND EIGHTY' }
  }
  if (total >= 140) {
    return { kind: 'huge', label: String(total), detail: total >= 160 ? 'HUGE SCORE' : 'BIG SCORE' }
  }
  if (total >= 100) return { kind: 'ton', label: 'TON', detail: String(total) }
  if (total >= 85) return { kind: 'great', label: String(total), detail: 'HIGH SCORE' }
  return null
}

function stronger(primary: ScoreDraft | null, extra: ScoreDraft | null): ScoreDraft | null {
  if (!primary) return extra
  if (!extra) return primary
  return RANK[primary.kind] >= RANK[extra.kind] ? primary : extra
}

export function pickScoreCall(input: {
  hit: DartHit
  darts: DartHit[]
  turnComplete: boolean
  bust: boolean
  event: string
  mode: GameMode
}): ScoreDraft | null {
  const { hit, darts, turnComplete, bust, event, mode } = input
  if (bust || hit.segment === 0) return null
  if (event === 'match' || event === 'shanghai') return null

  if (mode === 'around-the-clock' && event === 'progress') {
    return { kind: 'great', label: 'ON IT', detail: hit.label }
  }

  const visitTotal = darts.reduce((sum, dart) => sum + dart.points, 0)
  const visit =
    turnComplete && mode !== 'around-the-clock' ? classifyVisit(visitTotal) : null

  if (event === 'combo') return visit

  const party = mode === 'pub-night' || mode === 'smoke-session'
  const dart = party ? null : classifyDart(hit)
  return stronger(visit, dart)
}
