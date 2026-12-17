import { useEffect } from 'react'
import type { MilestoneEvent } from '../game/standings'
import './MilestoneBanner.css'

interface MilestoneBannerProps {
  event: MilestoneEvent | null
  onDone: () => void
}

export function MilestoneBanner({ event, onDone }: MilestoneBannerProps) {
  useEffect(() => {
    if (!event) return
    const t = window.setTimeout(onDone, 2800)
    return () => window.clearTimeout(t)
  }, [event, onDone])

  if (!event) return null

  return (
    <div className="milestone-banner" role="status" aria-live="polite" onClick={onDone}>
      <div className="milestone-banner-card" key={event.id}>
        <p className="milestone-kicker">First under</p>
        <p className="milestone-threshold">{event.threshold}</p>
        <p className="milestone-name">{event.playerName}</p>
        <p className="milestone-hint">Tap to dismiss</p>
      </div>
    </div>
  )
}
