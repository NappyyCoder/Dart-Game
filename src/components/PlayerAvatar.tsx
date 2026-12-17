import type { PlayerLook, ThrowHand } from '../game/types'
import { AvatarArt } from './avatarArt'
import './PlayerAvatar.css'

interface PlayerAvatarProps {
  look: PlayerLook
  name?: string
  size?: number
  className?: string
}

export function PlayerAvatar({ look, name, size = 40, className = '' }: PlayerAvatarProps) {
  const label = name ? `${name} picture` : 'Player picture'
  return (
    <span
      className={`player-avatar ${className}`.trim()}
      style={{ width: size, height: size, background: look.accent }}
      role="img"
      aria-label={label}
    >
      {look.avatarImage ? (
        <img src={look.avatarImage} alt="" />
      ) : (
        <AvatarArt id={look.avatarId} />
      )}
    </span>
  )
}

export function PlayerTag({ tag, accent }: { tag: string; accent: string }) {
  if (!tag.trim()) return null
  return (
    <span className="player-tag" style={{ color: accent }}>
      {tag}
    </span>
  )
}

export function ThrowHandChip({ hand }: { hand: ThrowHand }) {
  if (hand === 'right') return null
  return <span className="hand-chip">{hand === 'left' ? 'Lefty' : 'Either hand'}</span>
}
