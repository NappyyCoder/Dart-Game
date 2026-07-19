import { useCallback, useEffect, useMemo, useState } from 'react'
import { checkoutHighlightSegments, suggestCheckout } from '../game/checkouts'
import { applyDartToPlayer, legsToWin } from '../game/engine'
import {
  applyAroundTheClockDart,
  applyCricketDart,
  applyPubNightDart,
  applyShanghaiDart,
  applySmokeSessionDart,
  modeHint,
  startingScoreForMode,
} from '../game/modes'
import { saveRoster } from '../game/roster'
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
  playSip,
} from '../game/sounds'
import {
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
    parsed.allScoresAtTurnStart = parsed.allScoresAtTurnStart ?? []
    parsed.allDrinksGivenAtTurnStart = parsed.allDrinksGivenAtTurnStart ?? []
    parsed.allPuffsGivenAtTurnStart = parsed.allPuffsGivenAtTurnStart ?? []
    parsed.players = (parsed.players ?? []).map((p) => ({
      ...createPlayer(p.name, p.score),
      ...p,
      atcTarget: p.atcTarget ?? 1,
      cricketMarks: p.cricketMarks ?? emptyCricketMarks(),
      drinksGiven: p.drinksGiven ?? 0,
      drinksTaken: p.drinksTaken ?? 0,
      puffsGiven: p.puffsGiven ?? 0,
    }))
    parsed.allDrinksTakenAtTurnStart = parsed.allDrinksTakenAtTurnStart ?? []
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
    drinkEvent: null,
    smokeEvent: null,
    allScoresAtTurnStart: [],
    allDrinksGivenAtTurnStart: [],
    allDrinksTakenAtTurnStart: [],
    allPuffsGivenAtTurnStart: [],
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

function buildPlayers(names: string[], settings: GameSettings): Player[] {
  const start = startingScoreForMode(settings)
  return names.map((name) => {
    const p = createPlayer(name, start)
    if (settings.gameMode === 'around-the-clock') {
      p.atcTarget = 1
      p.score = 1
    }
    return p
  })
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

  useEffect(() => {
    saveState(state)
  }, [state])

  const currentPlayer = state.players[state.currentPlayerIndex] ?? null

  const checkoutHint = useMemo(() => {
    if (!currentPlayer || state.phase !== 'playing') return null
    if (state.settings.gameMode === 'x01' || state.settings.gameMode === 'pub-night') {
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
    if (mode === 'x01' || mode === 'pub-night') {
      const coach = checkoutHighlightSegments(
        currentPlayer.score,
        state.settings.finishRule,
      )
      if (coach.segments.length) return coach.segments
      if (mode === 'pub-night') return [1, 25]
      return []
    }
    switch (mode) {
      case 'around-the-clock':
        return [currentPlayer.atcTarget]
      case 'cricket':
        return [15, 16, 17, 18, 19, 20, 25]
      case 'shanghai':
        return [state.shanghaiRound]
      case 'smoke-session':
        return [13, 25]
      default:
        return []
    }
  }, [
    currentPlayer,
    state.phase,
    state.settings.gameMode,
    state.settings.finishRule,
    state.shanghaiRound,
  ])

  const startMatch = useCallback(
    (names: string[], settings: GameSettings, firstPlayerIndex = 0) => {
      const cleaned = names.map((n) => n.trim()).filter(Boolean)
      if (cleaned.length < 1 || cleaned.length > 8) return
      saveRoster(cleaned)

      const first = ((firstPlayerIndex % cleaned.length) + cleaned.length) % cleaned.length
      const players = buildPlayers(cleaned, settings)
      const snap = turnSnapshot(players[first], players)

      setState({
        phase: 'playing',
        settings,
        players,
        currentPlayerIndex: first,
        legNumber: 1,
        throwHistory: [],
        overlay: null,
        overlayPlayerName: null,
        ...snap,
        lastEvent: null,
        firstThrowerIndex: first,
        shanghaiRound: 1,
        pubRound: 1,
        smokeRound: 1,
        statusMessage:
          settings.gameMode === 'shanghai'
            ? 'Shanghai — score on 1'
            : settings.gameMode === 'around-the-clock'
              ? 'Hit 1 to begin'
              : settings.gameMode === 'cricket'
                ? 'Close 15–20 & bull'
                : settings.gameMode === 'pub-night'
                  ? `${settings.startingScore} Pub Night — countdown + drinks. Double-out to win!`
                  : settings.gameMode === 'smoke-session'
                    ? 'Smoke Session — fewest puffs wins. Miss = puff!'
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
    extra?: Partial<GameState>,
  ) => {
    const cleared = players.map((p, i) =>
      i === fromIndex ? { ...p, currentTurnDarts: [] } : p,
    )
    const nextIndex = (fromIndex + 1) % cleared.length
    const next = cleared[nextIndex]
    return {
      players: cleared,
      currentPlayerIndex: nextIndex,
      ...turnSnapshot(next, cleared),
      ...extra,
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

  const throwDart = useCallback((hit: DartHit) => {
    setState((s) => {
      if (s.phase !== 'playing' || s.overlay || s.drinkEvent || s.smokeEvent) return s
      const player = s.players[s.currentPlayerIndex]
      if (!player || player.currentTurnDarts.length >= 3) return s

      const mode = s.settings.gameMode

      // ——— X01 ———
      if (mode === 'x01') {
        const result = applyDartToPlayer(
          s.players,
          s.currentPlayerIndex,
          hit,
          s.settings,
          s.scoreAtTurnStart,
        )

        if (s.settings.soundEnabled) {
          if (result.bust) playBust()
          else if (hit.points === 0) playMiss()
          else playHit()
        }

        if (result.bust) {
          const busted = result.players[s.currentPlayerIndex]
          const log = makeLog(busted, busted.currentTurnDarts, true, s.scoreAtTurnStart)
          return {
            ...s,
            ...advanceAfterTurn(result.players, s.currentPlayerIndex),
            throwHistory: [log, ...s.throwHistory].slice(0, 40),
            lastEvent: 'bust',
            statusMessage: 'Bust!',
          }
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

          return {
            ...s,
            players: updated,
            phase: matchWon ? 'finished' : s.phase,
            overlay: matchWon ? 'match' : 'leg',
            overlayPlayerName: winner.name,
            throwHistory: [log, ...s.throwHistory].slice(0, 40),
            lastEvent: matchWon ? 'match' : 'leg',
            statusMessage: matchWon ? 'Match won!' : 'Leg won!',
          }
        }

        if (result.turnComplete) {
          const finished = result.players[s.currentPlayerIndex]
          const log = makeLog(finished, finished.currentTurnDarts, false, finished.score)
          return {
            ...s,
            ...advanceAfterTurn(result.players, s.currentPlayerIndex),
            throwHistory: [log, ...s.throwHistory].slice(0, 40),
            lastEvent: 'hit',
            statusMessage: null,
          }
        }

        return {
          ...s,
          players: result.players,
          lastEvent: 'hit',
          statusMessage: null,
        }
      }

      // ——— Mini-games ———
      let result
      if (mode === 'around-the-clock') {
        result = applyAroundTheClockDart(s.players, s.currentPlayerIndex, hit, s.settings)
      } else if (mode === 'cricket') {
        result = applyCricketDart(s.players, s.currentPlayerIndex, hit, s.scoreAtTurnStart)
      } else if (mode === 'pub-night') {
        result = applyPubNightDart(
          s.players,
          s.currentPlayerIndex,
          hit,
          s.settings,
          s.scoreAtTurnStart,
        )
      } else if (mode === 'smoke-session') {
        result = applySmokeSessionDart(s.players, s.currentPlayerIndex, hit, s.settings)
      } else {
        result = applyShanghaiDart(s.players, s.currentPlayerIndex, hit, s.shanghaiRound)
      }

      if (s.settings.soundEnabled) {
        if (mode === 'pub-night' && result.drinkEvent) {
          const k = result.drinkEvent.kind
          if (k === 'chug') playChug()
          else if (k === 'party') playCheers()
          else if (k === 'give') playGiveDrink()
          else if (k === 'sip') playSip()
          else playHit()
        } else if (mode === 'smoke-session' && result.smokeEvent) {
          const k = result.smokeEvent.kind
          if (k === 'hotbox') playHotbox()
          else if (k === 'cloud') playCloud()
          else if (k === 'pass') playPassSmoke()
          else if (k === 'puff') playPuff()
          else playHit()
        } else if (result.event === 'shanghai' || result.matchWon) playMatchWin()
        else if (result.event === 'combo' || result.event === 'progress') playLegWin()
        else if (hit.points === 0) playMiss()
        else playHit()
      }

      if (result.matchWon && mode !== 'pub-night') {
        return finishMatch(
          s,
          result.players,
          s.currentPlayerIndex,
          result.players[s.currentPlayerIndex].currentTurnDarts,
          result.event === 'shanghai' ? 'shanghai' : 'match',
          result.statusMessage,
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

        return {
          ...s,
          players: result.players,
          lastEvent: mode === 'smoke-session' ? 'smoke' : 'drink',
          statusMessage: result.statusMessage,
          drinkEvent: mode === 'pub-night' ? (result.drinkEvent ?? null) : null,
          smokeEvent: mode === 'smoke-session' ? (result.smokeEvent ?? null) : null,
          throwHistory: log ? [log, ...s.throwHistory].slice(0, 40) : s.throwHistory,
        }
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
              return finishMatch(
                { ...s, shanghaiRound: 7 },
                cleared,
                bestIdx,
                finished.currentTurnDarts,
                'match',
                `${cleared[bestIdx].name} wins Shanghai!`,
              )
            }
            const advanced = advanceAfterTurn(result.players, s.currentPlayerIndex, {
              shanghaiRound: s.shanghaiRound + 1,
              statusMessage: `Round ${s.shanghaiRound + 1} — score on ${s.shanghaiRound + 1}`,
            })
            return {
              ...s,
              ...advanced,
              throwHistory: [log, ...s.throwHistory].slice(0, 40),
              lastEvent: result.event,
            }
          }
        }

        return {
          ...s,
          ...advanceAfterTurn(result.players, s.currentPlayerIndex, {
            statusMessage: result.statusMessage,
          }),
          throwHistory: [log, ...s.throwHistory].slice(0, 40),
          lastEvent: result.event,
        }
      }

      return {
        ...s,
        players: result.players,
        lastEvent: result.event,
        statusMessage: result.statusMessage,
      }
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
    setState((s) => {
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
        if (mode === 'x01') {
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

      return { ...s, players: rebuilt, lastEvent: null, statusMessage: null, drinkEvent: null, smokeEvent: null }
    })
  }, [])

  const dismissPartyEvent = useCallback(() => {
    setState((s) => {
      const isPub = s.settings.gameMode === 'pub-night'
      const isSmoke = s.settings.gameMode === 'smoke-session'
      if (!s.drinkEvent && !s.smokeEvent) return s

      const player = s.players[s.currentPlayerIndex]
      const turnDone = (player?.currentTurnDarts.length ?? 0) >= 3

      // Pub Night checkout win after drink animation
      if (isPub && player && player.score === 0) {
        const cleared = s.players.map((p, i) =>
          i === s.currentPlayerIndex
            ? { ...p, legsWon: p.legsWon + 1, currentTurnDarts: [] }
            : { ...p, currentTurnDarts: [] },
        )
        if (s.settings.soundEnabled) playMatchWin()
        return {
          ...s,
          players: cleared,
          drinkEvent: null,
          smokeEvent: null,
          phase: 'finished',
          overlay: 'match',
          overlayPlayerName: player.name,
          lastEvent: 'match',
          statusMessage: `${player.name} checked out ${s.settings.startingScore}!`,
        }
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
            return {
              ...s,
              players: cleared,
              drinkEvent: null,
              smokeEvent: null,
              phase: 'finished',
              overlay: 'match',
              overlayPlayerName: cleared[bestIdx].name,
              lastEvent: 'match',
              statusMessage: `${cleared[bestIdx].name} survives with ${cleared[bestIdx].score} puffs!`,
            }
          }

          const nextRound = s.smokeRound + 1
          const advanced = advanceAfterTurn(s.players, s.currentPlayerIndex, {
            smokeRound: nextRound,
            statusMessage: `Round ${nextRound} — keep it chill`,
            drinkEvent: null,
            smokeEvent: null,
          })
          return { ...s, ...advanced, lastEvent: 'smoke' }
        }

        return {
          ...s,
          ...advanceAfterTurn(s.players, s.currentPlayerIndex, {
            drinkEvent: null,
            smokeEvent: null,
            statusMessage: null,
          }),
          lastEvent: 'smoke',
        }
      }

      // Pub Night: continue 301 until checkout (track rounds for flavor only)
      const nextIndex = (s.currentPlayerIndex + 1) % s.players.length
      const wrapped = nextIndex === s.firstThrowerIndex
      const advanced = advanceAfterTurn(s.players, s.currentPlayerIndex, {
        ...(wrapped ? { pubRound: s.pubRound + 1 } : {}),
        drinkEvent: null,
        smokeEvent: null,
        statusMessage: null,
      })
      return { ...s, ...advanced, lastEvent: 'drink' }
    })
  }, [])

  const dismissOverlayAndContinue = useCallback(() => {
    setState((s) => {
      if (s.overlay === 'match') return { ...s, overlay: null }
      if (s.overlay !== 'leg') return s

      const nextFirst = (s.firstThrowerIndex + 1) % s.players.length
      const players = buildPlayers(
        s.players.map((p) => p.name),
        s.settings,
      ).map((p, i) => ({ ...p, legsWon: s.players[i].legsWon, stats: { ...s.players[i].stats } }))

      const snap = turnSnapshot(players[nextFirst], players)
      return {
        ...s,
        players,
        overlay: null,
        overlayPlayerName: null,
        legNumber: s.legNumber + 1,
        currentPlayerIndex: nextFirst,
        firstThrowerIndex: nextFirst,
        ...snap,
        throwHistory: [],
        lastEvent: null,
        shanghaiRound: 1,
        pubRound: 1,
        smokeRound: 1,
        statusMessage: null,
        drinkEvent: null,
        smokeEvent: null,
      }
    })
  }, [])

  const rematch = useCallback(() => {
    setState((s) => {
      const rebuilt = buildPlayers(
        s.players.map((p) => p.name),
        s.settings,
      )
      const first = s.firstThrowerIndex % rebuilt.length
      const snap = turnSnapshot(rebuilt[first], rebuilt)
      return {
        ...s,
        phase: 'playing',
        players: rebuilt,
        currentPlayerIndex: first,
        legNumber: 1,
        throwHistory: [],
        overlay: null,
        overlayPlayerName: null,
        ...snap,
        lastEvent: null,
        firstThrowerIndex: first,
        shanghaiRound: 1,
        pubRound: 1,
        smokeRound: 1,
        statusMessage: null,
        drinkEvent: null,
        smokeEvent: null,
      }
    })
  }, [])

  const resetToSetup = useCallback(() => {
    if (!window.confirm('End the current match and return to setup?')) return
    setState(initialSetupState())
  }, [])

  const goToSetup = useCallback(() => {
    setState(initialSetupState())
  }, [])

  const setBoardTheme = useCallback((boardTheme: GameSettings['boardTheme']) => {
    setState((s) => ({ ...s, settings: { ...s.settings, boardTheme } }))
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
      setState((s) => {
        if (s.phase !== 'playing' || s.drinkEvent || s.smokeEvent) return s
        const player = s.players[playerIndex]
        if (!player) return s

        const mode = s.settings.gameMode
        const clampInt = (n: number, min: number, max: number) =>
          Math.max(min, Math.min(max, Math.round(n)))

        const players = s.players.map((p, i) => {
          if (i !== playerIndex) return p
          const next = { ...p, currentTurnDarts: [] as DartHit[] }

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
        const snap =
          playerIndex === s.currentPlayerIndex
            ? turnSnapshot(corrected, players)
            : {
                allScoresAtTurnStart: s.allScoresAtTurnStart.map((v, i) =>
                  i === playerIndex ? corrected.score : v,
                ),
                allDrinksGivenAtTurnStart: s.allDrinksGivenAtTurnStart.map((v, i) =>
                  i === playerIndex ? corrected.drinksGiven : v,
                ),
                allDrinksTakenAtTurnStart: s.allDrinksTakenAtTurnStart.map((v, i) =>
                  i === playerIndex ? corrected.drinksTaken : v,
                ),
                allPuffsGivenAtTurnStart: s.allPuffsGivenAtTurnStart.map((v, i) =>
                  i === playerIndex ? corrected.puffsGiven : v,
                ),
              }

        return {
          ...s,
          players,
          ...snap,
          lastEvent: null,
          statusMessage: `${corrected.name} — score adjusted`,
        }
      })
    },
    [],
  )

  return {
    state,
    currentPlayer,
    checkoutHint,
    highlightSegments,
    startMatch,
    throwSegment,
    throwMiss,
    undo,
    dismissDrinkEvent: dismissPartyEvent,
    dismissSmokeEvent: dismissPartyEvent,
    dismissOverlayAndContinue,
    rematch,
    resetToSetup,
    goToSetup,
    setBoardTheme,
    correctScore,
  }
}