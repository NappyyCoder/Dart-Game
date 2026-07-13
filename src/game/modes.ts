import {
  CRICKET_TARGETS,
  type DartHit,
  type DrinkEvent,
  type GameSettings,
  type Player,
  type SmokeEvent,
} from './types'

export interface ModeDartResult {
  players: Player[]
  turnComplete: boolean
  matchWon: boolean
  bust: boolean
  event: 'hit' | 'bust' | 'progress' | 'combo' | 'shanghai' | 'match' | 'drink' | 'smoke'
  statusMessage: string | null
  pointsThisDart: number
  drinkEvent?: DrinkEvent | null
  smokeEvent?: SmokeEvent | null
}

function clonePlayers(players: Player[]): Player[] {
  return players.map((p) => ({
    ...p,
    stats: { ...p.stats },
    currentTurnDarts: [...p.currentTurnDarts],
    cricketMarks: { ...p.cricketMarks },
  }))
}

function isValidAtcHit(hit: DartHit, target: number, doublesOnly: boolean): boolean {
  if (hit.segment !== target) return false
  if (doublesOnly) {
    if (target === 25) return hit.multiplier === 2
    return hit.multiplier === 2
  }
  return true
}

export function applyAroundTheClockDart(
  players: Player[],
  playerIndex: number,
  hit: DartHit,
  settings: GameSettings,
): ModeDartResult {
  const next = clonePlayers(players)
  const player = next[playerIndex]
  player.currentTurnDarts = [...player.currentTurnDarts, hit]
  player.stats.dartsThrown += 1

  const target = player.atcTarget
  const hitOk = isValidAtcHit(hit, target, settings.atcDoublesOnly)

  let statusMessage: string | null = null
  let event: ModeDartResult['event'] = 'hit'

  if (hitOk) {
    const finishTarget = settings.atcIncludeBull ? 25 : 20
    if (target === 20 && settings.atcIncludeBull) {
      player.atcTarget = 25
      statusMessage = '20 locked — bull to finish!'
      event = 'progress'
    } else if (target === finishTarget) {
      player.atcTarget = finishTarget + 1
      player.stats.turnsPlayed += 1
      player.lastTurnTotal = player.currentTurnDarts.length
      return {
        players: next,
        turnComplete: true,
        matchWon: true,
        bust: false,
        event: 'match',
        statusMessage: 'Around the clock complete!',
        pointsThisDart: hit.points,
      }
    } else {
      player.atcTarget = target + 1
      statusMessage = `Hit ${target}! Next: ${player.atcTarget}`
      event = 'progress'
    }
    player.score = player.atcTarget // display next target as "score"
  }

  const turnComplete = player.currentTurnDarts.length >= 3
  if (turnComplete) {
    player.stats.turnsPlayed += 1
    player.lastTurnTotal = player.currentTurnDarts.filter((d) =>
      isValidAtcHit(d, d.segment, settings.atcDoublesOnly),
    ).length
  }

  return {
    players: next,
    turnComplete,
    matchWon: false,
    bust: false,
    event,
    statusMessage,
    pointsThisDart: hitOk ? hit.points : 0,
  }
}

function marksNeeded(hit: DartHit): number {
  if (hit.segment === 0) return 0
  return hit.multiplier
}

function cricketValue(segment: number): number {
  return segment === 25 ? 25 : segment
}

function allClosed(player: Player): boolean {
  return CRICKET_TARGETS.every((t) => (player.cricketMarks[t] ?? 0) >= 3)
}

function opponentHasClosed(players: Player[], exceptIndex: number, target: number): boolean {
  return players.every((p, i) => i === exceptIndex || (p.cricketMarks[target] ?? 0) >= 3)
}

