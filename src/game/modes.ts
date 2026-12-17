import {
  copyPlayer,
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
  return players.map((player) => copyPlayer(player))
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
  visitLength = 3,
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

  const turnComplete = player.currentTurnDarts.length >= visitLength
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
  visitLength = 3,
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

  const turnComplete = player.currentTurnDarts.length >= visitLength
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
  visitLength = 3,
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

  const turnComplete = player.currentTurnDarts.length >= visitLength || shanghaiWin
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

function partyScale(settings: GameSettings): number {
  if (settings.partyIntensity === 'wild') return 2
  if (settings.partyIntensity === 'chill') return 1
  return 1
}

function scaledDrinks(settings: GameSettings, base: number): number {
  if (settings.partyIntensity === 'chill' && base > 1) return Math.max(1, base - 1)
  return base * partyScale(settings)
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
  visitLength = 3,
): ModeDartResult {
  const scale = (n: number) => scaledDrinks(settings, n)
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
    const amount = scale(missCount >= 3 ? 3 : 1)
    addDrinks(player, amount)
    drinksThisDart = amount
    if (missCount >= 3) {
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'chug',
        message: `${player.name} — three misses! CHUG! (+${amount})`,
        drinks: amount,
        actorName: player.name,
        targetNames: [player.name],
      }
    } else {
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'sip',
        message: `${player.name} missed — take a sip!`,
        drinks: amount,
        actorName: player.name,
        targetNames: [player.name],
      }
    }
  } else if (hit.segment === 25 && hit.multiplier === 2) {
    const amount = scale(1)
    for (const { p } of others.concat([{ p: player, i: playerIndex }])) {
      addDrinks(p, amount)
    }
    drinksThisDart = amount
    drinkEvent = {
      id: crypto.randomUUID(),
      kind: 'party',
      message:
        next.length === 1
          ? `BULL! Solo cheers — ${player.name} drinks${amount > 1 ? ` x${amount}` : ''}!`
          : `BULL! Everyone drinks${amount > 1 ? ` x${amount}` : ''} — cheers!`,
      drinks: amount,
      actorName: player.name,
      targetNames: next.map((p) => p.name),
    }
  } else if (hit.segment === 25) {
    const amount = scale(1)
    addDrinks(player, amount)
    drinksThisDart = amount
    drinkEvent = {
      id: crypto.randomUUID(),
      kind: 'sip',
      message: `${player.name} hit outer bull — sip!`,
      drinks: amount,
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
      const amount = scale(1)
      for (const { p } of others) {
        addDrinks(p, amount)
        player.drinksGiven += amount
      }
      drinksThisDart = amount * others.length
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'party',
        message: `TRIPLE ${hit.segment}! Everyone else drinks${amount > 1 ? ` x${amount}` : ''}!`,
        drinks: amount,
        actorName: player.name,
        targetNames: others.map(({ p }) => p.name),
      }
    }
  } else if (hit.multiplier === 2) {
    const amount = scale(1)
    if (next.length === 1) {
      addDrinks(player, amount)
      drinksThisDart = amount
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'sip',
        message: `Double ${hit.segment}! Table of one — that's you.`,
        drinks: amount,
        actorName: player.name,
        targetNames: [player.name],
      }
    } else {
      addDrinks(nextPlayer, amount)
      player.drinksGiven += amount
      drinksThisDart = amount
      drinkEvent = {
        id: crypto.randomUUID(),
        kind: 'give',
        message: `Double ${hit.segment}! ${nextPlayer.name} drinks${amount > 1 ? ` x${amount}` : ''}!`,
        drinks: amount,
        actorName: player.name,
        targetNames: [nextPlayer.name],
      }
    }
  } else if (hit.segment === 1) {
    const amount = scale(1)
    addDrinks(player, amount)
    drinksThisDart = amount
    drinkEvent = {
      id: crypto.randomUUID(),
      kind: 'sip',
      message: `${player.name} hit the bed (1) — drink up!`,
      drinks: amount,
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

  const turnComplete = player.currentTurnDarts.length >= visitLength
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
  settings: GameSettings = { partyIntensity: 'standard' } as GameSettings,
  visitLength = 3,
): ModeDartResult {
  const scale = (n: number) => scaledDrinks(settings, n)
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
    const amount = scale(missCount >= 3 ? 3 : 1)
    addPuffs(player, amount)
    puffsThisDart = amount
    if (missCount >= 3) {
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'hotbox',
        message: `${player.name} — three misses! HOTBOX! (+${amount})`,
        puffs: amount,
        actorName: player.name,
        targetNames: [player.name],
      }
    } else {
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'puff',
        message: `${player.name} missed — take a puff!`,
        puffs: amount,
        actorName: player.name,
        targetNames: [player.name],
      }
    }
  } else if (hit.segment === 25 && hit.multiplier === 2) {
    const amount = scale(1)
    for (const { p } of others.concat([{ p: player, i: playerIndex }])) {
      addPuffs(p, amount)
    }
    puffsThisDart = amount
    smokeEvent = {
      id: crypto.randomUUID(),
      kind: 'cloud',
      message:
        next.length === 1
          ? `BULL! Solo cloud — ${player.name} puffs${amount > 1 ? ` x${amount}` : ''}!`
          : `BULL! Cloud session — everyone puffs${amount > 1 ? ` x${amount}` : ''}!`,
      puffs: amount,
      actorName: player.name,
      targetNames: next.map((p) => p.name),
    }
  } else if (hit.segment === 25) {
    const amount = scale(1)
    addPuffs(player, amount)
    puffsThisDart = amount
    smokeEvent = {
      id: crypto.randomUUID(),
      kind: 'puff',
      message: `${player.name} hit outer bull — puff!`,
      puffs: amount,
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
      const amount = scale(1)
      for (const { p } of others) {
        addPuffs(p, amount)
        player.puffsGiven += amount
      }
      puffsThisDart = amount * others.length
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'cloud',
        message: `TRIPLE ${hit.segment}! Pass around the circle${amount > 1 ? ` x${amount}` : ''}!`,
        puffs: amount,
        actorName: player.name,
        targetNames: others.map(({ p }) => p.name),
      }
    }
  } else if (hit.multiplier === 2) {
    const amount = scale(1)
    if (next.length === 1) {
      addPuffs(player, amount)
      puffsThisDart = amount
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'puff',
        message: `Double ${hit.segment}! Table of one — that's your puff.`,
        puffs: amount,
        actorName: player.name,
        targetNames: [player.name],
      }
    } else {
      addPuffs(nextPlayer, amount)
      player.puffsGiven += amount
      puffsThisDart = amount
      smokeEvent = {
        id: crypto.randomUUID(),
        kind: 'pass',
        message: `Double ${hit.segment}! Pass to ${nextPlayer.name}${amount > 1 ? ` x${amount}` : ''}!`,
        puffs: amount,
        actorName: player.name,
        targetNames: [nextPlayer.name],
      }
    }
  } else if (hit.segment === 13) {
    const amount = scale(1)
    addPuffs(player, amount)
    puffsThisDart = amount
    smokeEvent = {
      id: crypto.randomUUID(),
      kind: 'puff',
      message: `${player.name} hit 13 — unlucky puff!`,
      puffs: amount,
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

  const turnComplete = player.currentTurnDarts.length >= visitLength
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
    case 'card-table':
    case 'pub-night':
      return settings.startingScore
    case 'around-the-clock':
      return 1
    case 'cricket':
    case 'shanghai':
    case 'smoke-session':
      return 0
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
    case 'card-table':
      return `Card Table · draw 1 / turn · hand max 3 · play any before the visit ends`
    default:
      return null
  }
}
