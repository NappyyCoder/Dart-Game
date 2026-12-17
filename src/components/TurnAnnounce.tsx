import { useEffect } from 'react'
import { CARD_BACKGROUND_INFO, isCardBackgroundId } from '../game/cardBackgrounds'
import type { GameState, Player } from '../game/types'
import { PlayerAvatar, PlayerTag, ThrowHandChip } from './PlayerAvatar'
import './CardBgPicker.css'
import './TurnAnnounce.css'

interface TurnAnnounceProps {
  player: Player
  mode: GameState['settings']['gameMode']
  scoreLabel: string
  scoreSub?: string | null
  solo?: boolean
  onDismiss: () => void
}

function modeKicker(mode: GameState['settings']['gameMode'], solo?: boolean): string {
  if (solo) return 'Your visit'
  if (mode === 'pub-night') return 'Up at the oche'
  if (mode === 'smoke-session') return 'Your throw'
  return 'Now throwing'
}

export function TurnAnnounce({
  player,
  mode,
  scoreLabel,
  scoreSub,
  solo,
  onDismiss,
}: TurnAnnounceProps) {
  const cardBg = isCardBackgroundId(player.cardBg) ? player.cardBg : 'brass-oak'
  const cardInfo = CARD_BACKGROUND_INFO[cardBg]

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault()
        onDismiss()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDismiss])

  return (
    <button
      type="button"
      className={`turn-announce card-bg-${cardBg}`}
      style={{ ['--turn-accent' as string]: player.accent }}
      aria-label={`${player.name}'s turn. Score ${scoreLabel}. Tap to continue.`}
      onClick={onDismiss}
    >
      <span className="turn-announce-veil" aria-hidden />
      <span className="turn-announce-burst" aria-hidden />
      <span className="turn-announce-inner">
        <span className="turn-announce-kicker">{modeKicker(mode, solo)}</span>
        <PlayerAvatar look={player} name={player.name} size={112} className="turn-announce-avatar" />
        {player.chant.trim() ? (
          <span className="turn-announce-chant">“{player.chant}”</span>
        ) : (
          <span className="turn-announce-chant quiet">{cardInfo.blurb}</span>
        )}
        <span className="turn-announce-name">{player.name}</span>
        <span className="turn-announce-badges">
          <PlayerTag tag={player.tag} accent={player.accent} />
          <ThrowHandChip hand={player.hand} />
          {player.home.trim() ? <span className="turn-announce-home">{player.home}</span> : null}
        </span>
        <span className="turn-announce-score-block">
          <span className="turn-announce-score">{scoreLabel}</span>
          {scoreSub ? <span className="turn-announce-score-sub">{scoreSub}</span> : null}
        </span>
        <span className="turn-announce-hint">Tap when ready</span>
      </span>
    </button>
  )
}
