import { Plus } from 'lucide-react'
import { brl } from '../../lib/format'
import type { Product } from '../../lib/types'

interface ProductCardProps {
  product: Product
  onSelect: (product: Product) => void
}

export default function ProductCard({ product, onSelect }: ProductCardProps) {
  const unavailable = !product.is_available

  return (
    <button
      type="button"
      onClick={() => !unavailable && onSelect(product)}
      disabled={unavailable}
      className={`group relative flex w-full gap-3 overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/90 p-3 text-left shadow-[0_14px_30px_-24px_rgba(0,0,0,0.95)] transition duration-200 hover:-translate-y-0.5 hover:border-toca-500/50 hover:shadow-[0_18px_34px_-24px_rgba(247,152,10,0.45)] active:scale-[0.985] ${
        unavailable ? 'cursor-not-allowed opacity-70' : ''
      }`}
    >
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-zinc-800 sm:h-28 sm:w-28">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className={`h-full w-full object-cover transition duration-500 group-hover:scale-105 ${
              unavailable ? 'grayscale' : ''
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-2xl">🍔</div>
        )}
        {product.badge && !unavailable && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-toca-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-950">
            {product.badge}
          </span>
        )}
        {unavailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/70">
            <span className="rounded-md border border-red-500/40 bg-red-500/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-red-300">
              Esgotado
            </span>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="space-y-1">
          <h3 className="font-display text-[15px] font-bold leading-tight text-white">{product.name}</h3>
          <p className="line-clamp-2 text-xs leading-relaxed text-zinc-400">{product.description}</p>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="font-display text-base font-bold text-toca-400">{brl(product.price)}</span>
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
              unavailable
                ? 'bg-zinc-800 text-zinc-600'
                : 'bg-toca-500 text-zinc-950 shadow-lg shadow-toca-600/30 group-hover:brightness-110'
            }`}
            aria-hidden="true"
          >
            <Plus className="h-4 w-4" strokeWidth={2.6} />
          </span>
        </div>
      </div>
    </button>
  )
}
