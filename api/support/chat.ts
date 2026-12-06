import { HttpError, fail, json, readJson } from '../../server/http.ts'
import { runSousChef } from '../../server/assistant.ts'
import {
  addSupportMessage,
  createConversation,
  getConversation,
  listSupportMessages,
  touchConversation,
} from '../../server/support.ts'

/** Limite de mensagens do cliente por sessão, para proteger as chaves free do Groq. */
const MAX_MESSAGES_PER_SESSION = 25

interface ChatBody {
  sessionId?: string
  token?: string
  message?: string
}

/**
 * POST /api/support/chat
 *
 * Chat do Sous Chef. A sessão é anônima e identificada por um token opaco que o
 * navegador guarda; toda leitura/escrita no banco passa por aqui com service
 * role, então nenhum dado de pedido fica exposto ao cliente anônimo.
 */
async function handler(request: Request) {
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)

  try {
    const body = await readJson<ChatBody>(request)
    const text = typeof body?.message === 'string' ? body.message.trim() : ''

    if (!text) throw new HttpError(400, 'Escreva uma mensagem para o Sous Chef.')
    if (text.length > 1200) throw new HttpError(400, 'Mensagem muito longa. Resuma em até 1200 caracteres.')

    let conversation =
      body?.sessionId && body?.token ? await getConversation(body.sessionId, body.token) : null

    // Sessão resolvida começa um atendimento novo; sessão inválida também.
    if (!conversation || conversation.status === 'resolved') {
      conversation = await createConversation()
    }

    // O limite vale só para o atendimento automático: depois de transferido,
    // o cliente conversa com o humano sem gastar chamadas de IA.
    if (conversation.status === 'bot') {
      const history = await listSupportMessages(conversation.id, 200)
      const used = history.filter((message) => message.role === 'user').length
      if (used >= MAX_MESSAGES_PER_SESSION) {
        throw new HttpError(
          429,
          `Você chegou ao limite de ${MAX_MESSAGES_PER_SESSION} mensagens nesta conversa. Para continuar, fale com a loja pelo WhatsApp.`,
        )
      }
    }

    await addSupportMessage(conversation.id, 'user', text)
    await touchConversation(conversation.id)

    // Depois da transferência quem responde é o atendente humano do painel.
    if (conversation.status === 'waiting' || conversation.status === 'active') {
      return json({
        sessionId: conversation.id,
        token: conversation.token,
        status: conversation.status,
        reply: null,
      })
    }

    const result = await runSousChef(conversation)

    if (result.reply) await addSupportMessage(conversation.id, 'assistant', result.reply)
    await touchConversation(conversation.id)

    const updated = await getConversation(conversation.id, conversation.token)

    return json({
      sessionId: conversation.id,
      token: conversation.token,
      status: updated?.status ?? conversation.status,
      reply: result.reply,
    })
  } catch (error) {
    return fail(error)
  }
}

export default { fetch: handler }
