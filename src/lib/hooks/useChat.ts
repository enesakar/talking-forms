import { useState, useCallback, useRef, useEffect } from "react"
import type { Field, ChatMessage } from "../types"

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// ---- Fuzzy matching utilities ----

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim()
}

function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0) as number[])
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

function fuzzyMatchOption(input: string, options: string[]): string | null {
  const norm = normalize(input)
  if (!norm) return null

  const exact = options.find((o) => normalize(o) === norm)
  if (exact) return exact

  const substring = options.filter((o) => normalize(o).includes(norm) || norm.includes(normalize(o)))
  if (substring.length === 1) return substring[0]

  let bestMatch: string | null = null
  let bestDist = Infinity
  for (const opt of options) {
    const dist = levenshtein(norm, normalize(opt))
    const threshold = Math.max(2, Math.floor(normalize(opt).length * 0.3))
    if (dist < bestDist && dist <= threshold) {
      bestDist = dist
      bestMatch = opt
    }
  }

  return bestMatch
}

function formatOptionsList(options: string[]): string {
  const last = options[options.length - 1]
  const rest = options.slice(0, -1).join(", ")
  return options.length > 1 ? `${rest}, or ${last}` : last
}

// ---- Question cache (persists across hook instances in same session) ----

const questionCache = new Map<string, string>()
const pendingFetches = new Map<string, Promise<string>>()

function fieldCacheKey(field: Field): string {
  return `${field.name}:${field.type}:${field.label}:${field.required ?? false}:${(field.options || []).join(",")}`
}

async function fetchQuestion(endpoint: string, field: Field, short: boolean, context?: string): Promise<string> {
  const key = fieldCacheKey(field)

  const cached = questionCache.get(key)
  if (cached) return cached

  const pending = pendingFetches.get(key)
  if (pending) return pending

  const promise = (async () => {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate-question",
          field: {
            name: field.name,
            label: field.label,
            type: field.type,
            required: field.required,
            options: field.options,
          },
          short,
          context,
        }),
      })

      if (!response.ok) throw new Error("Failed")

      const data = await response.json()
      const question = data.question
      questionCache.set(key, question)
      return question
    } finally {
      pendingFetches.delete(key)
    }
  })()

  pendingFetches.set(key, promise)
  return promise
}

// ---- Value extraction ----

function tryExtractValue(field: Field, input: string): { value: string; valid: boolean; error?: string } {
  const trimmed = input.trim()

  if (trimmed.toLowerCase() === "skip" || trimmed === "") {
    if (field.required) {
      return { value: "", valid: false, error: `${field.label} is required. Please provide a value.` }
    }
    return { value: "", valid: true }
  }

  if (field.type === "select" && field.options?.length) {
    const match = fuzzyMatchOption(trimmed, field.options)
    if (match) return { value: match, valid: true }

    const available = field.options.length <= 8
      ? `The options are: ${formatOptionsList(field.options)}.`
      : "Please choose from the list."
    return { value: "", valid: false, error: `I didn't catch that. ${available}` }
  }

  if (field.type === "email" && !EMAIL_REGEX.test(trimmed)) {
    return { value: trimmed, valid: false, error: "That doesn't look like a valid email. Please try again." }
  }

  if (field.type === "number") {
    const num = Number(trimmed)
    if (isNaN(num)) {
      return { value: "", valid: false, error: "Please enter a valid number." }
    }
    if (field.validation?.min !== undefined && num < field.validation.min) {
      return { value: "", valid: false, error: `Minimum value is ${field.validation.min}.` }
    }
    if (field.validation?.max !== undefined && num > field.validation.max) {
      return { value: "", valid: false, error: `Maximum value is ${field.validation.max}.` }
    }
  }

  if (field.validation?.pattern) {
    const regex = new RegExp(field.validation.pattern)
    if (!regex.test(trimmed)) {
      return { value: trimmed, valid: false, error: field.validation.message || "Invalid format. Please try again." }
    }
  }

  return { value: trimmed, valid: true }
}

function getAcknowledgement(field: Field, value: string): string {
  const acks = ["Got it!", "Thanks!", "Perfect!", "Great!"]
  const ack = acks[Math.floor(Math.random() * acks.length)]
  if (field.type === "select") return `${ack} ${value}.`
  return ack
}

// ---- Main hook ----

