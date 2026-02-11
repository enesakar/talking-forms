import { Button } from "../ui/button"
import { FieldRenderer } from "./FieldRenderer"
import { CheckIcon, LoaderIcon } from "../../icons"
import type { Field } from "../../types"

interface FormViewProps {
  fields: Field[]
  values: Record<string, string>
  errors: Record<string, string>
  setFieldValue: (name: string, value: string) => void
  validateField: (name: string) => boolean
  onSubmit: () => Promise<void>
  isSubmitting: boolean
  isSubmitted: boolean
}

export function FormView({
  fields,
  values,
  errors,
  setFieldValue,
  validateField,
  onSubmit,
  isSubmitting,
  isSubmitted,
}: FormViewProps) {
  return (
    <form
      className="space-y-6 pt-6"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      {fields.map((field) => (
        <FieldRenderer
          key={field.name}
          field={field}
          value={values[field.name] || ""}
          error={errors[field.name]}
          onChange={(value) => setFieldValue(field.name, value)}
          onBlur={() => validateField(field.name)}
        />
      ))}

      <Button type="submit" className="w-full" disabled={isSubmitting || isSubmitted}>
        {isSubmitting ? (
          <>
            <LoaderIcon className="size-4 animate-spin" />
            Submitting...
          </>
        ) : isSubmitted ? (
          <>
            <CheckIcon className="size-4" />
            Submitted
          </>
        ) : (
          "Submit"
        )}
      </Button>
    </form>
  )
}
