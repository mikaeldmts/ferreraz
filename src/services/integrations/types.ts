import type { CreateOrderPayload, Order, OrderSource } from '../../lib/types'

/**
 * Contrato único que qualquer marketplace (iFood, 99Food/Open Delivery, etc.)
 * precisa implementar. O núcleo da aplicação só conhece esta interface, então
 * plugar uma API oficial no futuro não exige tocar no cardápio nem no painel.
 */
export interface ExternalOrderAdapter {
  /** Identificador do canal, igual ao enum `source` da tabela `orders`. */
  readonly source: Exclude<OrderSource, 'site' | 'manual'>
  readonly displayName: string

  /** Converte o payload bruto do marketplace no formato interno de pedido. */
  normalize(raw: unknown): CreateOrderPayload

  /** Extrai o id único externo (usado em `orders.external_order_id` para deduplicação). */
  externalOrderId(raw: unknown): string | null

  /** Extrai o código curto mostrado ao cliente no app do marketplace. */
  externalDisplayId(raw: unknown): string | null

  /** Valida a assinatura do webhook (HMAC, token etc.) antes de processar. */
  verifyWebhook(headers: Record<string, string | undefined>, rawBody: string): Promise<boolean>

  /** Avisa o marketplace que o status do pedido mudou. */
  pushStatusUpdate(order: Order): Promise<void>
}

/**
 * Fluxo previsto para quando as credenciais oficiais chegarem:
 *
 * 1. Supabase Edge Function `webhook-ifood` / `webhook-99food` recebe o POST.
 *    - chama `adapter.verifyWebhook(...)`
 *    - chama `adapter.normalize(raw)` e grava via RPC `create_order` com
 *      `source = adapter.source`, `external_order_id`, `external_display_id`
 *      e `raw_payload = raw`.
 *    - a constraint unique em `external_order_id` evita pedido duplicado em
 *      caso de reenvio do webhook.
 * 2. Painel: `pushStatusUpdate` quando o operador move o card no Kanban.
 * 3. Token do marketplace fica em secret da Edge Function, nunca no browser.
 */
export type IntegrationRegistry = Record<ExternalOrderAdapter['source'], ExternalOrderAdapter>
