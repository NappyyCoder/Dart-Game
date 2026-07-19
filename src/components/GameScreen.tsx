import { useEffect, useState } from 'react'
import { formatFinishRule, legsToWin } from '../game/engine'
import {
  BOARD_THEME_INFO,
  GAME_MODE_INFO,
  type BoardTheme,
  type GameState,
  type Multiplier,
  type Player,
} from '../game/types'
import { isSpeechRecognitionSupported } from '../game/voiceCommands'
import { useTurnTimer } from '../hooks/useTurnTimer'
import { useVoiceScoring, type VoiceListenMode } from '../hooks/useVoiceScoring'
import { Celebration } from './Celebration'
import { Dartboard } from './Dartboard'
import { DrinkAnimation } from './DrinkAnimation'
import { NumberPad } from './NumberPad'
import { Overlay } from './Overlay'
import { Scoreboard, type ScoreCorrection } from './Scoreboard'
import { SmokeAnimation } from './SmokeAnimation'
import { HistoryPanel, StatsPanel } from './SidePanels'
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
  if (mode === 'pub-night') return `${player.drinksTaken} drinks`
  if (mode === 'smoke-session') return 'puffs'
  if (mode === 'around-the-clock') return 'next target'
  if (mode === 'cricket') return `${player.score} pts`
  if (mode === 'shanghai') return 'points'
  return null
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
}: GameScreenProps) {
  const player = state.players[state.currentPlayerIndex]
  const dartNum = (player?.currentTurnDarts.length ?? 0) + 1
  const [flash, setFlash] = useState<string | null>(null)
  const [flashDelta, setFlashDelta] = useState<string | null>(null)
  const isNarrow = useIsNarrow()
  const [showPad, setShowPad] = useState(false)
  const [showThemes, setShowThemes] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const [voiceArmed, setVoiceArmed] = useState(false)
  const [voiceHolding, setVoiceHolding] = useState(false)
  const [voiceMode, setVoiceMode] = useState<VoiceListenMode>('ptt')
  const [voiceConfirm, setVoiceConfirm] = useState(true)
  const [spectator, setSpectator] = useState(() => {
    try {
      return localStorage.getItem('dartboard-spectator') === '1'
    } catch {
      return false
    }
  })
  const voiceSupported = isSpeechRecognitionSupported()
  const disabled =
    Boolean(state.overlay) ||
    Boolean(state.drinkEvent) ||
    Boolean(state.smokeEvent) ||
    state.phase === 'finished'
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
  const timer = useTurnTimer(
    state.settings.timerEnabled &&
      state.phase === 'playing' &&
      !state.overlay &&
      !state.drinkEvent &&
      !state.smokeEvent,
    state.settings.timerSeconds,
    turnKey,
  )

  useEffect(() => {
    const last = player?.currentTurnDarts.at(-1)
    if (!last) return
    setFlash(last.label)
    const delta =
      mode === 'x01' || mode === 'pub-night'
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
    const t = window.setTimeout(() => {
      setFlash(null)
      setFlashDelta(null)
    }, 520)
    return () => window.clearTimeout(t)
  }, [player?.currentTurnDarts, mode])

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
      className={`game-screen ${eventPulse} ${isPub ? 'pub-mode' : ''} ${isSmoke ? 'smoke-mode' : ''} ${isSolo ? 'solo-mode' : ''} ${spectator ? 'spectator-mode' : ''}`}
    >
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

      <DrinkAnimation event={state.drinkEvent} onDone={onDismissDrink} />
      <SmokeAnimation event={state.smokeEvent} onDone={onDismissSmoke} />

      <header className="game-top">
        <div>
          <p className="eyebrow">
            {isSolo ? 'Solo · ' : ''}
            {modeLabel}
            {mode === 'x01' ? ` · Leg ${state.legNumber}` : ''}
            {mode === 'shanghai' ? ` · Round ${state.shanghaiRound}` : ''}
            {isPub ? ` · Round ${state.pubRound}` : ''}
            {isSmoke ? ` · Round ${state.smokeRound}` : ''}
          </p>
          <h1 className="match-score">{mode === 'x01' ? matchBits : modeLabel}</h1>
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
              {spectator ? 'Exit TV' : 'TV mode'}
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
            {mode === 'x01' && (
              <>
                {state.settings.startingScore} · {formatFinishRule(state.settings.finishRule)}
                {state.settings.doubleIn ? ' · Double-in' : ''}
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
            onCorrectScore={onCorrectScore}
          />
          {!spectator && <StatsPanel players={state.players} />}
        </aside>

        <main className="game-center">
          <div className="turn-banner turn-hero">
            <div className="turn-hero-main">
              <p className="turn-label">
                {isSolo
                  ? 'Solo practice'
                  : isPub
                    ? 'Up at the oche'
                    : isSmoke
                      ? 'Lighting up the oche'
                      : 'Now throwing'}
              </p>
              <h2>{player?.name ?? '—'}</h2>
              <div className={`turn-hero-score ${flash ? 'tick' : ''}`} aria-live="polite">
                <span className="turn-hero-value">{heroScore(mode, player)}</span>
                {subtitle && <span className="turn-hero-sub">{subtitle}</span>}
              </div>
            </div>
            <div className="turn-right">
              <div className="dart-pips" aria-label={`Dart ${Math.min(dartNum, 3)} of 3`}>
                {[1, 2, 3].map((n) => (
                  <span
                    key={n}
                    className={`pip ${n <= (player?.currentTurnDarts.length ?? 0) ? 'used' : ''} ${n === dartNum && dartNum <= 3 ? 'current' : ''}`}
                  />
                ))}
              </div>
              <p className="dart-count">Dart {Math.min(dartNum, 3)} / 3</p>
              {state.settings.timerEnabled && (
                <div className={`timer ${timer.remaining <= 10 ? 'urgent' : ''}`}>
                  <span>{timer.remaining}s</span>
                  <button type="button" className="ghost-btn" onClick={timer.togglePause}>
                    {timer.paused ? 'Resume' : 'Pause'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {checkoutHint && (
            <div className={`checkout-hint ${isPub ? 'pub' : ''} ${isSmoke ? 'smoke' : ''}`} role="status">
              {mode === 'x01' || isPub ? (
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

          <div className="dartboard-stage">
            <Dartboard
              onHit={onHit}
              disabled={disabled}
              flashLabel={flash}
              flashDelta={flashDelta}
              theme={state.settings.boardTheme}
              highlightSegments={highlightSegments}
            />
          </div>

          {!spectator && (
            <div className={`turn-actions ${isNarrow ? 'sticky-actions' : ''}`}>
              <button
                type="button"
                className="action-btn"
                onClick={onUndo}
                disabled={disabled || !player?.currentTurnDarts.length}
              >
                Undo
              </button>
              <button type="button" className="action-btn miss" onClick={onMiss} disabled={disabled}>
                Miss
              </button>
              {!isNarrow && (
                <button type="button" className="action-btn" onClick={() => setShowPad((v) => !v)}>
                  {showPad ? 'Hide pad' : 'Pad'}
                </button>
              )}
            </div>
          )}

          {padOpen && (
            <div className={`pad-slot ${isNarrow ? 'pad-sheet' : ''}`}>
              {isNarrow && <p className="pad-sheet-label">Number pad</p>}
              <NumberPad onHit={onHit} onMiss={onMiss} disabled={disabled} />
            </div>
          )}
        </main>

        {!spectator && (
          <aside className="game-right">
            <HistoryPanel history={state.throwHistory} />
          </aside>
        )}
      </div>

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
        />
      )}
    </div>
  )
}
