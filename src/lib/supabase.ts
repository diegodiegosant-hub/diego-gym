import { createClient } from '@supabase/supabase-js'

// URL e chave PUBLICÁVEL do projeto "diego-gym". A chave publicável é feita para ir no
// navegador: a proteção dos dados vem das políticas RLS (cada usuário só acessa o que é seu).
// Variáveis de ambiente, se definidas, têm prioridade.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || 'https://egpgubheoafmqixmdkkv.supabase.co'
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || 'sb_publishable_3pnbJvzY94co_jzgfTKOhQ_dcZRi6sW'

export const supabaseConfigured = Boolean(url && key)

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
