import { createHmac, timingSafeEqual } from 'node:crypto'
import { HttpError } from './http.ts'
import type { PaymentStatus } from '../src/lib/types.ts'

const DEFAULT_API = 'https://api.mercadopago.com'

export interface MpPayment {
  id: number | string
  status: string
  status_detail?: string | null
  installments?: number
  transaction_amount?: number
  external_reference?: string | null
  date_of_expiration?: string | null
  metadata?: { order_id?: string } | null
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string
      qr_code_base64?: string
      ticket_url?: string
    }
  }
}

const PAYMENT_STATUSES: PaymentStatus[] = [
  'pending',
  'in_process',
  'approved',
  'rejected',
  'canceled',
  'refunded',
]

/** Converte o status do Mercado Pago no enum usado pelo painel. */
export function toPaymentStatus(value: string | null | undefined): PaymentStatus {
  return PAYMENT_STATUSES.includes(value as PaymentStatus) ? (value as PaymentStatus) : 'pending'
}

function apiBase() {
  return (process.env.MERCADO_PAGO_API_BASE ?? DEFAULT_API).replace(/\/$/, '')
}

function accessToken() {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim()
  if (!token) {
    throw new HttpError(
      503,
      'Pagamento online ainda não configurado: defina MERCADO_PAGO_ACCESS_TOKEN na Vercel.',
    )
  }
  return token
}

export function mercadoPagoPublicKey() {
  return (process.env.MERCADO_PAGO_PUBLIC_KEY ?? process.env.VITE_MERCADO_PAGO_PUBLIC_KEY ?? '').trim() || null
}

async function mpRequest<T>(path: string, init: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const response = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken()}`,
      'Content-Type': 'application/json',
      ...(init.idempotencyKey ? { 'X-Idempotency-Key': init.idempotencyKey } : {}),
    },
  })

  const text = await response.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = null
  }

  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'message' in body && typeof body.message === 'string'
        ? body.message
        : `Mercado Pago respondeu ${response.status}.`
    console.error('[mercadopago]', response.status, text.slice(0, 500))
    throw new HttpError(502, `Pagamento recusado pelo Mercado Pago: ${message}`)
  }

  return body as T
}

export interface PayerInput {
  firstName: string
  lastName?: string | null
  email: string
  identification?: { type: string; number: string } | null
}

interface BasePaymentInput {
  amount: number
  description: string
  orderId: string
  notificationUrl: string
  payer: PayerInput
}

export async function createPixPayment(input: BasePaymentInput) {
  return mpRequest<MpPayment>('/v1/payments', {
    method: 'POST',
    idempotencyKey: `pix-${input.orderId}`,
    body: JSON.stringify({
      transaction_amount: Number(input.amount.toFixed(2)),
      description: input.description,
      payment_method_id: 'pix',
      external_reference: input.orderId,
      notification_url: input.notificationUrl,
      metadata: { order_id: input.orderId },
      payer: {
        email: input.payer.email,
        first_name: input.payer.firstName,
        last_name: input.payer.lastName ?? undefined,
        ...(input.payer.identification ? { identification: input.payer.identification } : {}),
      },
    }),
  })
}

export interface CardPaymentInput extends BasePaymentInput {
  token: string
  paymentMethodId: string
  issuerId?: string | null
  installments: number
}

export async function createCardPayment(input: CardPaymentInput) {
  return mpRequest<MpPayment>('/v1/payments', {
    method: 'POST',
    idempotencyKey: `card-${input.orderId}-${input.token.slice(0, 12)}`,
    body: JSON.stringify({
      transaction_amount: Number(input.amount.toFixed(2)),
      description: input.description,
      payment_method_id: input.paymentMethodId,
      ...(input.issuerId ? { issuer_id: input.issuerId } : {}),
      installments: input.installments,
      token: input.token,
      external_reference: input.orderId,
      notification_url: input.notificationUrl,
      metadata: { order_id: input.orderId },
      payer: {
        email: input.payer.email,
        first_name: input.payer.firstName,
        last_name: input.payer.lastName ?? undefined,
        identification: input.payer.identification ?? undefined,
      },
    }),
  })
}

export async function getPayment(paymentId: string) {
  return mpRequest<MpPayment>(`/v1/payments/${encodeURIComponent(paymentId)}`, { method: 'GET' })
}

export interface InstallmentRow {
  installments: number
  installment_amount: number
  total_amount: number
  recommended_message?: string
}

export async function getInstallments(amount: number, paymentMethodId: string) {
  const query = new URLSearchParams({
    amount: amount.toFixed(2),
    payment_method_id: paymentMethodId,
  })
  const data = await mpRequest<{ payer_costs?: InstallmentRow[] }>(
    `/v1/payment_methods/installments?${query.toString()}`,
    { method: 'GET' },
  )
  return (data.payer_costs ?? []).map((row) => ({
    installments: row.installments,
    installment_amount: row.installment_amount,
    total_amount: row.total_amount,
    recommended_message: row.recommended_message,
  }))
}

/**
 * Valida o header `x-signature` do Mercado Pago:
 * manifest = `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` + HMAC-SHA256.
 * Sem o secret configurado, aceita o evento (o handler ainda confere o
 * pagamento direto na API do MP antes de tocar no pedido).
 */
export function verifyWebhookSignature(headers: Headers, dataId: string | null) {
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim()
  if (!secret) return true
  if (!dataId) return false

  const signature = headers.get('x-signature')
  const requestId = headers.get('x-request-id')
  if (!signature || !requestId) return false

  const parts = Object.fromEntries(
    signature.split(',').map((chunk) => {
      const [key, value] = chunk.split('=')
      return [key?.trim() ?? '', value?.trim() ?? '']
    }),
  )

  const ts = parts.ts
  const v1 = parts.v1
  if (!ts || !v1) return false

  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`
  const expected = createHmac('sha256', secret).update(manifest).digest('hex')

  const expectedBuffer = Buffer.from(expected, 'utf8')
  const receivedBuffer = Buffer.from(v1, 'utf8')
  if (expectedBuffer.length !== receivedBuffer.length) return false
  return timingSafeEqual(expectedBuffer, receivedBuffer)
}
