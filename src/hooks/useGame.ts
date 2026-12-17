import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { checkoutHighlightSegments, suggestCheckout } from '../game/checkouts'
import { applyDartToPlayer, legsToWin } from '../game/engine'
import {
  cardsEnabled,
  dealOpening,
  decorateThrow,
  drawTurnCard,
  getCard,
  ignoreArmed,
  loadCareer,
  markSeen,
  openingBark,
  persistHighs,
  plannedVisitLength,
  playHouseCard,
  prepareThrow,
  quip,
  rememberMatch,
  type ThrowDecor,
  type VisitClose,
} from '../game/house'
import {
  applyAroundTheClockDart,
  applyCricketDart,
  applyPubNightDart,
  applyShanghaiDart,
  applySmokeSessionDart,
  modeHint,
  startingScoreForMode,
} from '../game/modes'
import { normalizeLook } from '../game/profile'
import { saveRoster, type RosterPlayer } from '../game/roster'
import { isBigScoreCall, pickScoreCall } from '../game/scoreCalls'
import { detectMilestoneClaims, supportsCountdownMilestones } from '../game/standings'
import {
  playBust,
  playCheers,
  playChug,
  playCloud,
  playGiveDrink,
  playHit,
  playHotbox,
  playLegWin,
  playMatchWin,
  playMiss,
  playPassSmoke,
  playPuff,
  playScoreSound,
  playSip,
} from '../game/sounds'
import {
  copyPlayer,
  createPlayer,
  DEFAULT_SETTINGS,
  emptyCricketMarks,
  makeHit,
  migrateSettings,
  type DartHit,
  type GameSettings,
  type GameState,
  type Multiplier,
  type Player,
  type ScoreCall,
  type ThrowLogEntry,
} from '../game/types'

const STORAGE_KEY = 'dartboard-scorer-v2'

function loadState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('dartboard-scorer-v1')
    if (!raw) return null
    const parsed = JSON.parse(raw) as GameState
    parsed.settings = migrateSettings(parsed.settings)
    // Ensure new player fields exist for old saves
    parsed.shanghaiRound = parsed.shanghaiRound ?? 1
    parsed.pubRound = parsed.pubRound ?? 1
    parsed.smokeRound = parsed.smokeRound ?? 1
    parsed.cricketMarksAtTurnStart = parsed.cricketMarksAtTurnStart ?? emptyCricketMarks()
    parsed.atcTargetAtTurnStart = parsed.atcTargetAtTurnStart ?? 1
    parsed.statusMessage = parsed.statusMessage ?? null
    parsed.drinkEvent = parsed.drinkEvent ?? null
    parsed.smokeEvent = parsed.smokeEvent ?? null
    parsed.scoreCall = null
    parsed.allScoresAtTurnStart = parsed.allScoresAtTurnStart ?? []
    parsed.allDrinksGivenAtTurnStart = parsed.allDrinksGivenAtTurnStart ?? []
    parsed.allPuffsGivenAtTurnStart = parsed.allPuffsGivenAtTurnStart ?? []
    parsed.players = (parsed.players ?? []).map((p, index) => {
      const hadTag = typeof p.tag === 'string'
      const look = normalizeLook(
        {
          tag: hadTag ? p.tag : '',
          avatarId: p.avatarId,
          avatarImage: p.avatarImage ?? null,
          accent: p.accent,
          chant: p.chant,
          hand: p.hand,
          home: p.home,
          cardBg: p.cardBg,
        },
        index,
      )
      return {
        ...createPlayer(p.name, p.score, look),
        ...p,
        tag: hadTag ? look.tag : '',
        avatarId: look.avatarId,
        avatarImage: look.avatarImage,
        accent: look.accent,
        chant: look.chant,
        hand: look.hand,
        home: look.home,
        cardBg: look.cardBg,
        atcTarget: p.atcTarget ?? 1,
        cricketMarks: p.cricketMarks ?? emptyCricketMarks(),
        drinksGiven: p.drinksGiven ?? 0,
        drinksTaken: p.drinksTaken ?? 0,
        puffsGiven: p.puffsGiven ?? 0,
        cards: Array.isArray(p.cards) ? p.cards : [],
        heat: p.heat ?? 0,
        armed: p.armed ?? null,
        heckledById: p.heckledById ?? null,
        phantom: p.phantom ?? false,
        bonusDart: p.bonusDart ?? false,
        bestVisit: p.bestVisit ?? 0,
        cardsPlayed: p.cardsPlayed ?? 0,
      }
    })
    parsed.allDrinksTakenAtTurnStart = parsed.allDrinksTakenAtTurnStart ?? []
    const hadDeck = Array.isArray(parsed.deck)
    parsed.deck = parsed.deck ?? []
    parsed.discard = parsed.discard ?? []
    parsed.cardMoment = null
    parsed.bark = parsed.bark ?? null
    parsed.forcedNextIndex = parsed.forcedNextIndex ?? null
    parsed.careerBestAtStart = parsed.careerBestAtStart ?? loadCareer().bestVisit
    parsed.matchId = parsed.matchId ?? crypto.randomUUID()
    parsed.claimedMilestones = parsed.claimedMilestones ?? {}
    parsed.milestoneEvent = null
    if (parsed.phase === 'playing' && cardsEnabled(parsed.settings) && !hadDeck && parsed.players.length > 0) {
      const opened = dealOpening(parsed.players)
      parsed.players = opened.players
      parsed.deck = opened.deck
      parsed.discard = opened.discard
      parsed.bark = openingBark()
    }
    // Card play only belongs to Card Table going forward.
    if (parsed.settings.gameMode === 'card-table') parsed.settings.houseCards = true
    else if (parsed.settings.gameMode !== 'card-table') parsed.settings.houseCards = false
    return parsed
  } catch {
    return null
  }
}

function saveState(state: GameState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore
  }
}

