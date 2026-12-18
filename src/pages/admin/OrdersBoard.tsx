import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Bell,
  BellOff,
  Bike,
  ChevronRight,
  Clock,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  ShoppingBag,
  Store,
  Wallet,
  X,
} from 'lucide-react'
import ManualOrderModal from './ManualOrderModal'
import type { AdminOutletContext } from './AdminLayout'
import { supabase } from '../../lib/supabase'
import {
  brl,
  formatTime,
  orderCode,
  PAYMENT_LABEL,
  paymentLabel,
  SOURCE_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
} from '../../lib/format'
import { buildStatusMessage, openWhatsapp } from '../../lib/whatsapp'
import { PAYMENT_STATUS_LABEL, readOrderPayment } from '../../lib/payments'
import { playNewOrderChime, unlockAudio } from '../../lib/sound'
import { printOrder } from '../../lib/print'
import type { Order, OrderStatus } from '../../lib/types'

const COLUMNS: { key: string; title: string; statuses: OrderStatus[]; accent: string }[] = [
  { key: 'received', title: 'Recebidos', statuses: ['received'], accent: 'text-amber-300' },
  { key: 'preparing', title: 'Na chapa', statuses: ['preparing'], accent: 'text-orange-300' },
  { key: 'out', title: 'Saiu para entrega', statuses: ['out_for_delivery'], accent: 'text-toca-300' },
  { key: 'done', title: 'Concluídos / Cancelados', statuses: ['completed', 'canceled'], accent: 'text-emerald-300' },
]

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  received: 'preparing',
  preparing: 'out_for_delivery',
  out_for_delivery: 'completed',
}

const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  received: 'Iniciar preparo',
  preparing: 'Enviar p/ entrega',
  out_for_delivery: 'Concluir',
}

