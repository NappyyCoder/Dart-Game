import { threeDartAverage } from '../game/engine'
import type { GameMode, Player } from '../game/types'
import { PlayerAvatar, PlayerTag } from './PlayerAvatar'
import './Overlay.css'

interface OverlayProps {
  kind: 'leg' | 'match'
  playerName: string
  solo?: boolean
  players?: Player[]
  gameMode?: GameMode
  onContinue: () => void
  onRematch?: () => void
  onSetup?: () => void
  onUndo?: () => void
  tease?: string | null
  albumLine?: string | null
  primaryLabel?: string
}

export function Overlay({
  kind,
  playerName,
  solo,
  players = [],
  gameMode,
  onContinue,
  onRematch,
  onSetup,
  onUndo,
  tease,
  albumLine,
  primaryLabel,
}: OverlayProps) {
  const showRecap = kind === 'match' && players.length > 0
  const winner = players.find((player) => player.name === playerName)

  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className={`overlay-card ${kind} ${showRecap ? 'recap' : ''}`}>
        <p className="overlay-kicker">
          {kind === 'match' ? (solo ? 'Session complete' : 'Match won') : 'Leg won'}
        </p>
        {winner && (
          <div className="overlay-winner">
            <PlayerAvatar look={winner} name={winner.name} size={72} />
            {winner.tag && <PlayerTag tag={winner.tag} accent={winner.accent} />}
          </div>
        )}
        <h2>{playerName}</h2>
        <p className="overlay-copy">
          {tease ??
            (kind === 'match'
              ? solo
                ? 'Clean finish. Here’s how the session went.'
                : 'Best of the board. Here’s the night’s card.'
              : 'Scores reset. First thrower rotates for the next leg.')}
        </p>
        {albumLine && <p className="overlay-album">{albumLine}</p>}

        {showRecap && (
          <ul className="recap-list">
            {players.map((p) => {
              const avg = threeDartAverage(p)
              return (
                <li key={p.id} className={p.name === playerName ? 'winner' : ''}>
                  <div className="recap-name">
                    <PlayerAvatar look={p} name={p.name} size={32} />
                    <strong>{p.name}</strong>
                    <PlayerTag tag={p.tag} accent={p.accent} />
                    {p.name === playerName && <span className="recap-badge">Winner</span>}
                  </div>
                  <div className="recap-stats">
                    {(gameMode === 'x01' || gameMode === 'pub-night' || gameMode === 'shanghai') && (
                      <span>Avg {avg.toFixed(1)}</span>
                    )}
                    {(gameMode === 'x01' || gameMode === 'pub-night') && (
                      <span>
                        Best out {p.stats.highestCheckout > 0 ? p.stats.highestCheckout : '—'}
                      </span>
                    )}
                    {gameMode === 'x01' && <span>Legs {p.legsWon}</span>}
                    {gameMode === 'pub-night' && (
                      <>
                        <span>{p.drinksTaken} drinks</span>
                        <span>Gave {p.drinksGiven}</span>
                      </>
                    )}
                    {gameMode === 'smoke-session' && (
                      <>
                        <span>{p.score} puffs</span>
                        <span>Passed {p.puffsGiven}</span>
                      </>
                    )}
                    {gameMode === 'cricket' && <span>{p.score} pts</span>}
                    {gameMode === 'around-the-clock' && (
                      <span>
                        {p.atcTarget > 25 ? 'Finished' : `At ${p.atcTarget === 25 ? 'Bull' : p.atcTarget}`}
                      </span>
                    )}
                    <span>
                      {p.stats.busts} bust{p.stats.busts === 1 ? '' : 's'}
                    </span>
                    {p.bestVisit > 0 && <span>Best visit {p.bestVisit}</span>}
                    {p.heat > 0 && <span>Heat {p.heat}</span>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <div className="overlay-actions">
          {onUndo && (
            <button type="button" className="secondary" onClick={onUndo}>
              Undo last dart
            </button>
          )}
          {kind === 'leg' ? (
            <button type="button" className="primary" onClick={onContinue}>
              {primaryLabel ?? 'Next leg'}
            </button>
          ) : (
            <>
              <button type="button" className="primary" onClick={onRematch}>
                {primaryLabel ?? (solo ? 'Practice again' : 'Rematch')}
              </button>
              <button type="button" className="secondary" onClick={onSetup}>
                New setup
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