function initialSetupState(): GameState {
  return {
    phase: 'setup',
    settings: { ...DEFAULT_SETTINGS },
    players: [],
    currentPlayerIndex: 0,
    legNumber: 1,
    throwHistory: [],
    overlay: null,
    overlayPlayerName: null,
    scoreAtTurnStart: DEFAULT_SETTINGS.startingScore,
    openedAtTurnStart: false,
    lastEvent: null,
    firstThrowerIndex: 0,
    shanghaiRound: 1,
    pubRound: 1,
    smokeRound: 1,
    cricketMarksAtTurnStart: emptyCricketMarks(),
    atcTargetAtTurnStart: 1,
    statusMessage: null,
    scoreCall: null,
    drinkEvent: null,
    smokeEvent: null,
    allScoresAtTurnStart: [],
    allDrinksGivenAtTurnStart: [],
    allDrinksTakenAtTurnStart: [],
    allPuffsGivenAtTurnStart: [],
    deck: [],
    discard: [],
    cardMoment: null,
    bark: null,
    forcedNextIndex: null,
    careerBestAtStart: 0,
    matchId: null,
    claimedMilestones: {},
    milestoneEvent: null,
  }
}

function withMilestones(
  state: GameState,
  prevScore: number,
  nextPlayers: GameState['players'],
  playerIndex: number,
  bust: boolean,
): Pick<GameState, 'claimedMilestones' | 'milestoneEvent' | 'statusMessage'> | null {
  if (bust) return null
  if (!supportsCountdownMilestones(state.settings.gameMode, state.settings.startingScore)) return null
  const actor = nextPlayers[playerIndex]
  if (!actor) return null
  const { claimed, events } = detectMilestoneClaims(
    prevScore,
    actor.score,
    state.claimedMilestones ?? {},
    state.settings.startingScore,
    actor.id,
    actor.name,
  )
  if (!events.length) return null
  const headline = events[events.length - 1]
  return {
    claimedMilestones: claimed,
    milestoneEvent: headline,
    statusMessage: `${headline.playerName} first under ${headline.threshold}!`,
  }
}

function makeLog(
  player: Player,
  darts: DartHit[],
  bust: boolean,
  remainingAfter: number,
  note?: string,
): ThrowLogEntry {
  return {
    id: crypto.randomUUID(),
    playerId: player.id,
    playerName: player.name,
    darts,
    total: bust ? 0 : Math.max(0, darts.reduce((sum, d) => sum + d.points, 0)),
    bust,
    remainingAfter,
    note,
  }
}

function buildPlayers(entries: RosterPlayer[], settings: GameSettings): Player[] {
  const start = startingScoreForMode(settings)
  return entries.map((entry, index) => {
    const p = createPlayer(entry.name, start, normalizeLook(entry, index))
    if (settings.gameMode === 'around-the-clock') {
      p.atcTarget = 1
      p.score = 1
    }
    return p
  })
}

function rosterFrom(players: Player[]): RosterPlayer[] {
  return players.map((player) => ({
    name: player.name,
    tag: player.tag,
    avatarId: player.avatarId,
    avatarImage: player.avatarImage,
    accent: player.accent,
    chant: player.chant,
    hand: player.hand,
    home: player.home,
    cardBg: player.cardBg,
  }))
}

function makeScoreCall(
  player: Player,
  hit: DartHit,
  darts: DartHit[],
  turnComplete: boolean,
  bust: boolean,
  event: string,
  mode: GameSettings['gameMode'],
): ScoreCall | null {
  const draft = pickScoreCall({ hit, darts, turnComplete, bust, event, mode })
  if (!draft) return null
  return {
    id: crypto.randomUUID(),
    ...draft,
    playerId: player.id,
    playerName: player.name,
  }
}

function turnSnapshot(player: Player, allPlayers?: Player[]) {
  return {
    scoreAtTurnStart: player.score,
    openedAtTurnStart: player.hasOpened,
    cricketMarksAtTurnStart: { ...player.cricketMarks },
    atcTargetAtTurnStart: player.atcTarget,
    allScoresAtTurnStart: (allPlayers ?? [player]).map((p) => p.score),
    allDrinksGivenAtTurnStart: (allPlayers ?? [player]).map((p) => p.drinksGiven),
    allDrinksTakenAtTurnStart: (allPlayers ?? [player]).map((p) => p.drinksTaken),
    allPuffsGivenAtTurnStart: (allPlayers ?? [player]).map((p) => p.puffsGiven),
  }
}

