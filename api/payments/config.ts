import { json } from '../../server/http.ts'
import { mercadoPagoPublicKey } from '../../server/mercadopago.ts'

/**
 * GET /api/payments/config
 *
 * Diz ao checkout se o pagamento online está configurado e entrega a public key
 * (pública por design) para o SDK do Mercado Pago.
 *
 * O handler usa a assinatura Web da Vercel (`export default { fetch }`): um
 * `export default function` sem (req, res) é tratado como handler antigo e a
 * requisição fica sem resposta (timeout).
 */
async function handler() {
  const publicKey = mercadoPagoPublicKey()
  const enabled = Boolean(
    publicKey && process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY,
  )

  return json({ enabled, publicKey: enabled ? publicKey : null, maxInstallments: 12 })
}

export default { fetch: handler }
