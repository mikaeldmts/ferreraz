/**
 * Carrega o MercadoPago.js v2 sob demanda (só quando o cliente escolhe cartão) e
 * expõe o mínimo tipado que o checkout usa: tokenizar cartão e descobrir a
 * bandeira pelo BIN.
 */
export interface CardTokenResult {
  id: string
}

export interface CardTokenInput {
  cardNumber: string
  cardholderName: string
  cardExpirationMonth: string
  cardExpirationYear: string
  securityCode: string
  identificationType: 'CPF'
  identificationNumber: string
}

export interface PaymentMethodInfo {
  id: string
  name: string
  thumbnail: string | null
  issuers?: { id: string; name: string }[]
}

export interface MercadoPagoInstance {
  createCardToken: (input: CardTokenInput) => Promise<CardTokenResult>
  getPaymentMethods: (input: { bin: string }) => Promise<{ results: PaymentMethodInfo[] }>
}

type MercadoPagoConstructor = new (publicKey: string, options?: { locale?: string }) => MercadoPagoInstance

declare global {
  interface Window {
    MercadoPago?: MercadoPagoConstructor
  }
}

const SDK_URL = 'https://sdk.mercadopago.com/js/v2'
let loader: Promise<void> | null = null
const instances = new Map<string, MercadoPagoInstance>()

function loadSdk() {
  if (window.MercadoPago) return Promise.resolve()
  if (loader) return loader

  loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SDK_URL
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      loader = null
      script.remove()
      reject(new Error('Não conseguimos carregar o checkout do Mercado Pago. Tente novamente.'))
    }
    document.head.appendChild(script)
  })

  return loader
}

export async function getMercadoPago(publicKey: string): Promise<MercadoPagoInstance> {
  const cached = instances.get(publicKey)
  if (cached) return cached

  await loadSdk()
  if (!window.MercadoPago) throw new Error('Checkout do Mercado Pago indisponível neste navegador.')

  const instance = new window.MercadoPago(publicKey, { locale: 'pt-BR' })
  instances.set(publicKey, instance)
  return instance
}
