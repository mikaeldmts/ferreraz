/** Cliente do chat do Sous Chef. O token da sessão fica só neste navegador. */

export type SupportStatus = 'bot' | 'waiting' | 'active' | 'resolved'
export type SupportRole = 'user' | 'assistant' | 'agent' | 'system'

export interface SupportChatMessage {
  id: string
  role: SupportRole
  content: string
  created_at?: string
}

export interface StoredSupportSession {
  sessionId: string
  token: string
}

const STORAGE_KEY = 'ferreraz:support-session'

export function loadSupportSession(): StoredSupportSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredSupportSession>
    if (!parsed.sessionId || !parsed.token) return null
    return { sessionId: parsed.sessionId, token: parsed.token }
  } catch {
    return null
  }
}

export function saveSupportSession(session: StoredSupportSession) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  } catch {
    // Sem localStorage o chat funciona na sessão atual; só não lembra depois.
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { cache: 'no-store', ...init })
  } catch {
    throw new Error('Não conseguimos falar com o atendimento. Verifique sua conexão.')
  }

  const text = await response.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = null
  }

  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : 'O Sous Chef não conseguiu responder agora.'
    throw new Error(message)
  }

  if (!body || typeof body !== 'object') {
    throw new Error('Resposta inesperada do atendimento.')
  }

  return body as T
}

export interface ChatResponse {
  sessionId: string
  token: string
  status: SupportStatus
  reply: string | null
}

export function sendSupportChat(session: StoredSupportSession | null, message: string) {
  return request<ChatResponse>('/api/support/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: session?.sessionId,
      token: session?.token,
      message,
    }),
  })
}

export interface MessagesResponse {
  status: SupportStatus
  transferSummary: string | null
  messages: SupportChatMessage[]
}

export function fetchSupportMessages(session: StoredSupportSession) {
  const query = new URLSearchParams({ sessionId: session.sessionId, token: session.token })
  return request<MessagesResponse>(`/api/support/messages?${query}`)
}
