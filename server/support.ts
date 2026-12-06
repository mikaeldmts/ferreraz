import { HttpError } from './http.ts'
import { adminRest } from './supabaseAdmin.ts'

export type SupportStatus = 'bot' | 'waiting' | 'active' | 'resolved'
export type SupportRole = 'user' | 'assistant' | 'agent' | 'system'

export interface SupportConversation {
  id: string
  token: string
  status: SupportStatus
  transfer_summary: string | null
  customer_name: string | null
  customer_phone: string | null
  last_message_at: string
  created_at: string
}

export interface SupportMessage {
  id: string
  conversation_id: string
  role: SupportRole
  content: string
  created_at: string
}

export async function createConversation(): Promise<SupportConversation> {
  // Token opaco de 64 caracteres: é a credencial do cliente para ler a conversa.
  const token = `${crypto.randomUUID().replace(/-/g, '')}${crypto.randomUUID().replace(/-/g, '')}`
  const rows = await adminRest<SupportConversation[]>('/support_conversations', {
    method: 'POST',
    body: JSON.stringify({ token, status: 'bot' }),
  })
  const conversation = rows[0]
  if (!conversation) throw new HttpError(502, 'Não conseguimos abrir o atendimento agora.')
  return conversation
}

export async function getConversation(id: string, token: string): Promise<SupportConversation | null> {
  if (!/^[0-9a-f-]{32,40}$/i.test(id) || token.length < 20) return null
  const rows = await adminRest<SupportConversation[]>(
    `/support_conversations?select=*&id=eq.${encodeURIComponent(id)}&token=eq.${encodeURIComponent(
      token,
    )}&limit=1`,
  )
  return rows[0] ?? null
}

export async function addSupportMessage(
  conversationId: string,
  role: SupportRole,
  content: string,
): Promise<SupportMessage | null> {
  const rows = await adminRest<SupportMessage[]>('/support_messages', {
    method: 'POST',
    body: JSON.stringify({ conversation_id: conversationId, role, content }),
  })
  return rows[0] ?? null
}

export async function listSupportMessages(conversationId: string, limit = 200): Promise<SupportMessage[]> {
  return adminRest<SupportMessage[]>(
    `/support_messages?select=id,conversation_id,role,content,created_at&conversation_id=eq.${encodeURIComponent(
      conversationId,
    )}&order=created_at.asc&limit=${limit}`,
  )
}

export async function touchConversation(conversationId: string) {
  await adminRest(`/support_conversations?id=eq.${encodeURIComponent(conversationId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ last_message_at: new Date().toISOString() }),
  })
}

export async function updateConversation(
  conversationId: string,
  patch: Partial<
    Pick<SupportConversation, 'status' | 'transfer_summary' | 'customer_name' | 'customer_phone'>
  >,
) {
  await adminRest(`/support_conversations?id=eq.${encodeURIComponent(conversationId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ ...patch, last_message_at: new Date().toISOString() }),
  })
}
