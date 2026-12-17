import { evaluateDart } from './engine'
import {
  copyPlayer,
  makeHit,
  type ArmedCard,
  type CardMoment,
  type CardMomentTone,
  type CardRarity,
  type DartHit,
  type GameMode,
  type GameSettings,
  type GameState,
  type HeldCard,
  type Player,
  type ScoreCall,
} from './types'

/** Card Table mode (and legacy houseCards flag) turns the deck on. */
export function cardsEnabled(settings: GameSettings): boolean {
  return settings.gameMode === 'card-table' || settings.houseCards
}

function isCountdownMode(mode: GameMode): boolean {
  return mode === 'x01' || mode === 'pub-night' || mode === 'card-table'
}

export type CardTarget = 'other' | 'any'

export interface HouseCard {
  id: string
  name: string
  rarity: CardRarity
  kicker: string
  rule: string
  kind: string
  /** Arm it and wait, or dump it on the table immediately. */
  timing: 'arm' | 'instant'
  needsTarget: CardTarget | null
}

/** Clear dart-table cards. Draw 1 each turn, hold up to 3, play any/all. */
export const HOUSE_CARDS: HouseCard[] = [
  {
    id: 'excuse',
    name: 'Miss Shield',
    rarity: 'common',
    kicker: 'That miss never happened.',
    rule: 'Arm it. Your next miss is ignored.',
    kind: 'excuse',
    timing: 'arm',
    needsTarget: null,
  },
  {
    id: 'safety-net',
    name: 'Bust Guard',
    rarity: 'wild',
    kicker: 'Stay in the visit.',
    rule: 'Arm it. Your next bust becomes a miss and the visit continues.',
    kind: 'safety-net',
    timing: 'arm',
    needsTarget: null,
  },
  {
    id: 'fourth',
    name: 'Extra Dart',
    rarity: 'wild',
    kicker: 'Three was not enough.',
    rule: 'Arm it. If this visit is under 60 after 3 darts, throw a 4th.',
    kind: 'fourth',
    timing: 'arm',
    needsTarget: null,
  },
  {
    id: 'lucky',
    name: 'Lucky Number',
    rarity: 'common',
    kicker: 'The board picks a favorite.',
    rule: 'Arm it. Hit the lucky number to draw 1 card and gain heat.',
    kind: 'lucky',
    timing: 'arm',
    needsTarget: null,
  },
  {
    id: 'low-roller',
    name: 'Tiny Triple',
    rarity: 'wild',
    kicker: 'Small beds, big points.',
    rule: 'Arm it. Your next single 1, 2, or 3 counts as a triple.',
    kind: 'low-roller',
    timing: 'arm',
    needsTarget: null,
  },
  {
    id: 'beggar-bull',
    name: 'Bull Upgrade',
    rarity: 'wild',
    kicker: 'Outer becomes inner.',
    rule: 'Arm it. Your next outer bull (25) counts as bullseye (50).',
    kind: 'beggar-bull',
    timing: 'arm',
    needsTarget: null,
  },
  {
    id: 'double-bubble',
    name: 'Double Pay',
    rarity: 'common',
    kicker: 'Doubles tip the deck.',
    rule: 'Arm it. Your next double draws 1 card and adds heat.',
    kind: 'double-bubble',
    timing: 'arm',
    needsTarget: null,
  },
  {
    id: 'ton-magnet',
    name: 'Ton Hook',
    rarity: 'wild',
    kicker: 'Big visits get paid.',
    rule: 'Arm it. Score 100+ this visit to draw 2 cards.',
    kind: 'ton-magnet',
    timing: 'arm',
    needsTarget: null,
  },
  {
    id: 'pity',
    name: 'Catch-Up',
    rarity: 'common',
    kicker: 'Only if you’re last.',
    rule: 'If you have the worst remaining score, subtract 20 (not below the checkout floor).',
    kind: 'pity',
    timing: 'instant',
    needsTarget: null,
  },
  {
    id: 'robin',
    name: 'Tax the Leader',
    rarity: 'wild',
    kicker: 'Pressure the front.',
    rule: 'If you’re not leading, move 18 points of remaining score from you toward the leader’s total.',
    kind: 'robin',
    timing: 'instant',
    needsTarget: null,
  },
  {
    id: 'gremlin',
    name: 'Score Swap',
    rarity: 'legendary',
    kicker: 'Trade places.',
    rule: 'Swap remaining scores with a chosen opponent.',
    kind: 'gremlin',
    timing: 'instant',
    needsTarget: 'other',
  },
  {
    id: 'captain',
    name: 'Next Up',
    rarity: 'legendary',
    kicker: 'You pick the order.',
    rule: 'Choose who throws next (including yourself).',
    kind: 'captain',
    timing: 'instant',
    needsTarget: 'any',
  },
  {
    id: 'phantom',
    name: 'Hidden Score',
    rarity: 'wild',
    kicker: 'Keep them guessing.',
    rule: 'Hide your score from the table until your next turn.',
    kind: 'phantom',
    timing: 'instant',
    needsTarget: null,
  },
]

const CARD_LOOKUP = new Map(HOUSE_CARDS.map((card) => [card.id, card]))

const FALLBACK = HOUSE_CARDS[0]

export function getCard(id: string): HouseCard {
  return CARD_LOOKUP.get(id) ?? FALLBACK
}

export function heatLabel(heat: number): string | null {
  if (heat >= 5) return 'Untouchable'
  if (heat >= 3) return 'On fire'
  if (heat === 2) return 'Warming'
  if (heat === 1) return 'Spark'
  return null
}

export interface ThrowDecor {
  consumeArmed: boolean
  announcer: boolean
  line: string | null
  title: string | null
  cardId: string | null
  rarity: CardRarity | null
}

export interface PreparedThrow extends ThrowDecor {
  hit: DartHit
  ignore: boolean
}

export interface VisitClose {
  ended: boolean
  bust: boolean
  won: boolean
  progressed: boolean
  darts: DartHit[]
}