export function applyCricketDart(
  players: Player[],
  playerIndex: number,
  hit: DartHit,
  scoreAtTurnStart: number,
): ModeDartResult {
  const next = clonePlayers(players)
  const player = next[playerIndex]
  player.currentTurnDarts = [...player.currentTurnDarts, hit]
  player.stats.dartsThrown += 1

  const segment = hit.segment === 25 ? 25 : hit.segment
  const isTarget = CRICKET_TARGETS.includes(segment as (typeof CRICKET_TARGETS)[number])

  let statusMessage: string | null = null
  let event: ModeDartResult['event'] = 'hit'
  let pointsThisDart = 0

  if (isTarget && hit.segment !== 0) {
    let marks = marksNeeded(hit)
    let current = player.cricketMarks[segment] ?? 0

    while (marks > 0) {
      if (current < 3) {
        current += 1
        marks -= 1
        if (current === 3) {
          statusMessage = `Closed ${segment === 25 ? 'Bull' : segment}!`
          event = 'combo'
        }
      } else if (!opponentHasClosed(next, playerIndex, segment)) {
        const pts = cricketValue(segment)
        player.score += pts
        player.stats.totalScored += pts
        pointsThisDart += pts
        statusMessage = `+${pts} on ${segment === 25 ? 'Bull' : segment}`
        event = 'progress'
        marks -= 1
      } else {
        marks = 0
      }
    }
    player.cricketMarks[segment] = current
  }

  const turnComplete = player.currentTurnDarts.length >= 3
  if (turnComplete) {
    player.stats.turnsPlayed += 1
    player.lastTurnTotal = Math.max(0, player.score - scoreAtTurnStart)
  }

  const won =
    allClosed(player) && next.every((p, i) => i === playerIndex || p.score <= player.score)

  if (won) {
    return {
      players: next,
      turnComplete: true,
      matchWon: true,
      bust: false,
      event: 'match',
      statusMessage: 'Cricket complete!',
      pointsThisDart,
    }
  }

  return {
    players: next,
    turnComplete,
    matchWon: false,
    bust: false,
    event,
    statusMessage,
    pointsThisDart,
  }
}

export function applyShanghaiDart(
  players: Player[],
  playerIndex: number,
  hit: DartHit,
  shanghaiRound: number,
): ModeDartResult {
  const next = clonePlayers(players)
  const player = next[playerIndex]
  player.currentTurnDarts = [...player.currentTurnDarts, hit]
  player.stats.dartsThrown += 1

  let pointsThisDart = 0
  let statusMessage: string | null = null
  let event: ModeDartResult['event'] = 'hit'
  let shanghaiWin = false

  if (hit.segment === shanghaiRound) {
    pointsThisDart = hit.points
    player.score += pointsThisDart
    player.stats.totalScored += pointsThisDart
    statusMessage = `+${pointsThisDart} on ${shanghaiRound}`
    event = 'progress'

    const turnHits = player.currentTurnDarts.filter((d) => d.segment === shanghaiRound)
    const hasS = turnHits.some((d) => d.multiplier === 1)
    const hasD = turnHits.some((d) => d.multiplier === 2)
    const hasT = turnHits.some((d) => d.multiplier === 3)
    if (hasS && hasD && hasT) {
      shanghaiWin = true
      statusMessage = `SHANGHAI on ${shanghaiRound}!`
      event = 'shanghai'
    }
  }

  const turnComplete = player.currentTurnDarts.length >= 3 || shanghaiWin
  if (turnComplete && !shanghaiWin) {
    player.stats.turnsPlayed += 1
    const turnPts = player.currentTurnDarts
      .filter((d) => d.segment === shanghaiRound)
      .reduce((s, d) => s + d.points, 0)
    player.lastTurnTotal = turnPts
  }

  if (shanghaiWin) {
    player.stats.turnsPlayed += 1
    player.lastTurnTotal = player.currentTurnDarts
      .filter((d) => d.segment === shanghaiRound)
      .reduce((s, d) => s + d.points, 0)
    return {
      players: next,
      turnComplete: true,
      matchWon: true,
      bust: false,
      event: 'shanghai',
      statusMessage,
      pointsThisDart,
    }
  }

  return {
    players: next,
    turnComplete,
    matchWon: false,
    bust: false,
    event,
    statusMessage,
    pointsThisDart,
  }
}

function addDrinks(player: Player, n: number) {
  player.drinksTaken += n
}

function isFinishingDouble(hit: DartHit): boolean {
  if (hit.segment === 0) return false
  if (hit.segment === 25) return hit.multiplier === 2
  return hit.multiplier === 2
}

