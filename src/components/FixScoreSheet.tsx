import { useEffect, useState } from 'react'
import type { GameMode, Player } from '../game/types'
import type { ScoreCorrection } from './Scoreboard'
import './FixScoreSheet.css'

interface FixScoreSheetProps {
  player: Player
  mode: GameMode
  startingScore: number
  canUndo: boolean
  onUndo: () => void
  onCorrect: (fields: ScoreCorrection) => void
  onClose: () => void
}

function bounds(mode: GameMode, startingScore: number) {
  if (mode === 'around-the-clock') return { min: 1, max: 26 }
  if (mode === 'x01' || mode === 'pub-night' || mode === 'card-table')
    return { min: 0, max: startingScore }
  if (mode === 'smoke-session') return { min: 0, max: 999 }
  return { min: 0, max: 9999 }
}

function currentValue(mode: GameMode, player: Player) {
  return mode === 'around-the-clock' ? player.atcTarget : player.score
}

function valueLabel(mode: GameMode) {
  if (mode === 'around-the-clock') return 'Next number'
  if (mode === 'smoke-session') return 'Puffs'
  if (mode === 'cricket' || mode === 'shanghai') return 'Points'
  return 'Score'
}

export function FixScoreSheet({
  player,
  mode,
  startingScore,
  canUndo,
  onUndo,
  onCorrect,
  onClose,
}: FixScoreSheetProps) {
  const { min, max } = bounds(mode, startingScore)
  const value = currentValue(mode, player)
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const apply = (next: number) => {
    const clamped = Math.max(min, Math.min(max, Math.round(next)))
    if (clamped === value) return
    if (mode === 'around-the-clock') onCorrect({ atcTarget: clamped })
    else onCorrect({ score: clamped })
  }

  const saveDraft = () => {
    const n = Number(draft)
    if (!Number.isFinite(n)) return
    apply(n)
  }

  const visit = player.currentTurnDarts.map((dart) => dart.label).join(' · ')

  return (
    <div className="fix-sheet-backdrop" onClick={onClose}>
      <div
        className="fix-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fix-score-title"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="fix-kicker" id="fix-score-title">
          Fix {player.name}
        </p>
        <p className="fix-value-label">{valueLabel(mode)}</p>
        <p className="fix-value">{mode === 'around-the-clock' && value === 25 ? 'Bull' : value}</p>
        <p className="fix-visit">{visit ? `This visit: ${visit}` : 'No darts left in this visit'}</p>

        <button type="button" className="fix-undo" onClick={onUndo} disabled={!canUndo}>
          Undo last dart
        </button>

        <div className="fix-steps" aria-label="Adjust score">
          {[-10, -1, 1, 10].map((step) => (
            <button key={step} type="button" onClick={() => apply(value + step)}>
              {step > 0 ? `+${step}` : step}
            </button>
          ))}
        </div>

        <form
          className="fix-save-row"
          onSubmit={(event) => {
            event.preventDefault()
            saveDraft()
          }}
        >
          <input
            inputMode="numeric"
            aria-label={`${valueLabel(mode)} for ${player.name}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="submit">Save</button>
        </form>
        <button type="button" className="fix-close" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  )
}
