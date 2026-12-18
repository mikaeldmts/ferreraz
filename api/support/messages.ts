import { HttpError, fail, json } from '../../server/http.ts'
import { getConversation, listSupportMessages } from '../../server/support.ts'

/**
 * GET /api/support/messages?sessionId=<id>&token=<token>
 *
 * O cliente usa isto para acompanhar as respostas do atendente humano depois
 * que a conversa foi transferida do Sous Chef.
 */
async function handler(request: Request) {
  if (request.method !== 'GET') return json({ error: 'Método não permitido.' }, 405)

  try {
    const url = new URL(request.url)
    const sessionId = url.searchParams.get('sessionId')?.trim() ?? ''
    const token = url.searchParams.get('token')?.trim() ?? ''

    const conversation = await getConversation(sessionId, token)
    if (!conversation) throw new HttpError(404, 'Atendimento não encontrado.')

    const messages = await listSupportMessages(conversation.id, 200)

    return json({
      status: conversation.status,
      transferSummary: conversation.transfer_summary,
      messages: messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        created_at: message.created_at,
      })),
    })
  } catch (error) {
    return fail(error)
  }
}

export default { fetch: handler }
