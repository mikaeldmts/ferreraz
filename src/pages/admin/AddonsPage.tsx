import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import type { AdminOutletContext } from './AdminLayout'
import { supabase } from '../../lib/supabase'
import { brl } from '../../lib/format'

export default function AddonsPage() {
  const { data, reload } = useOutletContext<AdminOutletContext>()
  const [groupName, setGroupName] = useState('')
  const [required, setRequired] = useState(false)
  const [maxSelected, setMaxSelected] = useState('1')
  const [itemDrafts, setItemDrafts] = useState<Record<string, { name: string; price: string }>>({})
  const [busy, setBusy] = useState(false)

  const createGroup = async () => {
    if (groupName.trim().length < 2) return
    setBusy(true)
    await supabase.from('addon_groups').insert({
      name: groupName.trim(),
      is_required: required,
      min_selected: required ? 1 : 0,
      max_selected: Math.max(1, Number(maxSelected) || 1),
      sort_order: data.addonGroups.length + 1,
    })
    setGroupName('')
    setRequired(false)
    setMaxSelected('1')
    await reload()
    setBusy(false)
  }

  const addItem = async (groupId: string) => {
    const draft = itemDrafts[groupId]
    if (!draft || draft.name.trim().length < 2) return
    setBusy(true)
    await supabase.from('addon_items').insert({
      group_id: groupId,
      name: draft.name.trim(),
      price: Number(draft.price.replace(',', '.')) || 0,
      sort_order: data.addonItems.filter((item) => item.group_id === groupId).length + 1,
    })
    setItemDrafts((current) => ({ ...current, [groupId]: { name: '', price: '' } }))
    await reload()
    setBusy(false)
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-white">Adicionais & complementos</h1>
        <p className="text-xs text-zinc-500">Vincule os grupos aos produtos na aba Cardápio</p>
      </div>

      <div className="card-dark flex flex-wrap items-end gap-2 p-3">
        <div className="flex-1">
          <label className="text-[10px] uppercase tracking-wider text-zinc-500">Novo grupo</label>
          <input
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
            placeholder="Ex: Molhos extras"
            className="field mt-1"
          />
        </div>
        <div className="w-24">
          <label className="text-[10px] uppercase tracking-wider text-zinc-500">Máx. escolhas</label>
          <input
            value={maxSelected}
            onChange={(event) => setMaxSelected(event.target.value)}
            inputMode="numeric"
            className="field mt-1 text-center"
          />
        </div>
        <label className="flex h-[42px] items-center gap-1.5 text-xs text-zinc-300">
          <input
            type="checkbox"
            checked={required}
            onChange={(event) => setRequired(event.target.checked)}
            className="accent-brasa-500"
          />
          Obrigatório
        </label>
        <button type="button" onClick={() => void createGroup()} disabled={busy} className="btn-primary h-[42px] px-3 text-xs">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Criar
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {data.addonGroups.map((group) => {
          const items = data.addonItems
            .filter((item) => item.group_id === group.id)
            .sort((a, b) => a.sort_order - b.sort_order)
          const draft = itemDrafts[group.id] ?? { name: '', price: '' }

          return (
            <section key={group.id} className="card-dark p-3">
              <header className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white">{group.name}</h2>
                  <p className="text-[11px] text-zinc-500">
                    {group.is_required ? 'Obrigatório' : 'Opcional'} · até {group.max_selected} escolha(s)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm(`Excluir o grupo "${group.name}"?`)) return
                    await supabase.from('addon_groups').delete().eq('id', group.id)
                    await reload()
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                  aria-label="Excluir grupo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </header>

              <ul className="mt-2 space-y-1">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-2 rounded-lg bg-zinc-950/50 px-2 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-xs text-zinc-300">{item.name}</span>
                    <span className="text-xs font-semibold text-brasa-400">{item.price > 0 ? brl(item.price) : 'Grátis'}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await supabase.from('addon_items').update({ is_available: !item.is_available }).eq('id', item.id)
                        await reload()
                      }}
                      className={`text-[10px] font-semibold uppercase ${
                        item.is_available ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {item.is_available ? 'on' : 'off'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await supabase.from('addon_items').delete().eq('id', item.id)
                        await reload()
                      }}
                      className="text-zinc-600 hover:text-red-400"
                      aria-label="Excluir item"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>

              <div className="mt-2 flex gap-1.5">
                <input
                  value={draft.name}
                  onChange={(event) => setItemDrafts({ ...itemDrafts, [group.id]: { ...draft, name: event.target.value } })}
                  placeholder="Novo item"
                  className="field flex-1 py-1.5 text-xs"
                />
                <input
                  value={draft.price}
                  onChange={(event) => setItemDrafts({ ...itemDrafts, [group.id]: { ...draft, price: event.target.value } })}
                  placeholder="0,00"
                  inputMode="decimal"
                  className="field w-20 py-1.5 text-center text-xs"
                />
                <button
                  type="button"
                  onClick={() => void addItem(group.id)}
                  className="flex h-[34px] w-9 items-center justify-center rounded-lg bg-brasa-500 text-zinc-950"
                  aria-label="Adicionar item"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
