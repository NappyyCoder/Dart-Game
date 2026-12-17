import { useEffect, useMemo, useRef, useState } from 'react'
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
import { defaultLook, normalizeLook } from '../game/profile'
import { clearRoster, loadRoster, saveRoster, type RosterPlayer } from '../game/roster'
import { PlayerAvatar, PlayerTag } from './PlayerAvatar'
import { PlayerSetupCard } from './PlayerSetupCard'
import './SetupScreen.css'

interface SetupScreenProps {
  initialSettings: GameSettings
  onStart: (players: RosterPlayer[], settings: GameSettings, firstPlayerIndex: number) => void
}

function freshPlayers(count: number): RosterPlayer[] {
  return Array.from({ length: count }, (_, index) => ({
    name: `Player ${index + 1}`,
    ...defaultLook(index),
  }))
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
  const [rosterSaved, setRosterSaved] = useState(() => loadRoster().length > 0)
  const skipRosterSave = useRef(true)
  const [step, setStep] = useState<SetupStep>('mode')
  const [partyMode, setPartyMode] = useState<'solo' | 'multi'>(() =>
    loadRoster().length === 1 ? 'solo' : 'multi',
  )
  const [players, setPlayers] = useState<RosterPlayer[]>(() => {
    const saved = loadRoster()
    return saved.length > 0 ? saved : freshPlayers(2)
  })
  const [editingIndex, setEditingIndex] = useState<number | null>(0)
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
      players
        .map((player, index) => ({ ...player, name: player.name.trim(), index }))
        .filter((player) => player.name.length > 0),
    [players],
  )

  useEffect(() => {
    if (skipRosterSave.current) {
      skipRosterSave.current = false
      return
    }
    saveRoster(players)
    setRosterSaved(players.some((player) => player.name.trim().length > 0))
  }, [players])

  const setSolo = () => {
    setPartyMode('solo')
    setPlayers((list) => {
      const first = list[0]
      return [
        {
          name: first?.name.trim() || 'Player 1',
          ...normalizeLook(first, 0),
        },
      ]
    })
    setFirstIndex(0)
    setEditingIndex(0)
    setSpinLabel(null)
  }

  const setMulti = () => {
    setPartyMode('multi')
    setPlayers((list) => {
      if (list.length >= 2) return list
      const first = list[0]
      return [
        {
          name: first?.name.trim() || 'Player 1',
          ...normalizeLook(first, 0),
        },
        { name: 'Player 2', ...defaultLook(1) },
      ]
    })
  }

  const addPlayer = () => {
    if (players.length >= 8) return
    setPartyMode('multi')
    setPlayers((list) => [
      ...list,
      { name: `Player ${list.length + 1}`, ...defaultLook(list.length) },
    ])
    setEditingIndex(players.length)
  }

  const removePlayer = (index: number) => {
    const minPlayers = partyMode === 'solo' ? 1 : 2
    if (players.length <= minPlayers) return
    setPlayers((list) => list.filter((_, i) => i !== index))
    setEditingIndex((current) => {
      if (current === null) return null
      if (current === index) return Math.max(0, index - 1)
      if (current > index) return current - 1
      return current
    })
    setFirstIndex((prev) => {
      if (index === prev) return 0
      if (index < prev) return Math.max(0, prev - 1)
      return Math.min(prev, players.length - 2)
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
  const firstPlayer = players[safeFirstIndex] ?? namedPlayers[0]
  const firstName = firstPlayer?.name.trim() || namedPlayers[0]?.name || '—'
  const isX01 = settings.gameMode === 'x01'
  const isCardTable = settings.gameMode === 'card-table'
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
        ? { gameMode: mode, boardTheme: 'pub', houseCards: false }
        : mode === 'smoke-session'
          ? { gameMode: mode, boardTheme: 'smoke', houseCards: false }
          : mode === 'card-table'
            ? { gameMode: mode, houseCards: true }
            : { gameMode: mode, houseCards: false },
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
            <p className="panel-note">Pick how you want to play. You’ll set the fine print on the Rules step.</p>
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
            <p className="mode-summary" role="status">
              You’re playing <strong>{GAME_MODE_INFO[settings.gameMode].label}</strong>
              <span> · {GAME_MODE_INFO[settings.gameMode].summary}</span>
            </p>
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
              <p className="panel-note">
                Pick a picture, walk-up line, home board, and turn-card background. It stays saved for the next match.
              </p>
              <div className="player-list">
                {players.map((player, i) => (
                  <PlayerSetupCard
                    key={i}
                    index={i}
                    player={player}
                    isFirst={i === safeFirstIndex}
                    isSolo={isSolo}
                    canRemove={players.length > (partyMode === 'solo' ? 1 : 2)}
                    open={editingIndex === i}
                    onToggle={() =>
                      setEditingIndex((current) => {
                        // Always open the tapped player; tap again to collapse.
                        if (current === i) return null
                        return i
                      })
                    }
                    onChange={(patch) =>
                      setPlayers((list) =>
                        list.map((entry, idx) => (idx === i ? { ...entry, ...patch } : entry)),
                      )
                    }
                    onFirst={() => setFirstIndex(i)}
                    onRemove={() => removePlayer(i)}
                  />
                ))}
              </div>
              {!isSolo && (
                <button
                  type="button"
                  className="secondary"
                  onClick={addPlayer}
                  disabled={players.length >= 8}
                >
                  Add player ({players.length}/8)
                </button>
              )}
              {rosterSaved && (
                <button
                  type="button"
                  className="ghost roster-clear"
                  onClick={() => {
                    clearRoster()
                    skipRosterSave.current = true
                    setRosterSaved(false)
                    setPlayers(freshPlayers(partyMode === 'solo' ? 1 : 2))
                    setFirstIndex(0)
                    setEditingIndex(0)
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
                  {firstPlayer && !spinning && (
                    <PlayerAvatar look={firstPlayer} name={firstName} size={64} />
                  )}
                  <div className="first-copy">
                    <span className="first-kicker">{spinning ? 'Picking…' : 'First thrower'}</span>
                    <strong>{spinning && spinLabel ? spinLabel : firstName}</strong>
                    {firstPlayer?.tag && !spinning && (
                      <PlayerTag tag={firstPlayer.tag} accent={firstPlayer.accent} />
                    )}
                  </div>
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
            <p className="how-to-win" role="note">
              <strong>How to win:</strong> {GAME_MODE_INFO[settings.gameMode].howToWin}
            </p>
            <div className="option-grid">
              {(isX01 || isCardTable) && (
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
              {isCardTable && (
                <div className="pub-rules-box">
                  <strong>Card Table rules</strong>
                  <ul>
                    <li>Classic X01 countdown — first to checkout wins the leg.</li>
                    <li>Everyone starts with 1 card.</li>
                    <li>Draw 1 card at the start of your turn (max hand size 3).</li>
                    <li>Play as many cards as you hold before you finish the visit.</li>
                    <li>Arm cards wait for a dart. Instant cards resolve right away.</li>
                  </ul>
                </div>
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
            </div>

            {isX01 && (
              <div className="pub-rules-box">
                <strong>Match basics</strong>
                <ul>
                  <li>Start at {settings.startingScore} and subtract each dart</li>
                  <li>
                    {settings.finishRule === 'double-out'
                      ? 'Finish on a double (or bullseye)'
                      : 'Any dart can finish at exactly zero'}
                  </li>
                  <li>Going past zero (or leaving 1 on double-out) is a bust — turn score restores</li>
                  <li>Best of {settings.matchLength} — first to {Math.ceil(settings.matchLength / 2)} leg(s)</li>
                </ul>
              </div>
            )}

            {isAtc && (
              <div className="pub-rules-box">
                <strong>Clock basics</strong>
                <ul>
                  <li>Hit 1, then 2, then 3… in order</li>
                  <li>{settings.atcDoublesOnly ? 'Only doubles count' : 'Any single, double, or triple of the number counts'}</li>
                  <li>
                    {settings.atcIncludeBull
                      ? 'After 20, finish on bull'
                      : 'Finish on 20 — bull is not required'}
                  </li>
                  <li>First player to complete the sequence wins</li>
                </ul>
              </div>
            )}

            {settings.gameMode === 'cricket' && (
              <div className="pub-rules-box">
                <strong>Cricket basics</strong>
                <ul>
                  <li>Targets are 15–20 and bull</li>
                  <li>3 marks close a number (single=1, double=2, triple=3)</li>
                  <li>After it’s closed for you, extra hits score if opponents haven’t closed it</li>
                  <li>Close everything and lead on points to win</li>
                </ul>
              </div>
            )}

            {settings.gameMode === 'shanghai' && (
              <div className="pub-rules-box">
                <strong>Shanghai basics</strong>
                <ul>
                  <li>7 rounds — round 1 is number 1, round 2 is number 2, and so on</li>
                  <li>Only hits on that round’s number score</li>
                  <li>Single + double + triple of the round number = Shanghai (instant win)</li>
                  <li>Otherwise highest total after round 7 wins</li>
                </ul>
              </div>
            )}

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
              {(isX01 || isCardTable) && (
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
            {isCardTable && (
              <p className="rules-lede">
                Card Table is its own mode. Pick it on the Mode step — draw one each turn, hold three, play any of them.
              </p>
            )}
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
              onClick={() => {
                const lineup = namedPlayers.map((player) => ({
                  name: player.name,
                  ...normalizeLook(player, player.index),
                }))
                const first = namedPlayers.findIndex((player) => player.index === safeFirstIndex)
                onStart(lineup, settings, first < 0 ? 0 : first)
              }}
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
