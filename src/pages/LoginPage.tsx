import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader2, Lock } from 'lucide-react'
import EmberParticles from '../components/EmberParticles'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'

export default function LoginPage() {
  const navigate = useNavigate()
  const { session, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && session) navigate('/admin', { replace: true })
  }, [loading, navigate, session])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })

    if (authError) {
      setError(
        authError.message === 'Invalid login credentials'
          ? 'E-mail ou senha incorretos.'
          : authError.message,
      )
      setSubmitting(false)
      return
    }

    navigate('/admin', { replace: true })
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-zinc-950 px-4">
      <EmberParticles count={20} />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-brasa-600/20 blur-3xl" />

      <div className="relative z-10 w-full max-w-sm">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mb-6 inline-flex items-center gap-1.5 text-xs text-zinc-500 transition hover:text-zinc-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar ao cardápio
        </button>

        <div className="flex flex-col items-center gap-3 text-center">
          <img
            src="https://i.ibb.co/PsfwSyZm/IMG-1620.jpg"
            alt="Logo Ferreraz"
            className="h-20 w-20 rounded-full border-2 border-brasa-500/70 object-cover shadow-xl shadow-brasa-900/60"
          />
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Painel Ferreraz</h1>
            <p className="mt-1 text-xs text-zinc-500">Acesso restrito à equipe da loja</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card-dark mt-6 space-y-3 p-5">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              E-mail
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field"
              placeholder="voce@ferreraz.com"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Senha
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="field"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            Entrar no painel
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-zinc-600">
          Usuário criado no Supabase Auth. Troque a senha inicial em Authentication → Users.
        </p>
      </div>
    </div>
  )
}
