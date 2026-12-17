// Traduce errores técnicos a mensajes claros
export function friendlyError(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e)
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return 'Sin conexión. Revisá internet e intentá de nuevo.'
  if (/Invalid login credentials/i.test(msg)) return 'Email o contraseña incorrectos.'
  if (/JWT|session|not authenticated/i.test(msg)) return 'Tu sesión venció. Volvé a ingresar.'
  if (/fasting_one_active_idx/.test(msg)) return 'Ya tenés un ayuno en curso.'
  if (/duplicate key/i.test(msg)) return 'Ese registro ya existe.'
  if (/violates check constraint/i.test(msg)) return 'Algún dato está fuera de rango. Revisá los valores.'
  if (/row-level security/i.test(msg)) return 'No tenés permiso para esa operación.'
  return 'Algo salió mal. Intentá de nuevo.'
}
