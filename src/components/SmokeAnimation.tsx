import { useEffect, useState } from 'react'
import type { SmokeEvent } from '../game/types'
import './SmokeAnimation.css'

interface SmokeAnimationProps {
  event: SmokeEvent | null
  onDone: () => void
  onUndo?: () => void
}

const SMOKE_LOCK_MS: Record<SmokeEvent['kind'], number> = {
  clear: 1500,
  puff: 4500,
  pass: 5000,
  cloud: 6500,
  hotbox: 8000,
}

const CONFIRM_LABEL: Record<SmokeEvent['kind'], string> = {
  clear: 'Continue throwing',
  puff: 'I finished my puff',
  pass: 'They finished — continue',
  cloud: 'Cloud cleared — continue',
  hotbox: 'Hotbox done — continue',
}

const WAIT_LABEL: Record<SmokeEvent['kind'], string> = {
  clear: 'Hang tight…',
  puff: 'Puffing… hold it in',
  pass: 'Waiting on that pass…',
  cloud: 'Cloud session in progress…',
  hotbox: 'Still in the hotbox…',
}

export function SmokeAnimation({ event, onDone, onUndo }: SmokeAnimationProps) {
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
    const lockMs = SMOKE_LOCK_MS[event.kind]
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

  const needsPuff = event.kind !== 'clear'

  return (
    <div
      className={`smoke-overlay kind-${event.kind} ${canContinue ? 'ready' : 'waiting'}`}
      role="dialog"
      aria-modal="true"
      aria-live="assertive"
    >
      <div className="smoke-haze" aria-hidden>
        {Array.from({ length: 18 }).map((_, i) => (
          <span key={i} className="smoke-wisp" style={{ ['--i' as string]: i }} />
        ))}
      </div>

      <div className={`smoke-card kind-${event.kind}`} onClick={(e) => e.stopPropagation()}>
        <div className="ember-stage" aria-hidden>
          {event.kind === 'cloud' || event.kind === 'hotbox' ? (
            <div className="ember-row">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className={`cig pour-${event.kind} ${canContinue ? 'ashed' : ''}`}
                  style={{ animationDelay: `${i * 0.15}s` }}
                >
                  <div className="cig-body" />
                  <div className="cig-filter" />
                  <div className="cig-ember" />
                  <div className="cig-smoke-plume" />
                </div>
              ))}
            </div>
          ) : (
            <div className={`cig pour-${event.kind} ${canContinue ? 'ashed' : ''}`}>
              <div className="cig-body" />
              <div className="cig-filter" />
              <div className="cig-ember" />
              <div className="cig-smoke-plume" />
            </div>
          )}
        </div>

        <p className="smoke-kicker">
          {event.kind === 'clear' && 'Clear air'}
          {event.kind === 'puff' && 'Take a puff'}
          {event.kind === 'pass' && 'Pass it'}
          {event.kind === 'cloud' && 'Cloud up'}
          {event.kind === 'hotbox' && 'HOTBOX'}
        </p>
        <h2 className="smoke-message">{event.message}</h2>
        {event.targetNames.length > 0 && event.kind !== 'clear' && (
          <p className="smoke-targets">
            {event.targetNames.join(' · ')}
            {event.puffs > 0 ? ` · ×${event.puffs}` : ''}
          </p>
        )}

        <div className="smoke-progress" aria-hidden>
          <div className="smoke-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <p className="smoke-wait-label">
          {canContinue ? (needsPuff ? 'Puff complete' : 'Ready') : WAIT_LABEL[event.kind]}
        </p>

        <button
          type="button"
          className={`smoke-confirm ${canContinue ? 'unlocked' : 'locked'}`}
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