export function applyPubNightDart(
  players: Player[],
  playerIndex: number,
  hit: DartHit,
  settings: GameSettings,
  scoreAtTurnStart: number,
): ModeDartResult {
  const next = clonePlayers(players)
  const player = next[playerIndex]
  player.currentTurnDarts = [...player.currentTurnDarts, hit]
  player.stats.dartsThrown += 1

  const others = next.map((p, i) => ({ p, i })).filter(({ i }) => i !== playerIndex)
  const nextPlayer = next[(playerIndex + 1) % next.length]

  let drinkEvent: DrinkEvent
  let drinksThisDart = 0

  const missCount = player.currentTurnDarts.filter((d) => d.segment === 0).length

  if (hit.segment === 0) {
    addDrinks(player, 1)
    drinksThisDart = 1
    if (missCount >= 3) {
      addDrinks(player, 2)
      drinksThisDart = 3
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'chug',
        message: `${player.name} — three misses! CHUG! (+3)`,
        drinks: 3,
        actorName: player.name,
        targetNames: [player.name],
      }
    } else {
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'sip',
        message: `${player.name} missed — take a sip!`,
        drinks: 1,
        actorName: player.name,
        targetNames: [player.name],
      }
    }
  } else if (hit.segment === 25 && hit.multiplier === 2) {
    for (const { p } of others.concat([{ p: player, i: playerIndex }])) {
      addDrinks(p, 1)
    }
    drinksThisDart = 1
    drinkEvent = {
      id: crypto.randomUUID(),
      kind: 'party',
      message:
        next.length === 1
          ? `BULL! Solo cheers — ${player.name} drinks!`
          : `BULL! Everyone drinks — cheers!`,
      drinks: 1,
      actorName: player.name,
      targetNames: next.map((p) => p.name),
    }
  } else if (hit.segment === 25) {
    addDrinks(player, 1)
    drinksThisDart = 1
    drinkEvent = {
      id: crypto.randomUUID(),
      kind: 'sip',
      message: `${player.name} hit outer bull — sip!`,
      drinks: 1,
      actorName: player.name,
      targetNames: [player.name],
    }
  } else if (hit.multiplier === 3) {
    if (others.length === 0) {
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'safe',
        message: `TRIPLE ${hit.segment}! Nobody else at the table — you're clear.`,
        drinks: 0,
        actorName: player.name,
        targetNames: [],
      }
    } else {
      for (const { p } of others) {
        addDrinks(p, 1)
        player.drinksGiven += 1
      }
      drinksThisDart = others.length
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'party',
        message: `TRIPLE ${hit.segment}! Everyone else drinks!`,
        drinks: 1,
        actorName: player.name,
        targetNames: others.map(({ p }) => p.name),
      }
    }
  } else if (hit.multiplier === 2) {
    if (next.length === 1) {
      addDrinks(player, 1)
      drinksThisDart = 1
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'sip',
        message: `Double ${hit.segment}! Table of one — that's you.`,
        drinks: 1,
        actorName: player.name,
        targetNames: [player.name],
      }
    } else {
      addDrinks(nextPlayer, 1)
      player.drinksGiven += 1
      drinksThisDart = 1
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'give',
        message: `Double ${hit.segment}! ${nextPlayer.name} drinks!`,
        drinks: 1,
        actorName: player.name,
        targetNames: [nextPlayer.name],
      }
    }
  } else if (hit.segment === 1) {
    addDrinks(player, 1)
    drinksThisDart = 1
    drinkEvent = {
      id: crypto.randomUUID(),
      kind: 'sip',
      message: `${player.name} hit the bed (1) — drink up!`,
      drinks: 1,
      actorName: player.name,
      targetNames: [player.name],
    }
  } else {
    drinkEvent = {
      id: crypto.randomUUID(),
      kind: 'safe',
      message: `Nice single ${hit.segment} — you're safe!`,
      drinks: 0,
      actorName: player.name,
      targetNames: [],
    }
  }

  // 301 countdown scoring (same bust / double-out rules as X01)
  const points = hit.points
  const nextScore = player.score - points
  let bust = false
  let matchWon = false
  let scoredThisDart = 0

  if (points > 0) {
    if (nextScore < 0) {
      bust = true
    } else if (nextScore === 0) {
      const finishOk = settings.finishRule === 'straight-out' || isFinishingDouble(hit)
      if (!finishOk) bust = true
      else matchWon = true
    } else if (settings.finishRule === 'double-out' && nextScore === 1) {
      bust = true
    }
  }

  if (bust) {
    player.score = scoreAtTurnStart
    player.stats.busts += 1
    player.lastTurnTotal = 0
    drinkEvent = {
      ...drinkEvent,
      message: `BUST! ${drinkEvent.message}`,
    }
    return {
      players: next,
      turnComplete: true,
      matchWon: false,
      bust: true,
      event: 'drink',
      statusMessage: drinkEvent.message,
      pointsThisDart: drinksThisDart,
      drinkEvent,
    }
  }

  if (points > 0) {
    player.score = nextScore
    scoredThisDart = points
    player.stats.totalScored += points
  }

  if (matchWon) {
    player.stats.checkouts += 1
    player.stats.highestCheckout = Math.max(player.stats.highestCheckout, scoreAtTurnStart)
    player.stats.turnsPlayed += 1
    player.lastTurnTotal = scoreAtTurnStart
    drinkEvent = {
      ...drinkEvent,
      message: `${player.name} checked out! ${drinkEvent.message}`,
    }
    return {
      players: next,
      turnComplete: true,
      matchWon: true,
      bust: false,
      event: 'drink',
      statusMessage: drinkEvent.message,
      pointsThisDart: scoredThisDart,
      drinkEvent,
    }
  }

  const turnComplete = player.currentTurnDarts.length >= 3
  if (turnComplete) {
    player.stats.turnsPlayed += 1
    player.lastTurnTotal = Math.max(0, scoreAtTurnStart - player.score)
  }

  return {
    players: next,
    turnComplete,
    matchWon: false,
    bust: false,
    event: 'drink',
    statusMessage: drinkEvent.message,
    pointsThisDart: scoredThisDart,
    drinkEvent,
  }
}

