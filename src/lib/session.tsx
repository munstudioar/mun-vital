import { createContext, ReactNode, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { getHydrationSettings, getProfile, getSettings } from './api'
import { subscribe } from './bus'
import { setTimezone } from './time'
import type { HydrationSettings, UserSettings } from './types'

type Ctx = {
  session: Session | null
  ready: boolean
  settings: UserSettings | null
  hydration: HydrationSettings | null
  displayName: string | null
}
const C = createContext<Ctx>({ session: null, ready: false, settings: null, hydration: null, displayName: null })
export const useSession = () => useContext(C)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [settings, setSettings] = useState<UserSettings | null>(null)
  const [hydration, setHydration] = useState<HydrationSettings | null>(null)
  const [displayName, setDisplayName] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!userId) { setSettings(null); setHydration(null); return }
    const load = async () => {
      try {
        const [s, h, p] = await Promise.all([getSettings(), getHydrationSettings(), getProfile()])
        setTimezone(s.timezone); setSettings(s); setHydration(h); setDisplayName(p?.display_name ?? null)
      } catch { /* las vistas muestran su propio error */ }
    }
    load()
    return subscribe(['settings'], load)
  }, [userId])

  return <C.Provider value={{ session, ready, settings, hydration, displayName }}>{children}</C.Provider>
}
