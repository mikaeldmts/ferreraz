import type { ReactNode } from 'react'
import { Banknote, CreditCard, QrCode, ShieldCheck, Sparkles, Zap } from 'lucide-react'
import type { OnDeliveryPaymentMethod, OnlinePaymentMethod, PaymentFlow } from '../../lib/types'
import type { PaymentConfig } from '../../lib/payments'

interface PaymentSectionProps {
  flow: PaymentFlow
  onFlowChange: (flow: PaymentFlow) => void
  config: PaymentConfig | null
  onlineMethod: OnlinePaymentMethod
  onOnlineMethodChange: (method: OnlinePaymentMethod) => void
  deliveryMethod: OnDeliveryPaymentMethod
  onDeliveryMethodChange: (method: OnDeliveryPaymentMethod) => void
  changeFor: string
  onChangeFor: (value: string) => void
  cardForm: ReactNode
}

const segment = (active: boolean) =>
  `flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
    active
      ? 'border-brasa-500/60 bg-brasa-500/10 text-brasa-300'
      : 'border-transparent text-zinc-400 hover:text-zinc-200'
  }`

export default function PaymentSection({
  flow,
  onFlowChange,
  config,
  onlineMethod,
  onOnlineMethodChange,
  deliveryMethod,
  onDeliveryMethodChange,
  changeFor,
  onChangeFor,
  cardForm,
}: PaymentSectionProps) {
  const onlineReady = Boolean(config?.enabled)

  return (
    <section className="space-y-2.5">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Forma de pagamento</h3>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onlineReady && onFlowChange('online')}
          disabled={!onlineReady}
          aria-pressed={flow === 'online'}
          className={`relative overflow-hidden rounded-2xl border p-3 text-left transition ${
            flow === 'online'
              ? 'border-brasa-500/70 bg-brasa-500/10 shadow-lg shadow-brasa-900/20'
              : 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700'
          } ${onlineReady ? '' : 'cursor-not-allowed opacity-60'}`}
        >
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-full ${
              flow === 'online' ? 'bg-brasa-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            <Zap className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <p className="mt-2 text-xs font-bold text-white">Pagar agora</p>
          <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">
            Pix ou cartão · aprovado na hora
          </p>
          {flow === 'online' && (
            <span className="absolute right-2 top-2 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-300">
              online
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onFlowChange('on_delivery')}
          aria-pressed={flow === 'on_delivery'}
          className={`relative overflow-hidden rounded-2xl border p-3 text-left transition ${
            flow === 'on_delivery'
              ? 'border-brasa-500/70 bg-brasa-500/10 shadow-lg shadow-brasa-900/20'
              : 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700'
          }`}
        >
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-full ${
              flow === 'on_delivery' ? 'bg-brasa-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            <Banknote className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <p className="mt-2 text-xs font-bold text-white">Na entrega</p>
          <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">Dinheiro ou cartão na maquininha</p>
        </button>
      </div>

      {!onlineReady && (
        <p className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-[10px] leading-relaxed text-zinc-500">
          {config === null ? 'Verificando pagamento online…' : 'Pagamento online indisponível no momento — pague na entrega.'}
        </p>
      )}

      {flow === 'online' && onlineReady && (
        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-3">
          <div className="flex gap-1 rounded-xl border border-zinc-800 bg-zinc-900/70 p-1">
            <button
              type="button"
              onClick={() => onOnlineMethodChange('pix')}
              aria-pressed={onlineMethod === 'pix'}
              className={segment(onlineMethod === 'pix')}
            >
              <QrCode className="h-3.5 w-3.5" />
              Pix
            </button>
            <button
              type="button"
              onClick={() => onOnlineMethodChange('card')}
              aria-pressed={onlineMethod === 'card'}
              className={segment(onlineMethod === 'card')}
            >
              <CreditCard className="h-3.5 w-3.5" />
              Cartão
            </button>
          </div>

          {onlineMethod === 'pix' ? (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <p className="text-[11px] leading-snug text-emerald-200">
                Aprovação em segundos. Ao finalizar, mostramos o QR Code aqui mesmo — sem sair do site.
              </p>
            </div>
          ) : (
            cardForm
          )}

          <p className="flex items-center justify-center gap-1.5 text-[10px] text-zinc-500">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            Ambiente seguro Mercado Pago
          </p>
        </div>
      )}

      {flow === 'on_delivery' && (
        <div className="space-y-2.5 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-3">
          <div className="flex gap-1 rounded-xl border border-zinc-800 bg-zinc-900/70 p-1">
            <button
              type="button"
              onClick={() => onDeliveryMethodChange('cash')}
              aria-pressed={deliveryMethod === 'cash'}
              className={segment(deliveryMethod === 'cash')}
            >
              <Banknote className="h-3.5 w-3.5" />
              Dinheiro
            </button>
            <button
              type="button"
              onClick={() => onDeliveryMethodChange('card')}
              aria-pressed={deliveryMethod === 'card'}
              className={segment(deliveryMethod === 'card')}
            >
              <CreditCard className="h-3.5 w-3.5" />
              Cartão na entrega
            </button>
          </div>

          {deliveryMethod === 'cash' ? (
            <input
              value={changeFor}
              onChange={(event) => onChangeFor(event.target.value)}
              placeholder="Precisa de troco? Ex: 100,00"
              inputMode="decimal"
              className="field"
            />
          ) : (
            <p className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2.5 text-[11px] leading-snug text-zinc-400">
              Levamos a maquininha — você paga quando o pedido chegar, no débito ou crédito.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
