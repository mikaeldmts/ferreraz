import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Minus, Plus, X } from 'lucide-react'
import { brl } from '../../lib/format'
import type { AddonGroup, AddonItem, CartLine, Product } from '../../lib/types'

type GroupWithItems = AddonGroup & { items: AddonItem[] }

interface ProductModalProps {
  product: Product | null
  groups: GroupWithItems[]
  onClose: () => void
  onAdd: (line: Omit<CartLine, 'key'>) => void
}

export default function ProductModal({ product, groups, onClose, onAdd }: ProductModalProps) {
  const [selected, setSelected] = useState<Record<string, string[]>>({})
  const [quantity, setQuantity] = useState(1)
  const [notes, setNotes] = useState('')
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    setSelected({})
    setQuantity(1)
    setNotes('')
    setTouched(false)
  }, [product?.id])

  useEffect(() => {
    if (!product) return
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = original
    }
  }, [product])

  const chosenItems = useMemo(() => {
    if (!product) return [] as { item: AddonItem; group: GroupWithItems }[]
    return groups.flatMap((group) =>
      (selected[group.id] ?? [])
        .map((itemId) => group.items.find((item) => item.id === itemId))
        .filter((item): item is AddonItem => Boolean(item))
        .map((item) => ({ item, group })),
    )
  }, [groups, product, selected])

  const unitPrice = useMemo(
    () => (product?.price ?? 0) + chosenItems.reduce((total, entry) => total + entry.item.price, 0),
    [chosenItems, product?.price],
  )

  const missingGroups = groups.filter(
    (group) => group.is_required && (selected[group.id]?.length ?? 0) < Math.max(group.min_selected, 1),
  )

  if (!product) return null

  const toggle = (group: GroupWithItems, item: AddonItem) => {
    setSelected((current) => {
      const currentIds = current[group.id] ?? []
      const alreadySelected = currentIds.includes(item.id)
      const isSingle = group.max_selected === 1

      if (alreadySelected) {
        return { ...current, [group.id]: currentIds.filter((id) => id !== item.id) }
      }
      if (isSingle) {
        return { ...current, [group.id]: [item.id] }
      }
      if (currentIds.length >= group.max_selected) {
        return { ...current, [group.id]: [...currentIds.slice(1), item.id] }
      }
      return { ...current, [group.id]: [...currentIds, item.id] }
    })
  }

  const handleAdd = () => {
    setTouched(true)
    if (missingGroups.length > 0) return
    onAdd({
      productId: product.id,
      productName: product.name,
      imageUrl: product.image_url,
      unitPrice,
      quantity,
      addons: chosenItems.map(({ item, group }) => ({
        name: item.name,
        price: item.price,
        group: group.name,
      })),
      notes: notes.trim(),
    })
    onClose()
  }

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm" onClick={onClose} />

        <motion.div
          initial={{ y: '100%', opacity: 0.6 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 30, stiffness: 320 }}
          className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-900 sm:rounded-3xl"
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
        >
          <div className="relative h-44 shrink-0 bg-zinc-800">
            {product.image_url && (
              <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/20 to-transparent" />
            <button
              type="button"
              onClick={onClose}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-zinc-950/70 text-zinc-300 backdrop-blur transition hover:text-white"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="absolute bottom-3 left-4 right-4">
              <h2 className="font-display text-xl font-bold text-white">{product.name}</h2>
              <p className="mt-0.5 text-xs text-zinc-300">{product.description}</p>
            </div>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
            {groups.map((group) => (
              <section key={group.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">{group.name}</h3>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      group.is_required
                        ? 'border-brasa-500/40 bg-brasa-500/10 text-brasa-300'
                        : 'border-zinc-700 text-zinc-400'
                    }`}
                  >
                    {group.is_required
                      ? 'Obrigatório'
                      : group.max_selected > 1
                        ? `Até ${group.max_selected}`
                        : 'Opcional'}
                  </span>
                </div>

                <ul className="space-y-1.5">
                  {group.items.map((item) => {
                    const active = (selected[group.id] ?? []).includes(item.id)
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggle(group, item)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                            active
                              ? 'border-brasa-500/60 bg-brasa-500/10 text-white'
                              : 'border-zinc-800 bg-zinc-950/40 text-zinc-300 hover:border-zinc-700'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                                active ? 'border-brasa-500 bg-brasa-500 text-zinc-950' : 'border-zinc-600'
                              }`}
                            >
                              {active && <Check className="h-3 w-3" strokeWidth={3} />}
                            </span>
                            {item.name}
                          </span>
                          <span className="shrink-0 text-xs font-semibold text-brasa-400">
                            {item.price > 0 ? `+ ${brl(item.price)}` : 'Grátis'}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-white">Observação</h3>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={2}
                maxLength={180}
                placeholder="Ex: sem cebola, ponto da carne bem passado…"
                className="field resize-none"
              />
            </section>

            {touched && missingGroups.length > 0 && (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                Escolha uma opção em: {missingGroups.map((group) => group.name).join(', ')}.
              </p>
            )}
          </div>

          <div className="shrink-0 border-t border-zinc-800 bg-zinc-900/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                  aria-label="Diminuir quantidade"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-6 text-center text-sm font-semibold text-white">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                  aria-label="Aumentar quantidade"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button type="button" onClick={handleAdd} className="btn-primary flex-1 py-3">
                Adicionar · {brl(unitPrice * quantity)}
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
