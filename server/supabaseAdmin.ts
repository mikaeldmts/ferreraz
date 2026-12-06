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

/** Acesso com service_role: usado pelas funções da Vercel, nunca pelo navegador. */
export async function adminRest<T>(path: string, init: RequestInit = {}): Promise<T> {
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
  order_code: string | null
  total: number
  status: string
  customer_name: string
  customer_phone: string
  raw_payload: Record<string, unknown> | null
}

export async function fetchOrder(orderId: string): Promise<OrderRow | null> {
  const rows = await adminRest<OrderRow[]>(
    `/orders?select=id,order_number,order_code,total,status,customer_name,customer_phone,raw_payload&id=eq.${encodeURIComponent(
      orderId,
    )}&limit=1`,
  )
  return rows[0] ?? null
}

export async function saveOrderPayment(order: OrderRow, payment: OrderPaymentInfo) {
  const raw = order.raw_payload && typeof order.raw_payload === 'object' ? order.raw_payload : {}
  await adminRest(`/orders?id=eq.${encodeURIComponent(order.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ raw_payload: { ...raw, payment, payment_provider: 'mercadopago' } }),
  })
}

export interface AssistantOrderItem {
  product_name: string
  quantity: number
  addons: { name?: string }[] | null
  total: number
}

export interface AssistantOrder extends OrderRow {
  subtotal: number
  delivery_type: string
  created_at: string
  order_items: AssistantOrderItem[]
}

/** Busca pública do Sous Chef: somente pelo código aleatório, nunca pelo número sequencial. */
export async function findOrderByCode(code: string): Promise<AssistantOrder | null> {
  const rows = await adminRest<AssistantOrder[]>(
    `/orders?select=id,order_number,order_code,status,total,subtotal,delivery_type,created_at,order_items(product_name,quantity,addons,total)&order_code=eq.${encodeURIComponent(
      code,
    )}&limit=1`,
  )
  return rows[0] ?? null
}

export interface MenuProduct {
  name: string
  description: string | null
  price: number
}

export async function listAvailableProducts(): Promise<MenuProduct[]> {
  return adminRest<MenuProduct[]>(
    '/products?select=name,description,price&is_available=eq.true&order=sort_order.asc&limit=80',
  )
}
