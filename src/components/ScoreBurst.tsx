import { useEffect, useState } from 'react'
import { SCORE_CALL_MS } from '../game/scoreCalls'
import type { ScoreCall } from '../game/types'
import './ScoreBurst.css'

interface ScoreBurstProps {
  call: ScoreCall | null
}

const SPARK_COLORS = ['#ffd978', '#ff6b35', '#fff6e4', '#5bc0be', '#ff2bd6', '#7ad37a']

export function ScoreBurst({ call }: ScoreBurstProps) {
  const [sparks, setSparks] = useState<{ id: number; left: number; delay: number; color: string; rot: number }[]>(
    [],
  )

  useEffect(() => {
    if (!call) {
      setSparks([])
      return
    }
    const count = call.kind === 'one-eighty' ? 42 : call.kind === 'huge' || call.kind === 'ton' ? 26 : 14
    setSparks(
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.25,
        color: SPARK_COLORS[i % SPARK_COLORS.length],
        rot: Math.random() * 80 - 40,
      })),
    )
  }, [call])

  if (!call) return null

  const ms = SCORE_CALL_MS[call.kind]
  const showSparks = call.kind !== 'nice'

  return (
    <div
      className={`score-burst tone-${call.kind}`}
      style={{ ['--burst-ms' as string]: `${ms}ms` }}
      role="status"
      aria-live="assertive"
    >
      {showSparks &&
        sparks.map((spark) => (
          <span
            key={spark.id}
            className="score-spark"
            style={{
              left: `${spark.left}%`,
              animationDelay: `${spark.delay}s`,
              background: spark.color,
              transform: `rotate(${spark.rot}deg)`,
            }}
          />
        ))}
      {call.kind === 'bull' && (
        <>
          <span className="bull-ring ring-a" />
          <span className="bull-ring ring-b" />
        </>
      )}
      <div className="score-burst-card">
        <p className="score-burst-detail">{call.detail}</p>
        <p className="score-burst-label">{call.label}</p>
        <p className="score-burst-player">{call.playerName}</p>
      </div>
    </div>
  )
}
