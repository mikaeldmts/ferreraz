import { HttpError } from './http.ts'
import type { OrderPaymentInfo } from '../src/lib/types.ts'

const FALLBACK_URL = 'https://dywemcqowgfbhgwtxtwi.supabase.co'

function config() {
  const url = (
    process.env.SUPABASE_URL ??
    process.env.VITE_SUPABASE_URL ??
    FALLBACK_URL
  ).replace(/\/$/, '')

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) {
    throw new HttpError(
      503,
      'Pagamento online ainda não configurado: defina SUPABASE_SERVICE_ROLE_KEY na Vercel.',
    )
  }

  return { url, key }
}

async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { url, key } = config()
  const response = await fetch(`${url}/rest/v1${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init.headers ?? {}),
    },
  })

  if (!response.ok) {
    const detail = await response.text()
    console.error('[supabase]', response.status, detail)
    throw new HttpError(502, 'Não conseguimos falar com o banco da loja agora.')
  }

  return (await response.json()) as T
}

export interface OrderRow {
  id: string
  order_number: number
  total: number
  status: string
  customer_name: string
  customer_phone: string
  raw_payload: Record<string, unknown> | null
}

export async function fetchOrder(orderId: string): Promise<OrderRow | null> {
  const rows = await rest<OrderRow[]>(
    `/orders?select=id,order_number,total,status,customer_name,customer_phone,raw_payload&id=eq.${encodeURIComponent(
      orderId,
    )}&limit=1`,
  )
  return rows[0] ?? null
}

export async function saveOrderPayment(order: OrderRow, payment: OrderPaymentInfo) {
  const raw = order.raw_payload && typeof order.raw_payload === 'object' ? order.raw_payload : {}
  await rest(`/orders?id=eq.${encodeURIComponent(order.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ raw_payload: { ...raw, payment, payment_provider: 'mercadopago' } }),
  })
}
