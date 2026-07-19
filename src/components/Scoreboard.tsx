import { useEffect, useRef, useState } from 'react'
import { threeDartAverage } from '../game/engine'
import { CRICKET_TARGETS, type GameMode, type Player } from '../game/types'
import './Scoreboard.css'

export interface ScoreCorrection {
  score?: number
  atcTarget?: number
  drinksTaken?: number
  drinksGiven?: number
  puffsGiven?: number
  legsWon?: number
}

interface ScoreboardProps {
  players: Player[]
  currentPlayerIndex: number
  legsToWin: number
  matchLength: number
  doubleIn: boolean
  gameMode: GameMode
  shanghaiRound?: number
  pubRound?: number
  drinkRounds?: number
  smokeRound?: number
  smokeRounds?: number
  editable?: boolean
  onCorrectScore?: (playerIndex: number, fields: ScoreCorrection) => void
}

function scoreLabel(mode: GameMode, player: Player): string {
  if (mode === 'around-the-clock') {
    const t = player.atcTarget
    if (t === 25) return 'Bull'
    if (t > 25) return 'Done'
    return `→ ${t}`
  }
  return String(player.score)
}

function editValue(mode: GameMode, player: Player): number {
  if (mode === 'around-the-clock') return player.atcTarget
  return player.score
}

type EditField = 'score' | 'drinks' | 'legs'

