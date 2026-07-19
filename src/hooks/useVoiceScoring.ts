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
      return 'Microphone blocked. Allow mic access for this site, then try again.'
    case 'network':
      return 'Voice needs internet (Chrome speech is online). Check Wi‑Fi and retry.'
    case 'audio-capture':
      return 'No microphone found. Check system sound settings.'
    default:
      return `Voice error: ${code}. Try again.`
  }
}

export type VoiceListenMode = 'ptt' | 'continuous'

interface UseVoiceScoringOptions {
  /** Master arm — voice feature enabled in UI */
  armed: boolean
  /** Push-to-talk: true while holding the mic button */
  holding: boolean
  mode: VoiceListenMode
  /** Require confirm before applying a scored call */
  confirmBeforeScore: boolean
  disabled?: boolean
  onCommand: (cmd: VoiceCommand) => void
}

export function useVoiceScoring({
  armed,
  holding,
  mode,
  confirmBeforeScore,
  disabled,
  onCommand,
}: UseVoiceScoringOptions) {
  const supported = isSpeechRecognitionSupported()
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [lastHeard, setLastHeard] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<{ cmd: VoiceCommand; label: string } | null>(null)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const wantListenRef = useRef(false)
  const disabledRef = useRef(Boolean(disabled))
  const confirmRef = useRef(confirmBeforeScore)
  const cooldownRef = useRef(0)
  const restartTimerRef = useRef<number | null>(null)
  const onCommandRef = useRef(onCommand)
  const startSessionRef = useRef<() => void>(() => {})

  onCommandRef.current = onCommand
  disabledRef.current = Boolean(disabled)
  confirmRef.current = confirmBeforeScore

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

  const queueOrApply = useCallback((cmd: VoiceCommand) => {
    const label = formatVoiceCommand(cmd)
    setLastHeard(label)
    setInterim('')
    setError(null)
    if (confirmRef.current) {
      setPending({ cmd, label })
      return
    }
    onCommandRef.current(cmd)
  }, [])

  const applyCommand = useCallback(
    (transcripts: string[]) => {
      const now = Date.now()
      if (now - cooldownRef.current < 900) return
      const cmd = parseVoiceAlternatives(transcripts)
      if (!cmd) {
        const heard = transcripts[0]?.trim()
        if (heard) setLastHeard(`Heard “${heard}” — try “treble 20” or “bull”`)
        return
      }
      cooldownRef.current = now
      queueOrApply(cmd)
    },
    [queueOrApply],
  )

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

  const shouldListen =
    armed && !disabled && (mode === 'continuous' || (mode === 'ptt' && holding))

  useEffect(() => {
    if (shouldListen) {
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
  }, [shouldListen, startSession, destroyRecognition])

  const confirmPending = useCallback(() => {
    if (!pending) return
    onCommandRef.current(pending.cmd)
    setPending(null)
  }, [pending])

  const rejectPending = useCallback(() => {
    setPending(null)
    setLastHeard('Cancelled')
  }, [])

  return {
    supported,
    listening,
    interim,
    lastHeard,
    error,
    pending,
    confirmPending,
    rejectPending,
  }
}
