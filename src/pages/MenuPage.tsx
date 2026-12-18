import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, Loader2, Lock, Moon, ShoppingBag } from 'lucide-react'
import StoreHeader from '../components/menu/StoreHeader'
import CategoryBar from '../components/menu/CategoryBar'
import ProductCard from '../components/menu/ProductCard'
import Fireflies from '../components/Fireflies'
import SupportChat from '../components/support/SupportChat'
import { useCart } from '../context/CartContext'
import { useAddonGroupsFor, useMenu } from '../hooks/useMenu'
import { brl } from '../lib/format'
import type { Product, StoreSettings } from '../lib/types'

// Carregados sob demanda: o framer-motion sai do bundle inicial e só baixa quando
// o cliente abre o primeiro produto ou o carrinho.
const ProductModal = lazy(() => import('../components/menu/ProductModal'))
const CartDrawer = lazy(() => import('../components/menu/CartDrawer'))

export default function MenuPage() {
  const { data, loading, error } = useMenu()
  const groupsFor = useAddonGroupsFor(data)
  const cart = useCart()
  const navigate = useNavigate()

  const [activeCategory, setActiveCategory] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [uiLoaded, setUiLoaded] = useState(false)
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({})

  const categoriesWithProducts = useMemo(
    () => data.categories.filter((category) => data.products.some((product) => product.category_id === category.id)),
    [data.categories, data.products],
  )

  const storeOpen = data.settings?.is_open ?? false
  /** Só considera fechada depois de carregar, para não piscar a tela de fechado. */
  const closed = !loading && !error && Boolean(data.settings) && !storeOpen

  useEffect(() => {
    if (!activeCategory && categoriesWithProducts.length > 0) {
      setActiveCategory(categoriesWithProducts[0].id)
    }
  }, [activeCategory, categoriesWithProducts])

  useEffect(() => {
    if (selectedProduct || cart.isOpen) setUiLoaded(true)
  }, [cart.isOpen, selectedProduct])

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
    <div className="relative min-h-screen pb-28">
      <Fireflies count={34} fixed className="-z-10" />
      <StoreHeader settings={data.settings} loading={loading} />

      {!closed && (
        <CategoryBar categories={categoriesWithProducts} activeId={activeCategory} onSelect={goToCategory} />
      )}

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

        {closed && <ClosedNotice settings={data.settings} />}

        {!loading && !error && !closed && categoriesWithProducts.length === 0 && (
          <p className="py-16 text-center text-sm text-zinc-500">Nenhum produto disponível no momento.</p>
        )}

        {!closed && (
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
        )}

        <footer className="mt-12 space-y-3 border-t border-zinc-800/80 pt-6 text-center">
          <p className="text-xs text-zinc-500">
            {data.settings?.store_name ?? 'Toca do Coelho'} · {data.settings?.address ?? 'Lanches noturnos'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 transition hover:text-toca-400"
          >
            <Lock className="h-3 w-3" />
            Área da loja
          </button>
        </footer>
      </main>

      {!closed && cart.count > 0 && (
        <button
          type="button"
          onClick={cart.openCart}
          className="animate-float-in fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-1/2 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-3xl bg-gradient-to-b from-toca-400 to-toca-600 px-4 py-2 text-zinc-950 shadow-2xl shadow-toca-900/50 ring-1 ring-toca-300/40"
        >
          <span className="flex items-center gap-2 text-xs font-bold">
            <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950/15">
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-zinc-950 px-1 text-[9px] font-bold text-toca-400">
                {cart.count}
              </span>
            </span>
            Ver carrinho
          </span>
          <span className="font-display text-sm font-extrabold">{brl(cart.subtotal)}</span>
        </button>
      )}

      <SupportChat />

      {uiLoaded && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
    </div>
  )
}

function ClosedNotice({ settings }: { settings: StoreSettings | null }) {
  return (
    <div className="card-dark mt-2 flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-toca-500/15 text-toca-300">
        <Moon className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h2 className="font-display text-xl font-extrabold text-white">A toca está descansando agora</h2>
        <p className="max-w-sm text-sm text-zinc-400">
          O cardápio volta a aparecer quando a toca abrir
          {settings?.open_time ? `, às ${settings.open_time}` : ''}. A gente se vê já já 🐰
        </p>
      </div>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950/60 px-3 py-1.5 text-xs text-zinc-400">
        <Clock className="h-3.5 w-3.5 text-toca-500" />
        {settings?.open_time ?? '18:00'} às {settings?.close_time ?? '23:30'}
      </span>
    </div>
  )
}
