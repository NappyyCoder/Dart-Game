import { useEffect, useState } from 'react'
import './Celebration.css'

interface CelebrationProps {
  active: boolean
  label?: string | null
}

export function Celebration({ active, label }: CelebrationProps) {
  const [bits, setBits] = useState<{ id: number; left: number; delay: number; color: string }[]>(
    [],
  )

  useEffect(() => {
    if (!active) {
      setBits([])
      return
    }
    const colors = ['#e2a93b', '#ff6b35', '#5bc0be', '#ff2bd6', '#f7f3ea', '#00f5d4']
    setBits(
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.4,
        color: colors[i % colors.length],
      })),
    )
  }, [active])

  if (!active) return null

  return (
    <div className="celebration" aria-hidden>
      {bits.map((b) => (
        <span
          key={b.id}
          className="confetti"
          style={{
            left: `${b.left}%`,
            animationDelay: `${b.delay}s`,
            background: b.color,
          }}
        />
      ))}
      {label && <div className="celebration-banner">{label}</div>}
    </div>
  )
}
