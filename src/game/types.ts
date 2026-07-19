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

export interface Player {
  id: string
  name: string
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
  drinkEvent: DrinkEvent | null
  smokeEvent: SmokeEvent | null
  allScoresAtTurnStart: number[]
  allDrinksGivenAtTurnStart: number[]
  allDrinksTakenAtTurnStart: number[]
  allPuffsGivenAtTurnStart: number[]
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
}

export const BOARD_ORDER = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
] as const

export const GAME_MODE_INFO: Record<
  GameMode,
  { label: string; blurb: string }
> = {
  x01: {
    label: 'X01',
    blurb: 'Classic countdown. Race to zero with double-out.',
  },
  'around-the-clock': {
    label: 'Around the Clock',
    blurb: 'Hit 1 through 20 in order. First to finish wins.',
  },
  cricket: {
    label: 'Cricket',
    blurb: 'Close 15–20 & bull. Score on open numbers.',
  },
  shanghai: {
    label: 'Shanghai',
    blurb: '7 rounds on numbers 1–7. Hit S+D+T for Shanghai!',
  },
  'pub-night': {
    label: 'Pub Night',
    blurb: '301 countdown + drinking rules. First to checkout wins!',
  },
  'smoke-session': {
    label: 'Smoke Session',
    blurb: 'Puff darts — miss hits, doubles pass, bull is a cloud!',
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

export function createPlayer(name: string, startingScore: number): Player {
  return {
    id: crypto.randomUUID(),
    name: name.trim() || 'Player',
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
