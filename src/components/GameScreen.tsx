import { useCallback, useEffect, useRef, useState } from 'react'
import { formatFinishRule, legsToWin } from '../game/engine'
import {
  BOARD_THEME_INFO,
  GAME_MODE_INFO,
  type BoardTheme,
  type GameState,
  type Multiplier,
  type Player,
  type ScoreCall,
} from '../game/types'
import { albumTease, armedBlurb, heatLabel, sessionTease } from '../game/house'
import { SCORE_CALL_MS, dartTone, type DartTone } from '../game/scoreCalls'
import { isSpeechRecognitionSupported } from '../game/voiceCommands'
import { useTurnTimer } from '../hooks/useTurnTimer'
import { useVoiceScoring, type VoiceListenMode } from '../hooks/useVoiceScoring'
import { isCardBackgroundId, type CardBackgroundId } from '../game/cardBackgrounds'
import { Celebration } from './Celebration'
import { CardBgPicker } from './CardBgPicker'
import { Dartboard } from './Dartboard'
import { PlayerAvatar, PlayerTag, ThrowHandChip } from './PlayerAvatar'
import { FixScoreSheet } from './FixScoreSheet'
import { ScoreBurst } from './ScoreBurst'
import { DrinkAnimation } from './DrinkAnimation'
import { NumberPad } from './NumberPad'
import { Overlay } from './Overlay'
import { Scoreboard, type ScoreCorrection } from './Scoreboard'
import { SmokeAnimation } from './SmokeAnimation'
import { HistoryPanel, StatsPanel } from './SidePanels'
import { CardMomentBanner, HouseHand } from './HouseCards'
import { LiveLeaderboard } from './LiveLeaderboard'
import { MilestoneBanner } from './MilestoneBanner'
import { TurnAnnounce } from './TurnAnnounce'
import './CardBgPicker.css'
import './GameScreen.css'

interface GameScreenProps {
  state: GameState
  checkoutHint: string | null
  highlightSegments: number[]
  onHit: (segment: number, multiplier: Multiplier) => void
  onMiss: () => void
  onUndo: () => void
  onDismissOverlay: () => void
  onDismissDrink: () => void
  onDismissSmoke: () => void
  onRematch: () => void
  onResetSetup: () => void
  onGoToSetup: () => void
  onThemeChange: (theme: BoardTheme) => void
  onCorrectScore: (playerIndex: number, fields: ScoreCorrection) => void
  onPlayCard: (uid: string, targetIndex: number | null) => void
  onUpdateLook: (playerId: string, patch: Partial<Player>) => void
  onDismissMilestone: () => void
  canUndo: boolean
}

const THEMES = Object.keys(BOARD_THEME_INFO) as BoardTheme[]

function heroScore(mode: GameState['settings']['gameMode'], player: Player | undefined): string {
  if (!player) return '—'
  if (mode === 'around-the-clock') {
    if (player.atcTarget === 25) return 'Bull'
    if (player.atcTarget > 25) return 'Done'
    return String(player.atcTarget)
  }
  return String(player.score)
}

function heroSubtitle(mode: GameState['settings']['gameMode'], player: Player | undefined): string | null {
  if (!player) return null
  if (mode === 'x01' || mode === 'card-table') return 'Remaining'
  if (mode === 'pub-night') return `Remaining · ${player.drinksTaken} drinks`
  if (mode === 'smoke-session') return 'Puffs'
  if (mode === 'around-the-clock') return 'Next target'
  if (mode === 'cricket') return 'Points'
  if (mode === 'shanghai') return 'Points'
  return 'Score'
}

