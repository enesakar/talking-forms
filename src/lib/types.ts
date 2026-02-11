export type FieldType = "text" | "email" | "tel" | "number" | "textarea" | "select" | "date"

export interface FieldValidation {
  min?: number
  max?: number
  pattern?: string
  message?: string
}

export interface Field {
  name: string
  label: string
  type: FieldType
  required?: boolean
  placeholder?: string
  options?: string[]
  validation?: FieldValidation
}

export interface FieldWithValue extends Field {
  value: string | null
}

export interface TalkingFormTheme {
  primary?: string
  radius?: string
}

export interface TalkingFormProps {
  fields: Field[]
  endpoint: string
  onSubmit: (data: FormData) => void | Promise<void>
  defaultView?: "form" | "chat" | "voice"
  context?: string
  chatGreeting?: string
  voiceEndpoint?: string
  theme?: TalkingFormTheme
  onFieldChange?: (name: string, value: string) => void
  className?: string
}

export type FormData = Record<string, string>

export interface ChatMessage {
  role: "user" | "assistant"
  content: string
}

export interface ChatRequest {
  messages: ChatMessage[]
  fields: FieldWithValue[]
}

export interface ChatResponse {
  message: string
  fields: Record<string, string>
  pendingField?: string
}

export interface ValidationError {
  field: string
  message: string
}
