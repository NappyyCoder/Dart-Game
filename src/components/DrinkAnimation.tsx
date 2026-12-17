import { useEffect, useState } from 'react'
import type { DrinkEvent } from '../game/types'
import './DrinkAnimation.css'

interface DrinkAnimationProps {
  event: DrinkEvent | null
  onDone: () => void
  onUndo?: () => void
}

/** Minimum time (ms) before "I finished my drink" unlocks */
const DRINK_LOCK_MS: Record<DrinkEvent['kind'], number> = {
  safe: 1500,
  sip: 4500,
  give: 5000,
  party: 6500,
  chug: 8000,
}

const CONFIRM_LABEL: Record<DrinkEvent['kind'], string> = {
  safe: 'Continue throwing',
  sip: 'I finished my drink',
  give: 'They finished — continue',
  party: 'Everyone finished — continue',
  chug: 'Chug done — continue',
}

const WAIT_LABEL: Record<DrinkEvent['kind'], string> = {
  safe: 'Hang tight…',
  sip: 'Drinking… finish your sip',
  give: 'Waiting on that drink…',
  party: 'Cheers in progress…',
  chug: 'Still chugging…',
}

export function DrinkAnimation({ event, onDone, onUndo }: DrinkAnimationProps) {
  const [canContinue, setCanContinue] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (!event) {
      setCanContinue(false)
      setProgress(0)
      return
    }

    setCanContinue(false)
    setProgress(0)
    const lockMs = DRINK_LOCK_MS[event.kind]
    const started = performance.now()

    let frame = 0
    const tick = (now: number) => {
      const elapsed = now - started
      const pct = Math.min(100, (elapsed / lockMs) * 100)
      setProgress(pct)
      if (elapsed >= lockMs) {
        setCanContinue(true)
        setProgress(100)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => cancelAnimationFrame(frame)
  }, [event])

  if (!event) return null

  const needsDrink = event.kind !== 'safe'

  return (
    <div
      className={`drink-overlay kind-${event.kind} ${canContinue ? 'ready' : 'waiting'}`}
      role="dialog"
      aria-modal="true"
      aria-live="assertive"
    >
      <div className="drink-bubbles" aria-hidden>
        {Array.from({ length: 16 }).map((_, i) => (
          <span key={i} className="bubble" style={{ ['--i' as string]: i }} />
        ))}
      </div>

      <div
        className={`drink-card kind-${event.kind}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="glass-stage" aria-hidden>
          {event.kind === 'party' ? (
            <div className="glass-row">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={`pint pour-${event.kind} ${canContinue ? 'drained' : ''}`}
                  style={{ animationDelay: `${i * 0.18}s` }}
                >
                  <div className="pint-foam" />
                  <div className="pint-beer" />
                  <div className="pint-glass" />
                </div>
              ))}
            </div>
          ) : (
            <div className={`pint pour-${event.kind} ${canContinue ? 'drained' : ''}`}>
              <div className="pint-foam" />
              <div className="pint-beer" />
              <div className="pint-glass" />
              {event.kind === 'chug' && <div className="chug-splash" />}
            </div>
          )}
        </div>

        <p className="drink-kicker">
          {event.kind === 'safe' && 'Safe'}
          {event.kind === 'sip' && 'Take a sip'}
          {event.kind === 'give' && 'Pass it on'}
          {event.kind === 'party' && 'Cheers!'}
          {event.kind === 'chug' && 'CHUG!'}
        </p>
        <h2 className="drink-message">{event.message}</h2>
        {event.targetNames.length > 0 && event.kind !== 'safe' && (
          <p className="drink-targets">
            {event.targetNames.join(' · ')}
            {event.drinks > 0 ? ` · ×${event.drinks}` : ''}
          </p>
        )}

        <div className="drink-progress" aria-hidden>
          <div className="drink-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="drink-wait-label">
          {canContinue
            ? needsDrink
              ? 'Drink complete'
              : 'Ready'
            : WAIT_LABEL[event.kind]}
        </p>

        <button
          type="button"
          className={`drink-confirm ${canContinue ? 'unlocked' : 'locked'}`}
          disabled={!canContinue}
          onClick={onDone}
        >
          {canContinue ? CONFIRM_LABEL[event.kind] : WAIT_LABEL[event.kind]}
        </button>
        {onUndo && (
          <button type="button" className="party-undo" onClick={onUndo}>
            Undo that dart
          </button>
        )}
      </div>
    </div>
  )
}
