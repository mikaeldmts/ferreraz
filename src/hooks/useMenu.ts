import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import type {
  AddonGroup,
  AddonItem,
  Category,
  DeliveryFee,
  Product,
  ProductAddonGroup,
  StoreSettings,
} from '../lib/types'

export interface MenuData {
  settings: StoreSettings | null
  categories: Category[]
  products: Product[]
  addonGroups: AddonGroup[]
  addonItems: AddonItem[]
  productAddonGroups: ProductAddonGroup[]
  deliveryFees: DeliveryFee[]
}

const EMPTY: MenuData = {
  settings: null,
  categories: [],
  products: [],
  addonGroups: [],
  addonItems: [],
  productAddonGroups: [],
  deliveryFees: [],
}

export async function fetchMenu(): Promise<MenuData> {
  const [settings, categories, products, addonGroups, addonItems, productAddonGroups, deliveryFees] =
    await Promise.all([
      supabase.from('store_settings').select('*').limit(1).maybeSingle(),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
      supabase.from('products').select('*').order('sort_order'),
      supabase.from('addon_groups').select('*').order('sort_order'),
      supabase.from('addon_items').select('*').order('sort_order'),
      supabase.from('product_addon_groups').select('*'),
      supabase.from('delivery_fees').select('*').eq('is_active', true).order('sort_order'),
    ])

  const firstError =
    settings.error ??
    categories.error ??
    products.error ??
    addonGroups.error ??
    addonItems.error ??
    productAddonGroups.error ??
    deliveryFees.error

  if (firstError) throw new Error(firstError.message)

  return {
    settings: (settings.data as StoreSettings | null) ?? null,
    categories: (categories.data as Category[] | null) ?? [],
    products: (products.data as Product[] | null) ?? [],
    addonGroups: (addonGroups.data as AddonGroup[] | null) ?? [],
    addonItems: (addonItems.data as AddonItem[] | null) ?? [],
    productAddonGroups: (productAddonGroups.data as ProductAddonGroup[] | null) ?? [],
    deliveryFees: (deliveryFees.data as DeliveryFee[] | null) ?? [],
  }
}

export function useMenu() {
  const [data, setData] = useState<MenuData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const fresh = await fetchMenu()
      setData(fresh)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não conseguimos carregar o cardápio.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  return { data, loading, error, reload }
}

/** Agrupa os adicionais aplicáveis a um produto (grupos + itens ordenados). */
export function useAddonGroupsFor(data: MenuData) {
  return useMemo(() => {
    const itemsByGroup = new Map<string, AddonItem[]>()
    for (const item of data.addonItems) {
      const list = itemsByGroup.get(item.group_id) ?? []
      list.push(item)
      itemsByGroup.set(item.group_id, list)
    }

    return (productId: string) => {
      const links = data.productAddonGroups
        .filter((link) => link.product_id === productId)
        .sort((a, b) => a.sort_order - b.sort_order)

      return links
        .map((link) => {
          const group = data.addonGroups.find((g) => g.id === link.group_id)
          if (!group) return null
          const items = (itemsByGroup.get(group.id) ?? []).filter((item) => item.is_available)
          if (items.length === 0) return null
          return { ...group, items }
        })
        .filter((group): group is AddonGroup & { items: AddonItem[] } => Boolean(group))
    }
  }, [data.addonGroups, data.addonItems, data.productAddonGroups])
}
