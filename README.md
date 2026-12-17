# MUN VITAL · Personal Wellness

App web personal (PWA) de MUN STUDIO para hábitos, entrenamiento, ayuno intermitente, hidratación, alimentación y descanso.
Stack: React + TypeScript + Vite + Tailwind CSS + Supabase (Auth, PostgreSQL, RLS, Storage).

## Estructura

```
supabase/migrations/001_mun_vital_schema.sql   Esquema completo: tablas, índices, validaciones, RLS, bucket privado
src/lib/api.ts          Todas las operaciones con Supabase (CRUD)
src/lib/time.ts         Fechas y horas en America/Argentina/Mendoza
src/lib/session.tsx     Sesión, configuración del usuario
src/hooks/useReminders  Recordatorios (agua, acostarse, levantarse, hábitos)
src/sw.ts               Service worker (offline + notificaciones)
src/pages/              Inicio, Ejercicios, Ayuno, Hidratación, Alimentación, Sueño, Evolución, Configuración
```

## Puesta en marcha (una sola vez)

1. **Base de datos**: ejecutar `supabase/migrations/001_mun_vital_schema.sql` en el proyecto `mun-vital`
   (Supabase → SQL Editor → pegar → Run). Es idempotente y no borra nada existente.
2. **Tu usuario**: Supabase → Authentication → Users → *Add user* → *Create new user*
   con tu email y contraseña, marcando *Auto Confirm User*.
3. **Cerrar registros**: Authentication → Sign In / Providers → desactivar *Allow new users to sign up*.
   Así nadie más puede crear una cuenta. Igualmente RLS impide ver datos ajenos.
4. **URL del sitio**: Authentication → URL Configuration → *Site URL* = `https://munstudioar.github.io/mun-vital/`.

## Publicación: GitHub Pages (gratis)

- Dirección: **https://munstudioar.github.io/mun-vital/**
- El código vive en la rama `main`; la app compilada se publica en la rama `gh-pages`.
- La primera vez que abras la app en un dispositivo te pide **Project URL** y **Publishable key**
  (Supabase → Project Settings → API Keys). Se guarda en ese dispositivo.
- Si querés evitar ese paso, el build puede incluir `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`
  desde un archivo `.env` (la publishable key es pública por diseño; la seguridad la da RLS).

**Nunca** uses la clave `service_role` / `sb_secret_` en la app: la pantalla de conexión la rechaza.

## Desarrollo local (opcional)

```
cp .env.example .env   # completar
npm install
npm run dev
```

## Notificaciones

- Con la app abierta (o recién minimizada) los recordatorios funcionan ya: usan el service worker
  para mostrar notificaciones del sistema, y si el permiso está bloqueado, avisos dentro de la app.
- No se muestran avisos de agua ni hábitos dentro del *horario de sueño* configurado.
- En iPhone las notificaciones requieren la app instalada en la pantalla de inicio (iOS 16.4+).
- **Push con la app cerrada** (siguiente etapa): requiere claves VAPID, una tabla `push_subscriptions`,
  una Edge Function que envíe los avisos y una tarea programada (pg_cron) cada 15 minutos.
  El service worker ya tiene listo el manejo del evento `push`.

## Seguridad

- RLS activo en todas las tablas: cada operación (leer, crear, editar, borrar) exige `user_id = auth.uid()`.
- Claves foráneas compuestas impiden colgar ejercicios o registros de rutinas de otro usuario.
- Fotos en el bucket privado `meal-photos`, carpeta por usuario, acceso con URLs firmadas de 1 hora.
