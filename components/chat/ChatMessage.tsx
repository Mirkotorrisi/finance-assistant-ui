'use client'

import { cn } from "@/lib/utils"
import { Message, TextPart, ToolCallPart, ToolResultPart, UiMetadataPart } from "@/lib/types/chat"
import { UIRenderer } from "@/components/generated/UIRenderer"
import { Bot, User } from "lucide-react"
import { useTranslation } from "@/lib/i18n"

interface ChatMessageProps {
  message: Message
  isStreaming?: boolean
}

export function ChatMessage({ message, isStreaming = false }: ChatMessageProps) {
  const { t } = useTranslation()
  const isUser = message.role === 'user'

  return (
    <div className={cn("animate-enter flex gap-3", isUser ? "flex-row-reverse" : "flex-row")}>
      {/* Avatar */}
      <div className={cn(
        "flex h-8 w-8 shrink-0 rounded-full items-center justify-center",
        isUser
          ? "bg-primary text-primary-foreground"
          : "bg-muted border border-border text-muted-foreground"
      )}>
        {isUser
          ? <User className="h-4 w-4" />
          : <Bot className="h-4 w-4" />
        }
      </div>

      {/* Message content */}
      <div className={cn(
        "flex flex-col gap-2 min-w-0",
        isUser ? "items-end max-w-[75%]" : "items-start max-w-[85%]"
      )}>
        {message.parts.map((part, index) => {
          if (part.type === 'text') {
            const textPart = part as TextPart
            return (
              <div
                key={index}
                className={cn(
                  "rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                  isUser
                    ? "bg-primary text-primary-foreground rounded-tr-sm"
                    : "bg-card border border-border/80 text-foreground rounded-tl-sm shadow-card"
                )}
              >
                <p className="whitespace-pre-wrap break-words">{textPart.text}</p>
                {isStreaming && index === message.parts.length - 1 && (
                  <span className="inline-block w-1.5 h-4 ml-1 bg-current animate-pulse rounded-full align-middle" />
                )}
              </div>
            )
          }

          if (part.type === 'tool-call') {
            const toolCallPart = part as ToolCallPart
            return (
              <div key={index} className="flex items-center gap-1.5 text-xs text-muted-foreground italic px-1">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary/50 animate-pulse" />
                {toolCallPart.toolName === 'render_component' ? t('chat.preparingCard') : t('chat.calling', { toolName: toolCallPart.toolName })}
              </div>
            )
          }

          if (part.type === 'tool-result') {
            const toolResultPart = part as ToolResultPart
            if (toolResultPart.isError && toolResultPart.result === 'interrupted') {
              return (
                <p key={index} className="px-1 text-xs italic text-muted-foreground">{t('chat.interrupted')}</p>
              )
            }
            if (toolResultPart.isError) {
              return (
                <div key={index} className="rounded-xl bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm">
                  <p className="font-semibold text-destructive mb-1">{t('chat.toolError')}</p>
                  <p className="text-destructive/80">{typeof toolResultPart.result === 'string' ? toolResultPart.result : JSON.stringify(toolResultPart.result)}</p>
                </div>
              )
            }
            return null
          }

          if (part.type === 'ui-metadata') {
            const uiMetadataPart = part as UiMetadataPart
            return (
              <div key={index} className="w-full">
                <UIRenderer plan={uiMetadataPart.uiMetadata} />
              </div>
            )
          }

          return null
        })}
      </div>
    </div>
  )
}
