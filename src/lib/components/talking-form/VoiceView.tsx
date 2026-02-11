import * as React from "react"
import { useRef, useEffect, useCallback } from "react"
import { Button } from "../ui/button"
import { MicIcon, MicOffIcon, CheckIcon, LoaderIcon } from "../../icons"
import { useChat } from "../../hooks/useChat"
import { cn } from "../../utils"
import type { Field } from "../../types"

interface VoiceViewProps {
  fields: Field[]
  values: Record<string, string>
  endpoint: string
  context?: string
  voiceEndpoint?: string
  setFieldValues: (updates: Record<string, string>) => void
  onSubmit: () => Promise<void>
  requiredFieldsFilled: boolean
  isSubmitting: boolean
  isSubmitted: boolean
}

export function VoiceView({
  fields,
  values,
  endpoint,
  context,
  voiceEndpoint,
  setFieldValues,
  onSubmit,
  requiredFieldsFilled,
  isSubmitting,
  isSubmitted,
}: VoiceViewProps) {
  const { messages, pendingField, sendMessage, answeredCount, totalFields } = useChat({
    endpoint,
    fields,
    values,
    context,
    shortGreeting: true,
    setFieldValues,
  })

  const [isRecording, setIsRecording] = React.useState(false)
  const [isSpeaking, setIsSpeaking] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const lastSpokenIndexRef = useRef(-1)
  const sendMessageRef = useRef(sendMessage)
  sendMessageRef.current = sendMessage
  const startRecordingRef = useRef(() => {})
  const pendingFieldRef = useRef(pendingField)
  pendingFieldRef.current = pendingField

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // Auto-speak new assistant messages via TTS
  useEffect(() => {
    if (!voiceEndpoint) return
    const lastIndex = messages.length - 1
    if (lastIndex <= lastSpokenIndexRef.current) return
    const lastMsg = messages[lastIndex]
    if (lastMsg?.role !== "assistant") return

    lastSpokenIndexRef.current = lastIndex
    speakText(lastMsg.content)
  }, [messages, voiceEndpoint])

  const speakText = useCallback(async (text: string) => {
    if (!voiceEndpoint) return
    setIsSpeaking(true)
    try {
      const response = await fetch(voiceEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "tts", text }),
      })
      if (!response.ok) throw new Error(`TTS error: ${response.status}`)
      const data = await response.json()
      if (data.audio) {
        const audioBytes = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0))
        const blob = new Blob([audioBytes], { type: "audio/mpeg" })
        const url = URL.createObjectURL(blob)
        const audio = new Audio(url)
        audio.onended = () => {
          setIsSpeaking(false)
          URL.revokeObjectURL(url)
          // Auto-start recording after TTS finishes
          if (pendingFieldRef.current) startRecordingRef.current()
        }
        audio.onerror = () => {
          setIsSpeaking(false)
          URL.revokeObjectURL(url)
        }
        await audio.play()
      }
    } catch (err) {
      setIsSpeaking(false)
      console.error("TTS error:", err)
    }
  }, [voiceEndpoint])

  const startRecording = useCallback(async () => {
    if (isRecording || isSpeaking) return
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" })
      chunksRef.current = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunksRef.current, { type: "audio/webm" })
        await transcribeAndSend(blob)
      }

      mediaRecorder.start()
      mediaRecorderRef.current = mediaRecorder
      setIsRecording(true)
    } catch (err) {
      setError("Microphone access denied. Please allow microphone access.")
    }
  }, [isRecording, isSpeaking])

  startRecordingRef.current = startRecording

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop()
      mediaRecorderRef.current = null
    }
    setIsRecording(false)
  }, [])

  const transcribeAndSend = useCallback(async (blob: Blob) => {
    if (!voiceEndpoint) return

    try {
      const buffer = await blob.arrayBuffer()
      const base64 = btoa(
        new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), "")
      )

      const response = await fetch(voiceEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "stt", audio: base64 }),
      })

      if (!response.ok) throw new Error(`STT error: ${response.status}`)

      const data = await response.json()
      if (data.text && data.text.trim()) {
        sendMessageRef.current(data.text.trim())
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed")
    }
  }, [voiceEndpoint])

  const noEndpoint = !voiceEndpoint

  return (
    <div className="flex flex-col pt-4">
      {/* Messages */}
      <div className="flex flex-col gap-3 overflow-y-auto max-h-80 min-h-48 px-1 py-2">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <MicIcon className="h-12 w-12 mb-4 opacity-50" />
            <h3 className="text-lg font-medium mb-1">Voice Mode</h3>
            <p className="text-sm text-center">
              Fill out the form by speaking.
              {noEndpoint && (
                <span className="block mt-1 text-destructive text-xs">
                  voiceEndpoint prop is required.
                </span>
              )}
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={cn(
              "max-w-[80%] rounded-lg px-3 py-2 text-sm whitespace-pre-line",
              msg.role === "assistant"
                ? "self-start bg-muted text-foreground"
                : "self-end bg-primary text-primary-foreground"
            )}
          >
            {msg.content}
          </div>
        ))}

        {isSpeaking && (
          <div className="self-start flex items-center gap-2 text-xs text-muted-foreground px-1">
            <span className="inline-flex gap-0.5">
              <span className="w-1 h-3 bg-primary/60 rounded-full animate-pulse [animation-delay:0ms]" />
              <span className="w-1 h-4 bg-primary/60 rounded-full animate-pulse [animation-delay:150ms]" />
              <span className="w-1 h-2 bg-primary/60 rounded-full animate-pulse [animation-delay:300ms]" />
              <span className="w-1 h-5 bg-primary/60 rounded-full animate-pulse [animation-delay:100ms]" />
              <span className="w-1 h-3 bg-primary/60 rounded-full animate-pulse [animation-delay:250ms]" />
            </span>
            Speaking...
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Progress */}
      {answeredCount > 0 && !isSubmitted && (
        <div className="pt-2 px-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>{answeredCount} / {totalFields} answered</span>
            <span>{Math.round((answeredCount / totalFields) * 100)}%</span>
          </div>
          <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-300"
              style={{ width: `${(answeredCount / totalFields) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Submit */}
      {requiredFieldsFilled && !isSubmitted && (
        <div className="pt-3">
          <Button onClick={onSubmit} className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <LoaderIcon className="size-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <CheckIcon className="size-4" />
                Submit Form
              </>
            )}
          </Button>
        </div>
      )}

      {isSubmitted && (
        <div className="pt-3 text-center text-sm text-muted-foreground">
          <CheckIcon className="size-4 inline mr-1" />
          Form submitted successfully
        </div>
      )}

      {error && (
        <div className="pt-2 text-sm text-destructive text-center">{error}</div>
      )}

      {/* Mic button */}
      {!isSubmitted && pendingField && (
        <div className="flex justify-center pt-4">
          <button
            onClick={isRecording ? stopRecording : startRecording}
            disabled={noEndpoint || isSpeaking}
            className={cn(
              "w-16 h-16 rounded-full flex items-center justify-center transition-all",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              isRecording
                ? "bg-destructive text-white scale-110 animate-pulse"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            )}
          >
            {isRecording ? (
              <MicOffIcon className="size-6" />
            ) : (
              <MicIcon className="size-6" />
            )}
          </button>
        </div>
      )}
      {!isSubmitted && pendingField && (
        <p className="text-center text-xs text-muted-foreground pt-2">
          {isRecording ? "Tap to send" : isSpeaking ? "Speaking..." : "Listening starts after voice"}
        </p>
      )}
    </div>
  )
}
