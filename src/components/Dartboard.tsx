import { useMemo, useState, type CSSProperties } from 'react'
import { BOARD_THEMES } from '../game/boardThemes'
import type { DartTone } from '../game/scoreCalls'
import { BOARD_ORDER, type BoardTheme, type Multiplier } from '../game/types'
import './Dartboard.css'

interface DartboardProps {
  onHit: (segment: number, multiplier: Multiplier) => void
  disabled?: boolean
  flashLabel?: string | null
  flashDelta?: string | null
  flashTone?: DartTone | null
  theme?: BoardTheme
  highlightSegments?: number[]
}

const CX = 200
const CY = 200

const R = {
  bezel: 198,
  numberRing: 186,
  numberText: 185,
  doubleOuter: 170,
  doubleInner: 158,
  tripleOuter: 106,
  tripleInner: 94,
  outerBull: 16,
  bull: 6.5,
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const a = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }
}

function ringSegmentPath(
  inner: number,
  outer: number,
  startAngle: number,
  endAngle: number,
) {
  const p1 = polar(CX, CY, outer, startAngle)
  const p2 = polar(CX, CY, outer, endAngle)
  const p3 = polar(CX, CY, inner, endAngle)
  const p4 = polar(CX, CY, inner, startAngle)
  const large = endAngle - startAngle > 180 ? 1 : 0
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${outer} ${outer} 0 ${large} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${inner} ${inner} 0 ${large} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ')
}

export function Dartboard({
  onHit,
  disabled,
  flashLabel,
  flashDelta,
  flashTone = null,
  theme = 'classic',
  highlightSegments = [],
}: DartboardProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const themeVars = BOARD_THEMES[theme] as CSSProperties
  const highlight = new Set(highlightSegments)

  const segments = useMemo(() => {
    const slice = 18
    return BOARD_ORDER.map((num, i) => {
      const start = i * slice - slice / 2
      const end = start + slice
      const black = i % 2 === 0
      return { num, start, end, black }
    })
  }, [])

  const handle = (segment: number, multiplier: Multiplier, id: string) => {
    if (disabled) return
    setActiveId(id)
    window.setTimeout(() => setActiveId((cur) => (cur === id ? null : cur)), 180)
    onHit(segment, multiplier)
  }

  return (
    <div
      className={`dartboard-wrap theme-${theme} ${disabled ? 'is-disabled' : ''}`}
      style={themeVars}
    >
      <svg
        viewBox="0 0 400 400"
        className="dartboard-svg"
        role="img"
        aria-label="Clickable dartboard"
      >
        <circle cx={CX} cy={CY} r={R.bezel} className="board-bezel" />
        <circle
          cx={CX}
          cy={CY}
          r={R.numberRing}
          className="board-miss"
          onClick={() => handle(0, 1, 'miss')}
          aria-label="Miss"
        />

        {segments.map(({ num, start, end, black }) => {
          const doubleId = `d-${num}`
          const outerId = `s-o-${num}`
          const tripleId = `t-${num}`
          const innerId = `s-i-${num}`
          const bed = black ? 'black' : 'cream'
          const wire = black ? 'red' : 'green'
          const mid = (start + end) / 2
          const label = polar(CX, CY, R.numberText, mid)
          const lit = highlight.has(num)

          return (
            <g key={num} className={lit ? 'seg-highlight' : undefined}>
              <path
                d={ringSegmentPath(R.doubleInner, R.doubleOuter, start, end)}
                className={`seg double ${wire} ${activeId === doubleId ? 'flash' : ''}`}
                onClick={() => handle(num, 2, doubleId)}
                aria-label={`Double ${num}`}
              />
              <path
                d={ringSegmentPath(R.tripleOuter, R.doubleInner, start, end)}
                className={`seg single ${bed} ${activeId === outerId ? 'flash' : ''}`}
                onClick={() => handle(num, 1, outerId)}
                aria-label={`Single ${num}`}
              />
              <path
                d={ringSegmentPath(R.tripleInner, R.tripleOuter, start, end)}
                className={`seg triple ${wire} ${activeId === tripleId ? 'flash' : ''}`}
                onClick={() => handle(num, 3, tripleId)}
                aria-label={`Triple ${num}`}
              />
              <path
                d={ringSegmentPath(R.outerBull, R.tripleInner, start, end)}
                className={`seg single ${bed} ${activeId === innerId ? 'flash' : ''}`}
                onClick={() => handle(num, 1, innerId)}
                aria-label={`Single ${num}`}
              />
              <text
                x={label.x}
                y={label.y}
                className={`board-number ${lit ? 'lit' : ''}`}
                textAnchor="middle"
                dominantBaseline="central"
                pointerEvents="none"
              >
                {num}
              </text>
            </g>
          )
        })}

        <circle
          cx={CX}
          cy={CY}
          r={R.outerBull}
          className={`seg outer-bull ${activeId === 'ob' ? 'flash' : ''} ${highlight.has(25) ? 'target-bull' : ''}`}
          onClick={() => handle(25, 1, 'ob')}
          aria-label="Outer bull 25"
        />
        <circle
          cx={CX}
          cy={CY}
          r={R.bull}
          className={`seg bull ${activeId === 'bull' ? 'flash' : ''}`}
          onClick={() => handle(25, 2, 'bull')}
          aria-label="Bullseye 50"
        />
      </svg>
      {flashLabel && (
        <>
          <span className={`board-ripple ${flashTone ? `tone-${flashTone}` : ''}`} />
          <div className={`board-flash-label ${flashTone ? `tone-${flashTone}` : ''}`}>
            <span>{flashLabel}</span>
            {flashDelta && <span className="board-flash-delta">{flashDelta}</span>}
          </div>
        </>
      )}
    </div>
  )
}
