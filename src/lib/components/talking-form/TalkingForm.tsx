import * as React from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { FormView } from "./FormView"
import { ChatView } from "./ChatView"
import { VoiceView } from "./VoiceView"
import { MessageSquareIcon, FileTextIcon, MicIcon } from "../../icons"
import { useTalkingForm } from "../../hooks/useTalkingForm"
import { cn } from "../../utils"
import type { TalkingFormProps } from "../../types"

export function TalkingForm({
  fields,
  endpoint,
  onSubmit,
  defaultView = "form",
  context,
  chatGreeting,
  voiceEndpoint,
  theme,
  onFieldChange,
  className,
}: TalkingFormProps) {
  const {
    values,
    errors,
    isSubmitting,
    isSubmitted,
    setFieldValue,
    setFieldValues,
    validateField,
    handleSubmit,
    requiredFieldsFilled,
  } = useTalkingForm({ fields, onSubmit, onFieldChange })

  const style = React.useMemo(() => {
    if (!theme) return undefined
    const vars: Record<string, string> = {}
    if (theme.primary) {
      vars["--primary"] = theme.primary
    }
    if (theme.radius) {
      vars["--radius"] = theme.radius
    }
    return vars
  }, [theme])

  return (
    <Card className={cn("w-full max-w-2xl", className)} style={style}>
      <CardHeader>
        <CardTitle>Talking Forms</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue={defaultView}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="form" className="gap-2">
              <FileTextIcon className="h-4 w-4" />
              Form
            </TabsTrigger>
            <TabsTrigger value="chat" className="gap-2">
              <MessageSquareIcon className="h-4 w-4" />
              Chat
            </TabsTrigger>
            <TabsTrigger value="voice" className="gap-2">
              <MicIcon className="h-4 w-4" />
              Voice
            </TabsTrigger>
          </TabsList>
          <TabsContent value="form" className="min-h-[28rem]">
            <FormView
              fields={fields}
              values={values}
              errors={errors}
              setFieldValue={setFieldValue}
              validateField={validateField}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              isSubmitted={isSubmitted}
            />
          </TabsContent>
          <TabsContent value="chat" className="min-h-[28rem]">
            <ChatView
              fields={fields}
              values={values}
              endpoint={endpoint}
              context={context}
              chatGreeting={chatGreeting}
              setFieldValues={setFieldValues}
              onSubmit={handleSubmit}
              requiredFieldsFilled={requiredFieldsFilled}
              isSubmitting={isSubmitting}
              isSubmitted={isSubmitted}
            />
          </TabsContent>
          <TabsContent value="voice" className="min-h-[28rem]">
            <VoiceView
              fields={fields}
              values={values}
              endpoint={endpoint}
              context={context}
              voiceEndpoint={voiceEndpoint}
              setFieldValues={setFieldValues}
              onSubmit={handleSubmit}
              requiredFieldsFilled={requiredFieldsFilled}
              isSubmitting={isSubmitting}
              isSubmitted={isSubmitted}
            />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
