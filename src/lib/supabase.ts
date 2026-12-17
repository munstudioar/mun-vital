import { createClient } from '@supabase/supabase-js'

// 1) Variables de entorno (.env). 2) Si no existen, configuración guardada en este dispositivo.
const LS = 'mv_supabase_config'
const stored = (() => { try { return JSON.parse(localStorage.getItem(LS) || 'null') as { url: string; key: string } | null } catch { return null } })()
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || stored?.url
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || stored?.key

export const DEFAULT_URL = 'https://wpdjhdjnudftrbgpyalo.supabase.co'
export const isConfigured = Boolean(url && key)

/** Valida que sea una clave pública (publishable/anon) y nunca una secret/service_role */
export function checkPublicKey(k: string): string | null {
  const v = k.trim()
  if (v.startsWith('sb_secret_')) return 'Esa es una clave secreta. Usá la publishable key.'
  if (v.startsWith('sb_publishable_')) return null
  const parts = v.split('.')
  if (parts.length === 3) {
    try {
      const role = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))).role
      if (role === 'service_role') return 'Esa es la clave service_role. Nunca la uses en la app: copiá la anon / publishable.'
      if (role === 'anon') return null
    } catch { /* */ }
  }
  return 'No parece una publishable key válida.'
}
export function saveLocalConfig(u: string, k: string) {
  localStorage.setItem(LS, JSON.stringify({ url: u.trim().replace(/\/$/, ''), key: k.trim() }))
  location.reload()
}

export const supabase = createClient(url ?? 'https://missing.supabase.co', key ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
})
