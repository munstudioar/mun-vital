import { ReactNode, useEffect, ButtonHTMLAttributes, forwardRef } from 'react'
import { X, Loader2 } from 'lucide-react'

export type Tone = 'lime' | 'violet' | 'aqua' | 'coral' | 'indigo' | 'green' | 'pearl'
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

export function Orb({ tone, className, children, onClick }: { tone: Tone; className?: string; children: ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('orb', `orb-${tone}`, onClick && 'cursor-pointer transition active:scale-[.99]', className)}>
      {children}
    </div>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('glass rounded-[26px] p-5', className)}>{children}</div>
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'glass' | 'ghost' | 'danger'; loading?: boolean; size?: 'md' | 'sm' }
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = 'primary', loading, size = 'md', className, children, disabled, ...rest }, ref
) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-full font-medium transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none'
  const sizes = size === 'sm' ? 'h-9 px-4 text-[13px]' : 'h-12 px-6 text-[15px]'
  const variants = {
    primary: 'bg-ink text-white hover:bg-black shadow-[0_10px_24px_-12px_rgba(0,0,0,.6)]',
    glass: 'glass text-ink hover:bg-white/80',
    ghost: 'text-ink-soft hover:text-ink hover:bg-black/5',
    danger: 'bg-[#ffe9e6] text-[#b3261e] hover:bg-[#ffdcd7]'
  }
  return (
    <button ref={ref} disabled={disabled || loading} className={cx(base, sizes, variants[variant], className)} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
})

export function IconButton({ label, onClick, children, className, dark }: { label: string; onClick?: () => void; children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      className={cx('grid h-10 w-10 place-items-center rounded-full transition active:scale-95',
        dark ? 'glass-dark text-white hover:bg-white/25' : 'glass text-ink hover:bg-white/90', className)}>
      {children}
    </button>
  )
}

export function PageHeader({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
  return (
    <header className="rise mb-6 flex items-end justify-between gap-4">
      <div>
        <p className="label mb-1.5">{eyebrow}</p>
        <h1 className="text-[34px] font-normal leading-none tracking-[-0.03em] md:text-[42px]">{title}</h1>
      </div>
      {action}
    </header>
  )
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rise', className)}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[15px] font-medium tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-ink-mute">{hint}</span>}
    </label>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-ink' : 'bg-black/10')}>
      <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
    </button>
  )
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="glass inline-flex rounded-full p-1">
      {options.map(o => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          className={cx('h-8 rounded-full px-4 text-[13px] font-medium transition',
            value === o.value ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-[#151517]/25 backdrop-blur-[3px]" onClick={onClose} />
      <div className="rise relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[30px] bg-[#f6f6f4] p-6 pb-safe shadow-2xl md:max-w-lg md:rounded-[30px]">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-[22px] tracking-tight">{title}</h3>
          <IconButton label="Cerrar" onClick={onClose}><X className="h-4 w-4" strokeWidth={1.6} /></IconButton>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('h-5 w-5 animate-spin text-ink-mute', className)} strokeWidth={1.6} />
}

export function Loading() {
  return <div className="grid h-40 place-items-center"><Spinner /></div>
}

export function ErrorNote({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="glass flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-[14px] text-[#b3261e]">
      <span>{error}</span>
      {onRetry && <Button size="sm" variant="glass" onClick={onRetry}>Reintentar</Button>}
    </div>
  )
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="glass rounded-[26px] px-6 py-10 text-center">
      <p className="text-[17px]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-xs text-[14px] text-ink-soft">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Anillo de progreso fino, como el "68%" de las referencias */
export function Ring({ value, size = 132, stroke = 10, track = 'rgba(255,255,255,.28)', color = '#fff', children }: {
  value: number; size?: number; stroke?: number; track?: string; color?: string; children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.7,.2,1)' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

export function Bar({ value, className, fill = 'bg-ink' }: { value: number; className?: string; fill?: string }) {
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-black/10', className)}>
      <div className={cx('h-full rounded-full transition-all duration-700', fill)} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  )
}
