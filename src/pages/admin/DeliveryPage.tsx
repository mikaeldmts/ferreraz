import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import type { AdminOutletContext } from './AdminLayout'
import { supabase } from '../../lib/supabase'
import { brl } from '../../lib/format'

export default function DeliveryPage() {
  const { data, reload } = useOutletContext<AdminOutletContext>()
  const [neighborhood, setNeighborhood] = useState('')
  const [fee, setFee] = useState('')
  const [busy, setBusy] = useState(false)

  const add = async () => {
    if (neighborhood.trim().length < 2) return
    setBusy(true)
    await supabase.from('delivery_fees').insert({
      neighborhood: neighborhood.trim(),
      fee: Number(fee.replace(',', '.')) || 0,
      sort_order: data.deliveryFees.length + 1,
    })
    setNeighborhood('')
    setFee('')
    await reload()
    setBusy(false)
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-white">Taxas de entrega</h1>
        <p className="text-xs text-zinc-500">Cada bairro cadastrado aparece no checkout do cliente</p>
      </div>

      <div className="card-dark flex flex-wrap items-end gap-2 p-3">
        <div className="flex-1">
          <label className="text-[10px] uppercase tracking-wider text-zinc-500">Bairro / região</label>
          <input
            value={neighborhood}
            onChange={(event) => setNeighborhood(event.target.value)}
            placeholder="Ex: Jardim América"
            className="field mt-1"
          />
        </div>
        <div className="w-28">
          <label className="text-[10px] uppercase tracking-wider text-zinc-500">Taxa</label>
          <input
            value={fee}
            onChange={(event) => setFee(event.target.value)}
            placeholder="7,00"
            inputMode="decimal"
            className="field mt-1 text-center"
          />
        </div>
        <button type="button" onClick={() => void add()} disabled={busy} className="btn-primary h-[42px] px-3 text-xs">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Adicionar
        </button>
      </div>

      <div className="card-dark divide-y divide-zinc-800 overflow-hidden">
        {data.deliveryFees.length === 0 && (
          <p className="px-4 py-8 text-center text-xs text-zinc-500">Nenhum bairro cadastrado.</p>
        )}

        {data.deliveryFees.map((item) => (
          <div key={item.id} className="flex items-center gap-3 px-3 py-2.5">
            <span className="min-w-0 flex-1 truncate text-sm text-white">{item.neighborhood}</span>
            <input
              defaultValue={item.fee.toFixed(2)}
              onBlur={async (event) => {
                const value = Number(event.target.value.replace(',', '.'))
                if (Number.isNaN(value) || value === item.fee) return
                await supabase.from('delivery_fees').update({ fee: value }).eq('id', item.id)
                await reload()
              }}
              className="field w-24 py-1 text-center text-sm"
              inputMode="decimal"
              aria-label={`Taxa de ${item.neighborhood}`}
            />
            <span className="hidden text-[11px] text-zinc-500 sm:inline">{brl(item.fee)}</span>
            <label className="flex items-center gap-1 text-[10px] font-semibold uppercase text-zinc-400">
              <input
                type="checkbox"
                checked={item.is_active}
                onChange={async (event) => {
                  await supabase.from('delivery_fees').update({ is_active: event.target.checked }).eq('id', item.id)
                  await reload()
                }}
                className="accent-brasa-500"
              />
              Ativo
            </label>
            <button
              type="button"
              onClick={async () => {
                if (!confirm(`Remover "${item.neighborhood}"?`)) return
                await supabase.from('delivery_fees').delete().eq('id', item.id)
                await reload()
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
              aria-label="Excluir"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
