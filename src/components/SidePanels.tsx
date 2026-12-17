import { threeDartAverage } from '../game/engine'
import type { Player, ThrowLogEntry } from '../game/types'
import { PlayerAvatar } from './PlayerAvatar'
import './SidePanels.css'

interface StatsPanelProps {
  players: Player[]
}

export function StatsPanel({ players }: StatsPanelProps) {
  return (
    <div className="side-panel">
      <h3>Match stats</h3>
      <div className="stats-list">
        {players.map((p) => (
          <div key={p.id} className="stat-card">
            <div className="stat-who">
              <PlayerAvatar look={p} name={p.name} size={28} />
              <strong>{p.name}</strong>
            </div>
            <div className="stat-grid">
              <span>Darts</span>
              <span>{p.stats.dartsThrown}</span>
              <span>3-dart avg</span>
              <span>{threeDartAverage(p).toFixed(1)}</span>
              <span>180s</span>
              <span>{p.stats.oneEighties}</span>
              <span>Busts</span>
              <span>{p.stats.busts}</span>
              <span>Best out</span>
              <span>{p.stats.highestCheckout || '—'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

interface HistoryPanelProps {
  history: ThrowLogEntry[]
  players?: Player[]
}

export function HistoryPanel({ history, players = [] }: HistoryPanelProps) {
  return (
    <div className="side-panel">
      <h3>Throw log</h3>
      {history.length === 0 ? (
        <p className="muted">No throws yet this leg.</p>
      ) : (
        <ul className="history-list">
          {history.map((entry) => {
            const player = players.find((candidate) => candidate.id === entry.playerId)
            const hot = !entry.bust && entry.total >= 100
            const maxed = !entry.bust && entry.total >= 180
            return (
            <li
              key={entry.id}
              className={`${entry.bust ? 'bust' : ''} ${maxed ? 'max-visit' : hot ? 'hot-visit' : ''}`}
            >
              <div className="hist-top">
                <span className="hist-who">
                  {player && <PlayerAvatar look={player} name={player.name} size={24} />}
                  <strong>{entry.playerName}</strong>
                </span>
                <span>{entry.bust ? 'BUST' : entry.total}</span>
              </div>
              <div className="hist-darts">
                {entry.darts.map((d) => d.label).join(' · ')} → {entry.remainingAfter}
              </div>
            </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
