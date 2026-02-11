declare module "openai" {
  const OpenAI: any
  export default OpenAI
  export { OpenAI }
}

declare module "@anthropic-ai/sdk" {
  const Anthropic: any
  export default Anthropic
  export { Anthropic }
}

declare module "@google/generative-ai" {
  const GoogleGenerativeAI: any
  export { GoogleGenerativeAI }
}

declare module "@elevenlabs/client" {
  export const Conversation: {
    startSession: (opts: any) => Promise<{ endSession: () => Promise<void> }>
  }
}
