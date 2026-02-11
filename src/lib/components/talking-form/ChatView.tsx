import * as React from "react"
import { useRef, useEffect, useMemo } from "react"
import { Button } from "../ui/button"
import { Input } from "../ui/input"
import { useChat } from "../../hooks/useChat"
import { SendIcon, CheckIcon, LoaderIcon } from "../../icons"
import { cn } from "../../utils"
import type { Field } from "../../types"

const SELECT_CHIP_THRESHOLD = 8

interface ChatViewProps {
  fields: Field[]
  values: Record<string, string>
  endpoint: string
  context?: string
  chatGreeting?: string
  setFieldValues: (updates: Record<string, string>) => void
  onSubmit: () => Promise<void>
  requiredFieldsFilled: boolean
  isSubmitting: boolean
  isSubmitted: boolean
}

export function ChatView({
  fields,
  values,
  endpoint,
  context,
  chatGreeting,
  setFieldValues,
  onSubmit,
  requiredFieldsFilled,
  isSubmitting,
  isSubmitted,
}: ChatViewProps) {
  const { messages, isLoading, pendingField, sendMessage, answeredCount, totalFields } = useChat({
    endpoint,
    fields,
    values,
    context,
    chatGreeting,
    setFieldValues,
  })

  const [input, setInput] = React.useState("")
  const [searchQuery, setSearchQuery] = React.useState("")
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Determine if we're in select mode and what kind
  const pendingSelectField = useMemo(() => {
    if (!pendingField) return null
    const field = fields.find((f) => f.name === pendingField)
    if (!field || field.type !== "select" || !field.options?.length) return null
    return field
  }, [pendingField, fields])

  const isChipMode = pendingSelectField && pendingSelectField.options!.length <= SELECT_CHIP_THRESHOLD
  const isSearchMode = pendingSelectField && pendingSelectField.options!.length > SELECT_CHIP_THRESHOLD

  const filteredOptions = useMemo(() => {
    if (!isSearchMode || !pendingSelectField?.options) return []
    if (!searchQuery.trim()) return pendingSelectField.options.slice(0, 20)
    const q = searchQuery.toLowerCase()
    return pendingSelectField.options.filter((opt) => opt.toLowerCase().includes(q)).slice(0, 20)
  }, [isSearchMode, pendingSelectField, searchQuery])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isLoading])

  useEffect(() => {
    if (isSearchMode) {
      searchInputRef.current?.focus()
    } else {
      inputRef.current?.focus()
    }
  }, [isSearchMode, pendingField])

  const handleSend = () => {
    if (isLoading) return
    const message = input.trim() || "skip"
    setInput("")
    sendMessage(message)
  }

  const handleSelectOption = (option: string) => {
    if (isLoading) return
    setSearchQuery("")
    sendMessage(option)
  }

  return (
    <div className="flex flex-col pt-4">
      <div className="flex flex-col gap-3 overflow-y-auto max-h-80 min-h-48 px-1 py-2">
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

        {isLoading && (
          <div className="self-start bg-muted rounded-lg px-3 py-2 text-sm text-muted-foreground">
            <span className="inline-flex gap-1">
              <span className="animate-bounce [animation-delay:0ms]">.</span>
              <span className="animate-bounce [animation-delay:150ms]">.</span>
              <span className="animate-bounce [animation-delay:300ms]">.</span>
            </span>
          </div>
        )}

        {/* Chip buttons for small select sets */}
        {isChipMode && !isLoading && (
          <div className="flex flex-wrap gap-1.5 self-start">
            {pendingSelectField!.options!.map((option) => (
              <button
                key={option}
                onClick={() => handleSelectOption(option)}
                className="rounded-full border border-input bg-background px-3 py-1 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
              >
                {option}
              </button>
            ))}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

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

      {requiredFieldsFilled && !isSubmitted && (
        <div className="pt-3">
          <Button
            onClick={onSubmit}
            className="w-full"
            disabled={isSubmitting}
          >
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

      {/* Searchable combobox for large select sets */}
      {isSearchMode && !isLoading && !isSubmitted ? (
        <div className="pt-3 space-y-1">
          <div className="flex gap-2">
            <Input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${pendingSelectField!.label.toLowerCase()}...`}
              disabled={isSubmitted}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => { setSearchQuery(""); sendMessage("skip") }}
              disabled={isLoading}
            >
              Skip
            </Button>
          </div>
          {filteredOptions.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-md border bg-background">
              {filteredOptions.map((option) => (
                <button
                  key={option}
                  onClick={() => handleSelectOption(option)}
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground transition-colors"
                >
                  {option}
                </button>
              ))}
            </div>
          )}
          {searchQuery && filteredOptions.length === 0 && (
            <div className="px-3 py-2 text-sm text-muted-foreground">
              No matches found
            </div>
          )}
        </div>
      ) : (
        <div className="flex gap-2 pt-3">
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
            placeholder="Type a message or press Enter to skip..."
            disabled={isLoading || isSubmitted}
          />
          <Button
            size="icon"
            onClick={handleSend}
            disabled={isLoading || isSubmitted}
          >
            <SendIcon className="size-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
