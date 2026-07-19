import type { FinishRule, Multiplier } from './types'

/** Common checkout routes for remaining ≤ 170 (double-out). */
const CHECKOUTS: Record<number, string> = {
  170: 'T20 T20 Bull',
  167: 'T20 T19 Bull',
  164: 'T20 T18 Bull',
  161: 'T20 T17 Bull',
  160: 'T20 T20 D20',
  158: 'T20 T20 D19',
  157: 'T20 T19 D20',
  156: 'T20 T20 D18',
  155: 'T20 T19 D19',
  154: 'T20 T18 D20',
  153: 'T20 T19 D18',
  152: 'T20 T20 D16',
  151: 'T20 T17 D20',
  150: 'T20 T18 D18',
  149: 'T20 T19 D16',
  148: 'T20 T20 D14',
  147: 'T20 T17 D18',
  146: 'T20 T18 D16',
  145: 'T20 T15 D20',
  144: 'T20 T20 D12',
  143: 'T20 T17 D16',
  142: 'T20 T14 D20',
  141: 'T20 T19 D12',
  140: 'T20 T20 D10',
  139: 'T20 T13 D20',
  138: 'T20 T18 D12',
  137: 'T20 T19 D10',
  136: 'T20 T20 D8',
  135: 'T20 T17 D12',
  134: 'T20 T14 D16',
  133: 'T20 T19 D8',
  132: 'T20 T16 D12',
  131: 'T20 T13 D16',
  130: 'T20 T18 D8',
  129: 'T19 T16 D12',
  128: 'T18 T14 D16',
  127: 'T20 T17 D8',
  126: 'T19 T19 D6',
  125: 'T20 T15 D10',
  124: 'T20 T16 D8',
  123: 'T19 T16 D9',
  122: 'T18 T18 D7',
  121: 'T20 T11 D14',
  120: 'T20 S20 D20',
  119: 'T19 T12 D13',
  118: 'T20 T18 D2',
  117: 'T20 T17 D3',
  116: 'T20 T16 D4',
  115: 'T20 T15 D5',
  114: 'T20 T14 D6',
  113: 'T20 T13 D7',
  112: 'T20 T12 D8',
  111: 'T20 T11 D9',
  110: 'T20 T10 D10',
  109: 'T20 T9 D11',
  108: 'T20 T16 D6',
  107: 'T19 T10 D10',
  106: 'T20 T14 D4',
  105: 'T20 T13 D3',
  104: 'T20 T12 D4',
  103: 'T19 T10 D8',
  102: 'T20 T10 D6',
  101: 'T17 T10 D10',
  100: 'T20 D20',
  99: 'T19 S10 D16',
  98: 'T20 D19',
  97: 'T19 D20',
  96: 'T20 D18',
  95: 'T19 D19',
  94: 'T18 D20',
  93: 'T19 D18',
  92: 'T20 D16',
  91: 'T17 D20',
  90: 'T18 D18',
  89: 'T19 D16',
  88: 'T20 D14',
  87: 'T17 D18',
  86: 'T18 D16',
  85: 'T15 D20',
  84: 'T20 D12',
  83: 'T17 D16',
  82: 'T14 D20',
  81: 'T19 D12',
  80: 'T20 D10',
  79: 'T13 D20',
  78: 'T18 D12',
  77: 'T19 D10',
  76: 'T20 D8',
  75: 'T17 D12',
  74: 'T14 D16',
  73: 'T19 D8',
  72: 'T16 D12',
  71: 'T13 D16',
  70: 'T18 D8',
  69: 'T19 D6',
  68: 'T20 D4',
  67: 'T17 D8',
  66: 'T10 D18',
  65: 'T19 D4',
  64: 'T16 D8',
  63: 'T13 D12',
  62: 'T10 D16',
  61: 'T15 D8',
  60: 'S20 D20',
  59: 'S19 D20',
  58: 'S18 D20',
  57: 'S17 D20',
  56: 'S16 D20',
  55: 'S15 D20',
  54: 'S14 D20',
  53: 'S13 D20',
  52: 'S12 D20',
  51: 'S11 D20',
  50: 'Bull',
  49: 'S9 D20',
  48: 'S8 D20',
  47: 'S7 D20',
  46: 'S6 D20',
  45: 'S5 D20',
  44: 'S4 D20',
  43: 'S3 D20',
  42: 'S10 D16',
  41: 'S9 D16',
  40: 'D20',
  39: 'S7 D16',
  38: 'D19',
  37: 'S5 D16',
  36: 'D18',
  35: 'S3 D16',
  34: 'D17',
  33: 'S1 D16',
  32: 'D16',
  31: 'S15 D8',
  30: 'D15',
  29: 'S13 D8',
  28: 'D14',
  27: 'S11 D8',
  26: 'D13',
  25: 'Outer Bull',
  24: 'D12',
  23: 'S7 D8',
  22: 'D11',
  21: 'S5 D8',
  20: 'D10',
  19: 'S3 D8',
  18: 'D9',
  17: 'S1 D8',
  16: 'D8',
  15: 'S7 D4',
  14: 'D7',
  13: 'S5 D4',
  12: 'D6',
  11: 'S3 D4',
  10: 'D5',
  9: 'S1 D4',
  8: 'D4',
  7: 'S3 D2',
  6: 'D3',
  5: 'S1 D2',
  4: 'D2',
  3: 'S1 D1',
  2: 'D1',
}

