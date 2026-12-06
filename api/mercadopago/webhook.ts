import { fail, json, readJson } from '../../server/http.ts'
import { getPayment, toPaymentStatus, verifyWebhookSignature } from '../../server/mercadopago.ts'
import { fetchOrder, saveOrderPayment } from '../../server/supabaseAdmin.ts'

interface WebhookBody {
  type?: string
  action?: string
  data?: { id?: string | number }
}

/**
 * POST /api/mercadopago/webhook
 *
 * Configure esta URL no painel do Mercado Pago (Suas integrações → Webhooks),
 * com o evento "Pagamentos". Sempre validamos o pagamento direto na API antes
 * de escrever no pedido — o corpo do webhook não é confiável.
 */
async function handler(request: Request) {
  if (request.method !== 'POST') return json({ ok: false }, 405)

  try {
    const url = new URL(request.url)
    const body = await readJson<WebhookBody>(request)

    const type = body?.type ?? url.searchParams.get('type') ?? ''
    const dataId = String(body?.data?.id ?? url.searchParams.get('data.id') ?? '').trim()

    if (!verifyWebhookSignature(request.headers, dataId || null)) {
      return json({ error: 'Assinatura inválida.' }, 401)
    }

    if (type !== 'payment' || !dataId) return json({ ok: true, ignored: true })

    const payment = await getPayment(dataId)
    const orderId = payment.external_reference ?? null
    if (!orderId) return json({ ok: true, ignored: true })

    const order = await fetchOrder(orderId)
    if (!order) return json({ ok: true, ignored: true })

    const previous = order.raw_payload?.payment as { method?: 'pix' | 'card' } | undefined

    await saveOrderPayment(order, {
      provider: 'mercadopago',
      flow: 'online',
      method: previous?.method ?? 'pix',
      status: toPaymentStatus(payment.status),
      status_detail: payment.status_detail ?? null,
      payment_id: String(payment.id),
      installments: payment.installments ?? 1,
      amount: Number(payment.transaction_amount ?? order.total),
      updated_at: new Date().toISOString(),
    })

    return json({ ok: true })
  } catch (error) {
    // 500 faz o Mercado Pago reenviar o evento; a operação é idempotente.
    return fail(error)
  }
}

export default { fetch: handler }
