import type {
  CreateHandlerOptions,
  ChatRequest,
  ChatResponse,
  ProviderCallParams,
} from "./types"
import { buildSystemPrompt } from "./prompt"

type ProviderFn = (params: ProviderCallParams) => Promise<ChatResponse>

function getProvider(provider: string): ProviderFn {
  switch (provider) {
    case "openai":
      return async (params) => {
        const { callOpenAI } = await import("./providers/openai")
        return callOpenAI(params)
      }
    case "anthropic":
      return async (params) => {
        const { callAnthropic } = await import("./providers/anthropic")
        return callAnthropic(params)
      }
    case "google":
      return async (params) => {
        const { callGoogle } = await import("./providers/google")
        return callGoogle(params)
      }
    default:
      throw new Error(
        `Unknown provider: ${provider}. Supported: openai, anthropic, google`
      )
  }
}

interface QuestionGenerationRequest {
  action: "generate-question"
  field: {
    name: string
    label: string
    type: string
    required?: boolean
    options?: string[]
  }
  short?: boolean
  context?: string
}

async function processGenerateQuestion(
  body: QuestionGenerationRequest,
  options: CreateHandlerOptions
): Promise<{ question: string }> {
  const { provider, apiKey, model } = options
  const { field, short, context } = body

  let prompt = ""
  if (context) {
    prompt += `Context: This is a form for "${context}".\n\n`
  }
  prompt += `Generate a single short, friendly question to ask the user for their "${field.label}".`
  prompt += ` The field type is "${field.type}".`
  if (field.required) prompt += ` This field is required.`
  else prompt += ` This field is optional — mention they can skip it.`
  if (field.options?.length && !short) {
    prompt += ` The available options are: ${field.options.join(", ")}.`
  }
  if (short) {
    prompt += ` Keep it very brief — just the question, no listing options.`
  }
  prompt += `\n\nRespond with a JSON object: { "message": "your question here", "fields": {} }`

  const providerFn = getProvider(provider)
  const response = await providerFn({
    apiKey,
    model,
    systemPrompt: "You generate short, natural-sounding form questions. Respond with JSON: { \"message\": \"your question\", \"fields\": {} }",
    messages: [{ role: "user", content: prompt }],
  })

  return { question: response.message }
}

async function processChat(
  body: ChatRequest,
  options: CreateHandlerOptions
): Promise<ChatResponse> {
  const { provider, apiKey, model } = options
  const { messages, fields } = body

  const systemPrompt = buildSystemPrompt(fields)
  const providerFn = getProvider(provider)

  return providerFn({
    apiKey,
    model,
    systemPrompt,
    messages,
  })
}

function sendResponse(
  data: unknown,
  res?: {
    setHeader: (k: string, v: string) => void
    end: (s: string) => void
    statusCode?: number
  }
) {
  if (res && typeof res.end === "function") {
    res.setHeader("Content-Type", "application/json")
    res.end(JSON.stringify(data))
    return
  }
  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  })
}

function sendError(
  message: string,
  res?: {
    setHeader: (k: string, v: string) => void
    end: (s: string) => void
    statusCode?: number
  }
) {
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

export function createHandler(options: CreateHandlerOptions) {
  return async function handler(
    reqOrRequest: Request | { body?: unknown },
    res?: {
      setHeader: (k: string, v: string) => void
      end: (s: string) => void
      statusCode?: number
    }
  ) {
    try {
      let body: Record<string, unknown>

      if (res && typeof res.end === "function") {
        body = (reqOrRequest as { body: Record<string, unknown> }).body
      } else {
        body = (await (reqOrRequest as Request).json()) as Record<string, unknown>
      }

      // Route by action
      if (body.action === "generate-question") {
        const result = await processGenerateQuestion(
          body as unknown as QuestionGenerationRequest,
          options
        )
        return sendResponse(result, res)
      }

      // Default: chat
      const result = await processChat(body as unknown as ChatRequest, options)
      return sendResponse(result, res)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Internal server error"
      return sendError(message, res)
    }
  }
}
