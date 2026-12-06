import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { brl, normalizeWhatsapp, orderCode, onlyDigits } from '../../lib/format'
import { buildOrderMessage, openWhatsapp } from '../../lib/whatsapp'
import type {
  CartLine,
  CreateOrderPayload,
  CreatedOrder,
  DeliveryFee,
  DeliveryType,
  PaymentMethod,
  StoreSettings,
} from '../../lib/types'

interface CartDrawerProps {
  open: boolean
  onClose: () => void
  lines: CartLine[]
  subtotal: number
  updateQuantity: (key: string, quantity: number) => void
  removeLine: (key: string) => void
  clear: () => void
  settings: StoreSettings | null
  deliveryFees: DeliveryFee[]
}

const PICKUP_LABEL = 'Retirada no balcão'

export default function CartDrawer({
  open,
  onClose,
  lines,
  subtotal,
  updateQuantity,
  removeLine,
  clear,
  settings,
  deliveryFees,
}: CartDrawerProps) {
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('delivery')
  const [neighborhood, setNeighborhood] = useState('')
  const [address, setAddress] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [payment, setPayment] = useState<PaymentMethod>('pix')
  const [changeFor, setChangeFor] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<{ orderNumber: number; message: string; phone: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const deliveryOptions = useMemo(
    () => deliveryFees.filter((fee) => fee.neighborhood !== PICKUP_LABEL),
    [deliveryFees],
  )

  const selectedFee = deliveryOptions.find((fee) => fee.neighborhood === neighborhood)
  const deliveryFee = deliveryType === 'delivery' ? (selectedFee?.fee ?? 0) : 0
  const total = subtotal + deliveryFee
  const storeOpen = settings?.is_open ?? false

  useEffect(() => {
    if (settings && settings.min_order > 0) return
  }, [settings])

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [open])

  const resetCheckout = () => {
    setChangeFor('')
    setNotes('')
    setError(null)
  }

  const handleCopyPix = async () => {
    if (!settings?.pix_key) return
    try {
      await navigator.clipboard.writeText(settings.pix_key)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Não foi possível copiar a chave Pix neste navegador.')
    }
  }

  const handleSubmit = async () => {
    setError(null)

    if (!settings) {
      setError('Loja indisponível no momento.')
      return
    }
    if (!storeOpen) {
      setError('A loja está fechada agora. Volte no horário de funcionamento.')
      return
    }
    if (lines.length === 0) return
    if (name.trim().length < 2) {
      setError('Informe seu nome para o pedido.')
      return
    }
    if (onlyDigits(phone).length < 10) {
      setError('Informe um WhatsApp válido com DDD.')
      return
    }
    if (deliveryType === 'delivery' && (!neighborhood || address.trim().length < 6)) {
      setError('Escolha o bairro e preencha o endereço completo.')
      return
    }
    if (settings.min_order > 0 && total < settings.min_order) {
      setError(`Pedido mínimo de ${brl(settings.min_order)}.`)
      return
    }

    const payload: CreateOrderPayload = {
      customer_name: name.trim(),
      customer_phone: normalizeWhatsapp(phone),
      delivery_type: deliveryType,
      address: deliveryType === 'delivery' ? address.trim() : null,
      neighborhood: deliveryType === 'delivery' ? neighborhood : PICKUP_LABEL,
      delivery_fee: deliveryFee,
      subtotal,
      total,
      payment_method: payment,
      change_for: payment === 'cash' && changeFor ? Number(changeFor.replace(',', '.')) : null,
      notes: notes.trim() || null,
      source: 'site',
      items: lines.map((line) => ({
        product_id: line.productId,
        product_name: line.productName,
        unit_price: line.unitPrice,
        quantity: line.quantity,
        addons: line.addons,
        notes: line.notes || null,
        total: line.unitPrice * line.quantity,
      })),
    }

    setSubmitting(true)
    try {
      const { data, error: rpcError } = await supabase.rpc('create_order', { payload })
      if (rpcError) throw new Error(rpcError.message)

      const created = data as CreatedOrder
      const message = buildOrderMessage(settings, payload, created.order_number)
      openWhatsapp(settings.whatsapp, message)

      setSuccess({ orderNumber: created.order_number, message, phone: settings.whatsapp })
      clear()
      resetCheckout()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não conseguimos registrar seu pedido. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm" onClick={onClose} />

          <motion.aside
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 300 }}
            className="relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-900 sm:max-h-none sm:w-[420px] sm:rounded-none sm:rounded-l-3xl"
            role="dialog"
            aria-modal="true"
            aria-label="Carrinho"
          >
            <header className="flex shrink-0 items-center justify-between border-b border-zinc-800 px-4 py-3.5">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-brasa-500" />
                <h2 className="font-display text-lg font-bold text-white">
                  {success ? 'Pedido enviado' : 'Seu pedido'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                aria-label="Fechar carrinho"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            {success ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <Check className="h-8 w-8" strokeWidth={3} />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-2xl font-bold text-white">
                    Pedido {orderCode(success.orderNumber)}
                  </p>
                  <p className="text-sm text-zinc-400">
                    Registramos no painel e abrimos o WhatsApp da loja com todos os detalhes. Se a janela não abriu,
                    use o botão abaixo.
                  </p>
                </div>
                <div className="flex w-full flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => openWhatsapp(success.phone, success.message)}
                    className="btn-primary w-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-zinc-950 shadow-emerald-600/20"
                  >
                    Reenviar no WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccess(null)
                      onClose()
                    }}
                    className="btn-ghost w-full"
                  >
                    Ver cardápio novamente
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
                  {lines.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 py-16 text-center">
                      <ShoppingBag className="h-10 w-10 text-zinc-700" />
                      <p className="text-sm text-zinc-400">
                        Seu carrinho está vazio.
                        <br />
                        Escolha um combo da casa para começar 🔥
                      </p>
                    </div>
                  ) : (
                    <ul className="space-y-2.5">
                      {lines.map((line) => (
                        <li key={line.key} className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
                          <div className="flex gap-3">
                            {line.imageUrl && (
                              <img
                                src={line.imageUrl}
                                alt=""
                                className="h-14 w-14 shrink-0 rounded-lg object-cover"
                                loading="lazy"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold text-white">{line.productName}</p>
                                <button
                                  type="button"
                                  onClick={() => removeLine(line.key)}
                                  className="text-zinc-500 transition hover:text-red-400"
                                  aria-label={`Remover ${line.productName}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              {line.addons.length > 0 && (
                                <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
                                  {line.addons.map((addon) => addon.name).join(' · ')}
                                </p>
                              )}
                              {line.notes && (
                                <p className="mt-0.5 text-[11px] italic text-brasa-500/80">“{line.notes}”</p>
                              )}
                              <div className="mt-2 flex items-center justify-between">
                                <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                                  <button
                                    type="button"
                                    onClick={() => updateQuantity(line.key, line.quantity - 1)}
                                    className="flex h-6 w-6 items-center justify-center rounded text-zinc-400 hover:text-white"
                                    aria-label="Diminuir"
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span className="w-5 text-center text-xs font-semibold text-white">
                                    {line.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateQuantity(line.key, line.quantity + 1)}
                                    className="flex h-6 w-6 items-center justify-center rounded text-zinc-400 hover:text-white"
                                    aria-label="Aumentar"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                                <span className="text-sm font-bold text-brasa-400">
                                  {brl(line.unitPrice * line.quantity)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  {lines.length > 0 && (
                    <>
                      <section className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Entrega</h3>
                        <div className="grid grid-cols-2 gap-2">
                          {(['delivery', 'pickup'] as DeliveryType[]).map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => {
                                setDeliveryType(type)
                                setError(null)
                              }}
                              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                deliveryType === type
                                  ? 'border-brasa-500/60 bg-brasa-500/10 text-brasa-300'
                                  : 'border-zinc-800 bg-zinc-950/40 text-zinc-400 hover:border-zinc-700'
                              }`}
                            >
                              {type === 'delivery' ? 'Entrega' : 'Retirada no local'}
                            </button>
                          ))}
                        </div>

                        {deliveryType === 'delivery' && (
                          <>
                            <select
                              value={neighborhood}
                              onChange={(event) => setNeighborhood(event.target.value)}
                              className="field"
                            >
                              <option value="">Selecione o bairro</option>
                              {deliveryOptions.map((fee) => (
                                <option key={fee.id} value={fee.neighborhood}>
                                  {fee.neighborhood} — {brl(fee.fee)}
                                </option>
                              ))}
                            </select>
                            <input
                              value={address}
                              onChange={(event) => setAddress(event.target.value)}
                              placeholder="Rua, número, complemento e referência"
                              className="field"
                            />
                          </>
                        )}
                      </section>

                      <section className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Seus dados</h3>
                        <input
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          placeholder="Nome completo"
                          autoComplete="name"
                          className="field"
                        />
                        <input
                          value={phone}
                          onChange={(event) => setPhone(event.target.value)}
                          placeholder="WhatsApp com DDD"
                          inputMode="tel"
                          autoComplete="tel"
                          className="field"
                        />
                      </section>

                      <section className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Pagamento</h3>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'pix', label: 'Pix' },
                              { id: 'card', label: 'Cartão' },
                              { id: 'cash', label: 'Dinheiro' },
                            ] as { id: PaymentMethod; label: string }[]
                          ).map((option) => (
                            <button
                              key={option.id}
                              type="button"
                              onClick={() => setPayment(option.id)}
                              className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                                payment === option.id
                                  ? 'border-brasa-500/60 bg-brasa-500/10 text-brasa-300'
                                  : 'border-zinc-800 bg-zinc-950/40 text-zinc-400 hover:border-zinc-700'
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>

                        {payment === 'pix' && settings?.pix_key && (
                          <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-2.5">
                            <div className="min-w-0 flex-1">
                              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Chave Pix</p>
                              <p className="truncate text-xs font-medium text-zinc-200">{settings.pix_key}</p>
                            </div>
                            <button
                              type="button"
                              onClick={handleCopyPix}
                              className="flex items-center gap-1 rounded-lg border border-zinc-700 px-2 py-1.5 text-[11px] font-semibold text-zinc-300 transition hover:border-brasa-500/60 hover:text-brasa-300"
                            >
                              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              {copied ? 'Copiado' : 'Copiar'}
                            </button>
                          </div>
                        )}

                        {payment === 'cash' && (
                          <input
                            value={changeFor}
                            onChange={(event) => setChangeFor(event.target.value)}
                            placeholder="Troco para quanto? (ex: 100,00)"
                            inputMode="decimal"
                            className="field"
                          />
                        )}
                      </section>

                      <section className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                          Observações gerais
                        </h3>
                        <textarea
                          value={notes}
                          onChange={(event) => setNotes(event.target.value)}
                          rows={2}
                          maxLength={200}
                          placeholder="Referência, campainha, ponto de entrega…"
                          className="field resize-none"
                        />
                      </section>
                    </>
                  )}
                </div>

                {lines.length > 0 && (
                  <footer className="shrink-0 border-t border-zinc-800 bg-zinc-900/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
                    <dl className="space-y-1 text-xs text-zinc-400">
                      <div className="flex justify-between">
                        <dt>Subtotal</dt>
                        <dd className="text-zinc-200">{brl(subtotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Taxa de entrega</dt>
                        <dd className="text-zinc-200">
                          {deliveryType === 'delivery' ? brl(deliveryFee) : 'Grátis (retirada)'}
                        </dd>
                      </div>
                      <div className="flex justify-between border-t border-zinc-800 pt-1.5 text-sm">
                        <dt className="font-semibold text-white">Total</dt>
                        <dd className="font-display font-bold text-brasa-400">{brl(total)}</dd>
                      </div>
                    </dl>

                    {error && (
                      <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                        {error}
                      </p>
                    )}

                    {!storeOpen && (
                      <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                        A loja está fechada agora — abrimos {settings?.open_time ?? '18:00'}. Você pode montar o
                        carrinho e finalizar quando abrirmos.
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={submitting || !storeOpen}
                      className="btn-primary mt-3 w-full bg-gradient-to-r from-emerald-500 to-emerald-600 py-3 text-zinc-950 shadow-emerald-600/25"
                    >
                      {submitting ? 'Enviando pedido…' : `Finalizar no WhatsApp · ${brl(total)}`}
                    </button>
                    <p className="mt-2 text-center text-[10px] leading-relaxed text-zinc-500">
                      O pedido é registrado no painel da loja e você recebe a confirmação pelo WhatsApp.
                    </p>
                  </footer>
                )}
              </>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