const ANNOUNCER: { label: string; detail: string }[] = [
  { label: 'CHAOS', detail: 'The microphone has no standards.' },
  { label: 'SILLY', detail: 'Historic. Somehow.' },
  { label: 'LOUD', detail: 'Someone stop that dart.' },
  { label: 'WILD', detail: 'The crowd has lost the plot.' },
  { label: 'YES', detail: 'Absolutely unhinged.' },
  { label: 'HEADLINE', detail: 'A dart for the dark ages.' },
]

const QUIPS = [
  'Three darts. Unlimited excuses. You packed cards for this.',
  'The deck is watching. It has favorites, and they are badly behaved.',
  'Stay on fire. Cold visits are how legends become anecdotes.',
  'Checkout windows make honest people weird.',
  'A ton is 100 points and a small religious experience.',
  'If the visit feels sad, play a card. That is the strategy.',
  'The chalk remembers every bust. Be nicer to it.',
  'One more visit. That is how this game gets you.',
  'Someone here is one dart from a personality change.',
  'The oche is a stage. The darts are the joke.',
]

const HAND_MAX = 3
const ALBUM_KEY = 'dart-house-album-v1'
const CAREER_KEY = 'dart-career-v1'

interface AlbumFile {
  seen: string[]
}

export interface CareerFile {
  matches: number
  bestVisit: number
  bestHeat: number
  oneEighties: number
  lastMatchId: string | null
}

function emptyCareer(): CareerFile {
  return { matches: 0, bestVisit: 0, bestHeat: 0, oneEighties: 0, lastMatchId: null }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...(JSON.parse(raw) as T) }
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore full storage */
  }
}

export function loadAlbum(): AlbumFile {
  const file = readJson<AlbumFile>(ALBUM_KEY, { seen: [] })
  file.seen = Array.isArray(file.seen) ? file.seen : []
  return file
}

export function loadCareer(): CareerFile {
  return readJson(CAREER_KEY, emptyCareer())
}

export function hasSeen(cardId: string): boolean {
  return loadAlbum().seen.includes(cardId)
}

/** Idempotent. Safe to call twice in strict mode. */
export function markSeen(ids: string[]) {
  const known = new Set(HOUSE_CARDS.map((card) => card.id))
  const album = loadAlbum()
  const seen = new Set(album.seen)
  let changed = false
  for (const id of ids) {
    if (!known.has(id) || seen.has(id)) continue
    seen.add(id)
    changed = true
  }
  if (changed) writeJson(ALBUM_KEY, { seen: [...seen] })
}

export function persistHighs(bestVisit: number, bestHeat: number) {
  const career = loadCareer()
  const nextVisit = Math.max(career.bestVisit, bestVisit)
  const nextHeat = Math.max(career.bestHeat, bestHeat)
  if (nextVisit === career.bestVisit && nextHeat === career.bestHeat) return
  writeJson(CAREER_KEY, { ...career, bestVisit: nextVisit, bestHeat: nextHeat })
}

export function rememberMatch(matchId: string, players: Player[]) {
  const career = loadCareer()
  if (career.lastMatchId === matchId) return
  writeJson(CAREER_KEY, {
    ...career,
    lastMatchId: matchId,
    matches: career.matches + 1,
    oneEighties: career.oneEighties + players.reduce((sum, player) => sum + player.stats.oneEighties, 0),
    bestVisit: Math.max(career.bestVisit, ...players.map((player) => player.bestVisit), 0),
    bestHeat: Math.max(career.bestHeat, ...players.map((player) => player.heat), 0),
  })
}

function shuffle<T>(list: T[]): T[] {
  const next = [...list]
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const swap = next[i]
    next[i] = next[j]
    next[j] = swap
  }
  return next
}

function buildDeck(): string[] {
  const ids: string[] = []
  for (const card of HOUSE_CARDS) {
    const copies = card.rarity === 'legendary' ? 1 : card.rarity === 'wild' ? 2 : 3
    for (let i = 0; i < copies; i++) ids.push(card.id)
  }
  return shuffle(ids)
}

function pull(deck: string[], discard: string[], count: number) {
  const nextDeck = deck.slice()
  let nextDiscard = discard.slice()
  const ids: string[] = []
  for (let i = 0; i < count; i++) {
    if (nextDeck.length === 0) {
      nextDeck.push(...shuffle(nextDiscard))
      nextDiscard = []
    }
    const id = nextDeck.pop()
    if (!id) break
    ids.push(id)
  }
  return { deck: nextDeck, discard: nextDiscard, ids }
}

function held(cardId: string): HeldCard {
  return { uid: crypto.randomUUID(), cardId, fresh: !hasSeen(cardId) }
}

function give(player: Player, ids: string[], deck: string[]) {
  const hand = player.cards.map((card) => ({ ...card }))
  const kept: string[] = []
  const returned: string[] = []
  for (const cardId of ids) {
    if (hand.length >= HAND_MAX) returned.push(cardId)
    else {
      hand.push(held(cardId))
      kept.push(cardId)
    }
  }
  return {
    player: { ...player, cards: hand },
    deck: [...returned, ...deck],
    kept,
    returned,
  }
}

export function dealOpening(players: Player[]) {
  let deck = buildDeck()
  let discard: string[] = []
  const next = players.map((player) => {
    const drawn = pull(deck, discard, 1)
    deck = drawn.deck
    discard = drawn.discard
    return {
      ...player,
      cards: drawn.ids.map(held),
      heat: 0,
      armed: null,
      heckledById: null,
      phantom: false,
      bonusDart: false,
      bestVisit: 0,
      cardsPlayed: 0,
    }
  })
  return { players: next, deck, discard }
}

/** Draw one card at the start of a turn. Skipped when the hand already has 3. */
export function drawTurnCard(
  players: Player[],
  playerIndex: number,
  deck: string[],
  discard: string[],
): { players: Player[]; deck: string[]; discard: string[]; drew: string | null } {
  const next = players.map(copyPlayer)
  const player = next[playerIndex]
  if (!player) return { players, deck, discard, drew: null }
  if (player.cards.length >= HAND_MAX) {
    return { players: next, deck, discard, drew: null }
  }
  const pulled = pull(deck, discard, 1)
  const given = give(player, pulled.ids, pulled.deck)
  next[playerIndex] = given.player
  return {
    players: next,
    deck: given.deck,
    discard: pulled.discard,
    drew: given.kept[0] ?? null,
  }
}

