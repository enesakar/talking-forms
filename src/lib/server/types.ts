export type Provider = "openai" | "anthropic" | "google"

export interface CreateHandlerOptions {
  provider: Provider
  apiKey: string
  model?: string
}

export interface ProviderCallParams {
  apiKey: string
  model?: string
  systemPrompt: string
  messages: Array<{ role: "user" | "assistant"; content: string }>
}

export type { ChatMessage, ChatRequest, ChatResponse, FieldWithValue } from "../types"