function addPuffs(player: Player, n: number) {
  player.score += n
  player.stats.totalScored += n
}

export function applySmokeSessionDart(
  players: Player[],
  playerIndex: number,
  hit: DartHit,
): ModeDartResult {
  const next = clonePlayers(players)
  const player = next[playerIndex]
  player.currentTurnDarts = [...player.currentTurnDarts, hit]
  player.stats.dartsThrown += 1

  const others = next.map((p, i) => ({ p, i })).filter(({ i }) => i !== playerIndex)
  const nextPlayer = next[(playerIndex + 1) % next.length]

  let smokeEvent: SmokeEvent
  let puffsThisDart = 0
  const missCount = player.currentTurnDarts.filter((d) => d.segment === 0).length

  if (hit.segment === 0) {
    addPuffs(player, 1)
    puffsThisDart = 1
    if (missCount >= 3) {
      addPuffs(player, 2)
      puffsThisDart = 3
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'hotbox',
        message: `${player.name} — three misses! HOTBOX! (+3)`,
        puffs: 3,
        actorName: player.name,
        targetNames: [player.name],
      }
    } else {
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'puff',
        message: `${player.name} missed — take a puff!`,
        puffs: 1,
        actorName: player.name,
        targetNames: [player.name],
      }
    }
  } else if (hit.segment === 25 && hit.multiplier === 2) {
    for (const { p } of others.concat([{ p: player, i: playerIndex }])) {
      addPuffs(p, 1)
    }
    puffsThisDart = 1
    smokeEvent = {
      id: crypto.randomUUID(),
      kind: 'cloud',
      message:
        next.length === 1
          ? `BULL! Solo cloud — ${player.name} puffs!`
          : `BULL! Cloud session — everyone puffs!`,
      puffs: 1,
      actorName: player.name,
      targetNames: next.map((p) => p.name),
    }
  } else if (hit.segment === 25) {
    addPuffs(player, 1)
    puffsThisDart = 1
    smokeEvent = {
      id: crypto.randomUUID(),
      kind: 'puff',
      message: `${player.name} hit outer bull — puff!`,
      puffs: 1,
      actorName: player.name,
      targetNames: [player.name],
    }
  } else if (hit.multiplier === 3) {
    if (others.length === 0) {
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'clear',
        message: `TRIPLE ${hit.segment}! Nobody else in the circle — lungs clear.`,
        puffs: 0,
        actorName: player.name,
        targetNames: [],
      }
    } else {
      for (const { p } of others) {
        addPuffs(p, 1)
        player.puffsGiven += 1
      }
      puffsThisDart = others.length
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'cloud',
        message: `TRIPLE ${hit.segment}! Pass around the circle!`,
        puffs: 1,
        actorName: player.name,
        targetNames: others.map(({ p }) => p.name),
      }
    }
  } else if (hit.multiplier === 2) {
    if (next.length === 1) {
      addPuffs(player, 1)
      puffsThisDart = 1
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'puff',
        message: `Double ${hit.segment}! Table of one — that's your puff.`,
        puffs: 1,
        actorName: player.name,
        targetNames: [player.name],
      }
    } else {
      addPuffs(nextPlayer, 1)
      player.puffsGiven += 1
      puffsThisDart = 1
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'pass',
        message: `Double ${hit.segment}! Pass to ${nextPlayer.name}!`,
        puffs: 1,
        actorName: player.name,
        targetNames: [nextPlayer.name],
      }
    }
  } else if (hit.segment === 13) {
    // unlucky 13 — extra thematic puff
    addPuffs(player, 1)
    puffsThisDart = 1
    smokeEvent = {
      id: crypto.randomUUID(),
      kind: 'puff',
      message: `${player.name} hit 13 — unlucky puff!`,
      puffs: 1,
      actorName: player.name,
      targetNames: [player.name],
    }
  } else {
    smokeEvent = {
      id: crypto.randomUUID(),
      kind: 'clear',
      message: `Clean single ${hit.segment} — lungs clear!`,
      puffs: 0,
      actorName: player.name,
      targetNames: [],
    }
  }

  const turnComplete = player.currentTurnDarts.length >= 3
  if (turnComplete) {
    player.stats.turnsPlayed += 1
    player.lastTurnTotal = puffsThisDart
  }

  return {
    players: next,
    turnComplete,
    matchWon: false,
    bust: false,
    event: 'smoke',
    statusMessage: smokeEvent.message,
    pointsThisDart: puffsThisDart,
    smokeEvent,
  }
}

