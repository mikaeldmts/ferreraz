import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { ArrowDown, ArrowUp, Check, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import type { AdminOutletContext } from './AdminLayout'
import { supabase } from '../../lib/supabase'
import type { Category } from '../../lib/types'

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

export default function CategoriesPage() {
  const { data, reload } = useOutletContext<AdminOutletContext>()
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('')
  const [editing, setEditing] = useState<Category | null>(null)
  const [saving, setSaving] = useState(false)

  const add = async () => {
    if (name.trim().length < 2) return
    setSaving(true)
    await supabase.from('categories').insert({
      name: name.trim(),
      slug: slugify(name),
      emoji: emoji.trim() || null,
      sort_order: data.categories.length + 1,
    })
    setName('')
    setEmoji('')
    await reload()
    setSaving(false)
  }

  const saveEdit = async () => {
    if (!editing) return
    setSaving(true)
    await supabase
      .from('categories')
      .update({ name: editing.name, emoji: editing.emoji, slug: editing.slug })
      .eq('id', editing.id)
    setEditing(null)
    await reload()
    setSaving(false)
  }

  const move = async (category: Category, direction: -1 | 1) => {
    const sorted = [...data.categories].sort((a, b) => a.sort_order - b.sort_order)
    const index = sorted.findIndex((item) => item.id === category.id)
    const target = sorted[index + direction]
    if (!target) return
    await Promise.all([
      supabase.from('categories').update({ sort_order: target.sort_order }).eq('id', category.id),
      supabase.from('categories').update({ sort_order: category.sort_order }).eq('id', target.id),
    ])
    await reload()
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-white">Categorias</h1>
        <p className="text-xs text-zinc-500">A ordem aqui é a ordem das seções no cardápio</p>
      </div>

      <div className="card-dark flex flex-wrap items-end gap-2 p-3">
        <div className="flex-1">
          <label className="text-[10px] uppercase tracking-wider text-zinc-500">Nome</label>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex: Sobremesas" className="field mt-1" />
        </div>
        <div className="w-20">
          <label className="text-[10px] uppercase tracking-wider text-zinc-500">Emoji</label>
          <input value={emoji} onChange={(event) => setEmoji(event.target.value)} placeholder="🍰" className="field mt-1 text-center" />
        </div>
        <button type="button" onClick={() => void add()} disabled={saving} className="btn-primary h-[42px] px-3 text-xs">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Adicionar
        </button>
      </div>

      <div className="card-dark divide-y divide-zinc-800 overflow-hidden">
        {[...data.categories]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((category) => (
            <div key={category.id} className="flex items-center gap-2 px-3 py-2.5">
              {editing?.id === category.id ? (
                <>
                  <input
                    value={editing.name}
                    onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                    className="field flex-1 py-1.5 text-sm"
                  />
                  <input
                    value={editing.emoji ?? ''}
                    onChange={(event) => setEditing({ ...editing, emoji: event.target.value })}
                    className="field w-14 py-1.5 text-center text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => void saveEdit()}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-emerald-400 hover:bg-zinc-800"
                    aria-label="Salvar"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <>
                  <span className="text-base" aria-hidden="true">
                    {category.emoji ?? '•'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{category.name}</p>
                    <p className="text-[11px] text-zinc-500">
                      {data.products.filter((product) => product.category_id === category.id).length} produtos ·{' '}
                      {category.is_active ? 'visível' : 'oculta'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void move(category, -1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-white"
                    aria-label="Subir"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void move(category, 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-white"
                    aria-label="Descer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>

                  <label className="flex cursor-pointer items-center gap-1 text-[10px] font-semibold uppercase text-zinc-400">
                    <input
                      type="checkbox"
                      checked={category.is_active}
                      onChange={async (event) => {
                        await supabase
                          .from('categories')
                          .update({ is_active: event.target.checked })
                          .eq('id', category.id)
                        await reload()
                      }}
                      className="accent-brasa-500"
                    />
                    Ativa
                  </label>

                  <button
                    type="button"
                    onClick={() => setEditing(category)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-white"
                    aria-label="Editar"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Excluir "${category.name}"? Os produtos ficam sem categoria.`)) return
                      await supabase.from('categories').delete().eq('id', category.id)
                      await reload()
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                    aria-label="Excluir"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          ))}
      </div>
    </div>
  )
}
