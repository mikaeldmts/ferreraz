import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { ImagePlus, Loader2, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import type { AdminOutletContext } from './AdminLayout'
import { supabase } from '../../lib/supabase'
import { brl } from '../../lib/format'
import type { Product } from '../../lib/types'

interface FormState {
  id?: string
  name: string
  description: string
  price: string
  category_id: string
  image_url: string
  badge: string
  is_available: boolean
  is_featured: boolean
  groupIds: string[]
}

const emptyForm = (categoryId: string): FormState => ({
  name: '',
  description: '',
  price: '',
  category_id: categoryId,
  image_url: '',
  badge: '',
  is_available: true,
  is_featured: false,
  groupIds: [],
})

export default function ProductsPage() {
  const { data, reload } = useOutletContext<AdminOutletContext>()
  const [form, setForm] = useState<FormState | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const openNew = () => setForm(emptyForm(data.categories[0]?.id ?? ''))
  const openEdit = (product: Product) =>
    setForm({
      id: product.id,
      name: product.name,
      description: product.description ?? '',
      price: String(product.price),
      category_id: product.category_id ?? '',
      image_url: product.image_url ?? '',
      badge: product.badge ?? '',
      is_available: product.is_available,
      is_featured: product.is_featured,
      groupIds: data.productAddonGroups
        .filter((link) => link.product_id === product.id)
        .map((link) => link.group_id),
    })

  const toggleAvailability = async (product: Product) => {
    await supabase.from('products').update({ is_available: !product.is_available }).eq('id', product.id)
    await reload()
  }

  const remove = async (product: Product) => {
    if (!confirm(`Excluir "${product.name}"?`)) return
    await supabase.from('products').delete().eq('id', product.id)
    await reload()
  }

  const uploadImage = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const extension = file.name.split('.').pop() ?? 'jpg'
      const path = `${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from('product-images').upload(path, file, {
        cacheControl: '31536000',
        upsert: false,
      })
      if (uploadError) throw new Error(uploadError.message)
      const { data: publicUrl } = supabase.storage.from('product-images').getPublicUrl(path)
      setForm((current) => (current ? { ...current, image_url: publicUrl.publicUrl } : current))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no upload da imagem.')
    } finally {
      setUploading(false)
    }
  }

  const save = async () => {
    if (!form) return
    if (form.name.trim().length < 2) return setError('Informe o nome do produto.')
    const price = Number(form.price.replace(',', '.'))
    if (Number.isNaN(price) || price < 0) return setError('Preço inválido.')

    setSaving(true)
    setError(null)

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      price,
      category_id: form.category_id || null,
      image_url: form.image_url.trim() || null,
      badge: form.badge.trim() || null,
      is_available: form.is_available,
      is_featured: form.is_featured,
    }

    try {
      let productId = form.id
      if (productId) {
        const { error: updateError } = await supabase.from('products').update(payload).eq('id', productId)
        if (updateError) throw new Error(updateError.message)
      } else {
        const { data: created, error: insertError } = await supabase
          .from('products')
          .insert(payload)
          .select('id')
          .single()
        if (insertError) throw new Error(insertError.message)
        productId = created.id as string
      }

      await supabase.from('product_addon_groups').delete().eq('product_id', productId)
      if (form.groupIds.length > 0) {
        await supabase.from('product_addon_groups').insert(
          form.groupIds.map((groupId, index) => ({
            product_id: productId,
            group_id: groupId,
            sort_order: index,
          })),
        )
      }

      await reload()
      setForm(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar produto.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Cardápio</h1>
          <p className="text-xs text-zinc-500">Pause itens esgotados com 1 toque</p>
        </div>
        <button type="button" onClick={openNew} className="btn-primary h-9 px-3 text-xs">
          <Plus className="h-3.5 w-3.5" />
          Novo produto
        </button>
      </div>

      <div className="card-dark divide-y divide-zinc-800 overflow-hidden">
        {data.products.length === 0 && (
          <p className="px-4 py-8 text-center text-xs text-zinc-500">Nenhum produto cadastrado ainda.</p>
        )}

        {data.products.map((product) => (
          <div key={product.id} className="flex items-center gap-3 px-3 py-2.5">
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
              {product.image_url ? (
                <img src={product.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm">🍔</div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{product.name}</p>
              <p className="text-[11px] text-zinc-500">
                {brl(product.price)} ·{' '}
                {data.categories.find((category) => category.id === product.category_id)?.name ?? 'Sem categoria'}
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide">
              <span className={product.is_available ? 'text-emerald-300' : 'text-red-300'}>
                {product.is_available ? 'Disponível' : 'Esgotado'}
              </span>
              <input
                type="checkbox"
                checked={product.is_available}
                onChange={() => void toggleAvailability(product)}
                className="peer sr-only"
              />
              <span className="relative h-4 w-8 rounded-full bg-zinc-700 transition peer-checked:bg-emerald-500">
                <span
                  className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${
                    product.is_available ? 'left-4' : 'left-0.5'
                  }`}
                />
              </span>
            </label>

            <button
              type="button"
              onClick={() => openEdit(product)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-800 hover:text-white"
              aria-label={`Editar ${product.name}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void remove(product)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-800 hover:text-red-400"
              aria-label={`Excluir ${product.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm" onClick={() => setForm(null)} />
          <div className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-900 sm:rounded-3xl">
            <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <h2 className="font-display text-base font-bold text-white">
                {form.id ? 'Editar produto' : 'Novo produto'}
              </h2>
              <button type="button" onClick={() => setForm(null)} aria-label="Fechar" className="text-zinc-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              <div className="flex items-center gap-3">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                  {form.image_url ? (
                    <img src={form.image_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-zinc-600">
                      <ImagePlus className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-brasa-500/50">
                    {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    Enviar foto
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (file) void uploadImage(file)
                      }}
                    />
                  </label>
                  <input
                    value={form.image_url}
                    onChange={(event) => setForm({ ...form, image_url: event.target.value })}
                    placeholder="ou cole uma URL"
                    className="field text-xs"
                  />
                </div>
              </div>

              <input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Nome do produto"
                className="field"
              />
              <textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                rows={2}
                placeholder="Descrição curta e apetitosa"
                className="field resize-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                  placeholder="Preço (ex: 32,90)"
                  inputMode="decimal"
                  className="field"
                />
                <input
                  value={form.badge}
                  onChange={(event) => setForm({ ...form, badge: event.target.value })}
                  placeholder="Tag (ex: Mais pedido)"
                  className="field"
                />
              </div>

              <select
                value={form.category_id}
                onChange={(event) => setForm({ ...form, category_id: event.target.value })}
                className="field"
              >
                <option value="">Sem categoria</option>
                {data.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap gap-3 text-xs text-zinc-300">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={form.is_available}
                    onChange={(event) => setForm({ ...form, is_available: event.target.checked })}
                    className="accent-brasa-500"
                  />
                  Disponível
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(event) => setForm({ ...form, is_featured: event.target.checked })}
                    className="accent-brasa-500"
                  />
                  Destaque
                </label>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Grupos de adicionais
                </p>
                {data.addonGroups.length === 0 && (
                  <p className="text-[11px] text-zinc-600">Cadastre grupos na aba Adicionais.</p>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {data.addonGroups.map((group) => {
                    const active = form.groupIds.includes(group.id)
                    return (
                      <button
                        key={group.id}
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            groupIds: active
                              ? form.groupIds.filter((id) => id !== group.id)
                              : [...form.groupIds, group.id],
                          })
                        }
                        className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                          active
                            ? 'border-brasa-500/60 bg-brasa-500/10 text-brasa-300'
                            : 'border-zinc-800 text-zinc-400'
                        }`}
                      >
                        {group.name}
                      </button>
                    )
                  })}
                </div>
              </div>

              {error && (
                <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </p>
              )}
            </div>

            <footer className="border-t border-zinc-800 px-4 py-3">
              <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary w-full">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Salvar produto
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  )
}
