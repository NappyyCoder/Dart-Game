export const FUNNY_CARD_BACKGROUNDS = [
  'beer-foam',
  'rubber-chicken',
  'miss-magnet',
  'hot-dog',
  'banana-peel',
  'lucky-socks',
  'disco-oche',
  'parked',
] as const

export const COOL_CARD_BACKGROUNDS = [
  'brass-oak',
  'midnight-felt',
  'smoked-glass',
  'ember-rail',
  'arctic-wire',
  'league-navy',
  'copper-patina',
  'slate-score',
] as const

export const CARD_BACKGROUNDS = [...FUNNY_CARD_BACKGROUNDS, ...COOL_CARD_BACKGROUNDS] as const

export type CardBackgroundId = (typeof CARD_BACKGROUNDS)[number]

export const CARD_BACKGROUND_INFO: Record<
  CardBackgroundId,
  { label: string; blurb: string; group: 'funny' | 'cool'; swatch: [string, string, string] }
> = {
  'beer-foam': {
    label: 'Beer foam',
    blurb: 'Bubbles rising. Responsibility falling.',
    group: 'funny',
    swatch: ['#3a2208', '#f0a500', '#ffe7a8'],
  },
  'rubber-chicken': {
    label: 'Rubber chicken',
    blurb: 'Yellow chaos. Serious scoring optional.',
    group: 'funny',
    swatch: ['#5c3b00', '#ffd166', '#ef476f'],
  },
  'miss-magnet': {
    label: 'Miss magnet',
    blurb: 'A rainy little shrine to every bounce-out.',
    group: 'funny',
    swatch: ['#1a2433', '#4a6fa5', '#9bb7d4'],
  },
  'hot-dog': {
    label: 'Hot dog night',
    blurb: 'Ketchup, mustard, and questionable form.',
    group: 'funny',
    swatch: ['#4a1208', '#e63946', '#ffd166'],
  },
  'banana-peel': {
    label: 'Banana peel',
    blurb: 'Slippery math after a treble twenty.',
    group: 'funny',
    swatch: ['#3d3200', '#f4d35e', '#faf0ca'],
  },
  'lucky-socks': {
    label: 'Lucky socks',
    blurb: 'Argyle confidence. Zero evidence.',
    group: 'funny',
    swatch: ['#1f2a44', '#7ad37a', '#e2a93b'],
  },
  'disco-oche': {
    label: 'Disco oche',
    blurb: 'Mirror-ball energy for a garage league.',
    group: 'funny',
    swatch: ['#1a1024', '#ff6b35', '#ffd978'],
  },
  parked: {
    label: 'Parked forever',
    blurb: 'Still deciding which dart to throw first.',
    group: 'funny',
    swatch: ['#2a2118', '#8d6e4c', '#d7c4a8'],
  },
  'brass-oak': {
    label: 'Brass & oak',
    blurb: 'Warm pub wood with a soft brass rim.',
    group: 'cool',
    swatch: ['#1a120c', '#8b5a2b', '#e2a93b'],
  },
  'midnight-felt': {
    label: 'Midnight felt',
    blurb: 'Deep surround green under soft lamp light.',
    group: 'cool',
    swatch: ['#07140f', '#1b7a3c', '#c4a574'],
  },
  'smoked-glass': {
    label: 'Smoked glass',
    blurb: 'Dark glass, thin rim light, quiet confidence.',
    group: 'cool',
    swatch: ['#0c0f12', '#3a424a', '#d7d0c5'],
  },
  'ember-rail': {
    label: 'Ember rail',
    blurb: 'Charcoal board with a slow-burning edge.',
    group: 'cool',
    swatch: ['#140c08', '#7a1f1f', '#ff6b35'],
  },
  'arctic-wire': {
    label: 'Arctic wire',
    blurb: 'Cold steel wires and ice-blue hush.',
    group: 'cool',
    swatch: ['#0e1620', '#2a9d8f', '#a8dadc'],
  },
  'league-navy': {
    label: 'League navy',
    blurb: 'Crisp night league card with gold trim.',
    group: 'cool',
    swatch: ['#0b1320', '#1c3a5f', '#e2a93b'],
  },
  'copper-patina': {
    label: 'Copper patina',
    blurb: 'Aged metal with a quiet green bloom.',
    group: 'cool',
    swatch: ['#1a1210', '#6b4f3a', '#2a9d8f'],
  },
  'slate-score': {
    label: 'Slate score',
    blurb: 'Chalkboard calm for clean checkouts.',
    group: 'cool',
    swatch: ['#16191c', '#3d4650', '#f5efe4'],
  },
}

const CARD_BG_SET = new Set<string>(CARD_BACKGROUNDS)

export function isCardBackgroundId(value: string | undefined | null): value is CardBackgroundId {
  return Boolean(value && CARD_BG_SET.has(value))
}

export function defaultCardBackground(index: number): CardBackgroundId {
  const cool = COOL_CARD_BACKGROUNDS
  return cool[((index % cool.length) + cool.length) % cool.length]
}
