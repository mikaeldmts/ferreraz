import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AlertCircle, Loader2, Lock, ShoppingBag } from 'lucide-react'
import StoreHeader from '../components/menu/StoreHeader'
import CategoryBar from '../components/menu/CategoryBar'
import ProductCard from '../components/menu/ProductCard'
import ProductModal from '../components/menu/ProductModal'
import CartDrawer from '../components/menu/CartDrawer'
import { useCart } from '../context/CartContext'
import { useAddonGroupsFor, useMenu } from '../hooks/useMenu'
import { brl } from '../lib/format'
import { isSupabaseConfigured } from '../lib/supabase'
import type { Product } from '../lib/types'

export default function MenuPage() {
  const { data, loading, error } = useMenu()
  const groupsFor = useAddonGroupsFor(data)
  const cart = useCart()
  const navigate = useNavigate()

  const [activeCategory, setActiveCategory] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({})

  const categoriesWithProducts = useMemo(
    () => data.categories.filter((category) => data.products.some((product) => product.category_id === category.id)),
    [data.categories, data.products],
  )

  useEffect(() => {
    if (!activeCategory && categoriesWithProducts.length > 0) {
      setActiveCategory(categoriesWithProducts[0].id)
    }
  }, [activeCategory, categoriesWithProducts])

  useEffect(() => {
    const sections = categoriesWithProducts
      .map((category) => sectionRefs.current[category.id])
      .filter((element): element is HTMLElement => Boolean(element))

    if (sections.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]?.target.id) {
          setActiveCategory(visible[0].target.id.replace('category-', ''))
        }
      },
      { rootMargin: '-150px 0px -55% 0px', threshold: 0 },
    )

    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [categoriesWithProducts])

  const goToCategory = (id: string) => {
    setActiveCategory(id)
    const section = sectionRefs.current[id]
    if (section) {
      const top = section.getBoundingClientRect().top + window.scrollY - 68
      window.scrollTo({ top, behavior: 'smooth' })
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 pb-28">
      <StoreHeader settings={data.settings} loading={loading} />

      {!isSupabaseConfigured && (
        <div className="mx-auto mt-4 flex max-w-3xl items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          Configure as variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para carregar o cardápio.
        </div>
      )}

      <CategoryBar categories={categoriesWithProducts} activeId={activeCategory} onSelect={goToCategory} />

      <main className="mx-auto max-w-3xl px-4 pt-5">
        {loading && (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando o cardápio…
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {!loading && !error && categoriesWithProducts.length === 0 && (
          <p className="py-16 text-center text-sm text-zinc-500">Nenhum produto disponível no momento.</p>
        )}

        <div className="space-y-9">
          {categoriesWithProducts.map((category) => {
            const products = data.products
              .filter((product) => product.category_id === category.id)
              .sort((a, b) => a.sort_order - b.sort_order)

            return (
              <section
                key={category.id}
                id={`category-${category.id}`}
                ref={(element) => {
                  sectionRefs.current[category.id] = element
                }}
                className="scroll-mt-20"
              >
                <div className="mb-3 flex items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-white">{category.name}</h2>
                  <span className="h-px flex-1 bg-gradient-to-r from-zinc-800 to-transparent" />
                  <span className="text-[11px] font-medium text-zinc-500">{products.length} itens</span>
                </div>

                <div className="grid gap-2.5">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} onSelect={setSelectedProduct} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>

        <footer className="mt-12 space-y-3 border-t border-zinc-800/80 pt-6 text-center">
          <p className="text-xs text-zinc-500">
            {data.settings?.store_name ?? 'Ferreraz'} · {data.settings?.address ?? 'Lanches noturnos'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 transition hover:text-brasa-400"
          >
            <Lock className="h-3 w-3" />
            Área da loja
          </button>
        </footer>
      </main>

      {cart.count > 0 && (
        <motion.button
          type="button"
          onClick={cart.openCart}
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-brasa-500 to-brasa-600 px-4 py-3.5 text-zinc-950 shadow-2xl shadow-brasa-900/50"
        >
          <span className="flex items-center gap-2 text-sm font-bold">
            <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-zinc-950/15">
              <ShoppingBag className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-950 px-1 text-[10px] font-bold text-brasa-400">
                {cart.count}
              </span>
            </span>
            Ver carrinho
          </span>
          <span className="font-display text-base font-extrabold">{brl(cart.subtotal)}</span>
        </motion.button>
      )}

      <ProductModal
        product={selectedProduct}
        groups={selectedProduct ? groupsFor(selectedProduct.id) : []}
        onClose={() => setSelectedProduct(null)}
        onAdd={cart.addLine}
      />

      <CartDrawer
        open={cart.isOpen}
        onClose={cart.closeCart}
        lines={cart.lines}
        subtotal={cart.subtotal}
        updateQuantity={cart.updateQuantity}
        removeLine={cart.removeLine}
        clear={cart.clear}
        settings={data.settings}
        deliveryFees={data.deliveryFees}
      />
    </div>
  )
}