export function startingScoreForMode(settings: GameSettings): number {
  switch (settings.gameMode) {
    case 'x01':
      return settings.startingScore
    case 'around-the-clock':
      return 1
    case 'cricket':
    case 'shanghai':
    case 'smoke-session':
      return 0
    case 'pub-night':
      return settings.startingScore
  }
}

export function modeHint(
  player: Player,
  settings: GameSettings,
  shanghaiRound: number,
  pubRound = 1,
  smokeRound = 1,
): string | null {
  switch (settings.gameMode) {
    case 'around-the-clock': {
      const t = player.atcTarget
      if (t > 25 || (t > 20 && !settings.atcIncludeBull)) return null
      const label = t === 25 ? 'Bull' : String(t)
      return settings.atcDoublesOnly ? `Hit double ${label}` : `Hit ${label}`
    }
    case 'cricket': {
      const open = CRICKET_TARGETS.filter((t) => (player.cricketMarks[t] ?? 0) < 3)
      if (!open.length) return 'All closed — hold the lead'
      return `Open: ${open.map((t) => (t === 25 ? 'Bull' : t)).join(', ')}`
    }
    case 'shanghai':
      return `Round ${shanghaiRound} — score on ${shanghaiRound} only (S+D+T = Shanghai)`
    case 'pub-night':
      return `${settings.startingScore} · Round ${pubRound} · Miss=sip · Double=give · Bull=cheers · Double-out`
    case 'smoke-session':
      return `Round ${smokeRound}/${settings.smokeRounds} · Miss=puff · Double=pass · Triple=circle · Bull=cloud`
    default:
      return null
  }
}
