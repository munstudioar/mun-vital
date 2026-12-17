import { useCallback, useEffect, useRef, useState } from 'react'
import { subscribe, Topic } from '../lib/bus'
import { friendlyError } from '../lib/errors'

/** Carga datos y se vuelve a cargar sola cuando cambia algo de esos temas o la app vuelve a primer plano. */
export function useData<T>(fetcher: () => Promise<T>, deps: unknown[], topics: Topic[]) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const fRef = useRef(fetcher)
  fRef.current = fetcher

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      setData(await fRef.current())
      setError(null)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => subscribe(topics, () => load(true)), [load, topics.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const v = () => document.visibilityState === 'visible' && load(true)
    document.addEventListener('visibilitychange', v)
    return () => document.removeEventListener('visibilitychange', v)
  }, [load])

  return { data, loading, error, reload: () => load() , setData }
}

/** reloj que avanza cada segundo (cronómetros) */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
