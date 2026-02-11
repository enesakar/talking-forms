import { useState, useCallback, useMemo } from "react"
import type { Field, FormData } from "../types"

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function useTalkingForm(props: {
  fields: Field[]
  onSubmit: (data: FormData) => void | Promise<void>
  onFieldChange?: (name: string, value: string) => void
}) {
  const { fields, onSubmit, onFieldChange } = props

  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const field of fields) {
      initial[field.name] = ""
    }
    return initial
  })

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)

  const setFieldValue = useCallback(
    (name: string, value: string) => {
      setValues((prev) => ({ ...prev, [name]: value }))
      setErrors((prev) => {
        if (!prev[name]) return prev
        const next = { ...prev }
        delete next[name]
        return next
      })
      onFieldChange?.(name, value)
    },
    [onFieldChange]
  )

  const setFieldValues = useCallback(
    (updates: Record<string, string>) => {
      setValues((prev) => ({ ...prev, ...updates }))
      setErrors((prev) => {
        const next = { ...prev }
        for (const name of Object.keys(updates)) {
          delete next[name]
        }
        return next
      })
      if (onFieldChange) {
        for (const [name, value] of Object.entries(updates)) {
          onFieldChange(name, value)
        }
      }
    },
    [onFieldChange]
  )

  const validateField = useCallback(
    (name: string): boolean => {
      const field = fields.find((f) => f.name === name)
      if (!field) return true

      const value = values[name] || ""

      if (field.required && !value.trim()) {
        setErrors((prev) => ({
          ...prev,
          [name]: `${field.label} is required`,
        }))
        return false
      }

      if (value && field.type === "email" && !EMAIL_REGEX.test(value)) {
        setErrors((prev) => ({
          ...prev,
          [name]: field.validation?.message || "Please enter a valid email",
        }))
        return false
      }

      if (value && field.validation) {
        const { min, max, pattern, message } = field.validation

        if (field.type === "number") {
          const num = Number(value)
          if (min !== undefined && num < min) {
            setErrors((prev) => ({
              ...prev,
              [name]: message || `Minimum value is ${min}`,
            }))
            return false
          }
          if (max !== undefined && num > max) {
            setErrors((prev) => ({
              ...prev,
              [name]: message || `Maximum value is ${max}`,
            }))
            return false
          }
        }

        if (min !== undefined && field.type !== "number" && value.length < min) {
          setErrors((prev) => ({
            ...prev,
            [name]: message || `Minimum length is ${min}`,
          }))
          return false
        }

        if (max !== undefined && field.type !== "number" && value.length > max) {
          setErrors((prev) => ({
            ...prev,
            [name]: message || `Maximum length is ${max}`,
          }))
          return false
        }

        if (pattern) {
          const regex = new RegExp(pattern)
          if (!regex.test(value)) {
            setErrors((prev) => ({
              ...prev,
              [name]: message || `Invalid format`,
            }))
            return false
          }
        }
      }

      setErrors((prev) => {
        if (!prev[name]) return prev
        const next = { ...prev }
        delete next[name]
        return next
      })
      return true
    },
    [fields, values]
  )

  const validateAll = useCallback((): boolean => {
    let allValid = true
    const newErrors: Record<string, string> = {}

    for (const field of fields) {
      const value = values[field.name] || ""

      if (field.required && !value.trim()) {
        newErrors[field.name] = `${field.label} is required`
        allValid = false
        continue
      }

      if (value && field.type === "email" && !EMAIL_REGEX.test(value)) {
        newErrors[field.name] =
          field.validation?.message || "Please enter a valid email"
        allValid = false
        continue
      }

      if (value && field.validation?.pattern) {
        const regex = new RegExp(field.validation.pattern)
        if (!regex.test(value)) {
          newErrors[field.name] =
            field.validation.message || "Invalid format"
          allValid = false
        }
      }
    }

    setErrors(newErrors)
    return allValid
  }, [fields, values])

  const handleSubmit = useCallback(async () => {
    if (!validateAll()) return

    setIsSubmitting(true)
    try {
      await onSubmit(values)
      setIsSubmitted(true)
    } finally {
      setIsSubmitting(false)
    }
  }, [validateAll, onSubmit, values])

  const requiredFieldsFilled = useMemo(() => {
    return fields
      .filter((f) => f.required)
      .every((f) => (values[f.name] || "").trim() !== "")
  }, [fields, values])

  const emptyRequiredFields = useMemo(() => {
    return fields
      .filter((f) => f.required && !(values[f.name] || "").trim())
      .map((f) => f.name)
  }, [fields, values])

  return {
    values,
    errors,
    isSubmitting,
    isSubmitted,
    setFieldValue,
    setFieldValues,
    validateField,
    validateAll,
    handleSubmit,
    requiredFieldsFilled,
    emptyRequiredFields,
  }
}
