import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CartLine } from '../lib/types'

const STORAGE_KEY = 'ferreraz:cart'

interface CartContextValue {
  lines: CartLine[]
  subtotal: number
  count: number
  isOpen: boolean
  openCart: () => void
  closeCart: () => void
  addLine: (line: Omit<CartLine, 'key'>) => void
  updateQuantity: (key: string, quantity: number) => void
  removeLine: (key: string) => void
  clear: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

function readStoredCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as CartLine[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => readStoredCart())
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
  }, [lines])

  const addLine = useCallback((line: Omit<CartLine, 'key'>) => {
    setLines((current) => [
      ...current,
      { ...line, key: `${line.productId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` },
    ])
    setIsOpen(true)
  }, [])

  const updateQuantity = useCallback((key: string, quantity: number) => {
    setLines((current) =>
      quantity <= 0
        ? current.filter((line) => line.key !== key)
        : current.map((line) => (line.key === key ? { ...line, quantity } : line)),
    )
  }, [])

  const removeLine = useCallback((key: string) => {
    setLines((current) => current.filter((line) => line.key !== key))
  }, [])

  const clear = useCallback(() => setLines([]), [])

  const subtotal = useMemo(
    () => lines.reduce((total, line) => total + line.unitPrice * line.quantity, 0),
    [lines],
  )

  const count = useMemo(() => lines.reduce((total, line) => total + line.quantity, 0), [lines])

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      subtotal,
      count,
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addLine,
      updateQuantity,
      removeLine,
      clear,
    }),
    [lines, subtotal, count, isOpen, addLine, updateQuantity, removeLine, clear],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart precisa estar dentro de <CartProvider>.')
  return context
}
