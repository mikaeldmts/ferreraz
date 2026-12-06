import { brl, DELIVERY_LABEL, PAYMENT_LABEL, formatDateTime, orderCode, SOURCE_LABEL } from './format'
import type { Order, StoreSettings } from './types'

/** Imprime a comanda em uma janela limpa, formatada para bobinas de 58mm/80mm. */
export function printOrder(order: Order, settings: Pick<StoreSettings, 'store_name' | 'address'>) {
  const items = (order.order_items ?? [])
    .map((item) => {
      const addons = item.addons.length
        ? `<div class="sub">+ ${item.addons
            .map((a) => `${a.name}${a.price > 0 ? ` (${brl(a.price)})` : ''}`)
            .join('<br>+ ')}</div>`
        : ''
      const notes = item.notes ? `<div class="sub">OBS: ${item.notes}</div>` : ''
      return `<div class="item">
        <div class="row"><span>${item.quantity}x ${item.product_name}</span><span>${brl(item.total)}</span></div>
        ${addons}${notes}
      </div>`
    })
    .join('')

  const payment =
    order.payment_method === 'cash' && order.change_for
      ? `${PAYMENT_LABEL.cash} (troco p/ ${brl(order.change_for)})`
      : PAYMENT_LABEL[order.payment_method]

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" />
  <title>Comanda ${orderCode(order.order_number)}</title>
  <style>
    @page { margin: 4mm; }
    * { box-sizing: border-box; }
    body { font-family: "Courier New", monospace; font-size: 12px; color: #000; width: 72mm; margin: 0 auto; }
    h1 { font-size: 15px; text-align: center; margin: 0 0 2px; letter-spacing: 1px; }
    .muted { text-align: center; font-size: 10px; margin-bottom: 6px; }
    .code { text-align: center; font-size: 20px; font-weight: bold; margin: 6px 0; }
    .sep { border-top: 1px dashed #000; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; gap: 6px; }
    .item { margin-bottom: 4px; }
    .sub { font-size: 10px; padding-left: 6px; }
    .total { font-size: 14px; font-weight: bold; }
    .label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px; }
  </style></head><body>
    <h1>${settings.store_name.toUpperCase()}</h1>
    <div class="muted">${settings.address ?? ''}</div>
    <div class="sep"></div>
    <div class="code">${orderCode(order.order_number)}</div>
    <div class="muted">${formatDateTime(order.created_at)} · ${SOURCE_LABEL[order.source]}</div>
    <div class="sep"></div>
    ${items}
    <div class="sep"></div>
    <div class="row"><span>Subtotal</span><span>${brl(order.subtotal)}</span></div>
    <div class="row"><span>Entrega</span><span>${brl(order.delivery_fee)}</span></div>
    <div class="row total"><span>TOTAL</span><span>${brl(order.total)}</span></div>
    <div class="sep"></div>
    <div><span class="label">Cliente:</span> ${order.customer_name}</div>
    <div><span class="label">Fone:</span> ${order.customer_phone}</div>
    <div><span class="label">Modo:</span> ${DELIVERY_LABEL[order.delivery_type]}</div>
    ${order.address ? `<div><span class="label">Endereço:</span> ${order.address}</div>` : ''}
    ${order.neighborhood ? `<div><span class="label">Bairro:</span> ${order.neighborhood}</div>` : ''}
    <div><span class="label">Pagamento:</span> ${payment}</div>
    ${order.notes ? `<div class="sep"></div><div><span class="label">Obs:</span> ${order.notes}</div>` : ''}
    <div class="sep"></div>
    <div class="muted">Obrigado pela preferência 🧡</div>
    <script>window.onload = function () { window.print(); }</script>
  </body></html>`

  const win = window.open('', '_blank', 'width=380,height=640')
  if (!win) return false
  win.document.write(html)
  win.document.close()
  return true
}
