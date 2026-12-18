import { HttpError, fail, json, readJson, siteOrigin } from '../../server/http.ts'
import { createCardPayment, createPixPayment, toPaymentStatus } from '../../server/mercadopago.ts'
import { fetchOrder, saveOrderPayment, type OrderRow } from '../../server/supabaseAdmin.ts'
import type { OnlinePaymentMethod, OrderPaymentInfo } from '../../src/lib/types.ts'

interface RequestBody {
  orderId?: string
  method?: OnlinePaymentMethod
  card?: {
    token?: string
    paymentMethodId?: string
    issuerId?: string | null
    installments?: number
    payerEmail?: string
    identification?: { type?: string; number?: string }
  }
}

const orderCode = (code: string | null, orderNumber: number) =>
  code ? `#${code}` : `#${String(orderNumber).padStart(4, '0')}`

/** E-mail do pagador: o pedido não coleta e-mail, então derivamos do WhatsApp. */
function payerEmail(provided: string | undefined, order: OrderRow) {
  const clean = provided?.trim()
  if (clean && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) return clean
  const digits = order.customer_phone.replace(/\D/g, '')
  return `${digits || 'cliente'}@tocadocoelho.com.br`
}

function splitName(fullName: string) {
  const parts = fullName.trim().split(/\s+/)
  return {
    firstName: parts[0] ?? 'Cliente',
    lastName: parts.length > 1 ? parts.slice(1).join(' ') : null,
  }
}

function alreadyApproved(order: OrderRow) {
  const raw = order.raw_payload
  if (!raw || typeof raw !== 'object') return false
  const payment = (raw as Record<string, unknown>).payment
  return Boolean(payment && typeof payment === 'object' && (payment as { status?: string }).status === 'approved')
}

/**
 * POST /api/payments/create
 *
 * Cobrança transparente: o valor é sempre lido do pedido no banco (nunca do
 * browser) e o pagamento nasce vinculado por `external_reference`.
 */
async function handler(request: Request) {
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)

  try {
    const body = await readJson<RequestBody>(request)
    const orderId = typeof body?.orderId === 'string' ? body.orderId.trim() : ''
    if (!/^[0-9a-f-]{32,36}$/i.test(orderId)) throw new HttpError(400, 'Pedido inválido para cobrança.')

    const method = body?.method
    if (method !== 'pix' && method !== 'card') throw new HttpError(400, 'Forma de pagamento inválida.')

    const order = await fetchOrder(orderId)
    if (!order) throw new HttpError(404, 'Pedido não encontrado para cobrança.')
    if (order.status === 'canceled') throw new HttpError(409, 'Esse pedido foi cancelado.')
    if (alreadyApproved(order)) throw new HttpError(409, 'Esse pedido já está pago.')

    const amount = Number(order.total)
    if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, 'Valor do pedido inválido.')

    const origin = siteOrigin(request)
    const { firstName, lastName } = splitName(order.customer_name)
    const base = {
      amount,
      description: `Pedido ${orderCode(order.order_code, order.order_number)} · Toca do Coelho`,
      orderId: order.id,
      notificationUrl: `${origin}/api/mercadopago/webhook`,
      payer: { firstName, lastName, email: payerEmail(body?.card?.payerEmail, order) },
    }

    if (method === 'pix') {
      const payment = await createPixPayment(base)
      const tx = payment.point_of_interaction?.transaction_data
      const info: OrderPaymentInfo = {
        provider: 'mercadopago',
        flow: 'online',
        method: 'pix',
        status: toPaymentStatus(payment.status),
        status_detail: payment.status_detail ?? null,
        payment_id: String(payment.id),
        installments: 1,
        amount,
        updated_at: new Date().toISOString(),
      }
      await saveOrderPayment(order, info)

      return json({
        paymentId: String(payment.id),
        status: info.status,
        qrCode: tx?.qr_code ?? null,
        qrCodeBase64: tx?.qr_code_base64 ?? null,
        ticketUrl: tx?.ticket_url ?? null,
        expiresAt: payment.date_of_expiration ?? null,
      })
    }

    const card = body?.card
    if (!card?.token || !card.paymentMethodId) throw new HttpError(400, 'Dados do cartão incompletos.')
    const installments = Number(card.installments ?? 1)
    if (!Number.isInteger(installments) || installments < 1 || installments > 24) {
      throw new HttpError(400, 'Número de parcelas inválido.')
    }

    const payment = await createCardPayment({
      ...base,
      token: card.token,
      paymentMethodId: card.paymentMethodId,
      issuerId: card.issuerId ?? null,
      installments,
      payer: {
        ...base.payer,
        identification: card.identification?.number
          ? { type: card.identification.type ?? 'CPF', number: card.identification.number }
          : null,
      },
    })

    const info: OrderPaymentInfo = {
      provider: 'mercadopago',
      flow: 'online',
      method: 'card',
      status: toPaymentStatus(payment.status),
      status_detail: payment.status_detail ?? null,
      payment_id: String(payment.id),
      installments,
      amount,
      updated_at: new Date().toISOString(),
    }
    await saveOrderPayment(order, info)

    return json({
      paymentId: String(payment.id),
      status: info.status,
      statusDetail: info.status_detail,
      installments: info.installments,
    })
  } catch (error) {
    return fail(error)
  }
}

export default { fetch: handler }
