import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Check, Loader2 } from 'lucide-react'
import type { AdminOutletContext } from './AdminLayout'
import { supabase } from '../../lib/supabase'
import type { StoreSettings } from '../../lib/types'

export default function SettingsPage() {
  const { data, reload } = useOutletContext<AdminOutletContext>()
  const [form, setForm] = useState<StoreSettings | null>(data.settings)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (data.settings && !form) setForm(data.settings)
  }, [data.settings, form])

  if (!form) return <p className="text-xs text-zinc-500">Carregando configurações…</p>

  const save = async () => {
    setSaving(true)
    setError(null)
    const { error: updateError } = await supabase
      .from('store_settings')
      .update({
        store_name: form.store_name,
        logo_url: form.logo_url,
        whatsapp: form.whatsapp,
        pix_key: form.pix_key,
        address: form.address,
        estimated_delivery_time: form.estimated_delivery_time,
        open_time: form.open_time,
        close_time: form.close_time,
        min_order: Number(form.min_order) || 0,
      })
      .eq('id', form.id)

    if (updateError) setError(updateError.message)
    else {
      await reload()
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2500)
    }
    setSaving(false)
  }

  const field = (
    label: string,
    key: keyof StoreSettings,
    placeholder: string,
    type: 'text' | 'time' | 'number' = 'text',
  ) => (
    <div className="space-y-1">
      <label className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</label>
      <input
        type={type}
        value={String(form[key] ?? '')}
        onChange={(event) =>
          setForm({
            ...form,
            [key]: type === 'number' ? Number(event.target.value) : event.target.value,
          } as StoreSettings)
        }
        placeholder={placeholder}
        className="field"
      />
    </div>
  )

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-white">Configurações da loja</h1>
        <p className="text-xs text-zinc-500">WhatsApp, Pix, horário e informações exibidas no cardápio</p>
      </div>

      <div className="card-dark space-y-3 p-4">
        <div className="flex items-center gap-3">
          <img
            src={form.logo_url ?? 'https://i.ibb.co/PsfwSyZm/IMG-1620.jpg'}
            alt="Logo"
            className="h-16 w-16 rounded-full border border-brasa-500/60 object-cover"
          />
          <div className="flex-1">{field('URL da logo', 'logo_url', 'https://…')}</div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {field('Nome da loja', 'store_name', 'Ferreraz')}
          {field('WhatsApp (com DDI/DDD)', 'whatsapp', '5511999998888')}
          {field('Chave Pix', 'pix_key', 'CNPJ, e-mail ou chave aleatória')}
          {field('Endereço', 'address', 'Rua, número - bairro')}
          {field('Tempo estimado', 'estimated_delivery_time', '30-45 min')}
          {field('Pedido mínimo (R$)', 'min_order', '0', 'number')}
          {field('Abre às', 'open_time', '18:00', 'time')}
          {field('Fecha às', 'close_time', '23:30', 'time')}
        </div>

        {error && (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>
        )}

        <div className="flex items-center gap-3">
          <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Salvar configurações
          </button>
          {saved && <span className="text-xs font-medium text-emerald-400">Salvo com sucesso</span>}
        </div>
      </div>

      <div className="card-dark p-4 text-[11px] leading-relaxed text-zinc-500">
        <p className="font-semibold text-zinc-300">Integrações futuras</p>
        <p className="mt-1">
          As colunas <code className="text-brasa-400">source</code>,{' '}
          <code className="text-brasa-400">external_order_id</code>,{' '}
          <code className="text-brasa-400">external_display_id</code> e{' '}
          <code className="text-brasa-400">raw_payload</code> em <code>orders</code> já estão prontas, com
          adaptadores em <code>src/services/integrations/</code>. Para ativar iFood ou 99Food basta implementar o
          webhook em uma Supabase Edge Function.
        </p>
      </div>
    </div>
  )
}
