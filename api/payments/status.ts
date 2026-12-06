import { HttpError, fail, json } from '../../server/http.ts'
import { getPayment, toPaymentStatus } from '../../server/mercadopago.ts'
import { fetchOrder, saveOrderPayment } from '../../server/supabaseAdmin.ts'

/**
 * GET /api/payments/status?id=<payment_id>
 *
 * Consulta o Mercado Pago e aproveita para atualizar o pedido — o checkout usa
 * isso para sair do "aguardando Pix" sem depender só do webhook.
 */
async function handler(request: Request) {
  if (request.method !== 'GET') return json({ error: 'Método não permitido.' }, 405)

  try {
    const id = new URL(request.url).searchParams.get('id')?.trim()
    if (!id || !/^\d{4,20}$/.test(id)) throw new HttpError(400, 'Cobrança inválida.')

    const payment = await getPayment(id)
    const status = toPaymentStatus(payment.status)

    const orderId = payment.external_reference
    if (orderId) {
      const order = await fetchOrder(orderId)
      if (order) {
        const previous = order.raw_payload?.payment as { method?: 'pix' | 'card' } | undefined
        await saveOrderPayment(order, {
          provider: 'mercadopago',
          flow: 'online',
          method: previous?.method ?? 'pix',
          status,
          status_detail: payment.status_detail ?? null,
          payment_id: String(payment.id),
          installments: payment.installments ?? 1,
          amount: Number(payment.transaction_amount ?? order.total),
          updated_at: new Date().toISOString(),
        })
      }
    }

    return json({ status, statusDetail: payment.status_detail ?? null })
  } catch (error) {
    return fail(error)
  }
}

export default { fetch: handler }
