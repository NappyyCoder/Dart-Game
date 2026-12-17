import type { GameMode, Player } from '../game/types'
import { buildStandings, placeLabel } from '../game/standings'
import { PlayerAvatar } from './PlayerAvatar'
import './LiveLeaderboard.css'

interface LiveLeaderboardProps {
  players: Player[]
  currentPlayerIndex: number
  gameMode: GameMode
}

function valueLabel(mode: GameMode, player: Player): string {
  if (mode === 'around-the-clock') {
    if (player.atcTarget === 25) return 'Bull'
    if (player.atcTarget > 25) return 'Done'
    return `→ ${player.atcTarget}`
  }
  return String(player.score)
}

export function LiveLeaderboard({ players, currentPlayerIndex, gameMode }: LiveLeaderboardProps) {
  const rows = buildStandings(players, gameMode)
  if (players.length < 1) return null

  return (
    <section className="live-leaderboard" aria-label="Live leaderboard">
      <header className="ll-head">
        <p className="ll-kicker">Live board</p>
        <h3>Leaderboard</h3>
      </header>
      <ol className="ll-list">
        {rows.map((row) => {
          const active = row.index === currentPlayerIndex
          const lead = row.place === 1
          return (
            <li
              key={row.player.id}
              className={`ll-row ${active ? 'active' : ''} ${lead ? 'lead' : ''}`}
            >
              <span className={`ll-place place-${row.place}`}>{placeLabel(row.place)}</span>
              <PlayerAvatar look={row.player} name={row.player.name} size={34} />
              <div className="ll-copy">
                <span className="ll-name">
                  {row.player.name}
                  {active && <em>Throwing</em>}
                </span>
                {row.player.tag.trim() ? (
                  <span className="ll-tag" style={{ color: row.player.accent }}>
                    {row.player.tag}
                  </span>
                ) : null}
              </div>
              <span className="ll-score">{valueLabel(gameMode, row.player)}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
