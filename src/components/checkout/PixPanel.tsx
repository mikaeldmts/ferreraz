import { useEffect, useRef, useState } from 'react'
import { Check, Clock, Copy, Loader2, QrCode } from 'lucide-react'
import { fetchPaymentStatus, type PixCharge } from '../../lib/payments'
import { brl } from '../../lib/format'

interface PixPanelProps {
  charge: PixCharge
  amount: number
  onApproved: () => void
}

export default function PixPanel({ charge, amount, onApproved }: PixPanelProps) {
  const [copied, setCopied] = useState(false)
  const [copiedError, setCopiedError] = useState(false)
  const [status, setStatus] = useState<'waiting' | 'checking' | 'error'>('waiting')
  const approvedRef = useRef(onApproved)
  approvedRef.current = onApproved

  useEffect(() => {
    let active = true
    let attempts = 0

    const poll = async () => {
      if (!active) return
      attempts += 1
      setStatus('checking')
      try {
        const result = await fetchPaymentStatus(charge.paymentId)
        if (!active) return
        if (result.status === 'approved') {
          approvedRef.current()
          return
        }
        setStatus('waiting')
      } catch {
        if (active) setStatus('error')
      }
      if (active && attempts < 150) window.setTimeout(poll, 4000)
    }

    const timer = window.setTimeout(poll, 4000)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [charge.paymentId])

  const copy = async () => {
    if (!charge.qrCode) return
    try {
      await navigator.clipboard.writeText(charge.qrCode)
      setCopied(true)
      setCopiedError(false)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopiedError(true)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2">
        <QrCode className="h-4 w-4 shrink-0 text-emerald-400" />
        <p className="text-[11px] leading-snug text-emerald-200">
          Escaneie o QR Code no app do seu banco ou copie o código Pix. O pedido entra na chapa assim que o
          pagamento cair.
        </p>
      </div>

      <div className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-800 bg-white p-3">
        {charge.qrCodeBase64 ? (
          <img
            src={`data:image/png;base64,${charge.qrCodeBase64}`}
            alt="QR Code do Pix"
            className="h-44 w-44"
          />
        ) : (
          <div className="flex h-44 w-44 items-center justify-center text-zinc-400">
            <QrCode className="h-10 w-10" />
          </div>
        )}
        <p className="font-display text-sm font-extrabold text-zinc-900">{brl(amount)}</p>
      </div>

      {charge.qrCode && (
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-wider text-zinc-500">Pix copia e cola</p>
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5">
            <p className="max-h-16 overflow-y-auto break-all font-mono text-[10px] leading-relaxed text-zinc-400">
              {charge.qrCode}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copy()}
            className="btn-ghost w-full border-brasa-500/40 text-brasa-300 hover:bg-brasa-500/10"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Código copiado' : 'Copiar código Pix'}
          </button>
          {copiedError && (
            <p className="text-center text-[10px] text-amber-300">
              Não foi possível copiar automaticamente — selecione o código acima.
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2.5">
        {status === 'error' ? (
          <p className="text-[11px] text-amber-300">
            Não conseguimos checar o status agora — se você já pagou, feche e abra o carrinho para atualizar.
          </p>
        ) : (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin text-brasa-500" />
            <p className="text-[11px] text-zinc-400">Aguardando o pagamento…</p>
            <Clock className="ml-auto h-3 w-3 text-zinc-600" />
            <p className="text-[10px] text-zinc-600">expira em 30 min</p>
          </>
        )}
      </div>
    </div>
  )
}
