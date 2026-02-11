import type { ProviderCallParams, ChatResponse } from "../types"

export async function callAnthropic(
  params: ProviderCallParams
): Promise<ChatResponse> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let Anthropic: any

  try {
    const mod = await import("@anthropic-ai/sdk")
    Anthropic = mod.default ?? mod.Anthropic
  } catch {
    throw new Error(
      'The "@anthropic-ai/sdk" package is required for the Anthropic provider. Install it with: npm install @anthropic-ai/sdk'
    )
  }

  const client = new Anthropic({ apiKey: params.apiKey })
  const model = params.model || "claude-sonnet-4-5-20250929"

  const response = await client.messages.create({
    model,
    max_tokens: 1024,
    system: params.systemPrompt,
    messages: params.messages.map((m: { role: string; content: string }) => ({
      role: m.role,
      content: m.content,
    })),
  })

  const content =
    response.content[0]?.type === "text" ? response.content[0].text : "{}"
  return JSON.parse(content || "{}") as ChatResponse
}
