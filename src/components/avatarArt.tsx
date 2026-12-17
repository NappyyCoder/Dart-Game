import { builtInAvatarSrc } from '../game/avatarAssets'

/** Prefer illustrated sticker art; fall back to a tiny ink mark if missing. */
export function AvatarArt({ id }: { id: string }) {
  const src = builtInAvatarSrc(id)
  if (src) {
    return <img className="avatar-art-img" src={src} alt="" draggable={false} />
  }

  return (
    <svg viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="16" fill="#fff6e4" opacity="0.85" />
      <circle cx="32" cy="32" r="4" fill="#1b140f" />
    </svg>
  )
}
