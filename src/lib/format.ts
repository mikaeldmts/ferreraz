import type { DeliveryType, OrderSource, OrderStatus, PaymentFlow, PaymentMethod } from './types'

export const brl = (value: number | null | undefined) =>
  (value ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const onlyDigits = (value: string) => value.replace(/\D/g, '')

/** Normaliza para o formato internacional usado no wa.me (55 + DDD + número). */
export const normalizeWhatsapp = (value: string) => {
  const digits = onlyDigits(value)
  if (!digits) return ''
  if (digits.startsWith('55')) return digits
  return digits.length <= 11 ? `55${digits}` : digits
}

export const formatPhone = (value: string) => {
  const d = onlyDigits(value).replace(/^55/, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return value
}

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

/**
 * Código público do pedido. O número sequencial NUNCA é usado para consulta:
 * todo pedido nasce com um código aleatório de 7 caracteres (ex.: #0E01928).
 * O fallback numérico só existe para pedidos antigos, anteriores à migração.
 */
export const orderCode = (code?: string | null, orderNumber?: number | null) => {
  if (code && code.trim()) return `#${code.trim().toUpperCase()}`
  if (orderNumber !== undefined && orderNumber !== null) return `#${String(orderNumber).padStart(4, '0')}`
  return '#—'
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: 'Recebido',
  preparing: 'Na chapa',
  out_for_delivery: 'Saiu para entrega',
  completed: 'Concluído',
  canceled: 'Cancelado',
}

export const STATUS_TONE: Record<OrderStatus, string> = {
  received: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  preparing: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  out_for_delivery: 'bg-toca-500/15 text-toca-300 border-toca-500/30',
  completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  canceled: 'bg-red-500/15 text-red-300 border-red-500/30',
}

export const SOURCE_LABEL: Record<OrderSource, string> = {
  site: 'Site / WhatsApp',
  ifood: 'iFood',
  '99food': '99Food',
  manual: 'Manual',
}

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix',
  card: 'Cartão',
  cash: 'Dinheiro',
}

/** Texto do pagamento considerando o fluxo (online transparente ou na entrega). */
export function paymentLabel(
  method: PaymentMethod,
  flow: PaymentFlow | undefined,
  changeFor?: number | null,
) {
  if (flow === 'online') return `${PAYMENT_LABEL[method]} online`
  if (method === 'cash') return changeFor ? `Dinheiro (troco para ${brl(changeFor)})` : 'Dinheiro na entrega'
  if (method === 'pix') return 'Pix na entrega'
  return 'Cartão na entrega'
}

export const DELIVERY_LABEL: Record<DeliveryType, string> = {
  delivery: 'Entrega',
  pickup: 'Retirada no local',
}
