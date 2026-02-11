export interface CreateVoiceHandlerOptions {
  apiKey: string
  voiceId?: string
}

interface VoiceRequestBody {
  action: "tts" | "stt"
  text?: string
  audio?: string // base64 encoded audio
}

export function createVoiceHandler(options: CreateVoiceHandlerOptions) {
  const voiceId = options.voiceId || "21m00Tcm4TlvDq8ikWAM" // default: Rachel

  return async function handler(
    reqOrRequest: Request | { body?: VoiceRequestBody },
    res?: {
      setHeader: (k: string, v: string) => void
      end: (s: string | Buffer) => void
      statusCode?: number
    }
  ) {
    try {
      let body: VoiceRequestBody

      if (res && typeof res.end === "function") {
        body = (reqOrRequest as { body: VoiceRequestBody }).body
      } else {
        body = (await (reqOrRequest as Request).json()) as VoiceRequestBody
      }

      if (body.action === "tts") {
        return handleTTS(body.text || "", voiceId, options.apiKey, res)
      } else if (body.action === "stt") {
        return handleSTT(body.audio || "", options.apiKey, res)
      } else {
        throw new Error('Invalid action. Use "tts" or "stt".')
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Voice handler error"

      if (res && typeof res.end === "function") {
        res.statusCode = 500
        res.setHeader("Content-Type", "application/json")
        res.end(JSON.stringify({ error: message }))
        return
      }

      return new Response(JSON.stringify({ error: message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    }
  }
}

async function handleTTS(
  text: string,
  voiceId: string,
  apiKey: string,
  res?: { setHeader: (k: string, v: string) => void; end: (s: string | Buffer) => void }
) {
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_turbo_v2_5",
      }),
    }
  )

  if (!response.ok) {
    throw new Error(`ElevenLabs TTS error: ${response.status}`)
  }

  const audioBuffer = await response.arrayBuffer()
  const base64 = Buffer.from(audioBuffer).toString("base64")

  if (res && typeof res.end === "function") {
    res.setHeader("Content-Type", "application/json")
    res.end(JSON.stringify({ audio: base64 }))
    return
  }

  return new Response(JSON.stringify({ audio: base64 }), {
    headers: { "Content-Type": "application/json" },
  })
}

async function handleSTT(
  audioBase64: string,
  apiKey: string,
  res?: { setHeader: (k: string, v: string) => void; end: (s: string | Buffer) => void }
) {
  const audioBuffer = Buffer.from(audioBase64, "base64")

  const formData = new FormData()
  formData.append("file", new Blob([audioBuffer], { type: "audio/webm" }), "audio.webm")
  formData.append("model_id", "scribe_v2")
  formData.append("language_code", "eng")

  const response = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
    },
    body: formData,
  })

  if (!response.ok) {
    throw new Error(`ElevenLabs STT error: ${response.status}`)
  }

  const data = (await response.json()) as { text: string }

  if (res && typeof res.end === "function") {
    res.setHeader("Content-Type", "application/json")
    res.end(JSON.stringify({ text: data.text }))
    return
  }

  return new Response(JSON.stringify({ text: data.text }), {
    headers: { "Content-Type": "application/json" },
  })
}
