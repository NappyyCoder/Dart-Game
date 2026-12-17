import type { AvatarId } from './profile'
import { AVATAR_IDS } from './profile'

const AVATAR_SET = new Set<string>(AVATAR_IDS)

/** Illustrated sticker/mascot art shipped in /public/avatars. */
export function builtInAvatarSrc(id: string): string | null {
  if (!AVATAR_SET.has(id)) return null
  return `/avatars/${id}.jpg`
}

export function isBuiltInAvatarId(id: string): id is AvatarId {
  return AVATAR_SET.has(id)
}
