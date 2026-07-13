import { useCallback, useEffect, useRef, useState } from 'react'
import {
  formatVoiceCommand,
  isSpeechRecognitionSupported,
  parseVoiceAlternatives,
  type VoiceCommand,
} from '../game/voiceCommands'

type SpeechRecognitionLike = {
  continuous: boolean
  interimResults: boolean
  lang: string
  maxAlternatives: number
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}

type SpeechRecognitionEventLike = {
  resultIndex: number
  results: ArrayLike<{
    isFinal: boolean
    length: number
    [index: number]: { transcript: string }
  }>
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const W = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
  return W.SpeechRecognition || W.webkitSpeechRecognition || null
}

function collectTranscripts(result: SpeechRecognitionEventLike['results'][number]): string[] {
  const out: string[] = []
  const len = Math.max(result.length || 1, 1)
  for (let i = 0; i < len; i++) {
    const t = result[i]?.transcript?.trim()
    if (t) out.push(t)
  }
  return out
}

function friendlyError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone blocked. Allow mic access for this site, then tap Voice again.'
    case 'network':
      return 'Voice needs internet (Chrome speech is online). Check Wi‑Fi and retry.'
    case 'audio-capture':
      return 'No microphone found. Check system sound settings.'
    case 'language-not-supported':
      return 'Speech language not supported. Try Chrome with English.'
    default:
      return `Voice error: ${code}. Tap Voice to retry.`
  }
}

interface UseVoiceScoringOptions {
  enabled: boolean
  disabled?: boolean
  onCommand: (cmd: VoiceCommand) => void
}

export function useVoiceScoring({ enabled, disabled, onCommand }: UseVoiceScoringOptions) {
  const supported = isSpeechRecognitionSupported()
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [lastHeard, setLastHeard] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const wantListenRef = useRef(false)
  const disabledRef = useRef(Boolean(disabled))
  const cooldownRef = useRef(0)
  const restartTimerRef = useRef<number | null>(null)
  const onCommandRef = useRef(onCommand)
  const startSessionRef = useRef<() => void>(() => {})

  onCommandRef.current = onCommand
  disabledRef.current = Boolean(disabled)

  const clearRestartTimer = () => {
    if (restartTimerRef.current != null) {
      window.clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
  }

  const destroyRecognition = useCallback(() => {
    clearRestartTimer()
    const rec = recognitionRef.current
    recognitionRef.current = null
    if (!rec) return
    rec.onresult = null
    rec.onerror = null
    rec.onend = null
    rec.onstart = null
    try {
      rec.abort()
    } catch {
      try {
        rec.stop()
      } catch {
        /* ignore */
      }
    }
  }, [])

  const applyCommand = useCallback((transcripts: string[]) => {
    const now = Date.now()
    if (now - cooldownRef.current < 900) return false

    const cmd = parseVoiceAlternatives(transcripts)
    if (!cmd) {
      const heard = transcripts[0]?.trim()
      if (heard) setLastHeard(`Heard “${heard}” — try “triple 20” or “bull”`)
      return false
    }

    cooldownRef.current = now
    setLastHeard(formatVoiceCommand(cmd))
    setInterim('')
    setError(null)
    onCommandRef.current(cmd)
    return true
  }, [])

  const startSession = useCallback(() => {
    if (!supported) {
      setError('Voice scoring needs Chrome, Edge, or Safari.')
      return
    }
    if (disabledRef.current || !wantListenRef.current) return

    destroyRecognition()

    const Ctor = getRecognitionCtor()
    if (!Ctor) {
      setError('Voice scoring is not supported in this browser.')
      return
    }

    const rec = new Ctor()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    rec.maxAlternatives = 5

    rec.onstart = () => {
      setListening(true)
      setError(null)
    }

    rec.onresult = (event) => {
      let interimText = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const transcripts = collectTranscripts(result)
        if (!result.isFinal) {
          interimText += transcripts[0] ?? ''
          continue
        }
        applyCommand(transcripts)
      }
      setInterim(interimText.trim())
    }

    rec.onerror = (event) => {
      if (event.error === 'aborted' || event.error === 'no-speech') return
      setError(friendlyError(event.error))
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        wantListenRef.current = false
        setListening(false)
      }
    }

    rec.onend = () => {
      setListening(false)
      recognitionRef.current = null
      if (!wantListenRef.current || disabledRef.current) return
      clearRestartTimer()
      restartTimerRef.current = window.setTimeout(() => {
        if (!wantListenRef.current || disabledRef.current) return
        startSessionRef.current()
      }, 280)
    }

    recognitionRef.current = rec
    try {
      rec.start()
    } catch {
      clearRestartTimer()
      restartTimerRef.current = window.setTimeout(() => {
        if (!wantListenRef.current || disabledRef.current) return
        startSessionRef.current()
      }, 450)
    }
  }, [supported, destroyRecognition, applyCommand])

  startSessionRef.current = startSession

  useEffect(() => {
    if (enabled && !disabled) {
      wantListenRef.current = true
      setError(null)
      startSession()
    } else {
      wantListenRef.current = false
      destroyRecognition()
      setListening(false)
      setInterim('')
    }

    return () => {
      wantListenRef.current = false
      destroyRecognition()
    }
  }, [enabled, disabled, startSession, destroyRecognition])

  return {
    supported,
    listening,
    interim,
    lastHeard,
    error,
  }
}
