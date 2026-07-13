import { useEffect, useRef, useState } from 'react'

export function useTurnTimer(
  enabled: boolean,
  seconds: number,
  turnKey: string,
) {
  const [remaining, setRemaining] = useState(seconds)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  useEffect(() => {
    setRemaining(seconds)
    setPaused(false)
  }, [turnKey, seconds, enabled])

  useEffect(() => {
    if (!enabled) return
    const id = window.setInterval(() => {
      if (pausedRef.current) return
      setRemaining((r) => Math.max(0, r - 1))
    }, 1000)
    return () => window.clearInterval(id)
  }, [enabled, turnKey])

  return {
    remaining,
    paused,
    togglePause: () => setPaused((p) => !p),
    reset: () => setRemaining(seconds),
  }
}