export type CheckoutDart = { segment: number; multiplier: Multiplier; label: string }

export function suggestCheckout(remaining: number, finishRule: FinishRule): string | null {
  if (remaining <= 0 || remaining > 170) return null
  if (finishRule === 'straight-out') {
    if (remaining <= 60) return `${remaining}`
    if (remaining <= 120) return `T20 + ${remaining - 60}`
    return `T20 T20 + ${remaining - 120}`
  }
  return CHECKOUTS[remaining] ?? null
}

/** Parse a checkout route string into board targets. */
export function parseCheckoutRoute(route: string): CheckoutDart[] {
  const parts = route
    .replace(/\+/g, ' ')
    .split(/\s+/)
    .map((p) => p.trim())
    .filter(Boolean)

  const out: CheckoutDart[] = []
  for (const part of parts) {
    const upper = part.toUpperCase()
    if (upper === 'BULL' || upper === 'BULLSEYE') {
      out.push({ segment: 25, multiplier: 2, label: 'Bull' })
      continue
    }
    if (upper === 'OUTER' || upper.startsWith('OUTER')) {
      out.push({ segment: 25, multiplier: 1, label: 'Outer Bull' })
      continue
    }
    const m = upper.match(/^(T|D|S)?(\d{1,2})$/)
    if (!m) {
      const n = Number(part)
      if (Number.isInteger(n) && n >= 1 && n <= 60) {
        // straight-out leftover like "40"
        if (n <= 20) out.push({ segment: n, multiplier: 1, label: `S${n}` })
        else if (n === 25) out.push({ segment: 25, multiplier: 1, label: 'Outer Bull' })
        else if (n === 50) out.push({ segment: 25, multiplier: 2, label: 'Bull' })
      }
      continue
    }
    const multChar = m[1] ?? 'S'
    const seg = Number(m[2])
    if (seg < 1 || seg > 20) continue
    const multiplier: Multiplier = multChar === 'T' ? 3 : multChar === 'D' ? 2 : 1
    out.push({ segment: seg, multiplier, label: `${multChar}${seg}` })
  }
  return out
}

/** Segments to light up for the suggested checkout (next dart first). */
export function checkoutHighlightSegments(
  remaining: number,
  finishRule: FinishRule,
): { segments: number[]; primary: number | null; route: string | null } {
  const route = suggestCheckout(remaining, finishRule)
  if (!route) return { segments: [], primary: null, route: null }
  const darts = parseCheckoutRoute(route)
  if (!darts.length) return { segments: [], primary: null, route }
  const segments = [...new Set(darts.map((d) => d.segment))]
  return { segments, primary: darts[0].segment, route }
}
