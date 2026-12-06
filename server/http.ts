export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const NO_STORE = 'no-store, max-age=0'

export function json(body: unknown, status = 200, cache = NO_STORE) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cache,
    },
  })
}

export function fail(error: unknown) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status)
  const message = error instanceof Error ? error.message : 'Erro inesperado.'
  console.error('[payments]', error)
  return json({ error: message }, 500)
}

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T
  } catch {
    return null
  }
}

/** Origem pública do site, usada no `notification_url` do Mercado Pago. */
export function siteOrigin(request: Request) {
  const configured = process.env.PUBLIC_SITE_URL?.trim()
  if (configured) return configured.replace(/\/$/, '')

  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  if (!host) throw new HttpError(500, 'Não foi possível identificar o domínio da loja.')
  const proto = request.headers.get('x-forwarded-proto') ?? 'https'
  return `${proto}://${host}`
}
