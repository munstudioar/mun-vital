import { FormEvent, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { supabase, checkPublicKey, saveLocalConfig, DEFAULT_URL } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { Button, Field } from '../components/ui'
import { Wordmark } from '../components/Layout'

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-5">
      <div className="w-full max-w-[420px] overflow-hidden rounded-[36px] bg-[#f7f7f5] shadow-orb">
        <div className="px-8 pb-2 pt-10"><Wordmark /></div>
        {children}
      </div>
    </div>
  )
}

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true); setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setLoading(false)
    if (error) setError(friendlyError(error))
  }

  return (
    <Shell>
      <div className="px-8 pt-12">
        <h1 className="text-[40px] font-normal leading-[1.02] tracking-[-0.035em]">Bienvenido,<br />Juani</h1>
        <p className="mt-3 text-[15px] text-ink-soft">Tu espacio privado de bienestar.</p>
      </div>
      <form onSubmit={submit} className="relative mt-10 space-y-4 px-8 pb-10">
        <Field label="Email"><input className="field" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <Field label="Contraseña"><input className="field" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></Field>
        {error && <p className="text-[14px] text-[#b3261e]">{error}</p>}
        <Button type="submit" loading={loading} className="w-full justify-between pl-7 pr-5">Ingresar <ArrowRight className="h-4 w-4" /></Button>
      </form>
      <div className="h-40" style={{ background: 'linear-gradient(180deg, rgba(247,247,245,0) 0%, #fbff8a 55%, #d4ff1f 100%)' }} />
    </Shell>
  )
}

export function SetupNeeded() {
  const [url, setUrl] = useState(DEFAULT_URL)
  const [key, setKey] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url.trim())) return setErr('La URL debe ser https://TU-PROYECTO.supabase.co')
    const k = checkPublicKey(key)
    if (k) return setErr(k)
    saveLocalConfig(url, key)
  }
  return (
    <Shell>
      <form onSubmit={submit} className="space-y-4 px-8 pb-10 pt-10">
        <h1 className="text-[28px] leading-tight tracking-tight">Conectar con Supabase</h1>
        <p className="text-[14px] text-ink-soft">Se hace una sola vez en este dispositivo. Encontrás los datos en Supabase → Project Settings → API Keys.</p>
        <Field label="Project URL"><input className="field" value={url} onChange={e => setUrl(e.target.value)} /></Field>
        <Field label="Publishable key" hint="Empieza con sb_publishable_ (o la anon key). Nunca la secret / service_role.">
          <input className="field font-mono text-[13px]" value={key} onChange={e => setKey(e.target.value)} autoComplete="off" spellCheck={false} />
        </Field>
        {err && <p className="text-[14px] text-[#b3261e]">{err}</p>}
        <Button type="submit" className="w-full">Conectar</Button>
      </form>
    </Shell>
  )
}
