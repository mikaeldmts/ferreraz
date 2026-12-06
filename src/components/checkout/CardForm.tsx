import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { CreditCard, Loader2 } from 'lucide-react'
import { getMercadoPago } from '../../lib/mercadopago'
import { fetchInstallments, type InstallmentOption } from '../../lib/payments'
import { brl, onlyDigits } from '../../lib/format'
import type { CardChargeInput } from '../../lib/payments'

export interface CardFormHandle {
  submit: () => void
}

interface CardFormProps {
  publicKey: string | null
  amount: number
  onCharge: (card: CardChargeInput) => void
  onBusyChange: (busy: boolean) => void
}

const groupCardNumber = (value: string) =>
  onlyDigits(value).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ').trim()

const maskExpiry = (value: string) => {
  const digits = onlyDigits(value).slice(0, 4)
  return digits.length <= 2 ? digits : `${digits.slice(0, 2)}/${digits.slice(2)}`
}

const maskCpf = (value: string) =>
  onlyDigits(value)
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')

export const CardForm = forwardRef<CardFormHandle, CardFormProps>(function CardForm(
  { publicKey, amount, onCharge, onBusyChange },
  ref,
) {
  const [number, setNumber] = useState('')
  const [holder, setHolder] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvv, setCvv] = useState('')
  const [cpf, setCpf] = useState('')
  const [email, setEmail] = useState('')
  const [brand, setBrand] = useState<{ id: string; name: string; issuerId: string | null } | null>(null)
  const [installments, setInstallments] = useState(1)
  const [options, setOptions] = useState<InstallmentOption[]>([])
  const [loadingOptions, setLoadingOptions] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const binRef = useRef('')

  useEffect(() => {
    onBusyChange(busy)
  }, [busy, onBusyChange])

  // Descobre a bandeira pelos 6 primeiros dígitos (BIN) usando o SDK público.
  useEffect(() => {
    const bin = onlyDigits(number).slice(0, 6)
    if (bin.length < 6 || !publicKey) {
      if (bin.length < 6) setBrand(null)
      return
    }
    if (bin === binRef.current) return
    binRef.current = bin

    let active = true
    void (async () => {
      try {
        const mp = await getMercadoPago(publicKey)
        const result = await mp.getPaymentMethods({ bin })
        const method = result.results?.[0]
        if (!active) return
        if (!method) {
          setBrand(null)
          return
        }
        setBrand({ id: method.id, name: method.name, issuerId: method.issuers?.[0]?.id ?? null })
      } catch {
        if (active) setBrand(null)
      }
    })()

    return () => {
      active = false
    }
  }, [number, publicKey])

  // Parcelas reais do Mercado Pago para o valor e a bandeira atuais.
  useEffect(() => {
    if (!brand) {
      setOptions([])
      setInstallments(1)
      return
    }

    let active = true
    setLoadingOptions(true)
    void (async () => {
      try {
        const list = await fetchInstallments(amount, brand.id)
        if (!active) return
        setOptions(list)
        setInstallments((current) =>
          list.some((option) => option.installments === current) ? current : (list[0]?.installments ?? 1),
        )
      } catch {
        if (active) setOptions([])
      } finally {
        if (active) setLoadingOptions(false)
      }
    })()

    return () => {
      active = false
    }
  }, [amount, brand])

  const chosen = useMemo(
    () => options.find((option) => option.installments === installments) ?? null,
    [installments, options],
  )

  const submit = async () => {
    setError(null)

    if (!publicKey) {
      setError('Pagamento com cartão indisponível no momento. Escolha Pix ou pague na entrega.')
      return
    }
    if (onlyDigits(number).length < 13) {
      setError('Confira o número do cartão.')
      return
    }
    if (holder.trim().length < 4) {
      setError('Informe o nome impresso no cartão.')
      return
    }
    const [month, year] = expiry.split('/')
    const monthNumber = Number(month)
    if (!month || !year || year.length < 2 || monthNumber < 1 || monthNumber > 12) {
      setError('Confira a validade (MM/AA).')
      return
    }
    const fullYear = 2000 + Number(year)
    const today = new Date()
    if (fullYear < today.getFullYear() || (fullYear === today.getFullYear() && monthNumber < today.getMonth() + 1)) {
      setError('Esse cartão está vencido.')
      return
    }
    if (onlyDigits(cvv).length < 3) {
      setError('Confira o código de segurança (CVV).')
      return
    }
    if (onlyDigits(cpf).length !== 11) {
      setError('Informe o CPF do titular (usado na análise do pagamento).')
      return
    }
    if (!brand) {
      setError('Bandeira do cartão não identificada. Confira o número.')
      return
    }

    setBusy(true)
    try {
      const mp = await getMercadoPago(publicKey)
      const token = await mp.createCardToken({
        cardNumber: onlyDigits(number),
        cardholderName: holder.trim(),
        cardExpirationMonth: month,
        cardExpirationYear: String(fullYear),
        securityCode: onlyDigits(cvv),
        identificationType: 'CPF',
        identificationNumber: onlyDigits(cpf),
      })

      onCharge({
        token: token.id,
        paymentMethodId: brand.id,
        issuerId: brand.issuerId,
        installments,
        payerEmail: email.trim() || undefined,
        identification: { type: 'CPF', number: onlyDigits(cpf) },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não conseguimos validar o cartão. Confira os dados.')
    } finally {
      setBusy(false)
    }
  }

  useImperativeHandle(ref, () => ({ submit: () => void submit() }))

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <input
          value={number}
          onChange={(event) => setNumber(groupCardNumber(event.target.value))}
          placeholder="Número do cartão"
          inputMode="numeric"
          autoComplete="cc-number"
          className="field pr-16"
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded-md bg-zinc-800 px-1.5 py-1 text-[10px] font-bold uppercase tracking-wide text-zinc-400">
          <CreditCard className="h-3 w-3" />
          {brand ? brand.name : 'cartão'}
        </span>
      </div>

      <input
        value={holder}
        onChange={(event) => setHolder(event.target.value.toUpperCase())}
        placeholder="Nome impresso no cartão"
        autoComplete="cc-name"
        className="field"
      />

      <div className="grid grid-cols-2 gap-2.5">
        <input
          value={expiry}
          onChange={(event) => setExpiry(maskExpiry(event.target.value))}
          placeholder="Validade MM/AA"
          inputMode="numeric"
          autoComplete="cc-exp"
          className="field"
        />
        <input
          value={cvv}
          onChange={(event) => setCvv(onlyDigits(event.target.value).slice(0, 4))}
          placeholder="CVV"
          inputMode="numeric"
          autoComplete="cc-csc"
          className="field"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <input
          value={cpf}
          onChange={(event) => setCpf(maskCpf(event.target.value))}
          placeholder="CPF do titular"
          inputMode="numeric"
          className="field"
        />
        <div className="relative">
          <select
            value={installments}
            onChange={(event) => setInstallments(Number(event.target.value))}
            className="field appearance-none pr-8"
            disabled={!brand || loadingOptions || options.length === 0}
            aria-label="Parcelas"
          >
            {options.length === 0 && <option value={1}>1x de {brl(amount)}</option>}
            {options.map((option) => (
              <option key={option.installments} value={option.installments}>
                {option.installments}x de {brl(option.installment_amount)}
              </option>
            ))}
          </select>
          {loadingOptions && (
            <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-zinc-500" />
          )}
        </div>
      </div>

      <input
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="E-mail para o comprovante (opcional)"
        type="email"
        autoComplete="email"
        className="field"
      />

      {chosen && chosen.installments > 1 && (
        <p className="text-[11px] text-zinc-500">
          {chosen.installments}x de {brl(chosen.installment_amount)} · total {brl(chosen.total_amount)}
        </p>
      )}

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] leading-relaxed text-red-300">
          {error}
        </p>
      )}
    </div>
  )
})