export function dealMore(players: Player[], deck: string[], discard: string[], count: number) {
  let nextDeck = deck.slice()
  let nextDiscard = discard.slice()
  let overflow = 0
  const next = players.map((player) => {
    const drawn = pull(nextDeck, nextDiscard, count)
    nextDeck = drawn.deck
    nextDiscard = drawn.discard
    const given = give(player, drawn.ids, nextDeck)
    nextDeck = given.deck
    overflow += given.returned.length
    return given.player
  })
  return { players: next, deck: nextDeck, discard: nextDiscard, overflow }
}

function moment(
  playerName: string,
  title: string,
  line: string,
  rarity: CardRarity,
  cardId: string,
  tone: CardMomentTone,
): CardMoment {
  return { id: crypto.randomUUID(), playerName, title, line, rarity, cardId, tone }
}

function discardArmed(player: Player, discard: string[]) {
  if (!player.armed) return discard
  const next = [...discard, player.armed.cardId]
  player.armed = null
  player.cardsPlayed += 1
  return next
}

export function quip(player: Player, players: Player[], salt = 0): string {
  if (player.heckledById) {
    const heckler = players.find((other) => other.id === player.heckledById)
    return heckler
      ? `${heckler.name} paid for a heckle. Comment on the elbow. Keep it sporting.`
      : 'Heckled. The elbow has been formally discussed.'
  }
  if (player.heat >= 5) return `${player.name} is untouchable. Dinner can wait.`
  if (player.heat >= 3) return `${player.name} is on fire. The chalk is sweating.`
  if (player.heat === 2) return 'Two sparks. One hot visit and the table has a problem.'
  if (player.armed?.kind === 'lucky' && player.armed.luckyNumber) {
    return `Lucky number is ${player.armed.luckyNumber}. It knows what it did.`
  }
  const holdingLegend = players.some((other) =>
    other.cards.some((card) => getCard(card.cardId).rarity === 'legendary'),
  )
  if (holdingLegend) return 'A legendary card is on the table. The air got silly.'
  const index = Math.abs(salt + player.name.length + player.heat * 3 + player.cardsPlayed) % QUIPS.length
  return QUIPS[index] ?? QUIPS[0]
}

export function openingBark(): string {
  return 'Card Table: draw 1 each turn, hold up to 3, play any cards in your hand.'
}

export function sessionTease(state: GameState, kind: 'leg' | 'match'): string {
  const tonight = Math.max(0, ...state.players.map((player) => player.bestVisit))
  const hot = Math.max(0, ...state.players.map((player) => player.heat))
  const career = loadCareer()
  const nights = career.lastMatchId === state.matchId ? career.matches : career.matches + (kind === 'match' ? 1 : 0)

  if (!cardsEnabled(state.settings)) {
    if (kind === 'leg') return 'Next leg is where it gets personal. The board is still warm.'
    const maxes = state.players.reduce((sum, player) => sum + player.stats.oneEighties, 0)
    if (maxes > 0) return `${maxes} maximum${maxes === 1 ? '' : 's'}. Rematch and try to look casual about it.`
    return 'One more. You already know you want it.'
  }

  if (kind === 'leg') {
    if (hot >= 3) return 'Still on fire. Next turn draws a card. Heat comes with you.'
    return 'New leg. Draw on your turn. Heat does not reset.'
  }

  if (tonight > state.careerBestAtStart && tonight > 0) {
    return `New career best: ${tonight}. Night ${nights}. Rematch before it cools off.`
  }
  if (state.careerBestAtStart > tonight && tonight > 0) {
    return `Tonight’s best was ${tonight}. Career best is still ${state.careerBestAtStart}. Close enough to itch.`
  }
  if (hot >= 3) return `Still glowing. Night ${nights} doesn’t have to end on this one.`
  return `Night ${nights}. The deck is already shuffling in its little mind.`
}

export function albumTease(state: GameState): string {
  const known = new Set(HOUSE_CARDS.map((card) => card.id))
  const seen = new Set<string>(
    [
      ...loadAlbum().seen,
      ...state.discard,
      ...state.players.flatMap((player) => player.cards.map((card) => card.cardId)),
      ...state.players.flatMap((player) => (player.armed ? [player.armed.cardId] : [])),
    ].filter((id) => known.has(id)),
  )
  const found = HOUSE_CARDS.filter((card) => seen.has(card.id)).length
  const missing = HOUSE_CARDS.filter((card) => !seen.has(card.id))
  if (missing.length === 0) return 'Album complete. You absolute menace.'
  const legend = missing.find((card) => card.rarity === 'legendary')
  if (legend) return `Album ${found}/${HOUSE_CARDS.length}. ${legend.name} is still out there.`
  return `Album ${found}/${HOUSE_CARDS.length}. ${missing[0]?.name ?? 'One card'} hasn’t shown its face.`
}

export function plannedVisitLength(player: Player, hit: DartHit, state: GameState): number {
  if (!cardsEnabled(state.settings)) return 3
  if (player.bonusDart) return 4
  if (player.armed?.kind !== 'fourth') return 3
  const mode = state.settings.gameMode
  if (isCountdownMode(mode)) {
    const preview = evaluateDart(player, hit, state.settings, state.scoreAtTurnStart)
    if (preview.bust || preview.legWon) return 3
  }
  const total = [...player.currentTurnDarts, hit].reduce((sum, dart) => sum + dart.points, 0)
  return total < 60 ? 4 : 3
}

