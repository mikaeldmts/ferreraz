import type { CreateOrderPayload, Order } from '../../lib/types'
import type { ExternalOrderAdapter } from './types'

/**
 * Placeholder do 99Food (Open Delivery).
 *
 * TODO quando a loja tiver o token do parceiro:
 *  - `verifyWebhook`: validar header `X-Signature` (HMAC) da Edge Function
 *    `webhook-99food`.
 *  - `normalize`: mapear `data.order.items[]`, `data.customer`, `data.address`
 *    e `data.payment` para `CreateOrderPayload`.
 *  - `pushStatusUpdate`: POST em `/open/v1/orders/{id}/status`.
 */
export const ninetyNineFoodAdapter: ExternalOrderAdapter = {
  source: '99food',
  displayName: '99Food',

  normalize(): CreateOrderPayload {
    throw new Error('Integração 99Food ainda não configurada.')
  },

  externalOrderId(): string | null {
    return null
  },

  externalDisplayId(): string | null {
    return null
  },

  async verifyWebhook(): Promise<boolean> {
    return false
  },

  async pushStatusUpdate(_order: Order): Promise<void> {
    // TODO: enviar evento de status para a API do 99Food.
  },
}
