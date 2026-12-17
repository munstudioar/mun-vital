import { createContext, ReactNode, useCallback, useContext, useState } from 'react'
import { Check, AlertCircle } from 'lucide-react'

type Toast = { id: number; text: string; kind: 'ok' | 'error' }
const Ctx = createContext<{ ok: (t: string) => void; error: (t: string) => void }>({ ok: () => {}, error: () => {} })
export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback((text: string, kind: Toast['kind']) => {
    const id = Date.now() + Math.random()
    setItems(s => [...s, { id, text, kind }])
    setTimeout(() => setItems(s => s.filter(t => t.id !== id)), kind === 'error' ? 5000 : 2400)
  }, [])
  const ok = useCallback((t: string) => push(t, 'ok'), [push])
  const error = useCallback((t: string) => push(t, 'error'), [push])
  return (
    <Ctx.Provider value={{ ok, error }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map(t => (
          <div key={t.id} className="rise flex items-center gap-2.5 rounded-full bg-ink px-5 py-3 text-[14px] text-white shadow-xl">
            {t.kind === 'ok' ? <Check className="h-4 w-4 text-[#d4ff1f]" /> : <AlertCircle className="h-4 w-4 text-[#ff8a7a]" />}
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
