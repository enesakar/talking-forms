import type { ProviderCallParams, ChatResponse } from "../types"

export async function callGoogle(
  params: ProviderCallParams
): Promise<ChatResponse> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let GoogleGenerativeAI: any

  try {
    const mod = await import("@google/generative-ai")
    GoogleGenerativeAI = mod.GoogleGenerativeAI
  } catch {
    throw new Error(
      'The "@google/generative-ai" package is required for the Google provider. Install it with: npm install @google/generative-ai'
    )
  }

  const genAI = new GoogleGenerativeAI(params.apiKey)
  const model = genAI.getGenerativeModel({
    model: params.model || "gemini-2.0-flash",
    systemInstruction: params.systemPrompt,
    generationConfig: {
      responseMimeType: "application/json",
    },
  })

  const history = params.messages.slice(0, -1).map((m: { role: string; content: string }) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }))

  const chat = model.startChat({ history })
  const lastMessage = params.messages[params.messages.length - 1]
  const result = await chat.sendMessage(lastMessage.content)
  const content = result.response.text()

  return JSON.parse(content) as ChatResponse
}
