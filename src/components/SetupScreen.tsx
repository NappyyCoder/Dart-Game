import { useMemo, useState } from 'react'
import type {
  BoardTheme,
  GameMode,
  GameSettings,
  MatchLength,
  PartyIntensity,
  StartingScore,
} from '../game/types'
import {
  BOARD_THEME_INFO,
  DEFAULT_SETTINGS,
  GAME_MODE_INFO,
} from '../game/types'
import { clearRoster, loadRoster } from '../game/roster'
import './SetupScreen.css'

interface SetupScreenProps {
  initialSettings: GameSettings
  onStart: (names: string[], settings: GameSettings, firstPlayerIndex: number) => void
}

const MODES = Object.keys(GAME_MODE_INFO) as GameMode[]
const THEMES = Object.keys(BOARD_THEME_INFO) as BoardTheme[]
const STEPS = ['mode', 'players', 'rules', 'look'] as const
type SetupStep = (typeof STEPS)[number]

const STEP_LABELS: Record<SetupStep, string> = {
  mode: 'Mode',
  players: 'Players',
  rules: 'Rules',
  look: 'Look',
}

export function SetupScreen({ initialSettings, onStart }: SetupScreenProps) {
  const savedRoster = loadRoster()
  const [step, setStep] = useState<SetupStep>('mode')
  const [partyMode, setPartyMode] = useState<'solo' | 'multi'>(
    savedRoster.length === 1 ? 'solo' : 'multi',
  )
  const [names, setNames] = useState(() =>
    savedRoster.length > 0
      ? savedRoster
      : ['Player 1', 'Player 2'],
  )
  const [settings, setSettings] = useState<GameSettings>({
    ...DEFAULT_SETTINGS,
    ...initialSettings,
  })
  const [firstIndex, setFirstIndex] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [spinLabel, setSpinLabel] = useState<string | null>(null)

  const patch = (p: Partial<GameSettings>) => setSettings((s) => ({ ...s, ...p }))

  const namedPlayers = useMemo(
    () =>
      names
        .map((name, index) => ({ name: name.trim(), index }))
        .filter((p) => p.name.length > 0),
    [names],
  )

  const setSolo = () => {
    setPartyMode('solo')
    setNames((n) => [n[0]?.trim() || 'Player 1'])
    setFirstIndex(0)
    setSpinLabel(null)
  }

  const setMulti = () => {
    setPartyMode('multi')
    setNames((n) => {
      if (n.length >= 2) return n
      return [n[0]?.trim() || 'Player 1', 'Player 2']
    })
  }

  const addPlayer = () => {
    if (names.length >= 8) return
    setPartyMode('multi')
    setNames((n) => [...n, `Player ${n.length + 1}`])
  }

  const removePlayer = (index: number) => {
    const minPlayers = partyMode === 'solo' ? 1 : 2
    if (names.length <= minPlayers) return
    setNames((n) => n.filter((_, i) => i !== index))
    setFirstIndex((prev) => {
      if (index === prev) return 0
      if (index < prev) return Math.max(0, prev - 1)
      return Math.min(prev, names.length - 2)
    })
  }

  const pickWhoGoesFirst = () => {
    if (namedPlayers.length < 2 || spinning) return
    setSpinning(true)
    let ticks = 0
    const totalTicks = 12 + Math.floor(Math.random() * 6)
    const id = window.setInterval(() => {
      const preview = namedPlayers[ticks % namedPlayers.length]
      setSpinLabel(preview.name)
      ticks += 1
      if (ticks >= totalTicks) {
        window.clearInterval(id)
        const winner = namedPlayers[Math.floor(Math.random() * namedPlayers.length)]
        setFirstIndex(winner.index)
        setSpinLabel(winner.name)
        setSpinning(false)
      }
    }, 70)
  }

  const canStart = namedPlayers.length >= 1
  const isSolo = namedPlayers.length === 1
  const safeFirstIndex = namedPlayers.some((p) => p.index === firstIndex)
    ? firstIndex
    : (namedPlayers[0]?.index ?? 0)
  const firstName = names[safeFirstIndex]?.trim() || namedPlayers[0]?.name || '—'
  const isX01 = settings.gameMode === 'x01'
  const isAtc = settings.gameMode === 'around-the-clock'
  const isPub = settings.gameMode === 'pub-night'
  const isSmoke = settings.gameMode === 'smoke-session'
  const stepIndex = STEPS.indexOf(step)
  const canAdvance =
    step === 'mode' ||
    (step === 'players' && canStart) ||
    step === 'rules' ||
    step === 'look'

  const selectMode = (mode: GameMode) => {
    patch(
      mode === 'pub-night'
        ? { gameMode: mode, boardTheme: 'pub' }
        : mode === 'smoke-session'
          ? { gameMode: mode, boardTheme: 'smoke' }
          : { gameMode: mode },
    )
  }

  const goNext = () => {
    if (stepIndex >= STEPS.length - 1 || !canAdvance) return
    setStep(STEPS[stepIndex + 1])
  }

  const goBack = () => {
    if (stepIndex <= 0) return
    setStep(STEPS[stepIndex - 1])
  }

  return (
    <div className="setup">
      <header className="setup-hero">
        <p className="eyebrow">Premium match scorer</p>
        <h1>Dartboard</h1>
        <p className="lede">
          Solo practice or a full table — score every throw like a night at the oche.
        </p>
      </header>

      <nav className="setup-steps" aria-label="Setup steps">
        {STEPS.map((s, i) => (
          <button
            key={s}
            type="button"
            className={`setup-step ${step === s ? 'active' : ''} ${i < stepIndex ? 'done' : ''}`}
            onClick={() => {
              if (i <= stepIndex) setStep(s)
              else if (i === stepIndex + 1 && canAdvance) setStep(s)
            }}
          >
            <span className="setup-step-num">{i + 1}</span>
            {STEP_LABELS[s]}
          </button>
        ))}
      </nav>

      <div key={step} className="setup-step-panel">
        {step === 'mode' && (
          <section className="setup-panel">
            <h2>Game mode</h2>
            <div className="mode-grid">
              {MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`mode-card ${settings.gameMode === mode ? 'active' : ''}`}
                  onClick={() => selectMode(mode)}
                >
                  <strong>{GAME_MODE_INFO[mode].label}</strong>
                  <span>{GAME_MODE_INFO[mode].blurb}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 'players' && (
          <>
            <section className="setup-panel">
              <h2>Who’s playing</h2>
              <div className="party-toggle" role="group" aria-label="Party size">
                <button
                  type="button"
                  className={`party-chip ${partyMode === 'solo' || isSolo ? 'active' : ''}`}
                  onClick={setSolo}
                >
                  <strong>Solo practice</strong>
                  <span>Just you at the board</span>
                </button>
                <button
                  type="button"
                  className={`party-chip ${partyMode === 'multi' && !isSolo ? 'active' : ''}`}
                  onClick={setMulti}
                >
                  <strong>Party match</strong>
                  <span>2–8 players</span>
                </button>
              </div>
              <div className="player-list">
                {names.map((name, i) => (
                  <div className={`player-row ${i === safeFirstIndex ? 'goes-first' : ''}`} key={i}>
                    <input
                      value={name}
                      aria-label={`Player ${i + 1} name`}
                      onChange={(e) =>
                        setNames((list) => list.map((n, idx) => (idx === i ? e.target.value : n)))
                      }
                    />
                    {!isSolo && (
                      <button
                        type="button"
                        className={`ghost first-pick ${i === safeFirstIndex ? 'active' : ''}`}
                        onClick={() => setFirstIndex(i)}
                        disabled={!name.trim()}
                      >
                        {i === safeFirstIndex ? '1st' : 'Set 1st'}
                      </button>
                    )}
                    {!isSolo && (
                      <button
                        type="button"
                        className="ghost"
                        onClick={() => removePlayer(i)}
                        disabled={names.length <= 2}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {!isSolo && (
                <button
                  type="button"
                  className="secondary"
                  onClick={addPlayer}
                  disabled={names.length >= 8}
                >
                  Add player ({names.length}/8)
                </button>
              )}
              {savedRoster.length > 0 && (
                <button
                  type="button"
                  className="ghost roster-clear"
                  onClick={() => {
                    clearRoster()
                    setNames(partyMode === 'solo' ? ['Player 1'] : ['Player 1', 'Player 2'])
                    setFirstIndex(0)
                  }}
                >
                  Clear saved roster
                </button>
              )}
            </section>

            {!isSolo && (
              <section className="setup-panel first-thrower-panel">
                <h2>Who goes first</h2>
                <div className={`first-result ${spinning ? 'spinning' : ''}`} aria-live="polite">
                  <span className="first-kicker">{spinning ? 'Picking…' : 'First thrower'}</span>
                  <strong>{spinning && spinLabel ? spinLabel : firstName}</strong>
                </div>
                <button
                  type="button"
                  className="secondary who-first-btn"
                  onClick={pickWhoGoesFirst}
                  disabled={!canStart || spinning}
                >
                  Who goes first?
                </button>
              </section>
            )}
          </>
        )}

        {step === 'rules' && (
          <section className="setup-panel">
            <h2>{GAME_MODE_INFO[settings.gameMode].label} rules</h2>
            <div className="option-grid">
              {isX01 && (
                <>
                  <label>
                    Starting score
                    <select
                      value={settings.startingScore}
                      onChange={(e) =>
                        patch({ startingScore: Number(e.target.value) as StartingScore })
                      }
                    >
                      <option value={301}>301</option>
                      <option value={501}>501</option>
                      <option value={701}>701</option>
                    </select>
                  </label>
                  <label>
                    Match length
                    <select
                      value={settings.matchLength}
                      onChange={(e) =>
                        patch({ matchLength: Number(e.target.value) as MatchLength })
                      }
                    >
                      <option value={1}>Best of 1</option>
                      <option value={3}>Best of 3</option>
                      <option value={5}>Best of 5</option>
                    </select>
                  </label>
                  <label>
                    Finish rule
                    <select
                      value={settings.finishRule}
                      onChange={(e) =>
                        patch({ finishRule: e.target.value as GameSettings['finishRule'] })
                      }
                    >
                      <option value="double-out">Double out</option>
                      <option value="straight-out">Straight out</option>
                    </select>
                  </label>
                </>
              )}
              {isPub && (
                <>
                  <label>
                    Starting score
                    <select
                      value={settings.startingScore}
                      onChange={(e) =>
                        patch({ startingScore: Number(e.target.value) as StartingScore })
                      }
                    >
                      <option value={301}>301</option>
                      <option value={501}>501</option>
                      <option value={701}>701</option>
                    </select>
                  </label>
                  <label>
                    Finish rule
                    <select
                      value={settings.finishRule}
                      onChange={(e) =>
                        patch({ finishRule: e.target.value as GameSettings['finishRule'] })
                      }
                    >
                      <option value="double-out">Double out</option>
                      <option value="straight-out">Straight out</option>
                    </select>
                  </label>
                  <label>
                    Drink intensity
                    <select
                      value={settings.partyIntensity ?? 'standard'}
                      onChange={(e) =>
                        patch({ partyIntensity: e.target.value as PartyIntensity })
                      }
                    >
                      <option value="chill">Chill (lighter)</option>
                      <option value="standard">Standard</option>
                      <option value="wild">Wild (x2)</option>
                    </select>
                  </label>
                </>
              )}
              {isSmoke && (
                <>
                  <label>
                    Session rounds
                    <select
                      value={settings.smokeRounds}
                      onChange={(e) =>
                        patch({ smokeRounds: Number(e.target.value) as 3 | 5 | 7 })
                      }
                    >
                      <option value={3}>3 rounds</option>
                      <option value={5}>5 rounds</option>
                      <option value={7}>7 rounds</option>
                    </select>
                  </label>
                  <label>
                    Puff intensity
                    <select
                      value={settings.partyIntensity ?? 'standard'}
                      onChange={(e) =>
                        patch({ partyIntensity: e.target.value as PartyIntensity })
                      }
                    >
                      <option value="chill">Chill (lighter)</option>
                      <option value="standard">Standard</option>
                      <option value="wild">Wild (x2)</option>
                    </select>
                  </label>
                </>
              )}
              {!isX01 && !isPub && !isSmoke && (
                <p className="rules-lede">{GAME_MODE_INFO[settings.gameMode].blurb}</p>
              )}
            </div>

            {isPub && (
              <div className="pub-rules-box">
                <strong>House rules</strong>
                <ul>
                  <li>Count down from {settings.startingScore} — first to checkout wins</li>
                  <li>Double-out (or straight-out) like classic X01</li>
                  <li>Miss / bed (1) / outer bull → you sip</li>
                  <li>Double → next player drinks</li>
                  <li>Triple → everyone else drinks</li>
                  <li>Bullseye → whole table cheers</li>
                  <li>Three misses in a turn → CHUG (+3)</li>
                  <li>Bust restores your turn-start score</li>
                </ul>
              </div>
            )}

            {isSmoke && (
              <div className="smoke-rules-box">
                <strong>Session rules</strong>
                <ul>
                  <li>Miss → you puff</li>
                  <li>Hit 13 → unlucky puff</li>
                  <li>Double → pass to next player</li>
                  <li>Triple → everyone else puffs</li>
                  <li>Bullseye → cloud session (everyone)</li>
                  <li>Three misses in a turn → HOTBOX (+3)</li>
                  <li>Fewest puffs after all rounds wins</li>
                </ul>
              </div>
            )}

            <div className="toggles">
              {isX01 && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={settings.doubleIn}
                    onChange={(e) => patch({ doubleIn: e.target.checked })}
                  />
                  Double-in required
                </label>
              )}
              {isAtc && (
                <>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={settings.atcIncludeBull}
                      onChange={(e) => patch({ atcIncludeBull: e.target.checked })}
                    />
                    Finish on bull
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={settings.atcDoublesOnly}
                      onChange={(e) => patch({ atcDoublesOnly: e.target.checked })}
                    />
                    Doubles only
                  </label>
                </>
              )}
            </div>
          </section>
        )}

        {step === 'look' && (
          <section className="setup-panel">
            <h2>Board & extras</h2>
            <div className="theme-grid">
              {THEMES.map((theme) => (
                <button
                  key={theme}
                  type="button"
                  className={`theme-card ${settings.boardTheme === theme ? 'active' : ''}`}
                  onClick={() => patch({ boardTheme: theme })}
                >
                  <span className="theme-swatches" aria-hidden>
                    {BOARD_THEME_INFO[theme].swatch.map((c) => (
                      <i key={c} style={{ background: c }} />
                    ))}
                  </span>
                  {BOARD_THEME_INFO[theme].label}
                </button>
              ))}
            </div>

            <div className="option-grid look-options">
              <label>
                Turn timer
                <select
                  value={settings.timerEnabled ? settings.timerSeconds : 0}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    if (v === 0) patch({ timerEnabled: false })
                    else patch({ timerEnabled: true, timerSeconds: v as 30 | 45 | 60 })
                  }}
                >
                  <option value={0}>Off</option>
                  <option value={30}>30 seconds</option>
                  <option value={45}>45 seconds</option>
                  <option value={60}>60 seconds</option>
                </select>
              </label>
            </div>

            <div className="toggles">
              <label className="check">
                <input
                  type="checkbox"
                  checked={settings.soundEnabled}
                  onChange={(e) => patch({ soundEnabled: e.target.checked })}
                />
                Sound effects
              </label>
            </div>
          </section>
        )}
      </div>

      <div className="setup-footer">
        <div className="setup-nav-row">
          {stepIndex > 0 && (
            <button type="button" className="ghost setup-back" onClick={goBack}>
              Back
            </button>
          )}
          {step !== 'look' ? (
            <button
              type="button"
              className="primary start-btn"
              disabled={!canAdvance || spinning}
              onClick={goNext}
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              className="primary start-btn"
              disabled={!canStart || spinning}
              onClick={() => onStart(names, settings, safeFirstIndex)}
            >
              {isSolo
                ? `Start solo ${GAME_MODE_INFO[settings.gameMode].label}`
                : `Start ${GAME_MODE_INFO[settings.gameMode].label} — ${firstName} first`}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
