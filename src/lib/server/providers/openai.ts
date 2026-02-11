import type { ProviderCallParams, ChatResponse } from "../types";

export async function callOpenAI(
  params: ProviderCallParams,
): Promise<ChatResponse> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let OpenAI: any;

  try {
    const mod = await import("openai");
    OpenAI = mod.default ?? mod.OpenAI;
  } catch {
    throw new Error(
      'The "openai" package is required for the OpenAI provider. Install it with: npm install openai',
    );
  }

  const client = new OpenAI({ apiKey: params.apiKey });
  const model = params.model || "gpt-5-nano";

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: params.systemPrompt },
      ...params.messages,
    ],
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content || "{}";
  return JSON.parse(content) as ChatResponse;
}
