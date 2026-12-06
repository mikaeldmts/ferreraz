export type OrderStatus = 'received' | 'preparing' | 'out_for_delivery' | 'completed' | 'canceled'
export type OrderSource = 'site' | 'ifood' | '99food' | 'manual'
export type DeliveryType = 'delivery' | 'pickup'
export type PaymentMethod = 'pix' | 'card' | 'cash'
/** Quando o cliente paga: agora (online, Mercado Pago) ou na entrega/retirada. */
export type PaymentFlow = 'online' | 'on_delivery'
export type OnlinePaymentMethod = 'pix' | 'card'
export type OnDeliveryPaymentMethod = 'card' | 'cash'
export type PaymentStatus = 'pending' | 'in_process' | 'approved' | 'rejected' | 'canceled' | 'refunded'

export interface OrderPaymentInfo {
  provider: 'mercadopago'
  flow: 'online'
  method: OnlinePaymentMethod
  status: PaymentStatus
  status_detail: string | null
  payment_id: string | null
  installments: number
  amount: number
  updated_at: string
}

export interface StoreSettings {
  id: string
  store_name: string
  logo_url: string | null
  whatsapp: string
  pix_key: string | null
  address: string | null
  estimated_delivery_time: string
  open_time: string
  close_time: string
  is_open: boolean
  min_order: number
  updated_at: string
}

export interface Category {
  id: string
  name: string
  slug: string
  emoji: string | null
  sort_order: number
  is_active: boolean
  created_at: string
}

export interface Product {
  id: string
  category_id: string | null
  name: string
  description: string | null
  price: number
  image_url: string | null
  badge: string | null
  is_available: boolean
  is_featured: boolean
  sort_order: number
  created_at: string
}

export interface AddonGroup {
  id: string
  name: string
  min_selected: number
  max_selected: number
  is_required: boolean
  sort_order: number
}

export interface AddonItem {
  id: string
  group_id: string
  name: string
  price: number
  is_available: boolean
  sort_order: number
}

export interface ProductAddonGroup {
  product_id: string
  group_id: string
  sort_order: number
}

export interface DeliveryFee {
  id: string
  neighborhood: string
  fee: number
  is_active: boolean
  sort_order: number
}

export interface OrderAddon {
  name: string
  price: number
  group?: string
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string | null
  product_name: string
  unit_price: number
  quantity: number
  addons: OrderAddon[]
  notes: string | null
  total: number
}

export interface Order {
  id: string
  order_number: number
  /** Código público aleatório (7 caracteres) usado para consultar o pedido. */
  order_code: string
  customer_name: string
  customer_phone: string
  delivery_type: DeliveryType
  address: string | null
  neighborhood: string | null
  delivery_fee: number
  subtotal: number
  total: number
  payment_method: PaymentMethod
  change_for: number | null
  notes: string | null
  status: OrderStatus
  source: OrderSource
  external_order_id: string | null
  external_display_id: string | null
  raw_payload: Record<string, unknown> | null
  created_at: string
  updated_at: string
  order_items?: OrderItem[]
}

/** Um item já configurado pelo cliente, pronto para entrar no carrinho. */
export interface CartLine {
  key: string
  productId: string
  productName: string
  imageUrl: string | null
  unitPrice: number
  quantity: number
  addons: OrderAddon[]
  notes: string
}

export interface CreateOrderPayload {
  customer_name: string
  customer_phone: string
  delivery_type: DeliveryType
  address: string | null
  neighborhood: string | null
  delivery_fee: number
  subtotal: number
  total: number
  payment_method: PaymentMethod
  payment_flow?: PaymentFlow
  change_for: number | null
  notes: string | null
  source?: OrderSource
  items: {
    product_id: string | null
    product_name: string
    unit_price: number
    quantity: number
    addons: OrderAddon[]
    notes: string | null
    total: number
  }[]
}

export interface CreatedOrder {
  id: string
  order_number: number
  order_code: string
  created_at: string
}
