import type { Multiplier } from './types'

export type VoiceCommand =
  | { type: 'hit'; segment: number; multiplier: Multiplier }
  | { type: 'miss' }
  | { type: 'undo' }

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  won: 1,
  two: 2,
  to: 2,
  too: 2,
  three: 3,
  tree: 3,
  free: 3,
  four: 4,
  for: 4,
  fore: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  ate: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
}

function normalize(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/bull'?s?\s*eye/g, 'bullseye')
    .replace(/bullseye/g, 'bullseye')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseSegmentToken(token: string): number | null {
  if (!token) return null
  if (NUMBER_WORDS[token] != null) return NUMBER_WORDS[token]
  const n = Number(token)
  if (Number.isInteger(n) && n >= 1 && n <= 20) return n
  return null
}

function hit(segment: number, multiplier: Multiplier): VoiceCommand {
  return { type: 'hit', segment, multiplier }
}

/**
 * Parse a spoken dart call into a scoring command.
 * Examples: "triple twenty", "double 16", "bull", "outer bull", "miss", "undo"
 */
export function parseVoiceCommand(transcript: string): VoiceCommand | null {
  const text = normalize(transcript)
  if (!text) return null

  if (/\b(undo|take back|scratch that|cancel last|cancel)\b/.test(text)) {
    return { type: 'undo' }
  }

  if (/\b(miss|missed|nothing|bounce ?out|no score)\b/.test(text)) {
    return { type: 'miss' }
  }

  if (/\b(bullseye|inner bull|double bull|fifty|50)\b/.test(text) || /^(the )?bull$/.test(text)) {
    return hit(25, 2)
  }

  if (/\b(outer bull|outer|twenty five|25)\b/.test(text)) {
    return hit(25, 1)
  }

  // Compact letter forms only: t20, d16, s5 (no bare t/d/s with a space — too noisy)
  const letterCompact = text.match(/\b([tds])\s*([0-9]{1,2})\b/)
  if (letterCompact) {
    const seg = Number(letterCompact[2])
    if (seg >= 1 && seg <= 20) {
      const multiplier: Multiplier =
        letterCompact[1] === 't' ? 3 : letterCompact[1] === 'd' ? 2 : 1
      return hit(seg, multiplier)
    }
  }

  // "treble twenty", "triple twenty", "triples 20", "double sixteen", "single five"
  const spoken = text.match(
    /\b(trebles?|triples?|doubles?|singles?)\s+([0-9]{1,2}|[a-z]+)\b/,
  )
  if (spoken) {
    const seg = parseSegmentToken(spoken[2])
    if (seg != null) {
      const kind = spoken[1]
      const multiplier: Multiplier =
        kind.startsWith('treble') || kind.startsWith('triple')
          ? 3
          : kind.startsWith('double')
            ? 2
            : 1
      if (multiplier === 3 && seg > 20) return null
      return hit(seg, multiplier)
    }
  }

  // "20 treble" / "sixteen double" (score-then-multiplier)
  const trailing = text.match(/\b([0-9]{1,2}|[a-z]+)\s+(trebles?|triples?|doubles?|singles?)\b/)
  if (trailing) {
    const seg = parseSegmentToken(trailing[1])
    if (seg != null) {
      const kind = trailing[2]
      const multiplier: Multiplier =
        kind.startsWith('treble') || kind.startsWith('triple')
          ? 3
          : kind.startsWith('double')
            ? 2
            : 1
      if (multiplier === 3 && seg > 20) return null
      return hit(seg, multiplier)
    }
  }

  // Bare number / number word → single
  const bare = text.match(/^(?:a |the |single )?([0-9]{1,2}|[a-z]+)$/)
  if (bare) {
    const seg = parseSegmentToken(bare[1])
    if (seg != null) return hit(seg, 1)
  }

  // Short phrase with a board number in it
  const words = text.split(' ')
  if (words.length <= 3) {
    for (const w of words) {
      const seg = parseSegmentToken(w)
      if (seg != null) return hit(seg, 1)
    }
  }

  return null
}

/** Try the top speech alternatives until one parses. */
export function parseVoiceAlternatives(transcripts: string[]): VoiceCommand | null {
  for (const t of transcripts) {
    const cmd = parseVoiceCommand(t)
    if (cmd) return cmd
  }
  return null
}

export function formatVoiceCommand(cmd: VoiceCommand): string {
  if (cmd.type === 'miss') return 'Miss'
  if (cmd.type === 'undo') return 'Undo'
  if (cmd.segment === 25) return cmd.multiplier === 2 ? 'Bull' : 'Outer Bull'
  if (cmd.multiplier === 3) return `T${cmd.segment}`
  if (cmd.multiplier === 2) return `D${cmd.segment}`
  return `S${cmd.segment}`
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false
  const w = window as Window & {
    SpeechRecognition?: unknown
    webkitSpeechRecognition?: unknown
  }
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition)
}
