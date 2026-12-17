export type Multiplier = 1 | 2 | 3

export type FinishRule = 'double-out' | 'straight-out'

export type MatchLength = 1 | 3 | 5

export type StartingScore = 301 | 501 | 701

export type GameMode =
  | 'x01'
  | 'around-the-clock'
  | 'cricket'
  | 'shanghai'
  | 'pub-night'
  | 'smoke-session'
  | 'card-table'

export type BoardTheme =
  | 'classic'
  | 'neon'
  | 'midnight'
  | 'arctic'
  | 'sunset'
  | 'pub'
  | 'smoke'

export interface DartHit {
  segment: number // 0 = miss, 1-20, 25 = bull
  multiplier: Multiplier // bull: 1 = 25, 2 = 50
  points: number
  label: string
}

export interface PlayerStats {
  dartsThrown: number
  turnsPlayed: number
  totalScored: number
  busts: number
  oneEighties: number
  highestCheckout: number
  checkouts: number
}

export const CRICKET_TARGETS = [15, 16, 17, 18, 19, 20, 25] as const
export type CricketTarget = (typeof CRICKET_TARGETS)[number]

export type ThrowHand = 'right' | 'left' | 'either'

/** Picture, tag, and match-day details saved on the roster. */
export interface PlayerLook {
  tag: string
  avatarId: string
  /** Square JPEG data URL, or null when using a built-in picture. */
  avatarImage: string | null
  accent: string
  /** Short line shown when this player steps up. */
  chant: string
  hand: ThrowHand
  /** Home pub or where they usually throw. */
  home: string
  /** Turn-hero card background id. */
  cardBg: string
}

export type ScoreCallKind = 'nice' | 'great' | 'bull' | 'ton' | 'huge' | 'one-eighty'

export type CardRarity = 'common' | 'wild' | 'legendary'

export type CardMomentTone = 'play' | 'fizzle' | 'heat' | 'draw'

/** A house card sitting in someone's hand. */
export interface HeldCard {
  uid: string
  cardId: string
  /** First time this player has seen this card. */
  fresh: boolean
}

/** One card waiting to pop. Only one can be armed. */
export interface ArmedCard {
  cardId: string
  kind: string
  luckyNumber?: number
}

export interface CardMoment {
  id: string
  cardId: string
  title: string
  line: string
  rarity: CardRarity
  playerName: string
  tone: CardMomentTone
}

export interface ScoreCall {
  id: string
  kind: ScoreCallKind
  label: string
  detail: string
  playerId: string
  playerName: string
}

export interface Player {
  id: string
  name: string
  tag: string
  avatarId: string
  avatarImage: string | null
  accent: string
  chant: string
  hand: ThrowHand
  home: string
  cardBg: string
  score: number
  legsWon: number
  hasOpened: boolean
  lastTurnTotal: number
  currentTurnDarts: DartHit[]
  stats: PlayerStats
  /** Around the Clock: next number to hit (1–20, then 25 bull) */
  atcTarget: number
  /** Cricket marks per target (0–3 closed; >3 only used while scoring) */
  cricketMarks: Record<number, number>
  /** Pub Night: drinks given to others */
  drinksGiven: number
  /** Pub Night: drinks taken */
  drinksTaken: number
  /** Smoke Session: puffs passed to others */
  puffsGiven: number
  /** Funny house cards in hand. */
  cards: HeldCard[]
  /** 0–5. Big visits feed it. Sad visits snuff it. */
  heat: number
  /** Card waiting to trigger. */
  armed: ArmedCard | null
  /** Who paid to roast this player on their next visit. */
  heckledById: string | null
  /** Score hidden from everyone else until this player is up again. */
  phantom: boolean
  /** This visit gets a fourth dart. */
  bonusDart: boolean
  /** Best visit scored this match. */
  bestVisit: number
  cardsPlayed: number
}

export type PartyIntensity = 'chill' | 'standard' | 'wild'

export interface GameSettings {
  gameMode: GameMode
  boardTheme: BoardTheme
  startingScore: StartingScore
  matchLength: MatchLength
  finishRule: FinishRule
  doubleIn: boolean
  soundEnabled: boolean
  timerEnabled: boolean
  timerSeconds: 30 | 45 | 60
  /** Around the Clock: finish on bull after 20 */
  atcIncludeBull: boolean
  /** Around the Clock: must hit doubles only */
  atcDoublesOnly: boolean
  /** Pub Night: how many rounds each player throws */
  drinkRounds: 3 | 5 | 7
  /** Smoke Session: how many rounds */
  smokeRounds: 3 | 5 | 7
  /** Pub / Smoke drink & puff intensity */
  partyIntensity: PartyIntensity
  /**
   * Legacy flag kept for saves. Card play is owned by the Card Table mode;
   * other modes force this off when a match starts.
   */
  houseCards: boolean
}

