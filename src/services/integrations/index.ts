import { ifoodAdapter } from './ifood'
import { ninetyNineFoodAdapter } from './ninetyninefood'
import type { IntegrationRegistry } from './types'

export const integrations: IntegrationRegistry = {
  ifood: ifoodAdapter,
  '99food': ninetyNineFoodAdapter,
}

/**
 * Ponto de entrada que as Edge Functions de webhook usarão:
 * `integrations[source].verifyWebhook(...)` → `.normalize(raw)` → RPC `create_order`.
 */
export const getIntegration = (source: 'ifood' | '99food') => integrations[source]

export type { ExternalOrderAdapter, IntegrationRegistry } from './types'
