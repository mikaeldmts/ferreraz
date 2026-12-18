import { createClient } from '@supabase/supabase-js'

/**
 * Projeto Supabase da Toca do Coelho.
 *
 * A chave `anon` é pública por design: ela vai no bundle do navegador e todo o
 * acesso é limitado por RLS. Ela fica como fallback para o build não depender de
 * as variáveis VITE_* existirem no ambiente de build (na Vercel elas precisam
 * estar definidas ANTES do build, senão o Vite as substitui por undefined).
 */
const FALLBACK_URL = 'https://dywemcqowgfbhgwtxtwi.supabase.co'
const FALLBACK_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR5d2VtY3Fvd2dmYmhnd3R4dHdpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MzY3NzYsImV4cCI6MjExMjExMjc3Nn0.gagmTWHLJpDc5ybBGPEsrteox7WhaiyG1TDb-hq9G7A'

const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const envAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

export const supabaseUrl = envUrl?.startsWith('https://') ? envUrl : FALLBACK_URL
const anonKey = envAnonKey && envAnonKey.length > 100 ? envAnonKey : FALLBACK_ANON_KEY

export const supabase = createClient(supabaseUrl, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
})