export function Scoreboard({
  players,
  currentPlayerIndex,
  legsToWin,
  matchLength,
  doubleIn,
  gameMode,
  shanghaiRound = 1,
  pubRound = 1,
  smokeRound = 1,
  smokeRounds = 5,
  editable = false,
  onCorrectScore,
}: ScoreboardProps) {
  const showLegs = gameMode === 'x01'
  const solo = players.length === 1
  const [editing, setEditing] = useState<{ index: number; field: EditField } | null>(null)
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])

  const beginEdit = (index: number, field: EditField, player: Player) => {
    if (!editable || !onCorrectScore) return
    const value =
      field === 'drinks'
        ? player.drinksTaken
        : field === 'legs'
          ? player.legsWon
          : editValue(gameMode, player)
    setEditing({ index, field })
    setDraft(String(value))
  }

  const cancelEdit = () => {
    setEditing(null)
    setDraft('')
  }

  const commitEdit = () => {
    if (!editing || !onCorrectScore) return
    const n = Number(draft)
    if (!Number.isFinite(n)) {
      cancelEdit()
      return
    }
    const player = players[editing.index]
    if (!player) {
      cancelEdit()
      return
    }

    if (editing.field === 'drinks') {
      onCorrectScore(editing.index, { drinksTaken: n })
    } else if (editing.field === 'legs') {
      onCorrectScore(editing.index, { legsWon: n })
    } else if (gameMode === 'around-the-clock') {
      onCorrectScore(editing.index, { atcTarget: n })
    } else {
      onCorrectScore(editing.index, { score: n })
    }
    cancelEdit()
  }

  return (
    <div className={`scoreboard ${solo ? 'solo' : ''}`}>
      <div className="scoreboard-meta">
        {solo && <span>Solo practice</span>}
        {gameMode === 'x01' && (
          <>
            <span>First to {legsToWin}</span>
            <span>Best of {matchLength}</span>
          </>
        )}
        {gameMode === 'around-the-clock' && (
          <span>{solo ? 'Race the clock' : 'Race around the board'}</span>
        )}
        {gameMode === 'cricket' && <span>Close & score</span>}
        {gameMode === 'shanghai' && <span>Round {shanghaiRound} / 7</span>}
        {gameMode === 'pub-night' && (
          <>
            <span>Round {pubRound}</span>
            <span>{solo ? 'Checkout to finish' : 'First to checkout wins'}</span>
          </>
        )}
        {gameMode === 'smoke-session' && (
          <>
            <span>
              Round {smokeRound} / {smokeRounds}
            </span>
            <span>{solo ? 'Track your puffs' : 'Fewest puffs wins'}</span>
          </>
        )}
        {editable && <span className="scoreboard-edit-hint">Tap score to fix</span>}
      </div>
      <ul className="player-scores">
        {players.map((p, i) => {
          const active = i === currentPlayerIndex
          const avg = threeDartAverage(p)
          const partyClass =
            gameMode === 'pub-night' ? 'pub' : gameMode === 'smoke-session' ? 'smoke' : ''
          const editingScore = editing?.index === i && editing.field === 'score'
          const editingDrinks = editing?.index === i && editing.field === 'drinks'
          const editingLegs = editing?.index === i && editing.field === 'legs'

          return (
            <li
              key={p.id}
              className={`player-score ${active || solo ? 'active' : 'compact'} ${solo ? 'solo-hero' : ''} ${partyClass}`}
            >
              <div className="ps-top">
                <div className="ps-name">
                  {p.name}
                  {solo && <span className="chip">SOLO</span>}
                  {doubleIn && gameMode === 'x01' && !p.hasOpened && (
                    <span className="chip">IN</span>
                  )}
                  {active && !solo && <span className="chip throw">THROW</span>}
                </div>
                {showLegs && (
                  <div className="ps-legs">
                    {editingLegs ? (
                      <input
                        ref={inputRef}
                        className="ps-edit-input ps-edit-legs"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={legsToWin}
                        value={draft}
                        aria-label={`${p.name} legs won`}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={commitEdit}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit()
                          if (e.key === 'Escape') cancelEdit()
                        }}
                      />
                    ) : editable ? (
                      <button
                        type="button"
                        className="ps-legs-btn editable"
                        aria-label={`${p.legsWon} legs — tap to edit`}
                        onClick={() => beginEdit(i, 'legs', p)}
                      >
                        {Array.from({ length: legsToWin }).map((_, li) => (
                          <span key={li} className={`leg-dot ${li < p.legsWon ? 'won' : ''}`} />
                        ))}
                      </button>
                    ) : (
                      <div className="ps-legs-btn" aria-label={`${p.legsWon} legs`}>
                        {Array.from({ length: legsToWin }).map((_, li) => (
                          <span key={li} className={`leg-dot ${li < p.legsWon ? 'won' : ''}`} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="ps-score">
                {editingScore ? (
                  <input
                    ref={inputRef}
                    className="ps-edit-input"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={draft}
                    aria-label={`Edit ${p.name} score`}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitEdit()
                      if (e.key === 'Escape') cancelEdit()
                    }}
                  />
                ) : editable ? (
                  <button
                    type="button"
                    className="ps-score-btn editable"
                    title="Tap to edit score"
                    onClick={() => beginEdit(i, 'score', p)}
                  >
                    {scoreLabel(gameMode, p)}
                  </button>
                ) : (
                  <span>{scoreLabel(gameMode, p)}</span>
                )}
                {gameMode === 'pub-night' &&
                  (editingDrinks ? (
                    <input
                      ref={inputRef}
                      className="ps-edit-input ps-edit-drinks"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={draft}
                      aria-label={`Edit ${p.name} drinks`}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={commitEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEdit()
                        if (e.key === 'Escape') cancelEdit()
                      }}
                    />
                  ) : editable ? (
                    <button
                      type="button"
                      className="drink-unit editable"
                      title="Tap to edit drinks"
                      onClick={() => beginEdit(i, 'drinks', p)}
                    >
                      {p.drinksTaken} drinks
                    </button>
                  ) : (
                    <span className="drink-unit">{p.drinksTaken} drinks</span>
                  ))}
                {gameMode === 'smoke-session' && (
                  <span className="smoke-unit">{p.score} puffs</span>
                )}
              </div>
              {gameMode === 'cricket' && (
                <div className="cricket-marks">
                  {CRICKET_TARGETS.map((t) => {
                    const marks = p.cricketMarks[t] ?? 0
                    return (
                      <span key={t} className={`cm ${marks >= 3 ? 'closed' : ''}`}>
                        <em>{t === 25 ? 'B' : t}</em>
                        <b>{'●'.repeat(Math.min(3, marks)) || '·'}</b>
                      </span>
                    )
                  })}
                </div>
              )}
              {(active || solo) && (
                <div className="ps-foot">
                  <span>
                    Turn:{' '}
                    {p.currentTurnDarts.length
                      ? p.currentTurnDarts.map((d) => d.label).join(' · ')
                      : '—'}
                  </span>
                  {gameMode !== 'around-the-clock' && gameMode !== 'smoke-session' && (
                    <span>Last {p.lastTurnTotal}</span>
                  )}
                  {gameMode === 'x01' && <span>Avg {avg.toFixed(1)}</span>}
                  {gameMode === 'shanghai' && <span>Pts {p.score}</span>}
                  {gameMode === 'pub-night' && <span>Given {p.drinksGiven}</span>}
                  {gameMode === 'smoke-session' && <span>Passed {p.puffsGiven}</span>}
                </div>
              )}
              {!active && !solo && gameMode === 'pub-night' && (
                <div className="ps-foot compact-foot">
                  <span>Given {p.drinksGiven}</span>
                </div>
              )}
              {!active && !solo && gameMode === 'smoke-session' && (
                <div className="ps-foot compact-foot">
                  <span>Passed {p.puffsGiven}</span>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
