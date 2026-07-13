import { useState } from 'react'
import type { Multiplier } from '../game/types'
import './NumberPad.css'

interface NumberPadProps {
  onHit: (segment: number, multiplier: Multiplier) => void
  onMiss: () => void
  disabled?: boolean
}

export function NumberPad({ onHit, onMiss, disabled }: NumberPadProps) {
  const [multiplier, setMultiplier] = useState<Multiplier>(1)

  const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]

  return (
    <div className={`number-pad ${disabled ? 'is-disabled' : ''}`}>
      <div className="pad-multipliers" role="group" aria-label="Multiplier">
        {([1, 2, 3] as Multiplier[]).map((m) => (
          <button
            key={m}
            type="button"
            className={`pad-mult ${multiplier === m ? 'active' : ''}`}
            onClick={() => setMultiplier(m)}
            disabled={disabled}
          >
            {m === 1 ? 'Single' : m === 2 ? 'Double' : 'Triple'}
          </button>
        ))}
      </div>
      <div className="pad-grid">
        {nums.map((n) => (
          <button
            key={n}
            type="button"
            className="pad-num"
            disabled={disabled || (multiplier === 3 && n > 20)}
            onClick={() => onHit(n, multiplier)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="pad-specials">
        <button type="button" disabled={disabled} onClick={() => onHit(25, 1)}>
          25
        </button>
        <button type="button" disabled={disabled} onClick={() => onHit(25, 2)}>
          Bull
        </button>
        <button type="button" className="miss" disabled={disabled} onClick={onMiss}>
          Miss
        </button>
      </div>
    </div>
  )
}
