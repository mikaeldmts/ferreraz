import { groqChat, type GroqMessage, type GroqTool } from './groq.ts'
import { findOrderByCode, listAvailableProducts } from './supabaseAdmin.ts'
import { listSupportMessages, updateConversation, type SupportConversation } from './support.ts'

const STATUS_LABEL: Record<string, string> = {
  received: 'Recebido — aguardando a loja aceitar',
  preparing: 'Na chapa — seu pedido está sendo preparado',
  out_for_delivery: 'Saiu para entrega',
  completed: 'Concluído',
  canceled: 'Cancelado',
}

const DELIVERY_LABEL: Record<string, string> = {
  delivery: 'Entrega',
  pickup: 'Retirada no local',
}

const MAX_TOOL_ROUNDS = 4

const TOOLS: GroqTool[] = [
  {
    type: 'function',
    function: {
      name: 'consultar_pedido',
      description:
        'Consulta o status de um pedido pelo CÓDIGO aleatório de 7 caracteres (ex.: 0E01928). Nunca aceite o número sequencial do pedido (#3, #12).',
      parameters: {
        type: 'object',
        properties: {
          codigo: {
            type: 'string',
            description: 'Código do pedido informado pelo cliente (6 a 10 letras/números, ex.: 0E01928).',
          },
        },
        required: ['codigo'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'transferir_para_atendente',
      description:
        'Transfere a conversa para um atendente humano no painel da loja. Só chame DEPOIS de perguntar "Antes de te transferir, me conte sobre seu problema" e o cliente descrever o que aconteceu. Nunca transfira antes disso.',
      parameters: {
        type: 'object',
        properties: {
          resumo_problema: {
            type: 'string',
            description:
              'Resumo claro do problema contado pelo cliente, incluindo o código do pedido se houver.',
          },
          nome_cliente: { type: 'string', description: 'Nome do cliente, se ele informou.' },
          telefone_cliente: { type: 'string', description: 'WhatsApp do cliente, se ele informou.' },
        },
        required: ['resumo_problema'],
      },
    },
  },
]

function systemPrompt(products: { name: string; description: string | null; price: number }[]) {
  const menu = products
    .map((product) => `- ${product.name}: R$ ${product.price.toFixed(2).replace('.', ',')}${product.description ? ` — ${product.description}` : ''}`)
    .join('\n')

  return `Você é o Sous Chef, o atendente virtual da Toca do Coelho, uma hamburgueria artesanal. Fale português do Brasil, de forma simpática, curta e direta. Use no máximo 4 frases por resposta.

Você ajuda o cliente a:
1. Consultar o status de um pedido.
2. Escolher itens do cardápio.
3. Resolver problemas com pedidos — e, quando necessário, transferir para um atendente humano no painel da loja.

REGRA DE SEGURANÇA DOS PEDIDOS (obrigatória):
- Só consulte pedidos pelo CÓDIGO aleatório de 7 caracteres que aparece na confirmação (ex.: #0E01928).
- NUNCA aceite, repita ou consulte o número sequencial do pedido (#3, #12, "pedido 3"). Se o cliente mandar só um número curto, diga que por segurança esse número não serve para consulta e peça o código de 7 caracteres.
- Nunca invente status, itens ou prazos. Se o código não for encontrado, peça para conferir na confirmação do pedido.
- Só fale sobre o pedido do código informado; não peça CPF, endereço ou dados sensíveis.

TRANSFERÊNCIA PARA ATENDENTE:
- Quando o cliente tiver um problema com um pedido, SEMPRE pergunte primeiro: "Antes de te transferir, me conte sobre seu problema".
- Só chame a ferramenta transferir_para_atendente depois que o cliente contar o que aconteceu e você tiver um resumo do problema.
- Depois de transferir, avise que um atendente humano vai continuar a conversa por aqui mesmo.

CARDÁPIO DISPONÍVEL AGORA (use para ajudar na escolha, sem inventar itens):
${menu || '- Cardápio indisponível no momento.'}

Se o cliente só cumprimentar, se apresente como Sous Chef e pergunte como pode ajudar.`
}

interface ToolResult {
  content: string
  transferred: boolean
}

async function executeTool(
  name: string,
  rawArguments: string,
  conversation: SupportConversation,
): Promise<ToolResult> {
  let args: Record<string, unknown> = {}
  try {
    args = JSON.parse(rawArguments || '{}') as Record<string, unknown>
  } catch {
    args = {}
  }

  if (name === 'consultar_pedido') {
    const code = String(args.codigo ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')

    if (!/^[A-Z0-9]{6,10}$/.test(code)) {
      return {
        content:
          'Código inválido. Explique ao cliente que o número do pedido não serve para consulta e peça o código de 7 caracteres que aparece na confirmação (ex.: 0E01928).',
        transferred: false,
      }
    }

    const order = await findOrderByCode(code)
    if (!order) {
      return {
        content: `Nenhum pedido encontrado com o código #${code}. Peça ao cliente para conferir o código na confirmação do pedido.`,
        transferred: false,
      }
    }

    return {
      content: JSON.stringify({
        codigo: `#${order.order_code}`,
        status: STATUS_LABEL[order.status] ?? order.status,
        modalidade: DELIVERY_LABEL[order.delivery_type] ?? order.delivery_type,
        total: Number(order.total),
        itens: (order.order_items ?? []).map((item) => ({
          quantidade: item.quantity,
          item: item.product_name,
          adicionais: (item.addons ?? []).map((addon) => addon.name).filter(Boolean),
        })),
        criado_em: order.created_at,
      }),
      transferred: false,
    }
  }

  if (name === 'transferir_para_atendente') {
    const summary = String(args.resumo_problema ?? '').trim()
    if (summary.length < 20) {
      return {
        content:
          'Não transfira ainda. Pergunte ao cliente "Antes de te transferir, me conte sobre seu problema" e espere ele descrever o problema com detalhes.',
        transferred: false,
      }
    }

    const name = String(args.nome_cliente ?? '').trim()
    const phone = String(args.telefone_cliente ?? '').trim()

    await updateConversation(conversation.id, {
      status: 'waiting',
      transfer_summary: summary.slice(0, 1000),
      ...(name ? { customer_name: name.slice(0, 120) } : {}),
      ...(phone ? { customer_phone: phone.slice(0, 40) } : {}),
    })

    return {
      content:
        'Atendimento transferido para a fila do painel administrativo. Avise o cliente que um atendente humano vai responder por aqui.',
      transferred: true,
    }
  }

  return { content: 'Ferramenta desconhecida.', transferred: false }
}

export interface SousChefResult {
  reply: string
  transferred: boolean
}

/** Roda o Sous Chef com o histórico da conversa e as ferramentas de pedido/transferência. */
export async function runSousChef(conversation: SupportConversation): Promise<SousChefResult> {
  // Toda a conversa entra como contexto (o limite de mensagens por sessão já
  // mantém o histórico pequeno e protege as chaves free do Groq).
  const [products, history] = await Promise.all([
    listAvailableProducts(),
    listSupportMessages(conversation.id, 1000),
  ])

  const messages: GroqMessage[] = [{ role: 'system', content: systemPrompt(products) }]
  for (const message of history) {
    if (message.role === 'agent' || message.role === 'system') continue
    messages.push({
      role: message.role === 'user' ? 'user' : 'assistant',
      content: message.content,
    })
  }

  let transferred = false

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const reply = await groqChat(messages, TOOLS)
    messages.push(reply)

    const calls = reply.tool_calls ?? []
    if (calls.length === 0) {
      return {
        reply: reply.content.trim() || fallbackReply(transferred),
        transferred,
      }
    }

    for (const call of calls) {
      const result = await executeTool(call.function.name, call.function.arguments, conversation)
      if (result.transferred) transferred = true
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: result.content,
      })
    }
  }

  return { reply: fallbackReply(transferred), transferred }
}

function fallbackReply(transferred: boolean) {
  return transferred
    ? 'Pronto! Passei seu caso para um atendente humano. Ele continua a conversa por aqui mesmo, pode escrever que a mensagem chega para ele.'
    : 'Me conta um pouco mais para eu poder ajudar? Você pode perguntar sobre o status de um pedido ou sobre os itens do cardápio.'
}