export interface ThrowLogEntry {
  id: string
  playerId: string
  playerName: string
  darts: DartHit[]
  total: number
  bust: boolean
  remainingAfter: number
  note?: string
}

export type OverlayKind = 'leg' | 'match' | null

export type DrinkKind = 'sip' | 'give' | 'party' | 'chug' | 'safe'

export interface DrinkEvent {
  id: string
  kind: DrinkKind
  message: string
  drinks: number
  actorName: string
  targetNames: string[]
}

export type SmokeKind = 'puff' | 'pass' | 'cloud' | 'hotbox' | 'clear'

export interface SmokeEvent {
  id: string
  kind: SmokeKind
  message: string
  puffs: number
  actorName: string
  targetNames: string[]
}

export type LastEvent =
  | 'hit'
  | 'bust'
  | 'leg'
  | 'match'
  | 'progress'
  | 'combo'
  | 'shanghai'
  | 'drink'
  | 'smoke'
  | null

export interface GameState {
  phase: 'setup' | 'playing' | 'finished'
  settings: GameSettings
  players: Player[]
  currentPlayerIndex: number
  legNumber: number
  throwHistory: ThrowLogEntry[]
  overlay: OverlayKind
  overlayPlayerName: string | null
  scoreAtTurnStart: number
  openedAtTurnStart: boolean
  lastEvent: LastEvent
  firstThrowerIndex: number
  /** Shanghai: current target number 1–7 */
  shanghaiRound: number
  /** Pub Night: current round 1–drinkRounds */
  pubRound: number
  /** Smoke Session: current round */
  smokeRound: number
  /** Snapshot of cricket marks at turn start for undo */
  cricketMarksAtTurnStart: Record<number, number>
  atcTargetAtTurnStart: number
  statusMessage: string | null
  /** Big-dart or big-visit call. A new id replays the animation. */
  scoreCall: ScoreCall | null
  drinkEvent: DrinkEvent | null
  smokeEvent: SmokeEvent | null
  allScoresAtTurnStart: number[]
  allDrinksGivenAtTurnStart: number[]
  allDrinksTakenAtTurnStart: number[]
  allPuffsGivenAtTurnStart: number[]
  /** Remaining house-card deck. Pop from the end. */
  deck: string[]
  discard: string[]
  /** Big card or heat moment. A new id replays it. */
  cardMoment: CardMoment | null
  /** One-liner under the current thrower. */
  bark: string | null
  /** The Captain picked who throws next. */
  forcedNextIndex: number | null
  /** Career-best visit when this match started. The “can you beat it” hook. */
  careerBestAtStart: number
  matchId: string | null
  /** First-under milestones claimed this leg/match (200 / 100 / 50). */
  claimedMilestones: Partial<
    Record<200 | 100 | 50, { playerId: string; playerName: string }>
  >
  /** Live celebration when someone claims a first-under milestone. */
  milestoneEvent: {
    id: string
    threshold: 200 | 100 | 50
    playerId: string
    playerName: string
  } | null
}

export const DEFAULT_SETTINGS: GameSettings = {
  gameMode: 'x01',
  boardTheme: 'classic',
  startingScore: 301,
  matchLength: 3,
  finishRule: 'double-out',
  doubleIn: false,
  soundEnabled: true,
  timerEnabled: false,
  timerSeconds: 45,
  atcIncludeBull: true,
  atcDoublesOnly: false,
  drinkRounds: 5,
  smokeRounds: 5,
  partyIntensity: 'standard',
  houseCards: false,
}

export const BOARD_ORDER = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
] as const

export const GAME_MODE_INFO: Record<
  GameMode,
  { label: string; blurb: string; summary: string; howToWin: string }