export function prepareThrow(player: Player, hit: DartHit, houseOn: boolean): PreparedThrow {
  const plain: PreparedThrow = {
    hit,
    ignore: false,
    consumeArmed: false,
    announcer: false,
    line: null,
    title: null,
    cardId: null,
    rarity: null,
  }
  if (!houseOn) return plain

  const armed = player.armed
  if (armed?.kind === 'excuse' && hit.segment === 0) {
    return {
      ...plain,
      ignore: true,
      consumeArmed: true,
      line: 'The Excuse: that dart never left your hand. We all saw nothing.',
      title: 'The Excuse',
      cardId: 'excuse',
      rarity: 'common',
    }
  }
  if (armed?.kind === 'low-roller' && (hit.segment === 1 || hit.segment === 2 || hit.segment === 3) && hit.multiplier === 1) {
    return {
      ...plain,
      hit: makeHit(hit.segment, 3),
      consumeArmed: true,
      line: `Low Roller. Single ${hit.segment} just put on a triple’s coat.`,
      title: 'Low Roller',
      cardId: 'low-roller',
      rarity: 'wild',
    }
  }
  if (armed?.kind === 'beggar-bull' && hit.segment === 25 && hit.multiplier === 1) {
    return {
      ...plain,
      hit: makeHit(25, 2),
      consumeArmed: true,
      line: "Beggar's Bull. Outer bull has been promoted, effective immediately.",
      title: "Beggar's Bull",
      cardId: 'beggar-bull',
      rarity: 'wild',
    }
  }
  if (armed?.kind === 'announcer') {
    return {
      ...plain,
      consumeArmed: true,
      announcer: true,
      title: 'The Announcer',
      cardId: 'announcer',
      rarity: 'common',
    }
  }
  return plain
}

function isScoringDouble(hit: DartHit): boolean {
  if (hit.segment === 0) return false
  return hit.multiplier === 2
}

function takeFromHand(player: Player, uid: string): HeldCard | null {
  const card = player.cards.find((item) => item.uid === uid)
  if (!card) return null
  player.cards = player.cards.filter((item) => item.uid !== uid)
  return card
}

function spend(player: Player, card: HeldCard, discard: string[]) {
  player.cardsPlayed += 1
  return [...discard, card.cardId]
}

function leaderIndex(players: Player[], mode: GameMode): number {
  let best = 0
  for (let i = 1; i < players.length; i++) {
    const ahead =
      isCountdownMode(mode) || mode === 'smoke-session'
        ? players[i].score < players[best].score
        : mode === 'around-the-clock'
          ? players[i].atcTarget > players[best].atcTarget
          : players[i].score > players[best].score
    if (ahead) best = i
  }
  return best
}

function lastIndex(players: Player[], mode: GameMode): number {
  let worst = 0
  for (let i = 1; i < players.length; i++) {
    const behind =
      isCountdownMode(mode) || mode === 'smoke-session'
        ? players[i].score > players[worst].score
        : mode === 'around-the-clock'
          ? players[i].atcTarget < players[worst].atcTarget
          : players[i].score < players[worst].score
    if (behind) worst = i
  }
  return worst
}

function strictly(players: Player[], index: number, pick: (list: Player[], mode: GameMode) => number, mode: GameMode) {
  const chosen = pick(players, mode)
  if (chosen !== index) return false
  const scoreOf = (player: Player) =>
    mode === 'around-the-clock' ? player.atcTarget : player.score
  return players.filter((player) => scoreOf(player) === scoreOf(players[index])).length === 1
}

function scoreFloor(state: GameState): number {
  return state.settings.finishRule === 'straight-out' ? 1 : 2
}

function withPlayers(
  state: GameState,
  players: Player[],
  discard: string[],
  deck: string[],
  cardMoment: CardMoment | null,
  extra?: Partial<GameState>,
): GameState {
  return {
    ...state,
    players,
    discard,
    deck,
    cardMoment: cardMoment ?? state.cardMoment,
    ...extra,
  }
}