export function useChat(props: {
  endpoint: string
  fields: Field[]
  values: Record<string, string>
  context?: string
  chatGreeting?: string
  shortGreeting?: boolean
  setFieldValues: (updates: Record<string, string>) => void
}) {
  const { endpoint, fields, values, context, chatGreeting, shortGreeting, setFieldValues } = props
  const short = !!shortGreeting

  const fieldOrder = useRef(
    [...fields.filter((f) => f.required), ...fields.filter((f) => !f.required)]
  )

  const [currentFieldIndex, setCurrentFieldIndex] = useState(0)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const pendingField = currentFieldIndex < fieldOrder.current.length
    ? fieldOrder.current[currentFieldIndex].name
    : null

  const valuesRef = useRef(values)
  valuesRef.current = values

  // Generate greeting + first question on mount, prefetch second
  useEffect(() => {
    const ordered = fieldOrder.current

    if (chatGreeting) {
      setMessages([{ role: "assistant", content: chatGreeting }])
      setIsLoading(false)
      if (ordered[0]) fetchQuestion(endpoint, ordered[0], short, context)
      return
    }

    const first = ordered[0]
    if (!first) {
      setMessages([{ role: "assistant", content: "Hi! No fields to fill." }])
      setIsLoading(false)
      return
    }

    fetchQuestion(endpoint, first, short, context).then((question) => {
      if (short) {
        setMessages([{ role: "assistant", content: `Hi! ${question}` }])
      } else {
        const optional = fields.filter((f) => !f.required)
        let greeting = "Hi! I'll help you fill out this form.\n\n"
        greeting += `I'll ask you for: ${fields.map((f) => f.label).join(", ")}.`
        if (optional.length > 0) {
          greeting += ` ${optional.map((f) => f.label).join(", ")} ${optional.length === 1 ? "is" : "are"} optional — press Enter to skip.`
        }
        greeting += `\n\n${question}`
        setMessages([{ role: "assistant", content: greeting }])
      }
      setIsLoading(false)

      // Prefetch next
      if (ordered[1]) fetchQuestion(endpoint, ordered[1], short, context)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Prefetch N+2 whenever index advances
  useEffect(() => {
    const ordered = fieldOrder.current
    const prefetchIdx = currentFieldIndex + 2
    if (prefetchIdx < ordered.length) {
      fetchQuestion(endpoint, ordered[prefetchIdx], short, context)
    }
  }, [currentFieldIndex, endpoint, short])

  const sendMessage = useCallback(
    (content: string) => {
      const userMessage: ChatMessage = { role: "user", content }
      const ordered = fieldOrder.current

      if (currentFieldIndex >= ordered.length) {
        setMessages((prev) => [
          ...prev,
          userMessage,
          { role: "assistant", content: "All done! You can submit the form now." },
        ])
        return
      }

      const currentField = ordered[currentFieldIndex]
      const result = tryExtractValue(currentField, content)

      if (!result.valid) {
        setMessages((prev) => [
          ...prev,
          userMessage,
          { role: "assistant", content: result.error || "Please try again." },
        ])
        return
      }

      if (result.value) {
        setFieldValues({ [currentField.name]: result.value })
      }

      const nextIndex = currentFieldIndex + 1

      if (nextIndex >= ordered.length) {
        const allValues = { ...valuesRef.current, ...(result.value ? { [currentField.name]: result.value } : {}) }
        const summary = ordered
          .filter((f) => allValues[f.name])
          .map((f) => `  ${f.label}: ${allValues[f.name]}`)
          .join("\n")

        const confirmMsg = result.value
          ? `Got it${currentField.type === "select" ? `, ${result.value}` : ""}! Here's what I have:\n\n${summary}\n\nLook good? Hit Submit to confirm.`
          : `Here's what I have:\n\n${summary}\n\nLook good? Hit Submit to confirm.`

        setMessages((prev) => [...prev, userMessage, { role: "assistant", content: confirmMsg }])
        setCurrentFieldIndex(nextIndex)
      } else {
        const nextField = ordered[nextIndex]
        const ack = result.value
          ? getAcknowledgement(currentField, result.value)
          : "Skipped."

        // Check cache — should be there from prefetch
        const cached = questionCache.get(fieldCacheKey(nextField))
        if (cached) {
          setMessages((prev) => [
            ...prev,
            userMessage,
            { role: "assistant", content: `${ack} ${cached}` },
          ])
          setCurrentFieldIndex(nextIndex)
        } else {
          // Cache miss — show ack, wait for question
          setMessages((prev) => [...prev, userMessage])
          setIsLoading(true)
          fetchQuestion(endpoint, nextField, short, context).then((question) => {
            setMessages((prev) => [
              ...prev,
              { role: "assistant", content: `${ack} ${question}` },
            ])
            setIsLoading(false)
            setCurrentFieldIndex(nextIndex)
          })
        }
      }
    },
    [currentFieldIndex, setFieldValues, endpoint, short]
  )

  return {
    messages,
    isLoading,
    error: null as string | null,
    pendingField,
    sendMessage,
    answeredCount: currentFieldIndex,
    totalFields: fieldOrder.current.length,
  }
}
