import { Clock, MapPin, Timer } from 'lucide-react'
import type { StoreSettings } from '../../lib/types'

interface StoreHeaderProps {
  settings: StoreSettings | null
  loading?: boolean
}

export default function StoreHeader({ settings, loading }: StoreHeaderProps) {
  const isOpen = settings?.is_open ?? false
  const name = settings?.store_name ?? 'Toca do Coelho'
  const logo = settings?.logo_url ?? '/logo-toca.png'

  return (
    <header className="relative overflow-hidden border-b border-zinc-800/80 bg-gradient-to-b from-zinc-900/80 via-zinc-950/50 to-transparent">
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-toca-600/20 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center gap-4 px-5 pb-7 pt-9 text-center">
        <div className="relative">
          <span className="absolute inset-0 -m-2 rounded-full bg-gradient-to-tr from-toca-400/70 via-toca-600/25 to-toca-300/60 blur-[4px]" />
          <img
            src={logo}
            alt={`Logo ${name}`}
            className="relative h-24 w-24 rounded-full border-[3px] border-toca-400 object-cover shadow-2xl shadow-toca-900/60 sm:h-28 sm:w-28"
            loading="eager"
          />
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-toca-500/90">
            Lanches noturnos & combos
          </p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_3px_0_rgba(183,83,11,0.45)] sm:text-5xl">
            {name}
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-zinc-400">
            Smash burgers quentinhos, combos caprichados e aquele molho da casa que dá água na boca.
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
            isOpen
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${isOpen ? 'bg-emerald-400' : 'bg-red-400'} animate-pulse-slow`} />
          {loading ? 'Verificando status…' : isOpen ? 'Loja Aberta' : 'Loja Fechada'}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-toca-500" />
            {settings?.open_time ?? '18:00'} às {settings?.close_time ?? '23:30'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5 text-toca-500" />
            Entrega em {settings?.estimated_delivery_time ?? '30-45 min'}
          </span>
          {settings?.address && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-toca-500" />
              {settings.address}
            </span>
          )}
        </div>
      </div>
    </header>
  )
}
