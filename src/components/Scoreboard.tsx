import { threeDartAverage } from '../game/engine'
import { CRICKET_TARGETS, type GameMode, type Player } from '../game/types'
import './Scoreboard.css'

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
}: ScoreboardProps) {
  const showLegs = gameMode === 'x01'

  return (
    <div className="scoreboard">
      <div className="scoreboard-meta">
        {gameMode === 'x01' && (
          <>
            <span>First to {legsToWin}</span>
            <span>Best of {matchLength}</span>
          </>
        )}
        {gameMode === 'around-the-clock' && <span>Race around the board</span>}
        {gameMode === 'cricket' && <span>Close & score</span>}
        {gameMode === 'shanghai' && <span>Round {shanghaiRound} / 7</span>}
        {gameMode === 'pub-night' && (
          <>
            <span>Round {pubRound}</span>
            <span>First to checkout wins</span>
          </>
        )}
        {gameMode === 'smoke-session' && (
          <>
            <span>Round {smokeRound} / {smokeRounds}</span>
            <span>Fewest puffs wins</span>
          </>
        )}
      </div>
      <ul className="player-scores">
        {players.map((p, i) => {
          const active = i === currentPlayerIndex
          const avg = threeDartAverage(p)
          const partyClass =
            gameMode === 'pub-night' ? 'pub' : gameMode === 'smoke-session' ? 'smoke' : ''
          return (
            <li key={p.id} className={`player-score ${active ? 'active' : ''} ${partyClass}`}>
              <div className="ps-top">
                <div className="ps-name">
                  {p.name}
                  {doubleIn && gameMode === 'x01' && !p.hasOpened && (
                    <span className="chip">IN</span>
                  )}
                </div>
                {showLegs && (
                  <div className="ps-legs" aria-label={`${p.legsWon} legs`}>
                    {Array.from({ length: legsToWin }).map((_, li) => (
                      <span key={li} className={`leg-dot ${li < p.legsWon ? 'won' : ''}`} />
                    ))}
                  </div>
                )}
              </div>
              <div className="ps-score">
                {scoreLabel(gameMode, p)}
                {gameMode === 'pub-night' && (
                  <span className="drink-unit">{p.drinksTaken} drinks</span>
                )}
                {gameMode === 'smoke-session' && <span className="smoke-unit">puffs</span>}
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
            </li>
          )
        })}
      </ul>
    </div>
  )
}
