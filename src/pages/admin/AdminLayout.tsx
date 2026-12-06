import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Bike,
  ClipboardList,
  Headset,
  Loader2,
  LogOut,
  Package,
  PlusCircle,
  Settings,
  Store,
  Tag,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useMenu, type MenuData } from '../../hooks/useMenu'
import { supabase } from '../../lib/supabase'
import { playSupportChime } from '../../lib/sound'

export interface AdminOutletContext {
  data: MenuData
  reload: () => Promise<void>
}

const NAV = [
  { to: '/admin', label: 'Pedidos', icon: ClipboardList, end: true },
  { to: '/admin/atendimentos', label: 'Atendimentos', icon: Headset },
  { to: '/admin/produtos', label: 'Produtos', icon: Package },
  { to: '/admin/categorias', label: 'Categorias', icon: Tag },
  { to: '/admin/adicionais', label: 'Adicionais', icon: PlusCircle },
  { to: '/admin/entregas', label: 'Entregas', icon: Bike },
  { to: '/admin/configuracoes', label: 'Configurações', icon: Settings },
]

export default function AdminLayout() {
  const { session, loading, signOut } = useAuth()
  const navigate = useNavigate()
  const { data, loading: menuLoading, reload } = useMenu()
  const [toggling, setToggling] = useState(false)
  const [waitingSupport, setWaitingSupport] = useState(0)
  const waitingIdsRef = useRef<Set<string>>(new Set())
  const supportSoundReady = useRef(false)

  useEffect(() => {
    if (!loading && !session) navigate('/admin/login', { replace: true })
  }, [loading, navigate, session])

  // Contador + alerta sonoro de clientes aguardando atendimento humano.
  useEffect(() => {
    if (!session) return
    let active = true

    const loadWaiting = async () => {
      const { data } = await supabase
        .from('support_conversations')
        .select('id,status')
        .eq('status', 'waiting')

      if (!active) return
      const rows = (data as { id: string }[]) ?? []
      const ids = new Set(rows.map((row) => row.id))
      const hasNew = Array.from(ids).some((id) => !waitingIdsRef.current.has(id))
      const soundOn = localStorage.getItem('ferreraz:support-sound') !== 'off'

      waitingIdsRef.current = ids
      setWaitingSupport(rows.length)

      // Não toca no primeiro carregamento: só quando um cliente novo entra na fila.
      if (supportSoundReady.current && hasNew && soundOn) playSupportChime()
      supportSoundReady.current = true
    }

    void loadWaiting()

    const channel = supabase
      .channel('ferreraz-support-badge')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'support_conversations' },
        () => void loadWaiting(),
      )
      .subscribe()

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [session])

  const toggleStore = async () => {
    if (!data.settings) return
    setToggling(true)
    await supabase
      .from('store_settings')
      .update({ is_open: !data.settings.is_open })
      .eq('id', data.settings.id)
    await reload()
    setToggling(false)
  }

  if (loading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-500">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    )
  }

  const isOpen = data.settings?.is_open ?? false

  return (
    <div className="min-h-screen bg-zinc-950">
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-3">
          <img
            src={data.settings?.logo_url ?? 'https://i.ibb.co/PsfwSyZm/IMG-1620.jpg'}
            alt="Ferreraz"
            className="h-9 w-9 rounded-full border border-brasa-500/60 object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-bold text-white">
              {data.settings?.store_name ?? 'Ferreraz'}
            </p>
            <p className="text-[10px] text-zinc-500">{session.user.email}</p>
          </div>

          <button
            type="button"
            onClick={toggleStore}
            disabled={toggling || menuLoading}
            className={`flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
              isOpen
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-300'
            }`}
            aria-pressed={isOpen}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${isOpen ? 'bg-emerald-400' : 'bg-red-400'}`} />
            <span className="hidden sm:inline">{isOpen ? 'Loja aberta' : 'Loja fechada'}</span>
            <span
              className={`relative ml-1 h-4 w-8 rounded-full transition ${
                isOpen ? 'bg-emerald-500/70' : 'bg-zinc-700'
              }`}
            >
              <span
                className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${
                  isOpen ? 'left-4' : 'left-0.5'
                }`}
              />
            </span>
          </button>

          <NavLink
            to="/"
            className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 transition hover:text-white sm:flex"
          >
            <Store className="h-3.5 w-3.5" />
            Cardápio
          </NavLink>

          <button
            type="button"
            onClick={() => signOut()}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-900 hover:text-red-400"
            aria-label="Sair"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        <nav className="border-t border-zinc-900">
          <ul className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 py-1.5">
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      isActive
                        ? 'bg-brasa-500/15 text-brasa-300'
                        : 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200'
                    }`
                  }
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                  {item.to === '/admin/atendimentos' && waitingSupport > 0 && (
                    <span
                      className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-zinc-950"
                      aria-label={`${waitingSupport} atendimento(s) aguardando`}
                      title={`${waitingSupport} atendimento(s) aguardando`}
                    >
                      {waitingSupport}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-3 pb-16 pt-4 sm:px-4">
        <Outlet context={{ data, reload } satisfies AdminOutletContext} />
      </main>
    </div>
  )
}