export function playHouseCard(state: GameState, uid: string, targetIndex: number | null): GameState | null {
  if (!cardsEnabled(state.settings)) return null
  if (state.phase !== 'playing' || state.overlay || state.drinkEvent || state.smokeEvent) return null
  const index = state.currentPlayerIndex
  const players = state.players.map(copyPlayer)
  const player = players[index]
  if (!player) return null
  const limit = player.bonusDart ? 4 : 3
  if (player.currentTurnDarts.length >= limit) return null

  const fromHand = player.cards.find((card) => card.uid === uid)
  if (!fromHand) return null
  const def = getCard(fromHand.cardId)
  let discard = state.discard.slice()
  let deck = state.deck.slice()

  if (def.needsTarget === 'other' && players.length < 2) {
    return {
      ...state,
      cardMoment: moment(player.name, def.name, `${def.name} needs someone else at the table. It goes back in your hand.`, def.rarity, def.id, 'fizzle'),
    }
  }

  if (def.needsTarget) {
    if (targetIndex === null || !players[targetIndex]) {
      return {
        ...state,
        cardMoment: moment(player.name, def.name, 'Pick a person. Cards are cowards on their own.', def.rarity, def.id, 'fizzle'),
      }
    }
    if (def.needsTarget === 'other' && targetIndex === index) {
      return {
        ...state,
        cardMoment: moment(player.name, def.name, `${def.name} refuses to pick on you. Choose a friend. Or a rival. Same thing.`, def.rarity, def.id, 'fizzle'),
      }
    }
  }

  if (def.timing === 'arm') {
    const replaced = player.armed ? getCard(player.armed.cardId).name : null
    if (player.armed) discard = discardArmed(player, discard)
    takeFromHand(player, uid)
    const luckyNumber = def.kind === 'lucky' ? 1 + Math.floor(Math.random() * 20) : undefined
    const armed: ArmedCard = { cardId: def.id, kind: def.kind, ...(luckyNumber ? { luckyNumber } : {}) }
    player.armed = armed
    const detail =
      def.kind === 'lucky'
        ? `Lucky number is ${luckyNumber}. Hit it and the deck owes you.`
        : def.rule
    const line = replaced ? `${replaced} is out. ${def.name} is in. Loyalty is dead. ${detail}` : detail
    return withPlayers(
      state,
      players,
      discard,
      deck,
      moment(player.name, def.name, line, def.rarity, def.id, 'play'),
      { bark: quip(player, players, player.cardsPlayed + 1) },
    )
  }

  takeFromHand(player, uid)
  discard = spend(player, fromHand, discard)

  if (def.kind === 'heckle') {
    if (players.length < 2 || targetIndex === null) {
      player.cards = [...player.cards, fromHand]
      player.cardsPlayed = Math.max(0, player.cardsPlayed - 1)
      discard = discard.slice(0, -1)
      return withPlayers(
        state,
        players,
        discard,
        deck,
        moment(player.name, def.name, 'The Heckle needs an audience. The card stays.', def.rarity, def.id, 'fizzle'),
      )
    }
    const target = players[targetIndex]
    target.heckledById = player.id
    return withPlayers(
      state,
      players,
      discard,
      deck,
      moment(player.name, def.name, `${target.name} is heckled. If the visit is sad, ${player.name} draws.`, def.rarity, def.id, 'play'),
    )
  }

  if (def.kind === 'captain') {
    if (players.length < 2 || targetIndex === null) {
      player.cards = [...player.cards, fromHand]
      player.cardsPlayed = Math.max(0, player.cardsPlayed - 1)
      discard = discard.slice(0, -1)
      return withPlayers(
        state,
        players,
        discard,
        deck,
        moment(player.name, def.name, 'You are already the captain, the crew, and the bartender.', def.rarity, def.id, 'fizzle'),
      )
    }
    const target = players[targetIndex]
    const line =
      targetIndex === index
        ? `${player.name} booked themselves another visit. The table may riot.`
        : `${target.name} throws next. The Captain has spoken. No appeals.`
    return withPlayers(state, players, discard, deck, moment(player.name, def.name, line, def.rarity, def.id, 'play'), {
      forcedNextIndex: targetIndex,
    })
  }

  if (def.kind === 'phantom') {
    if (players.length < 2) {
      player.cards = [...player.cards, fromHand]
      player.cardsPlayed = Math.max(0, player.cardsPlayed - 1)
      discard = discard.slice(0, -1)
      return withPlayers(
        state,
        players,
        discard,
        deck,
        moment(player.name, def.name, 'Phantom Chalk needs an audience. The card stays in your pocket.', def.rarity, def.id, 'fizzle'),
      )
    }
    player.phantom = true
    return withPlayers(
      state,
      players,
      discard,
      deck,
      moment(player.name, def.name, 'The chalk looked away. Your score is a rumor until you’re up again.', def.rarity, def.id, 'play'),
    )
  }

  if (def.kind === 'pity') {
    const mode = state.settings.gameMode
    if (players.length > 1 && !strictly(players, index, lastIndex, mode)) {
      player.cards = [...player.cards, fromHand]
      player.cardsPlayed = Math.max(0, player.cardsPlayed - 1)
      discard = discard.slice(0, -1)
      return withPlayers(
        state,
        players,
        discard,
        deck,
        moment(player.name, def.name, 'Catch-Up only works when you’re last. Card stays.', def.rarity, def.id, 'fizzle'),
      )
    }
    const floor = scoreFloor(state)
    if (isCountdownMode(mode)) {
      if (player.score <= floor) {
        player.heat = Math.min(5, player.heat + 1)
      } else {
        player.score = Math.max(floor, player.score - 20)
      }
    } else if (mode === 'around-the-clock') {
      const cap = state.settings.atcIncludeBull ? 25 : 20
      if (player.atcTarget <= cap) {
        player.atcTarget = Math.min(cap, player.atcTarget + 1)
        player.score = player.atcTarget
      }
    } else if (mode === 'smoke-session') {
      player.score = Math.max(0, player.score - 2)
    } else {
      player.score += 20
    }
    return withPlayers(
      state,
      players,
      discard,
      deck,
      moment(player.name, def.name, 'Catch-Up applied. You’re a little less last.', def.rarity, def.id, 'play'),
    )
  }

  if (def.kind === 'robin') {
    const mode = state.settings.gameMode
    if (players.length < 2) {
      player.cards = [...player.cards, fromHand]
      player.cardsPlayed = Math.max(0, player.cardsPlayed - 1)
      discard = discard.slice(0, -1)
      return withPlayers(
        state,
        players,
        discard,
        deck,
        moment(player.name, def.name, 'Robin Hood needs a rich person. You’re the whole forest.', def.rarity, def.id, 'fizzle'),
      )
    }
    const lead = leaderIndex(players, mode)
    if (lead === index) {
      player.cards = [...player.cards, fromHand]
      player.cardsPlayed = Math.max(0, player.cardsPlayed - 1)
      discard = discard.slice(0, -1)
      return withPlayers(
        state,
        players,
        discard,
        deck,
        moment(player.name, def.name, 'Tax the Leader only works when you’re not ahead. Card stays.', def.rarity, def.id, 'fizzle'),
      )
    }
    const leader = players[lead]
    const floor = scoreFloor(state)
    if (isCountdownMode(mode)) {
      leader.score += 18
      player.score = Math.max(floor, player.score - 18)
    } else if (mode === 'around-the-clock') {
      if (leader.atcTarget > 1 && leader.atcTarget <= (state.settings.atcIncludeBull ? 25 : 20)) {
        leader.atcTarget -= 1
        leader.score = leader.atcTarget
      }
      const cap = state.settings.atcIncludeBull ? 25 : 20
      if (player.atcTarget <= cap) {
        player.atcTarget = Math.min(cap, player.atcTarget + 1)
        player.score = player.atcTarget
      }
    } else if (mode === 'smoke-session') {
      player.score = Math.max(0, player.score - 2)
      leader.score += 2
    } else {
      const stolen = Math.min(18, leader.score)
      leader.score -= stolen
      player.score += stolen
    }
    return withPlayers(
      state,
      players,
      discard,
      deck,
      moment(
        player.name,
        def.name,
        `${player.name} taxed the leader (${leader.name}) — 18 points of remaining score moved.`,
        def.rarity,
        def.id,
        'play',
      ),
    )
  }

  if (def.kind === 'gremlin') {
    if (targetIndex === null || players.length < 2) return state
    const other = players[targetIndex]
    if (state.settings.gameMode === 'around-the-clock') {
      const cap = state.settings.atcIncludeBull ? 26 : 21
      if (player.atcTarget > cap || other.atcTarget > cap) {
        return withPlayers(
          state,
          players,
          discard,
          deck,
          moment(player.name, def.name, 'The gremlin won’t un-finish a finished clock. Coward.', def.rarity, def.id, 'fizzle'),
        )
      }
      const swap = player.atcTarget
      player.atcTarget = other.atcTarget
      other.atcTarget = swap
      player.score = player.atcTarget
      other.score = other.atcTarget
    } else {
      if (player.score === 0 || other.score === 0) {
        return withPlayers(
          state,
          players,
          discard,
          deck,
          moment(player.name, def.name, 'The gremlin refuses to hand someone a win. Even chaos has a union.', def.rarity, def.id, 'fizzle'),
        )
      }
      if (player.score === other.score) {
        return withPlayers(
          state,
          players,
          discard,
          deck,
          moment(player.name, def.name, 'Two identical scores. The gremlin left in disgust.', def.rarity, def.id, 'fizzle'),
        )
      }
      const swap = player.score
      player.score = other.score
      other.score = swap
    }
    return withPlayers(
      state,
      players,
      discard,
      deck,
      moment(
        player.name,
        def.name,
        `${player.name} and ${other.name} just swapped lives. The chalk would like a lawyer.`,
        def.rarity,
        def.id,
        'play',
      ),
    )
  }

  if (def.kind === 'pass-buck' && state.settings.gameMode !== 'pub-night' && state.settings.gameMode !== 'smoke-session') {
    const mode = state.settings.gameMode
    if (players.length < 2) {
      player.cards = [...player.cards, fromHand]
      player.cardsPlayed = Math.max(0, player.cardsPlayed - 1)
      discard = discard.slice(0, -1)
      return withPlayers(
        state,
        players,
        discard,
        deck,
        moment(player.name, def.name, 'Nobody to hand it to. The buck stays with you, unfortunately.', def.rarity, def.id, 'fizzle'),
      )
    }
    const next = players[(index + 1) % players.length]
    if (mode === 'around-the-clock') {
      if (next.atcTarget > 1) {
        next.atcTarget -= 1
        next.score = next.atcTarget
      }
    } else if (mode === 'cricket' || mode === 'shanghai') {
      next.score = Math.max(0, next.score - 12)
    } else {
      next.score += 12
    }
    return withPlayers(
      state,
      players,
      discard,
      deck,
      moment(player.name, def.name, `${next.name} has been mildly inconvenienced. The buck feels great.`, def.rarity, def.id, 'play'),
    )
  }

  if (def.kind === 'pass-buck') {
    player.armed = { cardId: def.id, kind: def.kind }
    player.cardsPlayed = Math.max(0, player.cardsPlayed - 1)
    discard = discard.slice(0, -1)
    return withPlayers(
      state,
      players,
      discard,
      deck,
      moment(player.name, def.name, 'Armed. Your next sip or puff has your neighbor’s name on it.', def.rarity, def.id, 'play'),
    )
  }

  return withPlayers(
    state,
    players,
    discard,
    deck,
    moment(player.name, def.name, def.rule, def.rarity, def.id, 'play'),
  )
}

