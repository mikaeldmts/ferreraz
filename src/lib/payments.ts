import type { Order, OrderPaymentInfo, PaymentStatus } from './types'

/**
 * Camada cliente do checkout transparente do Mercado Pago.
 *
 * Nenhum segredo fica no browser: o access token mora só nas funções da Vercel
 * (`/api/payments/*`). Aqui só trafegam o id do pedido, o token do cartão gerado
 * pelo SDK e o status do pagamento.
 */

export interface PaymentConfig {
  enabled: boolean
  publicKey: string | null
  maxInstallments: number
}

export interface InstallmentOption {
  installments: number
  installment_amount: number
  total_amount: number
  recommended_message?: string
}

export interface PixCharge {
  paymentId: string
  status: PaymentStatus
  qrCode: string | null
  qrCodeBase64: string | null
  ticketUrl: string | null
  expiresAt: string | null
}

export interface CardCharge {
  paymentId: string
  status: PaymentStatus
  statusDetail: string | null
  installments: number
}

export interface CardChargeInput {
  token: string
  paymentMethodId: string
  issuerId?: string | null
  installments: number
  payerEmail?: string
  identification: { type: 'CPF'; number: string }
}

const DISABLED: PaymentConfig = { enabled: false, publicKey: null, maxInstallments: 1 }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { cache: 'no-store', ...init })
  } catch {
    throw new Error('Não conseguimos falar com o servidor de pagamentos. Verifique sua conexão.')
  }

  const text = await response.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = null
  }

  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : 'Não foi possível processar o pagamento agora.'
    throw new Error(message)
  }

  // Uma resposta que não é JSON (ex.: o servidor devolveu o HTML do site) não
  // pode passar adiante: sem isso o checkout ficaria preso em "verificando".
  if (!body || typeof body !== 'object') {
    throw new Error('Resposta inesperada do servidor de pagamentos.')
  }

  return body as T
}

export async function fetchPaymentConfig(): Promise<PaymentConfig> {
  try {
    return await request<PaymentConfig>('/api/payments/config')
  } catch {
    return DISABLED
  }
}

export async function createPixCharge(orderId: string) {
  return request<PixCharge>('/api/payments/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, method: 'pix' }),
  })
}

export async function createCardCharge(orderId: string, card: CardChargeInput) {
  return request<CardCharge>('/api/payments/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, method: 'card', card }),
  })
}

export async function fetchPaymentStatus(paymentId: string) {
  return request<{ status: PaymentStatus; statusDetail: string | null }>(
    `/api/payments/status?id=${encodeURIComponent(paymentId)}`,
  )
}

export async function fetchInstallments(amount: number, paymentMethodId: string) {
  const query = new URLSearchParams({ amount: amount.toFixed(2), method: paymentMethodId })
  const data = await request<{ options: InstallmentOption[] }>(`/api/payments/installments?${query}`)
  return data.options ?? []
}

/** Lê o bloco de pagamento online gravado em `orders.raw_payload`. */
export function readOrderPayment(order: Pick<Order, 'raw_payload'>): OrderPaymentInfo | null {
  const raw = order.raw_payload
  if (!raw || typeof raw !== 'object') return null
  const payment = (raw as Record<string, unknown>).payment
  if (!payment || typeof payment !== 'object') return null
  const info = payment as Record<string, unknown>
  if (typeof info.status !== 'string') return null
  return info as unknown as OrderPaymentInfo
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: 'Aguardando pagamento',
  in_process: 'Em análise',
  approved: 'Pago online',
  rejected: 'Pagamento recusado',
  canceled: 'Pagamento cancelado',
  refunded: 'Reembolsado',
}

/** Motivos de recusa mais comuns do Mercado Pago, em português. */
const CARD_DETAILS: Record<string, string> = {
  cc_rejected_insufficient_amount: 'Cartão sem limite suficiente.',
  cc_rejected_bad_filled_card_number: 'Número do cartão incorreto.',
  cc_rejected_bad_filled_date: 'Validade do cartão incorreta.',
  cc_rejected_bad_filled_security_code: 'Código de segurança incorreto.',
  cc_rejected_bad_filled_other: 'Confira os dados do cartão.',
  cc_rejected_call_for_authorize: 'Autorize o pagamento com o seu banco e tente de novo.',
  cc_rejected_card_disabled: 'Cartão desabilitado. Fale com o seu banco.',
  cc_rejected_duplicated_payment: 'Esse pagamento já foi registrado.',
  cc_rejected_high_risk: 'O banco recusou por segurança. Tente outro cartão.',
  cc_rejected_max_attempts: 'Muitas tentativas. Use outro cartão ou pague na entrega.',
  cc_rejected_other_reason: 'O banco recusou o pagamento. Tente outro cartão.',
}

export function cardErrorMessage(statusDetail: string | null | undefined) {
  if (!statusDetail) return 'O pagamento não foi aprovado. Tente novamente ou escolha outra forma.'
  return CARD_DETAILS[statusDetail] ?? 'O pagamento não foi aprovado. Tente novamente ou escolha outra forma.'
}
