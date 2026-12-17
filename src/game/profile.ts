import type { PlayerLook, ThrowHand } from './types'
import { CARD_BACKGROUNDS, defaultCardBackground, isCardBackgroundId } from './cardBackgrounds'

export const FUNNY_AVATAR_IDS = [
  'chicken',
  'cowboy',
  'pirate',
  'ninja',
  'shark',
  'alien',
  'wizard',
  'clown',
  'coolcat',
  'penguin',
  'potato',
  'robot',
  'unicorn',
  'hotdog',
  'gnome',
  'banana',
] as const

export const CLASSIC_AVATAR_IDS = [
  'bullseye',
  'dart',
  'crown',
  'flame',
  'bolt',
  'trophy',
  'star',
  'skull',
  'mug',
  'moon',
  'diamond',
  'wings',
] as const

export const AVATAR_IDS = [...FUNNY_AVATAR_IDS, ...CLASSIC_AVATAR_IDS] as const

export type AvatarId = (typeof AVATAR_IDS)[number]

export const AVATAR_LABELS: Record<AvatarId, string> = {
  chicken: 'Rubber chicken',
  cowboy: 'Cowboy',
  pirate: 'Pirate',
  ninja: 'Ninja',
  shark: 'Shark',
  alien: 'Alien',
  wizard: 'Wizard',
  clown: 'Clown',
  coolcat: 'Cool cat',
  penguin: 'Penguin',
  potato: 'Potato',
  robot: 'Robot',
  unicorn: 'Unicorn',
  hotdog: 'Hot dog',
  gnome: 'Gnome',
  banana: 'Banana',
  bullseye: 'Bullseye',
  dart: 'Dart',
  crown: 'Crown',
  flame: 'Flame',
  bolt: 'Bolt',
  trophy: 'Trophy',
  star: 'Star',
  skull: 'Skull',
  mug: 'Pint',
  moon: 'Moon',
  diamond: 'Diamond',
  wings: 'Wings',
}

export const CHANT_PRESETS = [
  'No pressure',
  'Watch this',
  'I meant that',
  'Hold my pint',
  'Bull or bust',
  'Math later',
  'Sorry, board',
  'One more',
] as const

export const HOME_PRESETS = ['The corner pub', "Mom's garage", 'League night', 'The basement'] as const

export const HAND_OPTIONS: { id: ThrowHand; label: string }[] = [
  { id: 'right', label: 'Righty' },
  { id: 'left', label: 'Lefty' },
  { id: 'either', label: 'Either hand' },
]

export const TAG_PRESETS = [
  'ACE',
  'BULL',
  'CLOSER',
  'HOT HAND',
  'CAPTAIN',
  'ROOKIE',
  'LEGEND',
  'SNIPER',
  'WILDCARD',
  'TON',
  'OCHE',
  'STEADY',
] as const

export const ACCENTS = [
  '#e2a93b',
  '#ff6b35',
  '#5bc0be',
  '#ff2bd6',
  '#4cc9f0',
  '#7ad37a',
  '#f0a500',
  '#c77dff',
] as const

const AVATAR_SET = new Set<string>(AVATAR_IDS)
const ACCENT_SET = new Set<string>(ACCENTS)

export function defaultLook(index: number): PlayerLook {
  const n = ((index % FUNNY_AVATAR_IDS.length) + FUNNY_AVATAR_IDS.length) % FUNNY_AVATAR_IDS.length
  return {
    tag: TAG_PRESETS[n % TAG_PRESETS.length],
    avatarId: FUNNY_AVATAR_IDS[n],
    avatarImage: null,
    accent: ACCENTS[n % ACCENTS.length],
    chant: '',
    hand: 'right',
    home: '',
    cardBg: defaultCardBackground(index),
  }
}

export function randomLook(): PlayerLook {
  return {
    tag: TAG_PRESETS[Math.floor(Math.random() * TAG_PRESETS.length)],
    avatarId: FUNNY_AVATAR_IDS[Math.floor(Math.random() * FUNNY_AVATAR_IDS.length)],
    avatarImage: null,
    accent: ACCENTS[Math.floor(Math.random() * ACCENTS.length)],
    chant: CHANT_PRESETS[Math.floor(Math.random() * CHANT_PRESETS.length)],
    hand: HAND_OPTIONS[Math.floor(Math.random() * HAND_OPTIONS.length)].id,
    home: HOME_PRESETS[Math.floor(Math.random() * HOME_PRESETS.length)],
    cardBg: CARD_BACKGROUNDS[Math.floor(Math.random() * CARD_BACKGROUNDS.length)],
  }
}

export function normalizeLook(raw: Partial<PlayerLook> | undefined, index = 0): PlayerLook {
  const base = defaultLook(index)
  const avatarId = raw?.avatarId && AVATAR_SET.has(raw.avatarId) ? raw.avatarId : base.avatarId
  const accent = raw?.accent && ACCENT_SET.has(raw.accent.toLowerCase()) ? raw.accent : base.accent
  const tag = (raw?.tag ?? base.tag).replace(/\s+/g, ' ').trim().slice(0, 16)
  const chant = (raw?.chant ?? '').replace(/\s+/g, ' ').trim().slice(0, 42)
  const home = (raw?.home ?? '').replace(/\s+/g, ' ').trim().slice(0, 24)
  const hand: ThrowHand =
    raw?.hand === 'left' || raw?.hand === 'either' || raw?.hand === 'right' ? raw.hand : 'right'
  const avatarImage =
    typeof raw?.avatarImage === 'string' && raw.avatarImage.startsWith('data:image/')
      ? raw.avatarImage
      : null
  const cardBg = isCardBackgroundId(raw?.cardBg) ? raw.cardBg : base.cardBg
  return { tag, avatarId, avatarImage, accent, chant, hand, home, cardBg }
}

/** Crop a photo to a small JPEG so it can live in local storage. */
export function resizeAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error('Choose a JPG, PNG, or WebP photo.'))
  }
  if (file.size > 8_000_000) {
    return Promise.reject(new Error('That photo is too large. Try one under 8 MB.'))
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const size = 160
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        URL.revokeObjectURL(url)
        reject(new Error("Couldn't read that photo. Try a JPG or PNG."))
        return
      }
      const scale = Math.max(size / img.width, size / img.height)
      const w = img.width * scale
      const h = img.height * scale
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h)
      URL.revokeObjectURL(url)
      let quality = 0.82
      let data = canvas.toDataURL('image/jpeg', quality)
      while (data.length > 90_000 && quality > 0.5) {
        quality -= 0.1
        data = canvas.toDataURL('image/jpeg', quality)
      }
      resolve(data)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Couldn't read that photo. Try a JPG or PNG."))
    }
    img.src = url
  })
}
