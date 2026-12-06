import { useMemo, useState } from 'react'
import { Loader2, Minus, Plus, X } from 'lucide-react'
import { brl } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import type {
  CreateOrderPayload,
  DeliveryFee,
  DeliveryType,
  PaymentMethod,
  Product,
} from '../../lib/types'

interface ManualOrderModalProps {
  products: Product[]
  deliveryFees: DeliveryFee[]
  onClose: () => void
  onCreated: () => void
}

export default function ManualOrderModal({ products, deliveryFees, onClose, onCreated }: ManualOrderModalProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('delivery')
  const [neighborhood, setNeighborhood] = useState('')
  const [address, setAddress] = useState('')
  const [payment, setPayment] = useState<PaymentMethod>('pix')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const lines = useMemo(
    () =>
      products
        .filter((product) => (quantities[product.id] ?? 0) > 0)
        .map((product) => ({ product, quantity: quantities[product.id] })),
    [products, quantities],
  )

  const subtotal = lines.reduce((total, line) => total + line.product.price * line.quantity, 0)
  const deliveryFee =
    deliveryType === 'delivery' ? (deliveryFees.find((fee) => fee.neighborhood === neighborhood)?.fee ?? 0) : 0
  const total = subtotal + deliveryFee

  const change = (id: string, delta: number) =>
    setQuantities((current) => {
      const next = Math.max(0, (current[id] ?? 0) + delta)
      return { ...current, [id]: next }
    })

  const submit = async () => {
    setError(null)
    if (lines.length === 0) return setError('Adicione pelo menos um item.')
    if (name.trim().length < 2) return setError('Informe o nome do cliente.')
    if (phone.replace(/\D/g, '').length < 10) return setError('Informe o telefone do cliente.')
    if (deliveryType === 'delivery' && (!neighborhood || address.trim().length < 5))
      return setError('Informe bairro e endereço da entrega.')

    const payload: CreateOrderPayload = {
      customer_name: name.trim(),
      customer_phone: phone.replace(/\D/g, ''),
      delivery_type: deliveryType,
      address: deliveryType === 'delivery' ? address.trim() : null,
      neighborhood: deliveryType === 'delivery' ? neighborhood : 'Retirada no balcão',
      delivery_fee: deliveryFee,
      subtotal,
      total,
      payment_method: payment,
      change_for: null,
      notes: notes.trim() || null,
      source: 'manual',
      items: lines.map((line) => ({
        product_id: line.product.id,
        product_name: line.product.name,
        unit_price: line.product.price,
        quantity: line.quantity,
        addons: [],
        notes: null,
        total: line.product.price * line.quantity,
      })),
    }

    setSubmitting(true)
    try {
      const { error: rpcError } = await supabase.rpc('create_order', { payload })
      if (rpcError) throw new Error(rpcError.message)
      onCreated()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar pedido.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-900 sm:rounded-3xl">
        <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <h2 className="font-display text-base font-bold text-white">Novo pedido manual</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="text-zinc-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <section className="space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Itens</h3>
            <ul className="max-h-52 space-y-1 overflow-y-auto pr-1">
              {products.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/50 px-2.5 py-1.5"
                >
                  <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">
                    {product.name} · <span className="text-zinc-500">{brl(product.price)}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => change(product.id, -1)}
                      className="flex h-6 w-6 items-center justify-center rounded bg-zinc-800 text-zinc-300"
                      aria-label="Remover um"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-semibold text-white">
                      {quantities[product.id] ?? 0}
                    </span>
                    <button
                      type="button"
                      onClick={() => change(product.id, 1)}
                      className="flex h-6 w-6 items-center justify-center rounded bg-zinc-800 text-zinc-300"
                      aria-label="Adicionar um"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="grid gap-2 sm:grid-cols-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do cliente" className="field" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Telefone" className="field" />
          </section>

          <section className="grid grid-cols-2 gap-2">
            {(['delivery', 'pickup'] as DeliveryType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setDeliveryType(type)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  deliveryType === type
                    ? 'border-brasa-500/60 bg-brasa-500/10 text-brasa-300'
                    : 'border-zinc-800 text-zinc-400'
                }`}
              >
                {type === 'delivery' ? 'Entrega' : 'Retirada'}
              </button>
            ))}
          </section>

          {deliveryType === 'delivery' && (
            <section className="grid gap-2">
              <select value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} className="field">
                <option value="">Bairro</option>
                {deliveryFees.map((fee) => (
                  <option key={fee.id} value={fee.neighborhood}>
                    {fee.neighborhood} — {brl(fee.fee)}
                  </option>
                ))}
              </select>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Endereço completo"
                className="field"
              />
            </section>
          )}

          <section className="grid gap-2">
            <select value={payment} onChange={(e) => setPayment(e.target.value as PaymentMethod)} className="field">
              <option value="pix">Pix</option>
              <option value="card">Cartão na entrega</option>
              <option value="cash">Dinheiro</option>
            </select>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Observações"
              className="field resize-none"
            />
          </section>

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>
          )}
        </div>

        <footer className="border-t border-zinc-800 px-4 py-3">
          <button type="button" onClick={submit} disabled={submitting} className="btn-primary w-full">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Lançar pedido · {brl(total)}
          </button>
        </footer>
      </div>
    </div>
  )
}