export function ignoreArmed(state: GameState, prep: PreparedThrow): GameState {
  const players = state.players.map(copyPlayer)
  const player = players[state.currentPlayerIndex]
  if (!player) return state
  let discard = state.discard.slice()
  if (prep.consumeArmed) discard = discardArmed(player, discard)
  const title = prep.title ?? 'House card'
  const line = prep.line ?? 'The card did a thing.'
  return {
    ...state,
    players,
    discard,
    cardMoment: moment(player.name, title, line, prep.rarity ?? 'common', prep.cardId ?? 'excuse', 'play'),
  }
}

function redirectPenalty(state: GameState, throwerIndex: number): { players: Player[]; drinkEvent: GameState['drinkEvent']; smokeEvent: GameState['smokeEvent']; line: string } | null {
  const players = state.players.map(copyPlayer)
  const thrower = players[throwerIndex]
  if (!thrower || players.length < 2) return null
  const otherIndex = (throwerIndex + 1) % players.length
  const victim = players[otherIndex]
  if (!victim) return null

  if (state.drinkEvent) {
    const event = state.drinkEvent
    const hitsSelf =
      event.kind === 'sip' ||
      event.kind === 'chug' ||
      (event.kind === 'party' && event.targetNames.includes(thrower.name))
    if (!hitsSelf || event.drinks <= 0) return null
    thrower.drinksTaken = Math.max(0, thrower.drinksTaken - event.drinks)
    victim.drinksTaken += event.drinks
    thrower.drinksGiven += event.drinks
    const line = `Pass the Buck. ${thrower.name} slid the drink to ${victim.name}.`
    return {
      players,
      drinkEvent: {
        ...event,
        id: crypto.randomUUID(),
        message: `${event.message} ${line}`,
        targetNames:
          event.kind === 'party'
            ? event.targetNames.filter((name) => name !== thrower.name).concat(victim.name)
            : [victim.name],
        kind: event.kind === 'party' ? event.kind : 'give',
      },
      smokeEvent: state.smokeEvent,
      line,
    }
  }

  if (state.smokeEvent) {
    const event = state.smokeEvent
    const hitsSelf =
      event.kind === 'puff' ||
      event.kind === 'hotbox' ||
      (event.kind === 'cloud' && event.targetNames.includes(thrower.name))
    if (!hitsSelf || event.puffs <= 0) return null
    thrower.score = Math.max(0, thrower.score - event.puffs)
    victim.score += event.puffs
    thrower.puffsGiven += event.puffs
    const line = `Pass the Buck. ${victim.name} inherited the puff.`
    return {
      players,
      drinkEvent: state.drinkEvent,
      smokeEvent: {
        ...event,
        id: crypto.randomUUID(),
        message: `${event.message} ${line}`,
        targetNames:
          event.kind === 'cloud'
            ? event.targetNames.filter((name) => name !== thrower.name).concat(victim.name)
            : [victim.name],
        kind: event.kind === 'cloud' ? event.kind : 'pass',
      },
      line,
    }
  }

  return null
}