> = {
  x01: {
    label: 'X01',
    blurb: 'Countdown from 301. Hit a double to finish.',
    summary: 'Classic countdown · race to zero',
    howToWin: 'Subtract each dart from your score. Reach exactly zero on a double to win the leg.',
  },
  'around-the-clock': {
    label: 'Around the Clock',
    blurb: 'Hit 1, then 2, then 3… up through 20.',
    summary: 'Hit numbers in order · first done wins',
    howToWin: 'Hit every number from 1 to 20 in order. First player to finish wins.',
  },
  cricket: {
    label: 'Cricket',
    blurb: 'Close 15–20 and bull. Score on open numbers.',
    summary: 'Close targets · score when they’re open',
    howToWin: 'Close 15–20 and bull (3 marks each). Points only count while a number is still open for someone.',
  },
  shanghai: {
    label: 'Shanghai',
    blurb: '7 rounds on 1–7. Single + double + triple wins early.',
    summary: 'Score on the round number · Shanghai ends it',
    howToWin: 'Each round uses one number (1–7). Highest score wins — or hit single, double, and triple of that number for Shanghai.',
  },
  'pub-night': {
    label: 'Pub Night',
    blurb: 'Countdown to zero, with drink rules on hits.',
    summary: 'X01 countdown · drinks on the board',
    howToWin: 'Count down and checkout to win. Misses, doubles, triples, and bulls assign drinks.',
  },
  'smoke-session': {
    label: 'Smoke Session',
    blurb: 'Fewest puffs wins. Misses and hits pass puffs around.',
    summary: 'Lowest puffs after the rounds · party rules',
    howToWin: 'Play the set number of rounds. Misses, doubles, triples, and bulls add puffs. Fewest puffs wins.',
  },
  'card-table': {
    label: 'Card Table',
    blurb: 'X01 plus cards. Draw 1 each turn, hold 3, play any.',
    summary: 'X01 countdown · hand of cards each visit',
    howToWin: 'Same as X01 — checkout to win. Draw one card each turn (max 3). Play any cards before you finish the visit.',
  },
}

export const BOARD_THEME_INFO: Record<
  BoardTheme,
  { label: string; swatch: [string, string, string] }
> = {
  classic: { label: 'Classic', swatch: ['#1a1a1a', '#c41e1e', '#e6d7c0'] },
  neon: { label: 'Neon', swatch: ['#0d0221', '#ff2bd6', '#00f5d4'] },
  midnight: { label: 'Midnight', swatch: ['#0b1320', '#5bc0be', '#3a506b'] },
  arctic: { label: 'Arctic', swatch: ['#1b2838', '#4cc9f0', '#e8f1f5'] },
  sunset: { label: 'Sunset', swatch: ['#2b1d14', '#ff6b35', '#f7c59f'] },
  pub: { label: 'Pub Night', swatch: ['#1a0f0a', '#f0a500', '#7a1f1f'] },
  smoke: { label: 'Smoke', swatch: ['#1a1614', '#e85d04', '#6c757d'] },
}

export function emptyCricketMarks(): Record<number, number> {
  return Object.fromEntries(CRICKET_TARGETS.map((t) => [t, 0]))
}

export function createEmptyStats(): PlayerStats {
  return {
    dartsThrown: 0,
    turnsPlayed: 0,
    totalScored: 0,
    busts: 0,
    oneEighties: 0,
    highestCheckout: 0,
    checkouts: 0,
  }
}

export function createPlayer(
  name: string,
  startingScore: number,
  look?: Partial<PlayerLook>,
): Player {
  return {
    id: crypto.randomUUID(),
    name: name.trim() || 'Player',
    tag: look?.tag ?? '',
    avatarId: look?.avatarId ?? 'chicken',
    avatarImage: look?.avatarImage ?? null,
    accent: look?.accent ?? '#e2a93b',
    chant: look?.chant ?? '',
    hand: look?.hand ?? 'right',
    home: look?.home ?? '',
    cardBg: look?.cardBg ?? 'brass-oak',
    score: startingScore,
    legsWon: 0,
    hasOpened: false,
    lastTurnTotal: 0,
    currentTurnDarts: [],
    stats: createEmptyStats(),
    atcTarget: 1,
    cricketMarks: emptyCricketMarks(),
    drinksGiven: 0,
    drinksTaken: 0,
    puffsGiven: 0,
    cards: [],
    heat: 0,
    armed: null,
    heckledById: null,
    phantom: false,
    bonusDart: false,
    bestVisit: 0,
    cardsPlayed: 0,
  }
}

export function copyPlayer(player: Player): Player {
  return {
    ...player,
    stats: { ...player.stats },
    currentTurnDarts: [...player.currentTurnDarts],
    cricketMarks: { ...player.cricketMarks },
    cards: (player.cards ?? []).map((card) => ({ ...card })),
    armed: player.armed ? { ...player.armed } : null,
  }
}

export function hitLabel(segment: number, multiplier: Multiplier): string {
  if (segment === 0) return 'Miss'
  if (segment === 25) return multiplier === 2 ? 'Bull' : 'Outer Bull'
  if (multiplier === 2) return `D${segment}`
  if (multiplier === 3) return `T${segment}`
  return `S${segment}`
}

export function makeHit(segment: number, multiplier: Multiplier): DartHit {
  const points =
    segment === 0 ? 0 : segment === 25 ? (multiplier === 2 ? 50 : 25) : segment * multiplier
  return {
    segment,
    multiplier: segment === 0 ? 1 : multiplier,
    points,
    label: hitLabel(segment, multiplier),
  }
}

export function migrateSettings(raw: Partial<GameSettings> | undefined): GameSettings {
  return { ...DEFAULT_SETTINGS, ...raw }
}
