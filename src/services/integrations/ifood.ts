import type { CreateOrderPayload, Order } from '../../lib/types'
import type { ExternalOrderAdapter } from './types'

/**
 * Placeholder do iFood (Open Delivery / Merchant API).
 *
 * TODO quando a loja tiver acesso ao portal do parceiro:
 *  - `verifyWebhook`: HMAC-SHA256 do body com o `clientSecret` guardado em
 *    secret da Edge Function `webhook-ifood`.
 *  - `normalize`: mapear `order.items[].name/quantity/unitPrice` e
 *    `order.customer.name/phone`, `delivery.deliveryAddress`, `payments[]`.
 *  - `pushStatusUpdate`: POST em `/order/v1.0/orders/{id}/events` com
 *    `{ event: 'CONFIRMED' | 'DISPATCHED' | 'CONCLUDED' | 'CANCELLED' }`.
 */
export const ifoodAdapter: ExternalOrderAdapter = {
  source: 'ifood',
  displayName: 'iFood',

  normalize(): CreateOrderPayload {
    throw new Error('Integração iFood ainda não configurada.')
  },

  externalOrderId(): string | null {
    return null
  },

  externalDisplayId(): string | null {
    return null
  },

  async verifyWebhook(): Promise<boolean> {
    // Sem credenciais configuradas, recusa qualquer chamada.
    return false
  },

  async pushStatusUpdate(_order: Order): Promise<void> {
    // TODO: enviar evento de status para a API do iFood.
  },
}
