import { HttpError } from './http.ts'

export interface GroqToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

export interface GroqMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: GroqToolCall[]
  tool_call_id?: string
}

export interface GroqTool {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

interface GroqCompletion {
  choices?: {
    message?: {
      role?: string
      content?: string | null
      tool_calls?: GroqToolCall[]
    }
  }[]
}

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'

/** Chaves free do Groq: gpt-oss é o modelo indicado para esse plano. */
const MODEL = process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b'

function apiKeys() {
  return [process.env.GROQ_API_1, process.env.GROQ_API_2]
    .map((key) => key?.trim())
    .filter((key): key is string => Boolean(key))
}

let rotation = 0

export function groqConfigured() {
  return apiKeys().length > 0
}

/**
 * Chama o Groq alternando entre GROQ_API_1 e GROQ_API_2 a cada requisição.
 * Se uma chave falhar (limite, chave inválida), tenta a outra antes de desistir.
 */
export async function groqChat(messages: GroqMessage[], tools: GroqTool[]): Promise<GroqMessage> {
  const keys = apiKeys()
  if (keys.length === 0) {
    throw new HttpError(503, 'O Sous Chef está offline: configure GROQ_API_1 e GROQ_API_2 na Vercel.')
  }

  const start = rotation++ % keys.length
  let lastError: unknown = null

  for (let attempt = 0; attempt < keys.length; attempt++) {
    const key = keys[(start + attempt) % keys.length]
    try {
      const response = await fetch(GROQ_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: MODEL,
          messages,
          tools,
          tool_choice: 'auto',
          temperature: 0.5,
          max_tokens: 900,
        }),
      })

      if (!response.ok) {
        const detail = await response.text()
        throw new Error(`Groq ${response.status}: ${detail.slice(0, 300)}`)
      }

      const data = (await response.json()) as GroqCompletion
      const message = data.choices?.[0]?.message
      if (!message) throw new Error('Resposta vazia do Groq.')

      return {
        role: 'assistant',
        content: typeof message.content === 'string' ? message.content : '',
        tool_calls: message.tool_calls ?? [],
      }
    } catch (error) {
      lastError = error
      console.error('[groq] falha com uma das chaves:', error)
    }
  }

  console.error('[groq] todas as chaves falharam:', lastError)
  throw new HttpError(502, 'O Sous Chef não conseguiu responder agora. Tente de novo em instantes.')
}
