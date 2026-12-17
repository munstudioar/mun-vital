import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { House, Dumbbell, Hourglass, Droplet, Utensils, Moon, ChartColumn, Settings, Ellipsis, LucideIcon } from 'lucide-react'
import { cx, Sheet } from './ui'
import { useReminders } from '../hooks/useReminders'

type Item = { to: string; label: string; icon: LucideIcon; dot: string }
export const NAV: Item[] = [
  { to: '/', label: 'Inicio', icon: House, dot: '#151517' },
  { to: '/ejercicios', label: 'Ejercicios', icon: Dumbbell, dot: '#d4ff1f' },
  { to: '/ayuno', label: 'Ayuno', icon: Hourglass, dot: '#b77bff' },
  { to: '/hidratacion', label: 'Hidratación', icon: Droplet, dot: '#3b8cff' },
  { to: '/alimentacion', label: 'Alimentación', icon: Utensils, dot: '#ff7a2e' },
  { to: '/sueno', label: 'Sueño', icon: Moon, dot: '#4b3bd6' },
  { to: '/evolucion', label: 'Evolución', icon: ChartColumn, dot: '#22c55e' },
  { to: '/configuracion', label: 'Configuración', icon: Settings, dot: '#9A9AA2' }
]
const MOBILE_MAIN = NAV.slice(0, 5)
const MOBILE_MORE = NAV.slice(5)

export function Wordmark({ className }: { className?: string }) {
  return (
    <div className={cx('leading-none', className)}>
      <div className="flex items-center gap-2">
        <span className="breathe inline-block h-3.5 w-3.5 rounded-full" style={{ background: 'radial-gradient(circle at 35% 30%, #fbff8a, #d4ff1f 45%, #8f6bff 100%)' }} />
        <span className="text-[17px] tracking-[0.02em]"><span className="font-semibold">MUN</span> <span className="font-light">VITAL</span></span>
      </div>
      <span className="mt-1.5 block pl-[22px] text-[9px] font-medium tracking-[0.32em] text-ink-mute">PERSONAL WELLNESS</span>
    </div>
  )
}

export default function Layout() {
  const [more, setMore] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  useReminders()
  const moreActive = MOBILE_MORE.some(i => loc.pathname.startsWith(i.to))

  return (
    <div className="min-h-dvh md:flex">
      {/* Barra lateral discreta (computadora) */}
      <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col px-5 py-7 md:flex">
        <Wordmark className="mb-10 px-2" />
        <nav className="flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon, dot }) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => cx('group flex items-center gap-3 rounded-full px-3 py-2.5 text-[14px] transition',
                isActive ? 'glass font-medium text-ink' : 'text-ink-soft hover:bg-white/50 hover:text-ink')}>
              {({ isActive }) => (<>
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
                <span className="flex-1">{label}</span>
                {isActive && <span className="h-1.5 w-1.5 rounded-full" style={{ background: dot }} />}
              </>)}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto px-2 text-[11px] text-ink-mute">MUN STUDIO</p>
      </aside>

      <main className="mx-auto w-full max-w-[1080px] px-5 pb-32 pt-[max(1.25rem,env(safe-area-inset-top))] md:px-10 md:pb-16 md:pt-10">
        <div className="mb-6 md:hidden"><Wordmark /></div>
        <Outlet />
      </main>

      {/* Navegación inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-safe md:hidden">
        <div className="glass flex items-center gap-1 rounded-full p-1.5">
          {MOBILE_MAIN.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} aria-label={label}
              className={({ isActive }) => cx('grid h-12 w-12 place-items-center rounded-full transition',
                isActive ? 'bg-ink text-white' : 'text-ink-soft active:bg-white')}>
              <Icon className="h-5 w-5" strokeWidth={1.5} />
            </NavLink>
          ))}
          <button aria-label="Más secciones" onClick={() => setMore(true)}
            className={cx('grid h-12 w-12 place-items-center rounded-full transition', moreActive ? 'bg-ink text-white' : 'text-ink-soft')}>
            <Ellipsis className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>
      </nav>

      <Sheet open={more} onClose={() => setMore(false)} title="Más">
        <div className="grid gap-2">
          {MOBILE_MORE.map(({ to, label, icon: Icon, dot }) => (
            <button key={to} onClick={() => { setMore(false); nav(to) }}
              className="glass flex items-center gap-4 rounded-2xl px-4 py-4 text-left text-[16px]">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white"><Icon className="h-5 w-5" strokeWidth={1.5} /></span>
              <span className="flex-1">{label}</span>
              <span className="h-2 w-2 rounded-full" style={{ background: dot }} />
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
