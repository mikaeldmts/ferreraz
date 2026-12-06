import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bell, BellOff, CheckCircle2, ChefHat, Loader2, RefreshCw, Send, UserRound } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { formatDateTime } from '../../lib/format'
import { unlockAudio } from '../../lib/sound'

interface Conversation {
  id: string
  status: 'bot' | 'waiting' | 'active' | 'resolved'
  transfer_summary: string | null
  customer_name: string | null
  customer_phone: string | null
  last_message_at: string
  created_at: string
}

interface Message {
  id: string
  conversation_id: string
  role: 'user' | 'assistant' | 'agent' | 'system'
  content: string
  created_at: string
}

type Filter = 'waiting' | 'active' | 'resolved' | 'all'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'waiting', label: 'Aguardando' },
  { key: 'active', label: 'Em atendimento' },
  { key: 'resolved', label: 'Resolvidos' },
  { key: 'all', label: 'Todos' },
]

const STATUS_STYLE: Record<Conversation['status'], { label: string; tone: string }> = {
  bot: { label: 'Sous Chef', tone: 'border-brasa-500/40 bg-brasa-500/10 text-brasa-300' },
  waiting: { label: 'Aguardando atendente', tone: 'border-amber-500/40 bg-amber-500/10 text-amber-300' },
  active: { label: 'Em atendimento', tone: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' },
  resolved: { label: 'Resolvido', tone: 'border-zinc-700 bg-zinc-800/60 text-zinc-400' },
}

const ROLE_LABEL: Record<Message['role'], string> = {
  user: 'Cliente',
  assistant: 'Sous Chef',
  agent: 'Atendente',
  system: 'Sistema',
}

export default function SupportPage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('waiting')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [soundOn, setSoundOn] = useState(
    () => localStorage.getItem('ferreraz:support-sound') !== 'off',
  )
  const selectedIdRef = useRef<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    selectedIdRef.current = selectedId
  }, [selectedId])

  const loadConversations = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('support_conversations')
      .select('*')
      .order('last_message_at', { ascending: false })
      .limit(100)

    if (fetchError) {
      setError(fetchError.message)
      setLoading(false)
      return
    }

    const rows = (data as Conversation[]) ?? []
    setConversations(rows)
    setError(null)
    setLoading(false)

    setSelectedId((current) => {
      if (current && rows.some((row) => row.id === current)) return current
      const next =
        rows.find((row) => row.status === 'waiting') ??
        rows.find((row) => row.status === 'active') ??
        rows[0]
      return next?.id ?? null
    })
  }, [])

  const loadMessages = useCallback(async (conversationId: string) => {
    const { data, error: fetchError } = await supabase
      .from('support_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(300)

    if (fetchError) {
      setError(fetchError.message)
      return
    }
    setMessages((data as Message[]) ?? [])
  }, [])

  useEffect(() => {
    void loadConversations()
  }, [loadConversations])

  useEffect(() => {
    if (selectedId) void loadMessages(selectedId)
    else setMessages([])
  }, [loadMessages, selectedId])

  useEffect(() => {
    const channel = supabase
      .channel('ferreraz-support-admin')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'support_conversations' },
        () => void loadConversations(),
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'support_messages' },
        () => {
          const current = selectedIdRef.current
          if (current) void loadMessages(current)
          void loadConversations()
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [loadConversations, loadMessages])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const selected = conversations.find((conversation) => conversation.id === selectedId) ?? null

  const filtered = useMemo(
    () =>
      filter === 'all'
        ? conversations
        : conversations.filter((conversation) => conversation.status === filter),
    [conversations, filter],
  )

  const waitingCount = conversations.filter((conversation) => conversation.status === 'waiting').length

  const sendReply = async () => {
    const content = draft.trim()
    if (!selected || !content || sending) return

    setDraft('')
    setSending(true)
    setError(null)
    try {
      const { error: insertError } = await supabase.from('support_messages').insert({
        conversation_id: selected.id,
        role: 'agent',
        content,
      })
      if (insertError) throw new Error(insertError.message)

      await supabase
        .from('support_conversations')
        .update({ status: 'active', last_message_at: new Date().toISOString() })
        .eq('id', selected.id)

      await Promise.all([loadMessages(selected.id), loadConversations()])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar a resposta.')
    } finally {
      setSending(false)
    }
  }

  const setStatus = async (status: Conversation['status']) => {
    if (!selected) return
    await supabase
      .from('support_conversations')
      .update({ status, last_message_at: new Date().toISOString() })
      .eq('id', selected.id)
    await loadConversations()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-white">
            Atendimentos · Sous Chef
            {waitingCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-zinc-950">
                {waitingCount}
              </span>
            )}
          </h1>
          <p className="text-xs text-zinc-500">
            {waitingCount > 0
              ? `${waitingCount} cliente(s) esperando um atendente humano`
              : 'Nenhum cliente aguardando atendimento humano'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSoundOn((value) => {
                if (!value) unlockAudio()
                const next = !value
                localStorage.setItem('ferreraz:support-sound', next ? 'on' : 'off')
                return next
              })
            }}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
              soundOn
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-zinc-800 text-zinc-500 hover:text-zinc-300'
            }`}
            aria-label={soundOn ? 'Silenciar alertas de atendimento' : 'Ativar alerta sonoro de atendimento'}
            title={soundOn ? 'Alerta sonoro de atendimento ativo' : 'Alerta sonoro silenciado'}
          >
            {soundOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => void loadConversations()}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 transition hover:text-white"
            aria-label="Atualizar atendimentos"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((item) => {
          const count =
            item.key === 'all'
              ? conversations.length
              : conversations.filter((conversation) => conversation.status === item.key).length
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                filter === item.key
                  ? 'border-brasa-500/50 bg-brasa-500/10 text-brasa-300'
                  : 'border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {item.label}
              <span className="ml-1 text-[10px] text-zinc-500">{count}</span>
            </button>
          )
        })}
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-16 text-zinc-500">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : conversations.length === 0 ? (
        <div className="card-dark flex flex-col items-center gap-2 px-6 py-14 text-center">
          <ChefHat className="h-10 w-10 text-zinc-700" />
          <p className="text-sm text-zinc-400">Nenhuma conversa ainda.</p>
          <p className="max-w-sm text-xs text-zinc-600">
            Quando o Sous Chef transferir um cliente, a conversa aparece aqui em tempo real.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[320px_1fr]">
          <div className="space-y-2">
            {filtered.length === 0 && (
              <p className="rounded-xl border border-zinc-800 bg-zinc-900/40 px-3 py-8 text-center text-xs text-zinc-600">
                Nada neste filtro.
              </p>
            )}

            {filtered.map((conversation) => {
              const style = STATUS_STYLE[conversation.status]
              return (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => setSelectedId(conversation.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    conversation.id === selectedId
                      ? 'border-brasa-500/50 bg-brasa-500/10'
                      : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-white">
                      {conversation.customer_name || 'Cliente do site'}
                    </p>
                    <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${style.tone}`}>
                      {style.label}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-zinc-400">
                    {conversation.transfer_summary ||
                      conversation.customer_phone ||
                      'Conversa iniciada com o Sous Chef.'}
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-600">{formatDateTime(conversation.last_message_at)}</p>
                </button>
              )
            })}
          </div>

          {selected ? (
            <div className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">
                    {selected.customer_name || 'Cliente do site'}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {selected.customer_phone || 'WhatsApp não informado'} · iniciado em{' '}
                    {formatDateTime(selected.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {selected.status !== 'active' && selected.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => void setStatus('active')}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300"
                    >
                      Assumir atendimento
                    </button>
                  )}
                  {selected.status !== 'resolved' ? (
                    <button
                      type="button"
                      onClick={() => void setStatus('resolved')}
                      className="flex items-center gap-1 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolver
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void setStatus('active')}
                      className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300"
                    >
                      Reabrir
                    </button>
                  )}
                </div>
              </header>

              {selected.transfer_summary && (
                <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Problema relatado
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-100">
                    {selected.transfer_summary}
                  </p>
                </div>
              )}

              <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
                {messages.map((message) => {
                  const mine = message.role === 'agent'
                  return (
                    <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-3 py-2 text-[13px] leading-relaxed ${
                          mine
                            ? 'rounded-br-sm bg-gradient-to-r from-brasa-500 to-brasa-600 text-zinc-950'
                            : message.role === 'assistant'
                              ? 'rounded-bl-sm border border-zinc-800 bg-zinc-950/60 text-zinc-300'
                              : 'rounded-bl-sm border border-sky-500/25 bg-sky-500/10 text-sky-100'
                        }`}
                      >
                        <p className={`mb-0.5 text-[9px] font-bold uppercase tracking-wider ${mine ? 'text-zinc-800' : 'text-zinc-500'}`}>
                          {ROLE_LABEL[message.role]}
                        </p>
                        <p className="whitespace-pre-wrap">{message.content}</p>
                        <p className={`mt-0.5 text-[9px] ${mine ? 'text-zinc-800/70' : 'text-zinc-600'}`}>
                          {formatDateTime(message.created_at)}
                        </p>
                      </div>
                    </div>
                  )
                })}
                <div ref={bottomRef} />
              </div>

              <footer className="border-t border-zinc-800 bg-zinc-900/90 px-3 py-2.5">
                <div className="flex items-end gap-2">
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        void sendReply()
                      }
                    }}
                    rows={1}
                    maxLength={1200}
                    placeholder="Responder ao cliente como atendente…"
                    className="field max-h-28 min-h-10 flex-1 resize-none py-2.5"
                  />
                  <button
                    type="button"
                    onClick={() => void sendReply()}
                    disabled={sending || !draft.trim()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-zinc-950 transition hover:brightness-110 disabled:opacity-50"
                    aria-label="Enviar resposta"
                  >
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 flex items-center gap-1 text-[10px] text-zinc-600">
                  <UserRound className="h-3 w-3" />
                  A resposta chega no chat do cliente em poucos segundos.
                </p>
              </footer>
            </div>
          ) : (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/40 text-center">
              <ChefHat className="h-9 w-9 text-zinc-700" />
              <p className="text-sm text-zinc-400">Escolha uma conversa</p>
              <p className="max-w-xs text-xs text-zinc-600">
                As conversas transferidas pelo Sous Chef aparecem aqui.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