type HeatBand = 'bust' | 'cold' | 'ok' | 'hot' | 'huge' | 'max'

function visitBand(state: GameState, visit: VisitClose, points: number): HeatBand {
  if (visit.won) return 'max'
  if (visit.bust) return 'bust'
  const misses = visit.darts.filter((dart) => dart.segment === 0).length
  if (misses >= 3) return 'cold'
  const mode = state.settings.gameMode
  if (mode === 'smoke-session') {
    if (visit.darts.some((dart) => dart.multiplier === 3 || (dart.segment === 25 && dart.multiplier === 2))) return 'hot'
    return misses > 0 ? 'cold' : 'ok'
  }
  if (mode === 'around-the-clock') return visit.progressed ? 'hot' : 'cold'
  if (visit.progressed && !isCountdownMode(mode)) {
    return points >= 100 ? 'huge' : 'hot'
  }
  if (points >= 180) return 'max'
  if (points >= 100) return 'huge'
  if (
    points >= 60 ||
    visit.darts.some((dart) => dart.multiplier === 3 || (dart.segment === 25 && dart.multiplier === 2))
  ) {
    return 'hot'
  }
  if (points < 18) return 'cold'
  return 'ok'
}

function scoreVisit(prev: GameState, next: GameState, visit: VisitClose, throwerId: string): number {
  if (visit.bust) return 0
  const thrower = next.players.find((player) => player.id === throwerId)
  if (!thrower) return 0
  const mode = prev.settings.gameMode
  if (isCountdownMode(mode)) return Math.max(0, prev.scoreAtTurnStart - thrower.score)
  if (mode === 'around-the-clock') return visit.progressed ? Math.max(1, visit.darts.filter((dart) => dart.segment !== 0).length) : 0
  return Math.max(0, visit.darts.reduce((sum, dart) => sum + dart.points, 0))
}

function applyMid(
  prev: GameState,
  next: GameState,
  hit: DartHit,
  decor: ThrowDecor,
  visit: VisitClose,
): GameState {
  const players = next.players.map(copyPlayer)
  const throwerIndex = players.findIndex((player) => player.id === prev.players[prev.currentPlayerIndex]?.id)
  const thrower = players[throwerIndex]
  if (!thrower) return next
  let deck = next.deck.slice()
  let discard = next.discard.slice()
  let drinkEvent = next.drinkEvent
  let smokeEvent = next.smokeEvent
  let scoreCall = next.scoreCall
  const lines: string[] = []
  let title = decor.title
  let cardId = decor.cardId
  let rarity = decor.rarity
  let tone: CardMomentTone = 'play'

  if (decor.line) lines.push(decor.line)
  if (decor.consumeArmed && thrower.armed) {
    discard = discardArmed(thrower, discard)
  }

  if (thrower.armed?.kind === 'lucky' && thrower.armed.luckyNumber === hit.segment && hit.segment !== 0) {
    const number = thrower.armed.luckyNumber
    discard = discardArmed(thrower, discard)
    thrower.heat = Math.min(5, thrower.heat + 1)
    const drawn = pull(deck, discard, 1)
    deck = drawn.deck
    discard = drawn.discard
    const given = give(thrower, drawn.ids, deck)
    deck = given.deck
    players[throwerIndex] = given.player
    lines.push(`Lucky ${number} showed up like it owed rent.`)
    title = 'Lucky Number'
    cardId = 'lucky'
    rarity = 'common'
    tone = 'draw'
  }

  const bubbleHost = players[throwerIndex]
  if (bubbleHost?.armed?.kind === 'double-bubble' && isScoringDouble(hit)) {
    discard = discardArmed(bubbleHost, discard)
    bubbleHost.heat = Math.min(5, bubbleHost.heat + 1)
    const drawn = pull(deck, discard, 1)
    deck = drawn.deck
    discard = drawn.discard
    const given = give(bubbleHost, drawn.ids, deck)
    deck = given.deck
    players[throwerIndex] = given.player
    lines.push('Double Bubble. The double paid rent and the heat noticed.')
    title = 'Double Bubble'
    cardId = 'double-bubble'
    rarity = 'common'
    tone = 'draw'
  }

  const buckHost = players[throwerIndex]
  if (buckHost?.armed?.kind === 'pass-buck') {
    const draft = { ...next, players, drinkEvent, smokeEvent }
    const moved = redirectPenalty(draft, throwerIndex)
    if (moved) {
      discard = discardArmed(moved.players[throwerIndex], discard)
      for (let i = 0; i < players.length; i++) players[i] = moved.players[i]
      drinkEvent = moved.drinkEvent
      smokeEvent = moved.smokeEvent
      lines.push(moved.line)
      title = 'Pass the Buck'
      cardId = 'pass-buck'
      rarity = 'wild'
    }
  }

  const fourthHost = players[throwerIndex]
  const visitTotal = fourthHost?.currentTurnDarts.reduce((sum, dart) => sum + dart.points, 0) ?? 0
  if (
    fourthHost &&
    fourthHost.armed?.kind === 'fourth' &&
    !visit.ended &&
    !visit.bust &&
    !visit.won &&
    fourthHost.currentTurnDarts.length === 3 &&
    visitTotal < 60
  ) {
    discard = discardArmed(fourthHost, discard)
    fourthHost.bonusDart = true
    lines.push('One more, mate. The visit was too sad to end on three.')
    title = 'One More, Mate'
    cardId = 'fourth'
    rarity = 'wild'
  }

  if (decor.announcer && thrower) {
    const actor = players[throwerIndex]
    const big =
      scoreCall &&
      (scoreCall.kind === 'one-eighty' || scoreCall.kind === 'ton' || scoreCall.kind === 'huge' || scoreCall.kind === 'bull')
    if (!big && actor) {
      const joke = ANNOUNCER[Math.floor(Math.random() * ANNOUNCER.length)] ?? ANNOUNCER[0]
      const call: ScoreCall = {
        id: crypto.randomUUID(),
        kind: 'great',
        label: joke.label,
        detail: joke.detail,
        playerId: actor.id,
        playerName: actor.name,
      }
      scoreCall = call
      lines.push(joke.detail)
    } else if (big) {
      lines.push('The Announcer saw a real score and sat back down.')
    }
    title = title ?? 'The Announcer'
    cardId = cardId ?? 'announcer'
    rarity = rarity ?? 'common'
  }

  const cardMoment =
    lines.length > 0
      ? moment(
          thrower.name,
          title ?? 'House card',
          lines.join(' '),
          rarity ?? 'common',
          cardId ?? 'excuse',
          tone,
        )
      : next.cardMoment

  return {
    ...next,
    players,
    deck,
    discard,
    drinkEvent,
    smokeEvent,
    scoreCall,
    cardMoment,
  }
}

