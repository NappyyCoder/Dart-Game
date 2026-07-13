import './Overlay.css'

interface OverlayProps {
  kind: 'leg' | 'match'
  playerName: string
  onContinue: () => void
  onRematch?: () => void
  onSetup?: () => void
}

export function Overlay({ kind, playerName, onContinue, onRematch, onSetup }: OverlayProps) {
  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className={`overlay-card ${kind}`}>
        <p className="overlay-kicker">{kind === 'match' ? 'Match won' : 'Leg won'}</p>
        <h2>{playerName}</h2>
        <p className="overlay-copy">
          {kind === 'match'
            ? 'Best of the board. Ready for another?'
            : 'Scores reset. First thrower rotates for the next leg.'}
        </p>
        <div className="overlay-actions">
          {kind === 'leg' ? (
            <button type="button" className="primary" onClick={onContinue}>
              Next leg
            </button>
          ) : (
            <>
              <button type="button" className="primary" onClick={onRematch}>
                Rematch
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
