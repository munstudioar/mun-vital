import { useEffect, useRef, useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, ImageOff, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useData } from '../hooks/useData'
import { deleteMeal, mealsForDate, photoUrl, removePhoto, saveMeal, uploadMealPhoto } from '../lib/api'
import type { Meal, MealType } from '../lib/types'
import { MEAL_LABEL, MEAL_ORDER } from '../lib/constants'
import { addDays, localTime, longDate, todayStr, hhmm } from '../lib/time'
import { Button, Empty, ErrorNote, Field, IconButton, Loading, Orb, PageHeader, Sheet, Spinner, cx } from '../components/ui'
import { useToast } from '../components/Toast'
import { friendlyError } from '../lib/errors'

const suggestType = (t: string): MealType => t < '11:00' ? 'desayuno' : t < '15:30' ? 'almuerzo' : t < '19:30' ? 'merienda' : 'cena'

export default function Meals() {
  const toast = useToast()
  const [date, setDate] = useState(todayStr())
  const [editing, setEditing] = useState<Partial<Meal> | null>(null)
  const { data, loading, error, reload } = useData(() => mealsForDate(date), [date], ['meals'])
  const isToday = date === todayStr()

  const remove = async (m: Meal) => {
    if (!confirm(`¿Eliminar "${m.description}"?`)) return
    try { await deleteMeal(m); toast.ok('Comida eliminada') } catch (e) { toast.error(friendlyError(e)) }
  }
  const newMeal = () => {
    const t = localTime()
    setEditing({ meal_date: date, meal_time: isToday ? t : '13:00', meal_type: suggestType(isToday ? t : '13:00'), description: '', notes: '', photo_path: null })
  }

  return (
    <div>
      <PageHeader eyebrow="Alimentación" title="Comidas" action={<Button onClick={newMeal} className="hidden md:inline-flex"><Plus className="h-4 w-4" /> Registrar comida</Button>} />

      <Orb tone="coral" className="rise mb-6 p-6">
        <div className="flex items-center justify-between">
          <IconButton dark label="Día anterior" onClick={() => setDate(addDays(date, -1))}><ChevronLeft className="h-4 w-4" /></IconButton>
          <label className="relative cursor-pointer text-center">
            <p className="text-[15px]">{isToday ? 'Hoy' : longDate(date)}</p>
            <p className="num text-[44px] leading-none">{data?.length ?? '–'}</p>
            <p className="text-[12px] text-white/80">{data?.length === 1 ? 'comida registrada' : 'comidas registradas'}</p>
            <input type="date" className="absolute inset-0 opacity-0" value={date} max={todayStr()} onChange={e => e.target.value && setDate(e.target.value)} aria-label="Elegir fecha" />
          </label>
          <IconButton dark label="Día siguiente" onClick={() => !isToday && setDate(addDays(date, 1))} className={cx(isToday && 'opacity-30')}><ChevronRight className="h-4 w-4" /></IconButton>
        </div>
      </Orb>

      {loading && !data ? <Loading /> : error && !data ? <ErrorNote error={error} onRetry={reload} /> : !data?.length ? (
        <Empty title="Sin comidas este día" text="Registrá qué comiste, a qué hora y, si querés, una foto." action={<Button onClick={newMeal}><Plus className="h-4 w-4" /> Registrar comida</Button>} />
      ) : (
        <ol className="relative space-y-3 pl-6 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-black/10">
          {data.map(m => (
            <li key={m.id} className="rise relative">
              <span className="absolute -left-6 top-6 h-[15px] w-[15px] rounded-full border-[3px] border-paper bg-[#ff7a2e]" />
              <div className="glass flex gap-4 rounded-[24px] p-4">
                {m.photo_path && <Thumb path={m.photo_path} />}
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-ink-mute"><span className="num text-[13px] text-ink">{hhmm(m.meal_time)}</span> · {MEAL_LABEL[m.meal_type]}</p>
                  <p className="mt-1 text-[16px] leading-snug">{m.description}</p>
                  {m.notes && <p className="mt-1 text-[13px] text-ink-soft">{m.notes}</p>}
                </div>
                <div className="flex flex-col gap-1">
                  <button aria-label="Editar comida" onClick={() => setEditing(m)} className="rounded-full p-2 text-ink-soft hover:bg-black/5"><Pencil className="h-4 w-4" strokeWidth={1.5} /></button>
                  <button aria-label="Eliminar comida" onClick={() => remove(m)} className="rounded-full p-2 text-ink-soft hover:bg-black/5"><Trash2 className="h-4 w-4" strokeWidth={1.5} /></button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <button onClick={newMeal} aria-label="Registrar comida" className="fixed bottom-[104px] right-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-ink text-white shadow-xl md:hidden">
        <Plus className="h-6 w-6" strokeWidth={1.6} />
      </button>

      {editing && <MealForm initial={editing} onClose={() => setEditing(null)} onSaved={d => setDate(d)} />}
    </div>
  )
}

function Thumb({ path, className }: { path: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => { let on = true; photoUrl(path).then(u => on && setUrl(u)).catch(() => on && setFailed(true)); return () => { on = false } }, [path])
  return (
    <div className={cx('grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-black/5', className)}>
      {failed ? <ImageOff className="h-5 w-5 text-ink-mute" /> : url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <Spinner className="h-4 w-4" />}
    </div>
  )
}

function MealForm({ initial, onClose, onSaved }: { initial: Partial<Meal>; onClose: () => void; onSaved: (date: string) => void }) {
  const toast = useToast()
  const [f, setF] = useState({
    description: initial.description ?? '', meal_type: (initial.meal_type ?? 'almuerzo') as MealType,
    meal_date: initial.meal_date ?? todayStr(), meal_time: hhmm(initial.meal_time) || localTime(), notes: initial.notes ?? ''
  })
  const [photoPath, setPhotoPath] = useState<string | null>(initial.photo_path ?? null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const pick = (fl: File | undefined) => {
    if (!fl) return
    if (fl.size > 5 * 1024 * 1024) return toast.error('La foto supera 5 MB')
    setFile(fl); setPreview(URL.createObjectURL(fl))
  }
  const submit = async () => {
    if (!f.description.trim()) return toast.error('Describí la comida')
    if (f.meal_date > todayStr()) return toast.error('La fecha no puede ser futura')
    setSaving(true)
    let uploaded: string | null = null
    try {
      if (file) uploaded = await uploadMealPhoto(file)
      const finalPath = file ? uploaded : photoPath
      await saveMeal({ id: initial.id, description: f.description.trim(), meal_type: f.meal_type, meal_date: f.meal_date, meal_time: f.meal_time, notes: f.notes.trim() || null, photo_path: finalPath })
      // si reemplazaste o quitaste la foto, se borra la anterior del almacenamiento
      if (initial.photo_path && initial.photo_path !== finalPath) await removePhoto(initial.photo_path)
      toast.ok(initial.id ? 'Comida actualizada' : 'Comida registrada')
      onSaved(f.meal_date); onClose()
    } catch (e) {
      if (uploaded) await removePhoto(uploaded)
      toast.error(friendlyError(e))
    } finally { setSaving(false) }
  }

  return (
    <Sheet open onClose={onClose} title={initial.id ? 'Editar comida' : 'Registrar comida'}>
      <div className="space-y-4">
        <Field label="¿Qué comiste?"><input className="field" autoFocus maxLength={200} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} placeholder="Ej.: Ensalada de quinoa con pollo" /></Field>
        <Field label="Tipo">
          <div className="flex flex-wrap gap-2">
            {MEAL_ORDER.map(t => (
              <button key={t} type="button" onClick={() => setF({ ...f, meal_type: t })}
                className={cx('h-10 rounded-full px-4 text-[14px] transition', f.meal_type === t ? 'bg-ink text-white' : 'glass text-ink-soft')}>{MEAL_LABEL[t]}</button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha"><input className="field" type="date" max={todayStr()} value={f.meal_date} onChange={e => setF({ ...f, meal_date: e.target.value })} /></Field>
          <Field label="Hora"><input className="field" type="time" value={f.meal_time} onChange={e => setF({ ...f, meal_time: e.target.value })} /></Field>
        </div>
        <Field label="Observaciones (opcional)"><textarea className="field min-h-[72px]" maxLength={1000} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></Field>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Foto (opcional)</span>
          {preview || photoPath ? (
            <div className="relative inline-block">
              {preview ? <img src={preview} alt="" className="h-28 w-28 rounded-2xl object-cover" /> : <Thumb path={photoPath!} className="h-28 w-28" />}
              <button aria-label="Quitar foto" onClick={() => { setFile(null); setPreview(null); setPhotoPath(null) }}
                className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-ink text-white"><X className="h-3.5 w-3.5" /></button>
            </div>
          ) : (
            <button type="button" onClick={() => input.current?.click()} className="glass flex h-28 w-28 flex-col items-center justify-center gap-1.5 rounded-2xl text-[12px] text-ink-soft">
              <Camera className="h-5 w-5" strokeWidth={1.5} /> Agregar
            </button>
          )}
          <input ref={input} type="file" accept="image/*" className="hidden" onChange={e => pick(e.target.files?.[0])} />
        </div>
        <Button className="w-full" loading={saving} onClick={submit}>Guardar comida</Button>
      </div>
    </Sheet>
  )
}