export default function OrdersBoard() {
  const { data, reload } = useOutletContext<AdminOutletContext>()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem('ferreraz:sound') !== 'off')
  const [showManual, setShowManual] = useState(false)
  const soundRef = useRef(soundOn)

  useEffect(() => {
    soundRef.current = soundOn
    localStorage.setItem('ferreraz:sound', soundOn ? 'on' : 'off')
  }, [soundOn])

  const loadOrders = useCallback(async () => {
    const { data: rows, error: fetchError } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false })
      .limit(150)

    if (fetchError) setError(fetchError.message)
    else {
      setOrders((rows as Order[]) ?? [])
      setError(null)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  useEffect(() => {
    const channel = supabase
      .channel('ferreraz-admin-orders')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'orders' },
        () => {
          if (soundRef.current) playNewOrderChime()
          void loadOrders()
        },
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, () => void loadOrders())
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'orders' }, () => void loadOrders())
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [loadOrders])

  const setStatus = async (orderId: string, status: OrderStatus) => {
    setOrders((current) => current.map((order) => (order.id === orderId ? { ...order, status } : order)))
    await supabase.from('orders').update({ status }).eq('id', orderId)
    void loadOrders()
  }

  const todayOrders = useMemo(() => {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    return orders.filter((order) => new Date(order.created_at) >= start)
  }, [orders])

  const paidOrders = todayOrders.filter((order) => order.status !== 'canceled')
  const revenue = paidOrders.reduce((total, order) => total + Number(order.total), 0)
  const ticket = paidOrders.length > 0 ? revenue / paidOrders.length : 0

  const byPayment = useMemo(() => {
    const map = new Map<string, number>()
    for (const order of paidOrders) {
      map.set(order.payment_method, (map.get(order.payment_method) ?? 0) + Number(order.total))
    }
    return map
  }, [paidOrders])

  const bySource = useMemo(() => {
    const map = new Map<string, number>()
    for (const order of paidOrders) {
      map.set(order.source, (map.get(order.source) ?? 0) + Number(order.total))
    }
    return map
  }, [paidOrders])

  const pending = orders.filter((order) => order.status === 'received').length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Monitor de pedidos</h1>
          <p className="text-xs text-zinc-500">
            {pending > 0 ? `${pending} pedido(s) aguardando aceite` : 'Tudo em dia por aqui'} · tempo real
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSoundOn((value) => {
                if (!value) unlockAudio()
                return !value
              })
            }}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
              soundOn
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-zinc-800 text-zinc-500 hover:text-zinc-300'
            }`}
            aria-label={soundOn ? 'Silenciar alertas' : 'Ativar alertas sonoros'}
            title={soundOn ? 'Alerta sonoro ativo' : 'Alerta sonoro silenciado'}
          >
            {soundOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setLoading(true)
              void loadOrders()
              void reload()
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 transition hover:text-white"
            aria-label="Atualizar"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setShowManual(true)} className="btn-primary h-9 px-3 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Novo pedido
          </button>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <SummaryCard icon={<Wallet className="h-4 w-4" />} label="Faturamento do turno" value={brl(revenue)} />
        <SummaryCard icon={<ShoppingBag className="h-4 w-4" />} label="Pedidos hoje" value={String(paidOrders.length)} />
        <SummaryCard icon={<ChevronRight className="h-4 w-4" />} label="Ticket médio" value={brl(ticket)} />
        <div className="card-dark p-3">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Por pagamento</p>
          <ul className="mt-1.5 space-y-0.5 text-[11px] text-zinc-400">
            {(['pix', 'card', 'cash'] as const).map((method) => (
              <li key={method} className="flex justify-between gap-2">
                <span>{PAYMENT_LABEL[method]}</span>
                <span className="font-semibold text-zinc-200">{brl(byPayment.get(method) ?? 0)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card-dark flex flex-wrap items-center gap-x-5 gap-y-1 px-3 py-2 text-[11px] text-zinc-400">
        <span className="font-semibold uppercase tracking-wider text-zinc-600">Por canal</span>
        {(['site', 'manual', 'ifood', '99food'] as const).map((source) => (
          <span key={source} className="flex items-center gap-1">
            {SOURCE_LABEL[source]}
            <strong className="text-zinc-200">{brl(bySource.get(source) ?? 0)}</strong>
          </span>
        ))}
      </section>

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>
      )}

      {loading ? (
        <div className="flex justify-center py-16 text-zinc-500">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-4">
          {COLUMNS.map((column) => {
            const columnOrders = orders.filter((order) => column.statuses.includes(order.status)).slice(0, 40)
            return (
              <div key={column.key} className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-2">
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className={`text-xs font-bold uppercase tracking-wider ${column.accent}`}>{column.title}</h2>
                  <span className="rounded-full bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                    {columnOrders.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {columnOrders.length === 0 && (
                    <p className="px-1 py-6 text-center text-[11px] text-zinc-600">Nenhum pedido</p>
                  )}

                  {columnOrders.map((order) => (
                    <article
                      key={order.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-900 p-2.5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-white">
                            {orderCode(order.order_code, order.order_number)}
                          </p>
                          <p className="flex items-center gap-1 text-[10px] text-zinc-500">
                            <Clock className="h-2.5 w-2.5" />
                            {formatTime(order.created_at)}
                            <span className="mx-0.5">·</span>
                            {SOURCE_LABEL[order.source]}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${STATUS_TONE[order.status]}`}
                        >
                          {STATUS_LABEL[order.status]}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center gap-1 text-[10px] text-zinc-400">
                        <span className="truncate">{order.customer_name}</span>
                        <span>·</span>
                        <span className="flex items-center gap-0.5">
                          {order.delivery_type === 'delivery' ? (
                            <Bike className="h-2.5 w-2.5" />
                          ) : (
                            <Store className="h-2.5 w-2.5" />
                          )}
                          {order.delivery_type === 'delivery' ? 'Entrega' : 'Retirada'}
                        </span>
                      </div>

                      <ul className="mt-2 space-y-1 border-t border-zinc-800 pt-1.5">
                        {(order.order_items ?? []).map((item) => (
                          <li key={item.id} className="text-[11px] text-zinc-300">
                            <span className="font-semibold text-toca-400">{item.quantity}x</span> {item.product_name}
                            {item.addons.length > 0 && (
                              <span className="block pl-4 text-[10px] leading-snug text-zinc-500">
                                {item.addons.map((addon) => addon.name).join(' · ')}
                              </span>
                            )}
                            {item.notes && (
                              <span className="block pl-4 text-[10px] italic leading-snug text-toca-500/80">
                                “{item.notes}”
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>

                      {order.notes && (
                        <p className="mt-1 rounded-md bg-zinc-950/60 px-1.5 py-1 text-[10px] italic text-zinc-400">
                          {order.notes}
                        </p>
                      )}

                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-500">
                        <span className="flex items-center gap-1">
                          {paymentLabel(order.payment_method, readOrderPayment(order)?.flow, order.change_for)}
                          <PaymentBadge order={order} />
                        </span>
                        <strong className="text-xs text-white">{brl(order.total)}</strong>
                      </div>

                      {order.address && (
                        <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-zinc-500">
                          {order.address} {order.neighborhood ? `· ${order.neighborhood}` : ''}
                        </p>
                      )}

                      <select
                        value={order.status}
                        onChange={(event) => void setStatus(order.id, event.target.value as OrderStatus)}
                        className="mt-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-300"
                        aria-label="Alterar status do pedido"
                        title="Alterar status do pedido"
                      >
                        {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((status) => (
                          <option key={status} value={status}>
                            {STATUS_LABEL[status]}
                          </option>
                        ))}
                      </select>

                      <div className="mt-2 flex items-center gap-1">
                        {NEXT_STATUS[order.status] && (
                          <button
                            type="button"
                            onClick={() => void setStatus(order.id, NEXT_STATUS[order.status] as OrderStatus)}
                            className="flex-1 rounded-lg bg-emerald-500/15 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-300 transition hover:bg-emerald-500/25"
                          >
                            {NEXT_LABEL[order.status]}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            openWhatsapp(
                              order.customer_phone,
                              buildStatusMessage(
                                order,
                                order.status,
                                data.settings?.store_name ?? 'Toca do Coelho',
                              ),
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-800 text-emerald-400 transition hover:border-emerald-500/40"
                          aria-label="Avisar cliente no WhatsApp"
                          title="Avisar cliente no WhatsApp"
                        >
                          <WhatsappIcon />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            printOrder(order, {
                              store_name: data.settings?.store_name ?? 'Toca do Coelho',
                              address: data.settings?.address ?? null,
                            })
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 transition hover:text-white"
                          aria-label="Imprimir comanda"
                          title="Imprimir comanda"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        {order.status !== 'canceled' && order.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => void setStatus(order.id, 'canceled')}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-800 text-zinc-500 transition hover:border-red-500/40 hover:text-red-400"
                            aria-label="Cancelar pedido"
                            title="Cancelar pedido"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showManual && (
        <ManualOrderModal
          products={data.products}
          deliveryFees={data.deliveryFees}
          onClose={() => setShowManual(false)}
          onCreated={() => void loadOrders()}
        />
      )}
    </div>
  )
}

function PaymentBadge({ order }: { order: Order }) {
  const payment = readOrderPayment(order)
  if (!payment) return null

  const tone =
    payment.status === 'approved'
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
      : payment.status === 'rejected' || payment.status === 'canceled'
        ? 'border-red-500/40 bg-red-500/15 text-red-300'
        : 'border-amber-500/40 bg-amber-500/15 text-amber-300'

  return (
    <span className={`rounded border px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide ${tone}`}>
      {PAYMENT_STATUS_LABEL[payment.status]}
    </span>
  )
}

function SummaryCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="card-dark p-3">
      <div className="flex items-center gap-1.5 text-toca-400">
        {icon}
        <p className="text-[10px] uppercase leading-tight tracking-wider text-zinc-500">{label}</p>
      </div>
      <p className="mt-1 font-display text-lg font-bold text-white">{value}</p>
    </div>
  )
}

function WhatsappIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
      <path d="M17.6 6.32A7.85 7.85 0 0 0 12.05 4a7.94 7.94 0 0 0-6.9 11.9L4 20l4.2-1.1a7.94 7.94 0 0 0 11.32-7.12 7.85 7.85 0 0 0-1.92-5.46Zm-5.55 12.2a6.6 6.6 0 0 1-3.36-.92l-.24-.14-2.5.65.67-2.43-.16-.25a6.58 6.58 0 1 1 5.59 3.09Zm3.62-4.94c-.2-.1-1.17-.58-1.35-.64s-.31-.1-.44.1-.51.64-.63.77-.23.15-.43.05a5.4 5.4 0 0 1-1.58-.98 6 6 0 0 1-1.1-1.36c-.11-.2 0-.3.09-.4s.2-.23.3-.35a1.3 1.3 0 0 0 .2-.34.37.37 0 0 0 0-.35c0-.1-.44-1.07-.6-1.46s-.32-.33-.44-.34h-.38a.72.72 0 0 0-.52.24 2.18 2.18 0 0 0-.68 1.62 3.78 3.78 0 0 0 .8 2 8.7 8.7 0 0 0 3.33 2.94c.47.2.83.32 1.11.41a2.7 2.7 0 0 0 1.22.08 2 2 0 0 0 1.3-.92 1.6 1.6 0 0 0 .11-.92c-.05-.08-.18-.13-.38-.23Z" />
    </svg>
  )
}
