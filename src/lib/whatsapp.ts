import { brl, DELIVERY_LABEL, PAYMENT_LABEL, orderCode, onlyDigits } from './format'
import type { CreateOrderPayload, Order, OrderStatus, StoreSettings } from './types'

const line = (label: string, value: string | number | null | undefined) =>
  value === null || value === undefined || value === '' ? '' : `${label}: ${value}\n`

export function buildOrderMessage(
  settings: Pick<StoreSettings, 'store_name'>,
  payload: CreateOrderPayload,
  orderNumber: number,
): string {
  const items = payload.items
    .map((item) => {
      const addons = item.addons.length
        ? `\n   + ${item.addons.map((a) => `${a.name}${a.price > 0 ? ` (${brl(a.price)})` : ''}`).join(', ')}`
        : ''
      const notes = item.notes ? `\n   obs: ${item.notes}` : ''
      return `• ${item.quantity}x ${item.product_name} — ${brl(item.total)}${addons}${notes}`
    })
    .join('\n')

  const payment =
    payload.payment_method === 'cash' && payload.change_for
      ? `${PAYMENT_LABEL.cash} (troco para ${brl(payload.change_for)})`
      : PAYMENT_LABEL[payload.payment_method]

  const header = `*${settings.store_name.toUpperCase()} — NOVO PEDIDO ${orderCode(orderNumber)}*\n\n`

  const body =
    `${items}\n\n` +
    `Subtotal: ${brl(payload.subtotal)}\n` +
    line('Taxa de entrega', payload.delivery_type === 'delivery' ? brl(payload.delivery_fee) : '—') +
    `*Total: ${brl(payload.total)}*\n\n` +
    line('Cliente', payload.customer_name) +
    line('WhatsApp', payload.customer_phone) +
    line('Modalidade', DELIVERY_LABEL[payload.delivery_type]) +
    line('Bairro', payload.neighborhood) +
    line('Endereço', payload.address) +
    line('Pagamento', payment) +
    line('Observações', payload.notes)

  return `${header}${body}\nPedido registrado no painel Ferreraz.`
}

export function buildStatusMessage(order: Order, status: OrderStatus, storeName: string): string {
  const greeting = `Oi, ${order.customer_name.split(' ')[0]}! Aqui é a ${storeName}.`
  const code = orderCode(order.order_number)
  const map: Record<OrderStatus, string> = {
    received: `Recebemos seu pedido ${code} e ele já entrou na fila da chapa. 🔥`,
    preparing: `Seu pedido ${code} está na chapa agora. 👨‍🍳`,
    out_for_delivery:
      order.delivery_type === 'pickup'
        ? `Seu pedido ${code} está pronto para retirada no balcão. 🛍️`
        : `Seu pedido ${code} saiu para entrega. Já já chega quentinho! 🛵`,
    completed: `Pedido ${code} concluído. Obrigado pela preferência! 🧡`,
    canceled: `Infelizmente o pedido ${code} precisou ser cancelado. Fale com a gente para resolver. 🙏`,
  }
  return `${greeting}\n\n${map[status]}\n\n*Total:* ${brl(order.total)}`
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${onlyDigits(phone)}?text=${encodeURIComponent(message)}`
}

export function openWhatsapp(phone: string, message: string) {
  window.open(whatsappLink(phone, message), '_blank', 'noopener,noreferrer')
}
