import { HttpError, fail, json } from '../../server/http.ts'
import { getInstallments } from '../../server/mercadopago.ts'

/**
 * GET /api/payments/installments?amount=60.90&method=master
 *
 * Parcelas reais do Mercado Pago para o valor do pedido e a bandeira do cartão.
 */
async function handler(request: Request) {
  if (request.method !== 'GET') return json({ error: 'Método não permitido.' }, 405)

  try {
    const params = new URL(request.url).searchParams
    const amount = Number(params.get('amount'))
    const method = params.get('method')?.trim() ?? ''

    if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, 'Valor inválido.')
    if (!/^[a-z0-9_]{3,32}$/i.test(method)) throw new HttpError(400, 'Bandeira inválida.')

    const options = await getInstallments(amount, method)
    return json({ options }, 200, 'private, max-age=600')
  } catch (error) {
    return fail(error)
  }
}

export default { fetch: handler }
