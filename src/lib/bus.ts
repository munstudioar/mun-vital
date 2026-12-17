// Bus mínimo: cuando se guarda algo, todas las vistas que lo muestran se refrescan.
export type Topic = 'water' | 'fasting' | 'workout' | 'meals' | 'sleep' | 'settings' | 'routines'
const target = new EventTarget()
export const emit = (t: Topic) => target.dispatchEvent(new CustomEvent('change', { detail: t }))
export const subscribe = (topics: Topic[], fn: () => void) => {
  const h = (e: Event) => { if (topics.includes((e as CustomEvent).detail)) fn() }
  target.addEventListener('change', h)
  return () => target.removeEventListener('change', h)
}