function turnGuideText(opts: {
  mode: GameState['settings']['gameMode']
  phase: GameState['phase']
  disabled: boolean
  lastEvent: GameState['lastEvent']
  dartNum: number
  maxDarts: number
  hasCards: boolean
  armedLabel: string | null
}): string {
  const { mode, phase, disabled, lastEvent, dartNum, maxDarts, hasCards, armedLabel } = opts
  if (phase === 'finished') return 'Match over — rematch or head back to setup'
  if (lastEvent === 'bust') return 'Bust — score restored, turn over'
  if (disabled) return 'Waiting…'
  if (armedLabel) return `Armed: ${armedLabel} · throw dart ${Math.min(dartNum, maxDarts)} of ${maxDarts}`
  if (mode === 'card-table') {
    if (hasCards) {
      return `Play cards if you want · then throw dart ${Math.min(dartNum, maxDarts)} of ${maxDarts}`
    }
    return `Throw dart ${Math.min(dartNum, maxDarts)} of ${maxDarts} · you’ll draw next turn`
  }
  return `Throw dart ${Math.min(dartNum, maxDarts)} of ${maxDarts}`
}

function useIsNarrow(breakpoint = 767) {
  const [narrow, setNarrow] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(`(max-width: ${breakpoint}px)`).matches : false,
  )
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`)
    const onChange = () => setNarrow(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [breakpoint])
  return narrow
}

export function GameScreen({
  state,
  checkoutHint,
  highlightSegments,
  onHit,
  onMiss,
  onUndo,
  onDismissOverlay,
  onDismissDrink,
  onDismissSmoke,
  onRematch,
  onResetSetup,
  onGoToSetup,
  onThemeChange,
  onCorrectScore,
  onPlayCard,
  onUpdateLook,
  onDismissMilestone,
  canUndo,
}: GameScreenProps) {
  const player = state.players[state.currentPlayerIndex]
  const maxDarts = player?.bonusDart ? 4 : 3
  const dartNum = (player?.currentTurnDarts.length ?? 0) + 1
  const heat = player?.heat ?? 0
  const heatName = heatLabel(heat)
  const cardBg: CardBackgroundId = isCardBackgroundId(player?.cardBg) ? player.cardBg : 'brass-oak'
  const [flash, setFlash] = useState<string | null>(null)
  const [flashDelta, setFlashDelta] = useState<string | null>(null)
  const [flashTone, setFlashTone] = useState<DartTone | null>(null)
  const [burst, setBurst] = useState<ScoreCall | null>(null)
  const isNarrow = useIsNarrow()
  const [showPad, setShowPad] = useState(false)
  const [showThemes, setShowThemes] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const [showCardBg, setShowCardBg] = useState(false)
  const [turnAnnounce, setTurnAnnounce] = useState(false)
  const announcedVisitRef = useRef<string | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const [voiceArmed, setVoiceArmed] = useState(false)
  const [voiceHolding, setVoiceHolding] = useState(false)
  const [voiceMode, setVoiceMode] = useState<VoiceListenMode>('ptt')
  const [voiceConfirm, setVoiceConfirm] = useState(true)
  const [fixIndex, setFixIndex] = useState<number | null>(null)
  const [spectator, setSpectator] = useState(() => {
    try {
      return localStorage.getItem('dartboard-spectator') === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    setShowCardBg(false)
  }, [player?.id])

  const voiceSupported = isSpeechRecognitionSupported()
  const disabled =
    Boolean(state.overlay) ||
    Boolean(state.drinkEvent) ||
    Boolean(state.smokeEvent) ||
    Boolean(state.milestoneEvent) ||
    turnAnnounce ||
    state.phase === 'finished'
  const canFix = state.phase === 'playing' && !disabled
  const mode = state.settings.gameMode
  const isPub = mode === 'pub-night'
  const isSmoke = mode === 'smoke-session'
  const isSolo = state.players.length === 1
  const padOpen = !spectator && (isNarrow ? true : showPad)

  const voice = useVoiceScoring({
    armed: voiceArmed,
    holding: voiceHolding,
    mode: voiceMode,
    confirmBeforeScore: voiceConfirm,
    disabled,
    onCommand: (cmd) => {
      if (cmd.type === 'miss') onMiss()
      else if (cmd.type === 'undo') onUndo()
      else onHit(cmd.segment, cmd.multiplier)
    },
  })

  const toggleSpectator = () => {
    setSpectator((v) => {
      const next = !v
      try {
        localStorage.setItem('dartboard-spectator', next ? '1' : '0')
      } catch {
        /* ignore */
      }
      return next
    })
  }

  const turnKey = `${state.legNumber}-${state.currentPlayerIndex}-${state.throwHistory.length}-${state.shanghaiRound}-${state.pubRound}-${state.smokeRound}`
  const visitStartKey = `${state.matchId ?? 'match'}-${state.legNumber}-${state.currentPlayerIndex}-${state.throwHistory.length}`
  const dartsThisVisit = player?.currentTurnDarts.length ?? 0

  useEffect(() => {
    if (state.phase !== 'playing' || !player) {
      setTurnAnnounce(false)
      return
    }
    if (state.overlay || state.drinkEvent || state.smokeEvent) {
      setTurnAnnounce(false)
      return
    }
    // Only announce at the start of a visit (no darts thrown yet).
    if (dartsThisVisit > 0) return
    if (announcedVisitRef.current === visitStartKey) return
    announcedVisitRef.current = visitStartKey
    setTurnAnnounce(true)
  }, [
    visitStartKey,
    dartsThisVisit,
    player,
    state.phase,
    state.overlay,
    state.drinkEvent,
    state.smokeEvent,
  ])

  const dismissTurnAnnounce = useCallback(() => setTurnAnnounce(false), [])

  const timer = useTurnTimer(
    state.settings.timerEnabled &&
      state.phase === 'playing' &&
      !state.overlay &&
      !state.drinkEvent &&
      !state.smokeEvent &&
      !turnAnnounce,
    state.settings.timerSeconds,
    turnKey,
  )

  useEffect(() => {
    const last = player?.currentTurnDarts.at(-1)
    if (!last) {
      setFlash(null)
      setFlashDelta(null)
      setFlashTone(null)
      return
    }
    const tone = dartTone(last)
    setFlash(last.label)
    setFlashTone(tone)
    const delta =
      mode === 'x01' || mode === 'pub-night' || mode === 'card-table'
        ? last.points > 0
          ? `−${last.points}`
          : null
        : mode === 'shanghai'
          ? last.points > 0
            ? `+${last.points}`
            : null
          : mode === 'smoke-session' && last.segment === 0
            ? '+1'
            : null
    setFlashDelta(delta)
    const hold = tone === 'max' ? 1250 : tone === 'big' ? 1050 : tone === 'hot' ? 850 : 650
    const t = window.setTimeout(() => {
      setFlash(null)
      setFlashDelta(null)
      setFlashTone(null)
    }, hold)
    return () => window.clearTimeout(t)
  }, [player?.currentTurnDarts, mode])

  useEffect(() => {
    const call = state.scoreCall
    if (!call) {
      setBurst(null)
      return
    }
    setBurst(call)
    const pattern: Record<ScoreCall['kind'], number[]> = {
      nice: [12],
      great: [16, 30, 16],
      bull: [20, 40, 30],
      ton: [24, 40, 24, 40, 40],
      huge: [30, 40, 30, 40, 60],
      'one-eighty': [40, 50, 40, 50, 40, 50, 80],
    }
    try {
      navigator.vibrate?.(pattern[call.kind])
    } catch {
      /* ignore */
    }
    const ms = SCORE_CALL_MS[call.kind]
    const t = window.setTimeout(() => {
      setBurst((current) => (current?.id === call.id ? null : current))
    }, ms)
    return () => window.clearTimeout(t)
  }, [state.scoreCall])

  useEffect(() => {
    if (
      state.lastEvent === 'leg' ||
      state.lastEvent === 'match' ||
      state.lastEvent === 'shanghai' ||
      state.lastEvent === 'combo'
    ) {
      setCelebrate(true)
      const t = window.setTimeout(() => setCelebrate(false), 1600)
      return () => window.clearTimeout(t)
    }
  }, [state.lastEvent, state.overlayPlayerName])

  const matchBits = state.players.map((p) => p.legsWon).join('–')
  const modeLabel = GAME_MODE_INFO[mode].label
  const subtitle = heroSubtitle(mode, player)
  const guide = turnGuideText({
    mode,
    phase: state.phase,
    disabled,
    lastEvent: state.lastEvent,
    dartNum,
    maxDarts,
    hasCards: (player?.cards.length ?? 0) > 0,
    armedLabel: armedBlurb(player?.armed ?? null),
  })
  const eventPulse =
    state.lastEvent === 'bust'
      ? 'bust-flash'
      : state.lastEvent === 'leg' || state.lastEvent === 'match'
        ? 'checkout-pulse'
        : state.lastEvent === 'shanghai'
          ? 'shanghai-flash'
          : ''

  return (
    <div
      className={`game-screen ${eventPulse} ${isPub ? 'pub-mode' : ''} ${isSmoke ? 'smoke-mode' : ''} ${isSolo ? 'solo-mode' : ''} ${spectator ? 'spectator-mode' : ''} ${burst ? `call-${burst.kind}` : ''} ${heat >= 5 ? 'heat-max' : heat >= 3 ? 'heat-hot' : ''}`}
    >
      <ScoreBurst call={burst} />
      <CardMomentBanner moment={state.cardMoment} sound={state.settings.soundEnabled} />
      <Celebration
        active={celebrate}
        label={
          state.lastEvent === 'shanghai'
            ? 'SHANGHAI!'
            : state.lastEvent === 'combo'
              ? state.statusMessage
              : null
        }
      />

      <DrinkAnimation event={state.drinkEvent} onDone={onDismissDrink} onUndo={canUndo ? onUndo : undefined} />
      <SmokeAnimation event={state.smokeEvent} onDone={onDismissSmoke} onUndo={canUndo ? onUndo : undefined} />

      <header className="game-top">
        <div>
          <p className="eyebrow">
            {isSolo ? 'Solo · ' : ''}
            {modeLabel}
            {mode === 'x01' || mode === 'card-table' ? ` · Leg ${state.legNumber}` : ''}
            {mode === 'shanghai' ? ` · Round ${state.shanghaiRound}` : ''}
            {isPub ? ` · Round ${state.pubRound}` : ''}
            {isSmoke ? ` · Round ${state.smokeRound}` : ''}
          </p>
          <h1 className="match-score">
            {mode === 'x01' || mode === 'card-table' ? matchBits : modeLabel}
          </h1>
        </div>
        <div className="game-top-meta">
          <div className="game-top-actions">
            <button
              type="button"
              className={`ghost-btn voice-btn ${voiceArmed ? 'active' : ''} ${voice.listening ? 'listening' : ''}`}
              onClick={() => {
                if (!voiceSupported) {
                  setVoiceArmed(true)
                  return
                }
                if (voiceMode === 'continuous') {
                  setVoiceArmed((v) => !v)
                  return
                }
                setVoiceArmed(true)
              }}
              onPointerDown={(e) => {
                if (!voiceSupported || voiceMode !== 'ptt') return
                e.currentTarget.setPointerCapture(e.pointerId)
                setVoiceArmed(true)
                setVoiceHolding(true)
              }}
              onPointerUp={() => {
                if (voiceMode !== 'ptt') return
                setVoiceHolding(false)
              }}
              onPointerCancel={() => setVoiceHolding(false)}
              title={
                voiceSupported
                  ? voiceMode === 'ptt'
                    ? 'Hold to speak a dart call'
                    : voiceArmed
                      ? 'Stop continuous listening'
                      : 'Start continuous listening'
                  : 'Voice scoring needs Chrome, Edge, or Safari'
              }
              aria-pressed={voiceArmed && (voiceMode === 'continuous' || voiceHolding)}
            >
              {voiceMode === 'ptt'
                ? voiceHolding
                  ? 'Listening…'
                  : 'Hold to talk'
                : voiceArmed
                  ? 'Mic on'
                  : 'Voice'}
            </button>
            <button
              type="button"
              className={`ghost-btn ${spectator ? 'active' : ''}`}
              onClick={toggleSpectator}
            >
              {spectator ? 'Exit TV view' : 'TV view'}
            </button>
            {!spectator && (
              <button
                type="button"
                className={`ghost-btn ${showThemes ? 'active' : ''}`}
                onClick={() => {
                  setShowThemes((v) => !v)
                  setShowRules(false)
                }}
              >
                Theme
              </button>
            )}
            {(isPub || isSmoke) && !spectator && (
              <button
                type="button"
                className={`ghost-btn ${showRules ? 'active' : ''}`}
                onClick={() => {
                  setShowRules((v) => !v)
                  setShowThemes(false)
                }}
              >
                Rules
              </button>
            )}
            <button type="button" className="ghost-btn" onClick={onResetSetup}>
              End
            </button>
          </div>
          <span className="game-top-hint">
            {(mode === 'x01' || mode === 'card-table') && (
              <>
                {state.settings.startingScore} · {formatFinishRule(state.settings.finishRule)}
                {state.settings.doubleIn ? ' · Double-in' : ''}
                {mode === 'card-table' ? ' · Cards' : ''}
              </>
            )}
            {mode === 'around-the-clock' && (
              <>
                {state.settings.atcDoublesOnly ? 'Doubles only' : 'Any multiplier'}
                {state.settings.atcIncludeBull ? ' · Bull finish' : ''}
              </>
            )}
            {mode === 'cricket' && '15–20 & Bull'}
            {mode === 'shanghai' && 'Hit S+D+T for instant win'}
            {isPub && `${state.settings.startingScore} · checkout wins`}
            {isSmoke && 'Fewest puffs wins'}
          </span>
        </div>
      </header>

      {(voiceArmed || voice.error || voice.pending || (!voiceSupported && voiceArmed)) && (
        <div
          className={`voice-bar ${voice.listening ? 'is-listening' : ''} ${voice.error || !voiceSupported ? 'has-error' : ''} ${voice.pending ? 'has-pending' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span className="voice-dot" aria-hidden />
          <div className="voice-copy">
            {!voiceSupported ? (
              <strong>Voice needs Chrome, Edge, or Safari (with mic + internet).</strong>
            ) : voice.error ? (
              <strong>{voice.error}</strong>
            ) : voice.pending ? (
              <>
                <strong>Confirm score</strong>
                <span>Score {voice.pending.label}?</span>
              </>
            ) : (
              <>
                <strong>
                  {voice.listening
                    ? 'Listening… speak now'
                    : voiceMode === 'ptt'
                      ? 'Hold the mic button and call the dart'
                      : 'Mic armed'}
                </strong>
                <span>
                  {voice.interim
                    ? `Hearing: “${voice.interim}”`
                    : voice.lastHeard
                      ? `Last: ${voice.lastHeard}`
                      : 'Try: “treble 20”, “double 16”, “bull”, “miss”, “undo”'}
                </span>
              </>
            )}
          </div>
          {voice.pending ? (
            <div className="voice-confirm-actions">
              <button type="button" className="ghost-btn voice-confirm-yes" onClick={voice.confirmPending}>
                Score it
              </button>
              <button type="button" className="ghost-btn" onClick={voice.rejectPending}>
                Skip
              </button>
            </div>
          ) : (
            <div className="voice-confirm-actions">
              <button
                type="button"
                className={`ghost-btn ${voiceMode === 'ptt' ? 'active' : ''}`}
                onClick={() => {
                  setVoiceMode('ptt')
                  setVoiceHolding(false)
                }}
              >
                PTT
              </button>
              <button
                type="button"
                className={`ghost-btn ${voiceMode === 'continuous' ? 'active' : ''}`}
                onClick={() => {
                  setVoiceMode('continuous')
                  setVoiceArmed(true)
                }}
              >
                Always
              </button>
              <button
                type="button"
                className={`ghost-btn ${voiceConfirm ? 'active' : ''}`}
                onClick={() => setVoiceConfirm((v) => !v)}
              >
                Confirm
              </button>
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  setVoiceArmed(false)
                  setVoiceHolding(false)
                }}
              >
                Stop
              </button>
            </div>
          )}
        </div>
      )}

      {showThemes && !spectator && (
        <div className="theme-bar" role="group" aria-label="Board theme">
          {THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              className={`theme-chip ${state.settings.boardTheme === theme ? 'active' : ''}`}
              onClick={() => onThemeChange(theme)}
              title={BOARD_THEME_INFO[theme].label}
            >
              <span className="theme-chip-swatch">
                {BOARD_THEME_INFO[theme].swatch.map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </span>
              {BOARD_THEME_INFO[theme].label}
            </button>
          ))}
        </div>
      )}

      {showRules && isPub && (
        <div className="pub-rules-strip" aria-label="Pub night rules">
          <span>{state.settings.startingScore} countdown</span>
          <span>Miss → sip</span>
          <span>1 → bed sip</span>
          <span>Double → give</span>
          <span>Triple → table</span>
          <span>Bull → cheers</span>
          <span>Checkout to win</span>
        </div>
      )}

      {showRules && isSmoke && (
        <div className="smoke-rules-strip" aria-label="Smoke session rules">
          <span>Miss → puff</span>
          <span>13 → unlucky puff</span>
          <span>Double → pass</span>
          <span>Triple → circle</span>
          <span>Bull → cloud</span>
          <span>3 misses → HOTBOX</span>
        </div>
      )}

      <div className="game-layout">
        <aside className="game-left">
          {!isSolo && (
            <LiveLeaderboard
              players={state.players}
              currentPlayerIndex={state.currentPlayerIndex}
              gameMode={mode}
            />
          )}
          <Scoreboard
            players={state.players}
            currentPlayerIndex={state.currentPlayerIndex}
            legsToWin={legsToWin(state.settings.matchLength)}
            matchLength={state.settings.matchLength}
            doubleIn={state.settings.doubleIn}
            gameMode={mode}
            shanghaiRound={state.shanghaiRound}
            pubRound={state.pubRound}
            drinkRounds={state.settings.drinkRounds}
            smokeRound={state.smokeRound}
            smokeRounds={state.settings.smokeRounds}
            editable={state.phase === 'playing' && !state.drinkEvent && !state.smokeEvent}
            scoreCall={burst}
            onCorrectScore={onCorrectScore}
            onFixScore={canFix ? setFixIndex : undefined}
          />
          {!spectator && <StatsPanel players={state.players} />}
        </aside>

        <main className="game-center">
          <div
            className={`turn-banner turn-hero card-bg-${cardBg}`}
            key={player?.id ?? 'turn'}
            style={player ? { ['--turn-accent' as string]: player.accent } : undefined}
          >
            <div className="turn-hero-main">
              <div className="turn-who">
                {player && (
                  <PlayerAvatar
                    key={burst?.playerId === player.id ? burst.id : 'portrait'}
                    look={player}
                    name={player.name}
                    size={58}
                    className={burst?.playerId === player.id ? 'avatar-pop' : ''}
                  />
                )}
                <div className="turn-who-copy">
                  <p className={`turn-label ${player?.chant ? 'chant' : ''}`}>
                    {player?.chant
                      ? `“${player.chant}”`
                      : isSolo
                        ? 'Solo practice'
                        : isPub
                          ? 'Up at the oche'
                          : isSmoke
                            ? 'Lighting up the oche'
                            : 'Now throwing'}
                  </p>
                  <h2>{player?.name ?? '—'}</h2>
                  {player && (
                    <span className="turn-badges">
                      <PlayerTag tag={player.tag} accent={player.accent} />
                      <ThrowHandChip hand={player.hand} />
                      {heatName && <span className={`heat-chip ${heat >= 5 ? 'max' : ''}`}>{heatName}</span>}
                    </span>
                  )}
                  {player?.home && <p className="turn-home">{player.home}</p>}
                  {player && state.phase === 'playing' && (
                    <button
                      type="button"
                      className={`ghost-btn card-bg-toggle quiet ${showCardBg ? 'active' : ''}`}
                      aria-expanded={showCardBg}
                      onClick={() => setShowCardBg((v) => !v)}
                    >
                      {showCardBg ? 'Done' : 'Card look'}
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                className={`turn-hero-score ${flash ? 'tick' : ''} ${flashTone === 'big' || flashTone === 'max' ? 'tick-big' : ''}`}
                aria-live="polite"
                disabled={!canFix}
                onClick={() => setFixIndex(state.currentPlayerIndex)}
              >
                {subtitle && <span className="turn-hero-sub">{subtitle}</span>}
                <span className="turn-hero-value">{heroScore(mode, player)}</span>
              </button>
              <div className="turn-darts" aria-label="Darts this visit">
                {Array.from({ length: maxDarts }, (_, slot) => {
                  const dart = player?.currentTurnDarts[slot]
                  return (
                    <span
                      key={slot}
                      className={`turn-dart ${dart ? `filled tone-${dartTone(dart)}` : 'empty'}`}
                    >
                      {dart ? dart.label : '—'}
                    </span>
                  )
                })}
              </div>
            </div>
            <div className="turn-right">
              <div className="dart-pips" aria-label={`Dart ${Math.min(dartNum, maxDarts)} of ${maxDarts}`}>
                {Array.from({ length: maxDarts }, (_, index) => {
                  const n = index + 1
                  return (
                    <span
                      key={n}
                      className={`pip ${n <= (player?.currentTurnDarts.length ?? 0) ? 'used' : ''} ${n === dartNum && dartNum <= maxDarts ? 'current' : ''}`}
                    />
                  )
                })}
              </div>
              <p className="dart-count">
                Dart {Math.min(dartNum, maxDarts)} / {maxDarts}
                {player?.bonusDart ? ' · one more' : ''}
              </p>
              {state.settings.timerEnabled && (
                <div className={`timer ${timer.remaining <= 10 ? 'urgent' : ''}`}>
                  <span>{timer.remaining}s</span>
                  <button type="button" className="ghost-btn" onClick={timer.togglePause}>
                    {timer.paused ? 'Resume' : 'Pause'}
                  </button>
                </div>
              )}
            </div>
            {showCardBg && player && (
              <div className="turn-card-bg-editor">
                <CardBgPicker
                  compact
                  value={cardBg}
                  onChange={(next) => onUpdateLook(player.id, { cardBg: next })}
                />
              </div>
            )}
          </div>

          <p className="turn-guide" role="status">
            {guide}
          </p>
          {state.bark && !burst && !disabled && (
            <p className="turn-bark secondary-bark">{state.bark}</p>
          )}

          {mode === 'card-table' && player && (
            <HouseHand
              player={player}
              players={state.players}
              disabled={disabled}
              onPlay={onPlayCard}
            />
          )}

          {checkoutHint && (
            <div className={`checkout-hint ${isPub ? 'pub' : ''} ${isSmoke ? 'smoke' : ''}`} role="status">
              {mode === 'x01' || mode === 'card-table' || isPub ? (
                <>
                  Checkout: <strong>{checkoutHint}</strong>
                </>
              ) : (
                <strong>{checkoutHint}</strong>
              )}
            </div>
          )}

          {state.statusMessage &&
            state.lastEvent !== 'bust' &&
            !state.drinkEvent &&
            !state.smokeEvent && (
              <div className={`status-banner ${isPub ? 'pub' : ''} ${isSmoke ? 'smoke' : ''}`} role="status">
                {state.statusMessage}
              </div>
            )}

          {state.lastEvent === 'bust' && (
            <div className="bust-banner" role="status">
              Bust — score restored, turn over
            </div>
          )}

          <div
            className={`dartboard-stage ${burst?.kind === 'one-eighty' || burst?.kind === 'huge' ? 'slam' : ''} ${burst?.kind === 'bull' ? 'bull-glow' : ''}`}
          >
            <Dartboard
              onHit={onHit}
              disabled={disabled}
              flashLabel={flash}
              flashDelta={flashDelta}
              flashTone={flashTone}
              theme={state.settings.boardTheme}
              highlightSegments={highlightSegments}
            />
          </div>

          {!spectator && (
            <div className={`turn-actions ${isNarrow ? 'sticky-actions' : ''}`}>
              <button type="button" className="action-btn" onClick={onUndo} disabled={!canUndo}>
                Undo
              </button>
              <button
                type="button"
                className="action-btn"
                onClick={() => setFixIndex(state.currentPlayerIndex)}
                disabled={!canFix}
              >
                Fix score
              </button>
              <button type="button" className="action-btn miss" onClick={onMiss} disabled={disabled}>
                Miss
              </button>
              {!isNarrow && (
                <button type="button" className="action-btn" onClick={() => setShowPad((v) => !v)}>
                  {showPad ? 'Hide number pad' : 'Number pad'}
                </button>
              )}
            </div>
          )}

          {padOpen && (
            <div className={`pad-slot ${isNarrow ? 'pad-sheet' : ''}`}>
              {isNarrow && <p className="pad-sheet-label">Enter your dart</p>}
              <NumberPad onHit={onHit} onMiss={onMiss} disabled={disabled} />
            </div>
          )}
        </main>

        {!spectator && (
          <aside className="game-right">
            <HistoryPanel history={state.throwHistory} players={state.players} />
          </aside>
        )}
      </div>

      <MilestoneBanner event={state.milestoneEvent} onDone={onDismissMilestone} />

      {turnAnnounce && player && !state.overlay && !state.drinkEvent && !state.smokeEvent && (
        <TurnAnnounce
          player={player}
          mode={mode}
          scoreLabel={heroScore(mode, player)}
          scoreSub={heroSubtitle(mode, player)}
          solo={isSolo}
          onDismiss={dismissTurnAnnounce}
        />
      )}

      {state.overlay && state.overlayPlayerName && (
        <Overlay
          kind={state.overlay}
          playerName={state.overlayPlayerName}
          solo={isSolo}
          players={state.players}
          gameMode={mode}
          onContinue={onDismissOverlay}
          onRematch={onRematch}
          onSetup={onGoToSetup}
          onUndo={canUndo ? onUndo : undefined}
          tease={sessionTease(state, state.overlay)}
          albumLine={mode === 'card-table' ? albumTease(state) : null}
          primaryLabel={state.overlay === 'leg' ? 'One more leg' : isSolo ? 'Run it back' : 'Rematch'}
        />
      )}

      {fixIndex !== null && state.players[fixIndex] && (
        <FixScoreSheet
          player={state.players[fixIndex]}
          mode={mode}
          startingScore={state.settings.startingScore}
          canUndo={canUndo}
          onUndo={onUndo}
          onCorrect={(fields) => onCorrectScore(fixIndex, fields)}
          onClose={() => setFixIndex(null)}
        />
      )}
    </div>
  )
}
