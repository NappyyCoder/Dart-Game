import type { ScoreCallKind } from './types'

let audioCtx: AudioContext | null = null

function ctx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    audioCtx = new AudioContext()
  }
  return audioCtx
}

function tone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  gain = 0.08,
  delay = 0,
) {
  const ac = ctx()
  if (!ac) return
  const start = ac.currentTime + delay
  const osc = ac.createOscillator()
  const g = ac.createGain()
  osc.type = type
  osc.frequency.value = frequency
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(gain, start + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(g)
  g.connect(ac.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

export function playHit() {
  tone(520, 0.08, 'triangle', 0.06)
  tone(780, 0.06, 'sine', 0.04, 0.04)
}

export function playBust() {
  tone(180, 0.22, 'sawtooth', 0.07)
  tone(120, 0.28, 'square', 0.04, 0.08)
}

export function playLegWin() {
  tone(440, 0.12, 'sine', 0.07)
  tone(554, 0.12, 'sine', 0.07, 0.12)
  tone(659, 0.18, 'sine', 0.08, 0.24)
}

export function playMatchWin() {
  tone(523, 0.14, 'sine', 0.08)
  tone(659, 0.14, 'sine', 0.08, 0.14)
  tone(784, 0.14, 'sine', 0.08, 0.28)
  tone(1046, 0.28, 'triangle', 0.09, 0.42)
}

export function playMiss() {
  tone(220, 0.1, 'triangle', 0.04)
}

export function playSip() {
  tone(340, 0.1, 'sine', 0.05)
  tone(280, 0.14, 'triangle', 0.04, 0.08)
}

export function playGiveDrink() {
  tone(480, 0.1, 'triangle', 0.06)
  tone(620, 0.12, 'sine', 0.05, 0.1)
}

export function playCheers() {
  tone(392, 0.12, 'sine', 0.07)
  tone(494, 0.12, 'sine', 0.07, 0.1)
  tone(587, 0.16, 'triangle', 0.08, 0.2)
  tone(784, 0.2, 'sine', 0.06, 0.34)
}

export function playChug() {
  tone(160, 0.18, 'sawtooth', 0.06)
  tone(200, 0.2, 'triangle', 0.05, 0.12)
  tone(140, 0.28, 'square', 0.04, 0.28)
  tone(320, 0.2, 'sine', 0.07, 0.45)
}

export function playPuff() {
  tone(180, 0.16, 'sine', 0.04)
  tone(140, 0.22, 'triangle', 0.035, 0.1)
}

export function playPassSmoke() {
  tone(300, 0.1, 'triangle', 0.05)
  tone(420, 0.14, 'sine', 0.045, 0.12)
}

export function playCloud() {
  tone(220, 0.14, 'sine', 0.05)
  tone(277, 0.16, 'triangle', 0.05, 0.12)
  tone(330, 0.22, 'sine', 0.06, 0.26)
}

export function playHotbox() {
  tone(110, 0.2, 'sawtooth', 0.05)
  tone(150, 0.24, 'triangle', 0.045, 0.14)
  tone(90, 0.3, 'sine', 0.04, 0.32)
  tone(200, 0.22, 'triangle', 0.055, 0.5)
}

export function playNice() {
  tone(640, 0.07, 'triangle', 0.05)
  tone(880, 0.09, 'sine', 0.04, 0.05)
}

export function playGreat() {
  tone(520, 0.08, 'triangle', 0.06)
  tone(780, 0.1, 'sine', 0.055, 0.06)
  tone(1040, 0.14, 'triangle', 0.045, 0.14)
}

export function playBull() {
  tone(880, 0.12, 'sine', 0.07)
  tone(1320, 0.16, 'triangle', 0.055, 0.1)
  tone(1760, 0.22, 'sine', 0.04, 0.22)
}

export function playTon() {
  tone(392, 0.1, 'sine', 0.07)
  tone(523, 0.1, 'sine', 0.07, 0.1)
  tone(659, 0.14, 'triangle', 0.075, 0.2)
  tone(784, 0.2, 'sine', 0.06, 0.32)
}

export function playOneEighty() {
  tone(523, 0.11, 'sine', 0.08)
  tone(659, 0.11, 'sine', 0.08, 0.11)
  tone(784, 0.12, 'sine', 0.08, 0.22)
  tone(1046, 0.2, 'triangle', 0.085, 0.34)
  tone(1318, 0.28, 'sine', 0.06, 0.52)
}

export function playCard() {
  tone(660, 0.07, 'square', 0.035)
  tone(880, 0.1, 'triangle', 0.05, 0.06)
}

export function playHeat() {
  tone(520, 0.1, 'sawtooth', 0.04)
  tone(780, 0.12, 'triangle', 0.05, 0.08)
  tone(1040, 0.16, 'sine', 0.05, 0.16)
}

export function playScoreSound(kind: ScoreCallKind) {
  if (kind === 'one-eighty') playOneEighty()
  else if (kind === 'ton' || kind === 'huge') playTon()
  else if (kind === 'bull') playBull()
  else if (kind === 'great') playGreat()
  else playNice()
}
