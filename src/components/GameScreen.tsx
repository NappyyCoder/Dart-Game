import { useEffect, useState } from 'react'
import { formatFinishRule, legsToWin } from '../game/engine'
import {
  BOARD_THEME_INFO,
  GAME_MODE_INFO,
  type BoardTheme,
  type GameState,
  type Multiplier,
} from '../game/types'
import { useTurnTimer } from '../hooks/useTurnTimer'
import { Celebration } from './Celebration'
import { Dartboard } from './Dartboard'
import { DrinkAnimation } from './DrinkAnimation'
import { NumberPad } from './NumberPad'
import { Overlay } from './Overlay'
import { Scoreboard } from './Scoreboard'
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
}

const THEMES = Object.keys(BOARD_THEME_INFO) as BoardTheme[]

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
}: GameScreenProps) {
  const player = state.players[state.currentPlayerIndex]
  const dartNum = (player?.currentTurnDarts.length ?? 0) + 1
  const [flash, setFlash] = useState<string | null>(null)
  const [showPad, setShowPad] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const disabled =
    Boolean(state.overlay) ||
    Boolean(state.drinkEvent) ||
    Boolean(state.smokeEvent) ||
    state.phase === 'finished'
  const mode = state.settings.gameMode
  const isPub = mode === 'pub-night'
  const isSmoke = mode === 'smoke-session'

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
    const t = window.setTimeout(() => setFlash(null), 450)
    return () => window.clearTimeout(t)
  }, [player?.currentTurnDarts])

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

  return (
    <div
      className={`game-screen ${state.lastEvent === 'bust' ? 'bust-flash' : ''} ${state.lastEvent === 'shanghai' ? 'shanghai-flash' : ''} ${isPub ? 'pub-mode' : ''} ${isSmoke ? 'smoke-mode' : ''}`}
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
            {modeLabel}
            {mode === 'x01' ? ` · Leg ${state.legNumber}` : ''}
            {mode === 'shanghai' ? ` · Round ${state.shanghaiRound}` : ''}
            {isPub ? ` · Round ${state.pubRound}` : ''}
            {isSmoke ? ` · Round ${state.smokeRound}` : ''}
          </p>
          <h1 className="match-score">{mode === 'x01' ? matchBits : modeLabel}</h1>
        </div>
        <div className="game-top-meta">
          <span>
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
            {isPub && '301 countdown · Miss=sip · Double=give · Triple=table · Bull=cheers · Double-out'}
            {isSmoke && 'Miss=puff · Double=pass · Triple=circle · Bull=cloud'}
          </span>
          <button type="button" className="ghost-btn" onClick={onResetSetup}>
            End match
          </button>
        </div>
      </header>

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

      {isPub && (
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

      {isSmoke && (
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
          />
          <StatsPanel players={state.players} />
        </aside>

        <main className="game-center">
          <div className="turn-banner">
            <div>
              <p className="turn-label">
                {isPub ? 'Up at the oche' : isSmoke ? 'Lighting up the oche' : 'Now throwing'}
              </p>
              <h2>{player?.name ?? '—'}</h2>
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
              {mode === 'x01' ? (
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

          <Dartboard
            onHit={onHit}
            disabled={disabled}
            flashLabel={flash}
            theme={state.settings.boardTheme}
            highlightSegments={highlightSegments}
          />

          <div className="turn-actions">
            <button
              type="button"
              className="action-btn"
              onClick={onUndo}
              disabled={disabled || !player?.currentTurnDarts.length}
            >
              Undo dart
            </button>
            <button type="button" className="action-btn miss" onClick={onMiss} disabled={disabled}>
              Miss
            </button>
            <button type="button" className="action-btn" onClick={() => setShowPad((v) => !v)}>
              {showPad ? 'Hide pad' : 'Number pad'}
            </button>
          </div>

          {showPad && (
            <div className="pad-slot">
              <NumberPad onHit={onHit} onMiss={onMiss} disabled={disabled} />
            </div>
          )}
        </main>

        <aside className="game-right">
          <HistoryPanel history={state.throwHistory} />
        </aside>
      </div>

      {state.overlay && state.overlayPlayerName && (
        <Overlay
          kind={state.overlay}
          playerName={state.overlayPlayerName}
          onContinue={onDismissOverlay}
          onRematch={onRematch}
          onSetup={onGoToSetup}
        />
      )}
    </div>
  )
}