export function useGame() {
  const [state, setState] = useState<GameState>(() => loadState() ?? initialSetupState())
  const undoStack = useRef<GameState[]>([])
  const blockReplayUndo = useRef(false)

  const clearUndoHistory = () => {
    undoStack.current = []
    blockReplayUndo.current = false
  }

  useEffect(() => {
    saveState(state)
    const ids = [
      ...state.discard,
      ...state.players.flatMap((player) => player.cards.map((card) => card.cardId)),
      ...state.players.flatMap((player) => (player.armed ? [player.armed.cardId] : [])),
    ]
    if (state.cardMoment?.cardId) ids.push(state.cardMoment.cardId)
    markSeen(ids)
    const bestVisit = Math.max(0, ...state.players.map((player) => player.bestVisit), 0)
    const bestHeat = Math.max(0, ...state.players.map((player) => player.heat), 0)
    persistHighs(bestVisit, bestHeat)
    if (state.phase === 'finished' && state.matchId) rememberMatch(state.matchId, state.players)
  }, [state])

  const currentPlayer = state.players[state.currentPlayerIndex] ?? null

  const checkoutHint = useMemo(() => {
    if (!currentPlayer || state.phase !== 'playing') return null
    if (
      state.settings.gameMode === 'x01' ||
      state.settings.gameMode === 'pub-night' ||
      state.settings.gameMode === 'card-table'
    ) {
      return suggestCheckout(currentPlayer.score, state.settings.finishRule)
    }
    return modeHint(
      currentPlayer,
      state.settings,
      state.shanghaiRound,
      state.pubRound,
      state.smokeRound,
    )
  }, [
    currentPlayer,
    state.phase,
    state.settings,
    state.shanghaiRound,
    state.pubRound,
    state.smokeRound,
  ])

  const highlightSegments = useMemo(() => {
    if (!currentPlayer || state.phase !== 'playing') return [] as number[]
    const mode = state.settings.gameMode
    let segments: number[] = []
    if (mode === 'x01' || mode === 'pub-night' || mode === 'card-table') {
      const coach = checkoutHighlightSegments(
        currentPlayer.score,
        state.settings.finishRule,
      )
      segments = coach.segments.length ? coach.segments : mode === 'pub-night' ? [1, 25] : []
    } else {
      switch (mode) {
        case 'around-the-clock':
          segments = [currentPlayer.atcTarget]
          break
        case 'cricket':
          segments = [15, 16, 17, 18, 19, 20, 25]
          break
        case 'shanghai':
          segments = [state.shanghaiRound]
          break
        case 'smoke-session':
          segments = [13, 25]
          break
        default:
          segments = []
      }
    }
    const lucky = currentPlayer.armed?.kind === 'lucky' ? currentPlayer.armed.luckyNumber : undefined
    if (lucky) segments = Array.from(new Set([...segments, lucky]))
    return segments
  }, [
    currentPlayer,
    state.phase,
    state.settings.gameMode,
    state.settings.finishRule,
    state.shanghaiRound,
  ])

  const startMatch = useCallback(
    (entries: RosterPlayer[], settings: GameSettings, firstPlayerIndex = 0) => {
      clearUndoHistory()
      const cleaned = entries
        .map((entry, index) => ({
          name: entry.name.trim(),
          ...normalizeLook(entry, index),
        }))
        .filter((entry) => entry.name.length > 0)
      if (cleaned.length < 1 || cleaned.length > 8) return
      saveRoster(cleaned)

      const matchSettings: GameSettings = {
        ...settings,
        houseCards: settings.gameMode === 'card-table',
      }
      const cardsOn = cardsEnabled(matchSettings)
      const first = Math.min(Math.max(firstPlayerIndex, 0), cleaned.length - 1)
      const built = buildPlayers(cleaned, matchSettings)
      const dealt = cardsOn ? dealOpening(built) : { players: built, deck: [] as string[], discard: [] as string[] }
      const players = dealt.players
      const snap = turnSnapshot(players[first], players)

      setState({
        phase: 'playing',
        settings: matchSettings,
        players,
        currentPlayerIndex: first,
        legNumber: 1,
        throwHistory: [],
        overlay: null,
        overlayPlayerName: null,
        ...snap,
        lastEvent: null,
        scoreCall: null,
        firstThrowerIndex: first,
        shanghaiRound: 1,
        pubRound: 1,
        smokeRound: 1,
        deck: dealt.deck,
        discard: dealt.discard,
        cardMoment: null,
        bark: cardsOn ? openingBark() : null,
        forcedNextIndex: null,
        careerBestAtStart: loadCareer().bestVisit,
        matchId: crypto.randomUUID(),
        claimedMilestones: {},
        milestoneEvent: null,
        statusMessage:
          matchSettings.gameMode === 'shanghai'
            ? 'Shanghai — score on 1'
            : matchSettings.gameMode === 'around-the-clock'
              ? 'Hit 1 to begin'
              : matchSettings.gameMode === 'cricket'
                ? 'Close 15–20 & bull'
                : matchSettings.gameMode === 'pub-night'
                  ? `${matchSettings.startingScore} Pub Night — countdown + drinks. Double-out to win!`
                  : matchSettings.gameMode === 'smoke-session'
                    ? 'Smoke Session — fewest puffs wins. Miss = puff!'
                    : matchSettings.gameMode === 'card-table'
                      ? `${matchSettings.startingScore} Card Table — draw 1 each turn, hold 3, play any.`
                      : null,
        drinkEvent: null,
        smokeEvent: null,
      })
    },
    [],
  )

  const advanceAfterTurn = (
    players: Player[],
    fromIndex: number,
    extra: Partial<GameState> | undefined,
    turn: {
      forcedNextIndex: number | null
      houseOn: boolean
      deck: string[]
      discard: string[]
    },
  ) => {
    let cleared = players.map((player, index) =>
      index === fromIndex ? { ...copyPlayer(player), currentTurnDarts: [] } : copyPlayer(player),
    )
    let nextIndex = (fromIndex + 1) % cleared.length
    if (
      turn.forcedNextIndex !== null &&
      turn.forcedNextIndex >= 0 &&
      turn.forcedNextIndex < cleared.length
    ) {
      nextIndex = turn.forcedNextIndex
    }
    if (cleared[nextIndex]?.phantom) {
      cleared[nextIndex] = { ...cleared[nextIndex], phantom: false }
    }

    let deck = turn.deck
    let discard = turn.discard
    let drewName: string | null = null
    if (turn.houseOn) {
      const drawn = drawTurnCard(cleared, nextIndex, deck, discard)
      cleared = drawn.players
      deck = drawn.deck
      discard = drawn.discard
      drewName = drawn.drew ? getCard(drawn.drew).name : null
    }

    const next = cleared[nextIndex]
    const bark = turn.houseOn
      ? drewName
        ? `${next.name} draws ${drewName}. Hand ${next.cards.length}/3.`
        : next.cards.length >= 3
          ? `${next.name} is at 3 cards — play something.`
          : quip(next, cleared, fromIndex + next.heat + next.cardsPlayed)
      : null
    return {
      players: cleared,
      currentPlayerIndex: nextIndex,
      deck,
      discard,
      ...turnSnapshot(next, cleared),
      ...extra,
      forcedNextIndex: null,
      bark,
    }
  }

  const finishMatch = (
    s: GameState,
    players: Player[],
    winnerIdx: number,
    turnDarts: DartHit[],
    event: GameState['lastEvent'],
    statusMessage: string | null,
  ): GameState => {
    const updated = players.map((p, i) =>
      i === winnerIdx
        ? { ...p, legsWon: p.legsWon + 1, currentTurnDarts: [], lastTurnTotal: p.lastTurnTotal }
        : { ...p, currentTurnDarts: [] },
    )
    const winner = updated[winnerIdx]
    const log = makeLog(winner, turnDarts, false, winner.score, statusMessage ?? undefined)

    if (s.settings.soundEnabled) playMatchWin()

    return {
      ...s,
      players: updated,
      phase: 'finished',
      overlay: 'match',
      overlayPlayerName: winner.name,
      throwHistory: [log, ...s.throwHistory].slice(0, 40),
      lastEvent: event === 'shanghai' ? 'shanghai' : 'match',
      statusMessage,
    }
  }

  const throwDart = useCallback((incoming: DartHit) => {
    let remembered = false
    setState((s) => {
      if (s.phase !== 'playing' || s.overlay || s.drinkEvent || s.smokeEvent) return s
      const player = s.players[s.currentPlayerIndex]
      const dartCap = player?.bonusDart ? 4 : 3
      if (!player || player.currentTurnDarts.length >= dartCap) return s
      const prep = prepareThrow(player, incoming, cardsEnabled(s.settings))
      if (!remembered) {
        remembered = true
        blockReplayUndo.current = false
        undoStack.current = [...undoStack.current, structuredClone(s)].slice(-8)
      }
      if (prep.ignore) return ignoreArmed(s, prep)

      let thrown = prep.hit
      const visitLength = plannedVisitLength(player, thrown, s)
      const decor: ThrowDecor = {
        consumeArmed: prep.consumeArmed,
        announcer: prep.announcer,
        line: prep.line,
        title: prep.title,
        cardId: prep.cardId,
        rarity: prep.rarity,
      }
      let safety: Partial<ThrowDecor> | undefined
      const finish = (next: GameState, visit: VisitClose, extra?: Partial<ThrowDecor>) =>
        decorateThrow(s, next, thrown, { ...decor, ...safety, ...extra }, visit)
      const turn = { forcedNextIndex: s.forcedNextIndex, houseOn: cardsEnabled(s.settings), deck: s.deck, discard: s.discard }
      const mode = s.settings.gameMode

      // ——— X01 ———
      if (mode === 'x01' || mode === 'card-table') {
        let result = applyDartToPlayer(
          s.players,
          s.currentPlayerIndex,
          thrown,
          s.settings,
          s.scoreAtTurnStart,
          visitLength,
        )
        if (result.bust && player.armed?.kind === 'safety-net') {
          thrown = makeHit(0, 1)
          result = applyDartToPlayer(s.players, s.currentPlayerIndex, thrown, s.settings, s.scoreAtTurnStart, 3)
          safety = {
            consumeArmed: true,
            line: 'Safety Net caught the bust. That dart is a miss now. Your dignity, too.',
            title: 'Safety Net',
            cardId: 'safety-net',
            rarity: 'wild',
          }
        }
        const hit = thrown

        const actor = result.players[s.currentPlayerIndex]
        const call =
          result.bust || result.legWon
            ? null
            : makeScoreCall(actor, hit, actor.currentTurnDarts, result.turnComplete, false, 'hit', mode)

        if (s.settings.soundEnabled) {
          if (result.bust) playBust()
          else if (result.legWon) {
            /* checkout chime plays below */
          } else if (call) playScoreSound(call.kind)
          else if (hit.points === 0) playMiss()
          else playHit()
        }

        if (result.bust) {
          const busted = result.players[s.currentPlayerIndex]
          const log = makeLog(busted, busted.currentTurnDarts, true, s.scoreAtTurnStart)
          return finish(
            {
              ...s,
              ...advanceAfterTurn(result.players, s.currentPlayerIndex, undefined, turn),
              throwHistory: [log, ...s.throwHistory].slice(0, 40),
              lastEvent: 'bust',
              statusMessage: 'Bust!',
            },
            { ended: true, bust: true, won: false, progressed: false, darts: busted.currentTurnDarts },
          )
        }

        if (result.legWon) {
          const winnerIdx = s.currentPlayerIndex
          const turnDarts = result.players[winnerIdx].currentTurnDarts
          const updated = result.players.map((p, i) =>
            i === winnerIdx
              ? {
                  ...p,
                  legsWon: p.legsWon + 1,
                  currentTurnDarts: [],
                  lastTurnTotal: result.checkoutPoints,
                }
              : { ...p, currentTurnDarts: [] },
          )
          const winner = updated[winnerIdx]
          const log = makeLog(winner, turnDarts, false, 0)
          const matchWon = winner.legsWon >= legsToWin(s.settings.matchLength)

          if (s.settings.soundEnabled) {
            if (matchWon) playMatchWin()
            else playLegWin()
          }

          return finish(
            {
              ...s,
              players: updated,
              phase: matchWon ? 'finished' : s.phase,
              overlay: matchWon ? 'match' : 'leg',
              overlayPlayerName: winner.name,
              throwHistory: [log, ...s.throwHistory].slice(0, 40),
              lastEvent: matchWon ? 'match' : 'leg',
              statusMessage: matchWon ? 'Match won!' : 'Leg won!',
            },
            { ended: true, bust: false, won: true, progressed: false, darts: turnDarts },
          )
        }

        const milestones = withMilestones(
          s,
          player.score,
          result.players,
          s.currentPlayerIndex,
          false,
        )

        if (result.turnComplete) {
          const finished = result.players[s.currentPlayerIndex]
          const log = makeLog(finished, finished.currentTurnDarts, false, finished.score)
          return finish(
            {
              ...s,
              ...advanceAfterTurn(result.players, s.currentPlayerIndex, undefined, turn),
              throwHistory: [log, ...s.throwHistory].slice(0, 40),
              lastEvent: 'hit',
              statusMessage: null,
              ...(call ? { scoreCall: call } : {}),
              ...(milestones ?? {}),
            },
            { ended: true, bust: false, won: false, progressed: false, darts: finished.currentTurnDarts },
          )
        }

        return finish(
          {
            ...s,
            players: result.players,
            lastEvent: 'hit',
            statusMessage: null,
            ...(call ? { scoreCall: call } : {}),
            ...(milestones ?? {}),
          },
          {
            ended: false,
            bust: false,
            won: false,
            progressed: false,
            darts: result.players[s.currentPlayerIndex].currentTurnDarts,
          },
        )
      }

      // ——— Mini-games ———
      let result
      if (mode === 'around-the-clock') {
        result = applyAroundTheClockDart(s.players, s.currentPlayerIndex, thrown, s.settings, visitLength)
      } else if (mode === 'cricket') {
        result = applyCricketDart(s.players, s.currentPlayerIndex, thrown, s.scoreAtTurnStart, visitLength)
      } else if (mode === 'pub-night') {
        result = applyPubNightDart(
          s.players,
          s.currentPlayerIndex,
          thrown,
          s.settings,
          s.scoreAtTurnStart,
          visitLength,
        )
        if (result.bust && player.armed?.kind === 'safety-net') {
          thrown = makeHit(0, 1)
          result = applyPubNightDart(s.players, s.currentPlayerIndex, thrown, s.settings, s.scoreAtTurnStart, 3)
          if (result.drinkEvent) {
            result = {
              ...result,
              drinkEvent: {
                ...result.drinkEvent,
                message: `Safety Net! ${result.drinkEvent.message}`,
              },
            }
          }
          safety = {
            consumeArmed: true,
            line: 'Safety Net caught the bust. You still might sip. The pub is fair and cruel.',
            title: 'Safety Net',
            cardId: 'safety-net',
            rarity: 'wild',
          }
        }
      } else if (mode === 'smoke-session') {
        result = applySmokeSessionDart(s.players, s.currentPlayerIndex, thrown, s.settings, visitLength)
      } else {
        result = applyShanghaiDart(s.players, s.currentPlayerIndex, thrown, s.shanghaiRound, visitLength)
      }
      const hit = thrown

      const actor = result.players[s.currentPlayerIndex]
      const call = result.bust
        ? null
        : makeScoreCall(actor, hit, actor.currentTurnDarts, result.turnComplete, false, result.event, mode)
      const withCall = (next: GameState): GameState => (call ? { ...next, scoreCall: call } : next)

      if (s.settings.soundEnabled) {
        const big = Boolean(call && isBigScoreCall(call.kind))
        if (mode === 'pub-night' && result.drinkEvent && !big) {
          const k = result.drinkEvent.kind
          if (k === 'chug') playChug()
          else if (k === 'party') playCheers()
          else if (k === 'give') playGiveDrink()
          else if (k === 'sip') playSip()
          else playHit()
        } else if (mode === 'smoke-session' && result.smokeEvent && !big) {
          const k = result.smokeEvent.kind
          if (k === 'hotbox') playHotbox()
          else if (k === 'cloud') playCloud()
          else if (k === 'pass') playPassSmoke()
          else if (k === 'puff') playPuff()
          else playHit()
        } else if (big && call) playScoreSound(call.kind)
        else if (result.event === 'shanghai' || result.matchWon) playMatchWin()
        else if (result.event === 'combo' || result.event === 'progress') playLegWin()
        else if (call) playScoreSound(call.kind)
        else if (hit.points === 0) playMiss()
        else playHit()
      }

      const progressed = result.event === 'progress' || result.event === 'combo' || result.event === 'shanghai'
      const visitDarts = result.players[s.currentPlayerIndex].currentTurnDarts

      if (result.matchWon && mode !== 'pub-night') {
        return finish(
          withCall(finishMatch(
            s,
            result.players,
            s.currentPlayerIndex,
            visitDarts,
            result.event === 'shanghai' ? 'shanghai' : 'match',
            result.statusMessage,
          )),
          { ended: true, bust: false, won: true, progressed, darts: visitDarts },
        )
      }

      // Pub / smoke: show animation; defer turn advance (and pub checkout) until dismissed
      if (mode === 'pub-night' || mode === 'smoke-session') {
        const finished = result.players[s.currentPlayerIndex]
        const pendingAdvance = result.turnComplete
        const log = pendingAdvance
          ? makeLog(
              finished,
              finished.currentTurnDarts,
              false,
              finished.score,
              result.statusMessage ?? undefined,
            )
          : null
        const milestones =
          mode === 'pub-night'
            ? withMilestones(s, player.score, result.players, s.currentPlayerIndex, Boolean(result.bust))
            : null

        return finish(
          withCall({
            ...s,
            players: result.players,
            lastEvent: result.bust ? 'bust' : mode === 'smoke-session' ? 'smoke' : 'drink',
            statusMessage: result.statusMessage,
            drinkEvent: mode === 'pub-night' ? (result.drinkEvent ?? null) : null,
            smokeEvent: mode === 'smoke-session' ? (result.smokeEvent ?? null) : null,
            throwHistory: log ? [log, ...s.throwHistory].slice(0, 40) : s.throwHistory,
            ...(milestones ?? {}),
          }),
          { ended: false, bust: result.bust, won: false, progressed, darts: visitDarts },
        )
      }

      if (result.turnComplete) {
        const finished = result.players[s.currentPlayerIndex]
        const log = makeLog(
          finished,
          finished.currentTurnDarts,
          false,
          finished.score,
          result.statusMessage ?? undefined,
        )

        if (mode === 'shanghai') {
          const nextIndex = (s.currentPlayerIndex + 1) % result.players.length
          const wrapped = nextIndex === s.firstThrowerIndex
          if (wrapped) {
            if (s.shanghaiRound >= 7) {
              let bestIdx = 0
              for (let i = 1; i < result.players.length; i++) {
                if (result.players[i].score > result.players[bestIdx].score) bestIdx = i
              }
              const cleared = result.players.map((p) => ({ ...p, currentTurnDarts: [] }))
              return finish(
                withCall(
                  finishMatch(
                    { ...s, shanghaiRound: 7 },
                    cleared,
                    bestIdx,
                    finished.currentTurnDarts,
                    'match',
                    `${cleared[bestIdx].name} wins Shanghai!`,
                  ),
                ),
                { ended: true, bust: false, won: true, progressed, darts: finished.currentTurnDarts },
              )
            }
            const advanced = advanceAfterTurn(
              result.players,
              s.currentPlayerIndex,
              {
                shanghaiRound: s.shanghaiRound + 1,
                statusMessage: `Round ${s.shanghaiRound + 1} — score on ${s.shanghaiRound + 1}`,
              },
              turn,
            )
            return finish(
              withCall({
                ...s,
                ...advanced,
                throwHistory: [log, ...s.throwHistory].slice(0, 40),
                lastEvent: result.event,
              }),
              { ended: true, bust: false, won: false, progressed, darts: finished.currentTurnDarts },
            )
          }
        }

        return finish(
          withCall({
            ...s,
            ...advanceAfterTurn(
              result.players,
              s.currentPlayerIndex,
              { statusMessage: result.statusMessage },
              turn,
            ),
            throwHistory: [log, ...s.throwHistory].slice(0, 40),
            lastEvent: result.event,
          }),
          { ended: true, bust: false, won: false, progressed, darts: finished.currentTurnDarts },
        )
      }

      return finish(
        withCall({
          ...s,
          players: result.players,
          lastEvent: result.event,
          statusMessage: result.statusMessage,
        }),
        { ended: false, bust: false, won: false, progressed, darts: visitDarts },
      )
    })
  }, [])

  const throwSegment = useCallback(
    (segment: number, multiplier: Multiplier) => {
      throwDart(makeHit(segment, multiplier))
    },
    [throwDart],
  )

  const throwMiss = useCallback(() => {
    throwDart(makeHit(0, 1))
  }, [throwDart])

  const undo = useCallback(() => {
    let usedStack = false
    let restored: GameState | null = null
    setState((s) => {
      if (!usedStack) {
        usedStack = true
        const prev = undoStack.current.pop()
        restored = prev ? { ...prev, scoreCall: null } : null
      }
      if (restored) return restored
      if (blockReplayUndo.current) return s
      if (s.phase !== 'playing' || s.overlay || s.drinkEvent || s.smokeEvent) return s
      const player = s.players[s.currentPlayerIndex]
      if (!player?.currentTurnDarts.length) return s

      const remainingDarts = player.currentTurnDarts.slice(0, -1)
      const mode = s.settings.gameMode

      let rebuilt = s.players.map((p, i) => {
        if (mode === 'pub-night' || mode === 'smoke-session') {
          return {
            ...p,
            score: s.allScoresAtTurnStart[i] ?? p.score,
            drinksGiven: s.allDrinksGivenAtTurnStart[i] ?? p.drinksGiven,
            drinksTaken: s.allDrinksTakenAtTurnStart[i] ?? p.drinksTaken,
            puffsGiven: s.allPuffsGivenAtTurnStart[i] ?? p.puffsGiven,
            currentTurnDarts: i === s.currentPlayerIndex ? ([] as DartHit[]) : p.currentTurnDarts,
            stats: {
              ...p.stats,
              dartsThrown:
                i === s.currentPlayerIndex
                  ? Math.max(0, p.stats.dartsThrown - 1)
                  : p.stats.dartsThrown,
            },
          }
        }
        if (i !== s.currentPlayerIndex) return p
        return {
          ...p,
          score: s.scoreAtTurnStart,
          hasOpened: s.openedAtTurnStart,
          atcTarget: s.atcTargetAtTurnStart,
          cricketMarks: { ...s.cricketMarksAtTurnStart },
          currentTurnDarts: [] as DartHit[],
          stats: {
            ...p.stats,
            dartsThrown: Math.max(0, p.stats.dartsThrown - 1),
          },
        }
      })

      for (const dart of remainingDarts) {
        if (mode === 'x01' || mode === 'card-table') {
          rebuilt = applyDartToPlayer(
            rebuilt,
            s.currentPlayerIndex,
            dart,
            s.settings,
            s.scoreAtTurnStart,
          ).players
        } else if (mode === 'around-the-clock') {
          rebuilt = applyAroundTheClockDart(rebuilt, s.currentPlayerIndex, dart, s.settings).players
        } else if (mode === 'cricket') {
          rebuilt = applyCricketDart(
            rebuilt,
            s.currentPlayerIndex,
            dart,
            s.scoreAtTurnStart,
          ).players
        } else if (mode === 'pub-night') {
          rebuilt = applyPubNightDart(
            rebuilt,
            s.currentPlayerIndex,
            dart,
            s.settings,
            s.scoreAtTurnStart,
          ).players
        } else if (mode === 'smoke-session') {
          rebuilt = applySmokeSessionDart(rebuilt, s.currentPlayerIndex, dart, s.settings).players
        } else {
          rebuilt = applyShanghaiDart(rebuilt, s.currentPlayerIndex, dart, s.shanghaiRound).players
        }
      }

      rebuilt = rebuilt.map((p, i) => {
        if (i !== s.currentPlayerIndex) return p
        const baseThrown = player.stats.dartsThrown - player.currentTurnDarts.length
        return {
          ...p,
          currentTurnDarts: remainingDarts,
          stats: {
            ...p.stats,
            dartsThrown: baseThrown + remainingDarts.length,
            turnsPlayed: player.stats.turnsPlayed,
          },
        }
      })

      return {
        ...s,
        players: rebuilt,
        lastEvent: null,
        scoreCall: null,
        statusMessage: null,
        drinkEvent: null,
        smokeEvent: null,
      }
    })
  }, [])

  const dismissPartyEvent = useCallback(() => {
    setState((s) => {
      const isPub = s.settings.gameMode === 'pub-night'
      const isSmoke = s.settings.gameMode === 'smoke-session'
      if (!s.drinkEvent && !s.smokeEvent) return s

      const player = s.players[s.currentPlayerIndex]
      const dartCap = player?.bonusDart ? 4 : 3
      const turnDone = (player?.currentTurnDarts.length ?? 0) >= dartCap
      const darts = player?.currentTurnDarts ?? []
      const busted = s.lastEvent === 'bust' || Boolean(s.drinkEvent?.message.startsWith('BUST'))
      const turn = { forcedNextIndex: s.forcedNextIndex, houseOn: cardsEnabled(s.settings), deck: s.deck, discard: s.discard }
      const closeVisit = (next: GameState, won: boolean, bust: boolean) =>
        decorateThrow(
          s,
          next,
          darts.at(-1) ?? makeHit(0, 1),
          { consumeArmed: false, announcer: false, line: null, title: null, cardId: null, rarity: null },
          { ended: true, bust, won, progressed: false, darts },
        )

      // Pub Night checkout win after drink animation
      if (isPub && player && player.score === 0) {
        const cleared = s.players.map((p, i) =>
          i === s.currentPlayerIndex
            ? { ...p, legsWon: p.legsWon + 1, currentTurnDarts: [] }
            : { ...p, currentTurnDarts: [] },
        )
        if (s.settings.soundEnabled) playMatchWin()
        return closeVisit(
          {
            ...s,
            players: cleared,
            drinkEvent: null,
            smokeEvent: null,
            phase: 'finished',
            overlay: 'match',
            overlayPlayerName: player.name,
            lastEvent: 'match',
            statusMessage: `${player.name} checked out ${s.settings.startingScore}!`,
          },
          true,
          false,
        )
      }

      if (!turnDone || (!isPub && !isSmoke)) {
        return { ...s, drinkEvent: null, smokeEvent: null }
      }

      // Smoke session still uses round-based fewest-puffs win
      if (isSmoke) {
        const nextIndex = (s.currentPlayerIndex + 1) % s.players.length
        const wrapped = nextIndex === s.firstThrowerIndex

        if (wrapped) {
          if (s.smokeRound >= s.settings.smokeRounds) {
            let bestIdx = 0
            for (let i = 1; i < s.players.length; i++) {
              if (s.players[i].score < s.players[bestIdx].score) bestIdx = i
            }
            const cleared = s.players.map((p) => ({ ...p, currentTurnDarts: [] }))
            if (s.settings.soundEnabled) playMatchWin()
            return closeVisit(
              {
                ...s,
                players: cleared,
                drinkEvent: null,
                smokeEvent: null,
                phase: 'finished',
                overlay: 'match',
                overlayPlayerName: cleared[bestIdx].name,
                lastEvent: 'match',
                statusMessage: `${cleared[bestIdx].name} survives with ${cleared[bestIdx].score} puffs!`,
              },
              true,
              false,
            )
          }

          const nextRound = s.smokeRound + 1
          const advanced = advanceAfterTurn(
            s.players,
            s.currentPlayerIndex,
            {
              smokeRound: nextRound,
              statusMessage: `Round ${nextRound} — keep it chill`,
              drinkEvent: null,
              smokeEvent: null,
            },
            turn,
          )
          return closeVisit({ ...s, ...advanced, lastEvent: 'smoke' }, false, busted)
        }

        return closeVisit(
          {
            ...s,
            ...advanceAfterTurn(
              s.players,
              s.currentPlayerIndex,
              {
                drinkEvent: null,
                smokeEvent: null,
                statusMessage: null,
              },
              turn,
            ),
            lastEvent: 'smoke',
          },
          false,
          busted,
        )
      }

      // Pub Night: continue 301 until checkout (track rounds for flavor only)
      const nextIndex = (s.currentPlayerIndex + 1) % s.players.length
      const wrapped = nextIndex === s.firstThrowerIndex
      const advanced = advanceAfterTurn(
        s.players,
        s.currentPlayerIndex,
        {
          ...(wrapped ? { pubRound: s.pubRound + 1 } : {}),
          drinkEvent: null,
          smokeEvent: null,
          statusMessage: null,
        },
        turn,
      )
      return closeVisit({ ...s, ...advanced, lastEvent: 'drink' }, false, busted)
    })
  }, [])

  const dismissOverlayAndContinue = useCallback(() => {
    clearUndoHistory()
    setState((s) => {
      if (s.overlay === 'match') return { ...s, overlay: null }
      if (s.overlay !== 'leg') return s

      const nextFirst = (s.firstThrowerIndex + 1) % s.players.length
      const carried = buildPlayers(rosterFrom(s.players), s.settings).map((p, i) => ({
        ...p,
        legsWon: s.players[i].legsWon,
        stats: { ...s.players[i].stats },
        cards: (s.players[i].cards ?? []).map((card) => ({ ...card, fresh: false })),
        heat: s.players[i].heat ?? 0,
        armed: s.players[i].armed ? { ...s.players[i].armed } : null,
        bestVisit: s.players[i].bestVisit ?? 0,
        cardsPlayed: s.players[i].cardsPlayed ?? 0,
        heckledById: null,
        phantom: false,
        bonusDart: false,
      }))
      const cardsOn = cardsEnabled(s.settings)
      let players = carried
      let deck = s.deck
      let discard = s.discard
      let drewName: string | null = null
      if (cardsOn) {
        const drawn = drawTurnCard(players, nextFirst, deck, discard)
        players = drawn.players
        deck = drawn.deck
        discard = drawn.discard
        drewName = drawn.drew ? getCard(drawn.drew).name : null
      }

      const snap = turnSnapshot(players[nextFirst], players)
      return {
        ...s,
        players,
        deck,
        discard,
        overlay: null,
        overlayPlayerName: null,
        legNumber: s.legNumber + 1,
        currentPlayerIndex: nextFirst,
        firstThrowerIndex: nextFirst,
        ...snap,
        throwHistory: [],
        lastEvent: null,
        scoreCall: null,
        cardMoment: cardsOn
          ? {
              id: crypto.randomUUID(),
              cardId: players[nextFirst]?.cards.at(-1)?.cardId ?? 'lucky',
              title: 'New leg',
              line: drewName
                ? `${players[nextFirst]?.name ?? 'Player'} draws ${drewName}. Heat stays.`
                : 'New leg. Hand was already full — play a card.',
              rarity: 'common',
              playerName: players[nextFirst]?.name ?? 'The table',
              tone: 'draw',
            }
          : null,
        bark: cardsOn
          ? drewName
            ? `New leg. Drew ${drewName}.`
            : 'New leg. Hand full — play before you drown in cards.'
          : null,
        forcedNextIndex: null,
        shanghaiRound: 1,
        pubRound: 1,
        smokeRound: 1,
        statusMessage: null,
        drinkEvent: null,
        smokeEvent: null,
        claimedMilestones: {},
        milestoneEvent: null,
      }
    })
  }, [])

  const rematch = useCallback(() => {
    clearUndoHistory()
    setState((s) => {
      const built = buildPlayers(rosterFrom(s.players), s.settings)
      const matchSettings = { ...s.settings, houseCards: s.settings.gameMode === 'card-table' }
      const cardsOn = cardsEnabled(matchSettings)
      const dealt = cardsOn
        ? dealOpening(built)
        : { players: built, deck: [] as string[], discard: [] as string[] }
      const rebuilt = dealt.players
      const first = s.firstThrowerIndex % rebuilt.length
      const snap = turnSnapshot(rebuilt[first], rebuilt)
      return {
        ...s,
        phase: 'playing',
        settings: matchSettings,
        players: rebuilt,
        deck: dealt.deck,
        discard: dealt.discard,
        currentPlayerIndex: first,
        legNumber: 1,
        throwHistory: [],
        overlay: null,
        overlayPlayerName: null,
        ...snap,
        lastEvent: null,
        scoreCall: null,
        cardMoment: null,
        bark: cardsOn ? openingBark() : null,
        forcedNextIndex: null,
        careerBestAtStart: loadCareer().bestVisit,
        matchId: crypto.randomUUID(),
        firstThrowerIndex: first,
        shanghaiRound: 1,
        pubRound: 1,
        smokeRound: 1,
        statusMessage: null,
        drinkEvent: null,
        smokeEvent: null,
        claimedMilestones: {},
        milestoneEvent: null,
      }
    })
  }, [])

  const dismissMilestone = useCallback(() => {
    setState((s) => (s.milestoneEvent ? { ...s, milestoneEvent: null } : s))
  }, [])

  const resetToSetup = useCallback(() => {
    if (!window.confirm('End the current match and return to setup?')) return
    clearUndoHistory()
    setState(initialSetupState())
  }, [])

  const goToSetup = useCallback(() => {
    clearUndoHistory()
    setState(initialSetupState())
  }, [])

  const setBoardTheme = useCallback((boardTheme: GameSettings['boardTheme']) => {
    setState((s) => ({ ...s, settings: { ...s.settings, boardTheme } }))
  }, [])

  const updatePlayerLook = useCallback((playerId: string, patch: Partial<Player>) => {
    setState((s) => {
      const index = s.players.findIndex((p) => p.id === playerId)
      if (index < 0) return s
      const players = s.players.map((p, i) => {
        if (i !== index) return p
        const look = normalizeLook(
          {
            tag: patch.tag ?? p.tag,
            avatarId: patch.avatarId ?? p.avatarId,
            avatarImage: patch.avatarImage !== undefined ? patch.avatarImage : p.avatarImage,
            accent: patch.accent ?? p.accent,
            chant: patch.chant ?? p.chant,
            hand: patch.hand ?? p.hand,
            home: patch.home ?? p.home,
            cardBg: patch.cardBg ?? p.cardBg,
          },
          i,
        )
        return {
          ...p,
          tag: look.tag,
          avatarId: look.avatarId,
          avatarImage: look.avatarImage,
          accent: look.accent,
          chant: look.chant,
          hand: look.hand,
          home: look.home,
          cardBg: look.cardBg,
        }
      })
      saveRoster(rosterFrom(players))
      return { ...s, players }
    })
  }, [])

  const playCard = useCallback((uid: string, targetIndex: number | null) => {
    let remembered = false
    setState((s) => {
      const next = playHouseCard(s, uid, targetIndex)
      if (!next || next === s) return s
      if (!remembered) {
        remembered = true
        blockReplayUndo.current = false
        undoStack.current = [...undoStack.current, structuredClone(s)].slice(-8)
      }
      return next
    })
  }, [])

  /** Manual correction when a throw or drink count was recorded wrong. */
  const correctScore = useCallback(
    (
      playerIndex: number,
      fields: {
        score?: number
        atcTarget?: number
        drinksTaken?: number
        drinksGiven?: number
        puffsGiven?: number
        legsWon?: number
      },
    ) => {
      let clearedUndo = false
      setState((s) => {
        if (s.phase !== 'playing' || s.drinkEvent || s.smokeEvent) return s
        const player = s.players[playerIndex]
        if (!player) return s

        const mode = s.settings.gameMode
        const clampInt = (n: number, min: number, max: number) =>
          Math.max(min, Math.min(max, Math.round(n)))

        const players = s.players.map((p, i) => {
          if (i !== playerIndex) return p
          const next = { ...p }

          if (mode === 'around-the-clock' && fields.atcTarget !== undefined) {
            const t = clampInt(fields.atcTarget, 1, 26)
            next.atcTarget = t
            next.score = t > 25 ? 26 : t
          } else if (fields.score !== undefined) {
            const maxScore =
              mode === 'x01' || mode === 'pub-night'
                ? s.settings.startingScore
                : mode === 'smoke-session'
                  ? 999
                  : 9999
            next.score = clampInt(fields.score, 0, maxScore)
          }

          if (fields.drinksTaken !== undefined) {
            next.drinksTaken = clampInt(fields.drinksTaken, 0, 999)
          }
          if (fields.drinksGiven !== undefined) {
            next.drinksGiven = clampInt(fields.drinksGiven, 0, 999)
          }
          if (fields.puffsGiven !== undefined) {
            next.puffsGiven = clampInt(fields.puffsGiven, 0, 999)
          }
          if (fields.legsWon !== undefined && mode === 'x01') {
            next.legsWon = clampInt(fields.legsWon, 0, legsToWin(s.settings.matchLength))
          }

          return next
        })

        const corrected = players[playerIndex]
        const scoreChanged = corrected.score !== player.score || corrected.atcTarget !== player.atcTarget
        if (scoreChanged && (fields.score !== undefined || fields.atcTarget !== undefined) && !clearedUndo) {
          clearedUndo = true
          undoStack.current = []
          blockReplayUndo.current = true
        }

        const editingCurrent = playerIndex === s.currentPlayerIndex
        return {
          ...s,
          players,
          allScoresAtTurnStart: editingCurrent
            ? s.allScoresAtTurnStart
            : s.allScoresAtTurnStart.map((v, i) => (i === playerIndex ? corrected.score : v)),
          allDrinksGivenAtTurnStart: s.allDrinksGivenAtTurnStart.map((v, i) =>
            i === playerIndex ? corrected.drinksGiven : v,
          ),
          allDrinksTakenAtTurnStart: s.allDrinksTakenAtTurnStart.map((v, i) =>
            i === playerIndex ? corrected.drinksTaken : v,
          ),
          allPuffsGivenAtTurnStart: s.allPuffsGivenAtTurnStart.map((v, i) =>
            i === playerIndex ? corrected.puffsGiven : v,
          ),
          lastEvent: null,
          statusMessage: `${corrected.name} — score adjusted`,
        }
      })
    },
    [],
  )

  const canUndo =
    undoStack.current.length > 0 ||
    (!blockReplayUndo.current &&
      state.phase === 'playing' &&
      !state.overlay &&
      !state.drinkEvent &&
      !state.smokeEvent &&
      (currentPlayer?.currentTurnDarts.length ?? 0) > 0)

  return {
    state,
    currentPlayer,
    checkoutHint,
    highlightSegments,
    canUndo,
    startMatch,
    throwSegment,
    throwMiss,
    undo,
    dismissDrinkEvent: dismissPartyEvent,
    dismissSmokeEvent: dismissPartyEvent,
    dismissOverlayAndContinue,
    rematch,
    dismissMilestone,
    resetToSetup,
    goToSetup,
    setBoardTheme,
    updatePlayerLook,
    correctScore,
    playCard,
  }
}