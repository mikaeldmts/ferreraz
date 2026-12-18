import { useCallback, useEffect, useRef, useState } from 'react'
import { ChefHat, Loader2, Send, X } from 'lucide-react'
import {
  fetchSupportMessages,
  loadSupportSession,
  saveSupportSession,
  sendSupportChat,
  type SupportChatMessage,
  type SupportStatus,
  type StoredSupportSession,
} from '../../lib/supportChat'

const WELCOME: SupportChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Oi! Eu sou o Sous Chef, o assistente da Toca do Coelho. Posso consultar o status do seu pedido pelo código de 7 caracteres (ex.: #0E01928), ajudar a escolher no cardápio ou resolver algum problema. Como posso ajudar?',
}

const STATUS_LABEL: Record<SupportStatus, string> = {
  bot: 'Assistente virtual · online',
  waiting: 'Aguardando um atendente…',
  active: 'Atendente conectado',
  resolved: 'Atendimento encerrado',
}

export default function SupportChat() {
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState<StoredSupportSession | null>(() => loadSupportSession())
  const [messages, setMessages] = useState<SupportChatMessage[]>([WELCOME])
  const [status, setStatus] = useState<SupportStatus>('bot')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async (current: StoredSupportSession | null) => {
    if (!current) return
    try {
      const data = await fetchSupportMessages(current)
      setStatus(data.status)
      if (data.messages.length > 0) setMessages(data.messages)
    } catch {
      // Sessão antiga pode ter sido removida; mantém o histórico local.
    }
  }, [])

  useEffect(() => {
    if (!open) return
    void refresh(session)
    const timer = window.setInterval(() => void refresh(session), 5000)
    return () => window.clearInterval(timer)
  }, [open, refresh, session])

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, open, sending])

  const send = async () => {
    const text = input.trim()
    if (!text || sending) return

    setInput('')
    setError(null)
    setSending(true)
    setMessages((current) => [...current, { id: `local-${Date.now()}`, role: 'user', content: text }])

    try {
      const data = await sendSupportChat(session, text)
      const next = { sessionId: data.sessionId, token: data.token }
      setSession(next)
      saveSupportSession(next)
      setStatus(data.status)
      if (data.reply) {
        setMessages((current) => [
          ...current,
          { id: `sous-${Date.now()}`, role: 'assistant', content: data.reply as string },
        ])
      }
      if (data.status === 'waiting' || data.status === 'active') void refresh(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não consegui falar com o Sous Chef agora.')
    } finally {
      setSending(false)
    }
  }

  const humanAtDesk = status === 'waiting' || status === 'active'

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-toca-500/40 bg-zinc-900 text-toca-400 shadow-xl shadow-zinc-950/60 transition hover:scale-105 hover:text-toca-300"
          aria-label="Falar com o Sous Chef"
          title="Sous Chef · atendimento"
        >
          <ChefHat className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 flex max-h-[78vh] flex-col overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 shadow-2xl shadow-zinc-950/70 sm:inset-x-auto sm:right-4 sm:w-[390px]">
          <header className="flex shrink-0 items-center gap-2.5 border-b border-zinc-800 bg-zinc-900/95 px-3.5 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-toca-500/15 text-toca-400">
              <ChefHat className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-sm font-bold text-white">Sous Chef</p>
              <p className="flex items-center gap-1.5 text-[10px] text-zinc-500">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    status === 'active' ? 'bg-emerald-400' : status === 'waiting' ? 'bg-amber-400' : 'bg-toca-400'
                  }`}
                />
                {STATUS_LABEL[status]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
              aria-label="Fechar atendimento"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {humanAtDesk && (
            <p className="border-b border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2 text-[11px] leading-relaxed text-emerald-200">
              {status === 'waiting'
                ? 'Seu caso foi para a fila do painel da loja. Um atendente humano responde por aqui.'
                : 'Você está falando com um atendente da Toca do Coelho.'}
            </p>
          )}

          <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
            {messages.map((message) => {
              const mine = message.role === 'user'
              const fromAgent = message.role === 'agent'
              return (
                <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-[13px] leading-relaxed ${
                      mine
                        ? 'rounded-br-sm bg-gradient-to-r from-toca-500 to-toca-600 text-zinc-950'
                        : fromAgent
                          ? 'rounded-bl-sm border border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                          : 'rounded-bl-sm border border-zinc-800 bg-zinc-950/60 text-zinc-200'
                    }`}
                  >
                    {fromAgent && (
                      <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        Atendente
                      </p>
                    )}
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  </div>
                </div>
              )
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-[13px] text-zinc-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Sous Chef está digitando…
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <p className="mx-3.5 mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] leading-relaxed text-red-300">
              {error}
            </p>
          )}

          <footer className="shrink-0 border-t border-zinc-800 bg-zinc-900/95 px-3 py-2.5">
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    void send()
                  }
                }}
                rows={1}
                maxLength={1200}
                placeholder={
                  humanAtDesk ? 'Escreva para o atendente…' : 'Pergunte sobre seu pedido ou o cardápio…'
                }
                className="field max-h-24 min-h-10 flex-1 resize-none py-2.5"
              />
              <button
                type="button"
                onClick={() => void send()}
                disabled={sending || !input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-toca-500 to-toca-600 text-zinc-950 transition hover:brightness-110 disabled:opacity-50"
                aria-label="Enviar mensagem"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-center text-[9px] text-zinc-600">
              Atendimento pelo código do pedido (ex.: #0E01928), nunca pelo número sequencial · limite de 25
              mensagens por conversa.
            </p>
          </footer>
        </div>
      )}
    </>
  )
}