function settleVisit(prev: GameState, next: GameState, visit: VisitClose): GameState {
  const throwerId = prev.players[prev.currentPlayerIndex]?.id
  if (!throwerId) return next
  const points = scoreVisit(prev, next, visit, throwerId)
  const players = next.players.map(copyPlayer)
  const thrower = players.find((player) => player.id === throwerId)
  if (!thrower) return next
  if (!visit.bust && points > thrower.bestVisit) thrower.bestVisit = points
  if (!cardsEnabled(prev.settings)) return { ...next, players }

  let deck = next.deck.slice()
  let discard = next.discard.slice()
  const band = visitBand(prev, visit, points)
  const protect = thrower.armed?.kind === 'hot-streak'
  const before = thrower.heat
  let heat = before
  if (band === 'bust' || band === 'cold') heat = protect ? before : 0
  else if (band === 'hot') heat = Math.min(5, before + 1)
  else if (band === 'huge' || band === 'max') heat = Math.min(5, before + 2)
  thrower.heat = heat
  const ignited = before < 3 && heat >= 3
  const untouchable = before < 5 && heat >= 5
  const extinguished = before > 0 && heat === 0

  const lines: string[] = []
  let draws = 0
  if (protect) {
    discard = discardArmed(thrower, discard)
    if (band === 'bust' || band === 'cold') lines.push('Hot Streak looked at that visit and refused to blink.')
  }
  if (thrower.armed?.kind === 'ton-magnet' && points >= 100) {
    discard = discardArmed(thrower, discard)
    draws += 2
    lines.push('Ton Magnet paid out. Two cards. Spend them badly.')
  }
  if (thrower.armed?.kind === 'nice-try' && visit.bust) {
    discard = discardArmed(thrower, discard)
    draws += 2
    lines.push('Nice Try Coupon. Two cards for the pain. You’re welcome.')
  }
  if (visit.won) {
    draws += 1
    lines.push('Checking out comes with a souvenir card.')
  }
  if (points >= 180) {
    draws += 1
    lines.push('One hundred and eighty. The deck stood up.')
  }
  if (ignited) {
    draws += 1
    lines.push('On fire. The table should be worried.')
  }
  if (untouchable) {
    draws += 1
    lines.push('Untouchable. This is how people miss dinner.')
  }
  if (extinguished) lines.push('Heat’s gone. The oche got quiet. Fix that.')
  draws = Math.min(3, draws)

  thrower.bonusDart = false
  const heckleFrom = thrower.heckledById
  thrower.heckledById = null
  if (heckleFrom && (visit.bust || band === 'cold')) {
    const hecklerSlot = players.findIndex((player) => player.id === heckleFrom)
    const heckler = players[hecklerSlot]
    if (heckler) {
      const drawn = pull(deck, discard, 1)
      deck = drawn.deck
      discard = drawn.discard
      const given = give(heckler, drawn.ids, deck)
      deck = given.deck
      players[hecklerSlot] = given.player
      lines.push(`The heckle landed. ${heckler.name} draws and tries to look innocent.`)
    }
  }

  if (draws > 0) {
    const drawn = pull(deck, discard, draws)
    deck = drawn.deck
    discard = drawn.discard
    const given = give(thrower, drawn.ids, deck)
    deck = given.deck
    const slot = players.findIndex((player) => player.id === throwerId)
    if (slot >= 0) players[slot] = given.player
    if (given.returned.length > 0) lines.push('Hand’s full. A card slipped back into the deck. Play something.')
  }

  let tone: CardMomentTone = 'play'
  if (untouchable || ignited || extinguished) tone = 'heat'
  else if (draws > 0) tone = 'draw'
  const cardMoment =
    lines.length > 0
      ? moment(thrower.name, tone === 'heat' ? 'Heat' : 'House rules', lines.join(' '), 'wild', 'heat', tone)
      : next.cardMoment

  const turned = next.currentPlayerIndex !== prev.currentPlayerIndex
  const incoming = players[next.currentPlayerIndex]
  const bark =
    turned && incoming
      ? quip(incoming, players, next.throwHistory.length + next.legNumber)
      : next.bark

  return { ...next, players, deck, discard, cardMoment, bark }
}

export function decorateThrow(
  prev: GameState,
  next: GameState,
  hit: DartHit,
  decor: ThrowDecor,
  visit: VisitClose,
): GameState {
  const mid = cardsEnabled(prev.settings) ? applyMid(prev, next, hit, decor, visit) : next
  if (!visit.ended) return mid
  return settleVisit(prev, mid, visit)
}

export function armedBlurb(armed: ArmedCard | null): string | null {
  if (!armed) return null
  const card = getCard(armed.cardId)
  if (armed.kind === 'lucky' && armed.luckyNumber) return `${card.name} · ${armed.luckyNumber}`
  return card.name
}
