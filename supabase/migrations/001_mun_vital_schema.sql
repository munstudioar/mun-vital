-- =====================================================================
-- MUN VITAL · Personal Wellness
-- Esquema completo: tablas, validaciones, índices, RLS, triggers, storage
-- Zona horaria de referencia: America/Argentina/Mendoza
-- No elimina ni modifica tablas existentes (vital_records queda intacta).
-- =====================================================================

-- ---------- Utilidades ----------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- profiles -------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 60),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------- user_settings --------------------------------------------
create table if not exists public.user_settings (
  user_id                 uuid primary key references auth.users (id) on delete cascade,
  timezone                text not null default 'America/Argentina/Mendoza',
  notifications_enabled   boolean not null default false,
  -- período de sueño: no se muestran avisos entre quiet_start y quiet_end
  quiet_start             time not null default '23:30',
  quiet_end               time not null default '07:30',
  bedtime_reminder        boolean not null default false,
  bedtime_time            time not null default '23:00',
  wake_reminder           boolean not null default false,
  wake_time               time not null default '07:30',
  habit_reminder          boolean not null default false,
  habit_reminder_time     time not null default '20:00',
  fasting_protocol        text not null default '16:8'
                          check (fasting_protocol in ('12:12','14:10','16:8','custom')),
  fasting_target_hours    numeric(4,1) not null default 16
                          check (fasting_target_hours between 1 and 48),
  fasting_start_time      time not null default '20:00',
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- ---------- hydration_settings ---------------------------------------
create table if not exists public.hydration_settings (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  daily_goal_ml      integer not null default 2500 check (daily_goal_ml between 250 and 10000),
  reminders_enabled  boolean not null default false,
  interval_minutes   integer not null default 90 check (interval_minutes between 15 and 480),
  start_time         time not null default '09:00',
  end_time           time not null default '21:00',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- ---------- routines -------------------------------------------------
create table if not exists public.routines (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 80),
  notes       text check (notes is null or char_length(notes) <= 1000),
  -- días asignados: 0 = domingo ... 6 = sábado
  weekdays    smallint[] not null default '{}'
              check (weekdays <@ array[0,1,2,3,4,5,6]::smallint[]),
  archived    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id)
);
create index if not exists routines_user_idx on public.routines (user_id) where not archived;

-- ---------- routine_exercises ----------------------------------------
create table if not exists public.routine_exercises (
  id            uuid primary key default gen_random_uuid(),
  routine_id    uuid not null,
  user_id       uuid not null default auth.uid(),
  name          text not null check (char_length(trim(name)) between 1 and 80),
  sets          smallint check (sets is null or sets between 1 and 50),
  reps          smallint check (reps is null or reps between 1 and 500),
  weight_kg     numeric(6,2) check (weight_kg is null or weight_kg between 0 and 1000),
  rest_seconds  integer check (rest_seconds is null or rest_seconds between 0 and 3600),
  notes         text check (notes is null or char_length(notes) <= 500),
  position      integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- FK compuesta: el ejercicio solo puede colgar de una rutina del mismo usuario
  foreign key (routine_id, user_id) references public.routines (id, user_id) on delete cascade
);
create index if not exists routine_exercises_routine_idx on public.routine_exercises (routine_id, position);
create index if not exists routine_exercises_user_idx on public.routine_exercises (user_id);

-- ---------- workout_sessions -----------------------------------------
create table if not exists public.workout_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id    uuid references public.routines (id) on delete set null,
  routine_name  text not null check (char_length(routine_name) between 1 and 80),
  session_date  date not null,
  completed     boolean not null default false,
  completed_at  timestamptz,
  notes         text check (notes is null or char_length(notes) <= 1000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, routine_id, session_date)
);
create index if not exists workout_sessions_user_date_idx on public.workout_sessions (user_id, session_date desc);
create index if not exists workout_sessions_routine_idx on public.workout_sessions (routine_id);

-- ---------- exercise_logs --------------------------------------------
create table if not exists public.exercise_logs (
  id                   uuid primary key default gen_random_uuid(),
  session_id           uuid not null,
  user_id              uuid not null default auth.uid(),
  routine_exercise_id  uuid references public.routine_exercises (id) on delete set null,
  exercise_name        text not null check (char_length(exercise_name) between 1 and 80),
  sets                 smallint check (sets is null or sets between 1 and 50),
  reps                 smallint check (reps is null or reps between 1 and 500),
  weight_kg            numeric(6,2) check (weight_kg is null or weight_kg between 0 and 1000),
  rest_seconds         integer check (rest_seconds is null or rest_seconds between 0 and 3600),
  done                 boolean not null default false,
  done_at              timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade,
  unique (session_id, routine_exercise_id)
);
create index if not exists exercise_logs_session_idx on public.exercise_logs (session_id);
create index if not exists exercise_logs_user_idx on public.exercise_logs (user_id, done_at);
create index if not exists exercise_logs_routine_exercise_idx on public.exercise_logs (routine_exercise_id);

-- ---------- fasting_sessions -----------------------------------------
create table if not exists public.fasting_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  protocol      text not null check (protocol in ('12:12','14:10','16:8','custom')),
  target_hours  numeric(4,1) not null check (target_hours between 1 and 48),
  started_at    timestamptz not null,
  ended_at      timestamptz,
  notes         text check (notes is null or char_length(notes) <= 500),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (ended_at is null or ended_at > started_at)
);
-- un solo ayuno activo por usuario
create unique index if not exists fasting_one_active_idx on public.fasting_sessions (user_id) where ended_at is null;
create index if not exists fasting_user_started_idx on public.fasting_sessions (user_id, started_at desc);

-- ---------- water_logs -----------------------------------------------
create table if not exists public.water_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount_ml   integer not null check (amount_ml between 1 and 5000),
  logged_at   timestamptz not null default now(),
  log_date    date not null,  -- fecha local (America/Argentina/Mendoza)
  created_at  timestamptz not null default now()
);
create index if not exists water_logs_user_date_idx on public.water_logs (user_id, log_date desc, logged_at);

-- ---------- meals ----------------------------------------------------
create table if not exists public.meals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null check (char_length(trim(description)) between 1 and 200),
  meal_type   text not null check (meal_type in ('desayuno','almuerzo','merienda','cena','snack')),
  meal_date   date not null,
  meal_time   time not null,
  notes       text check (notes is null or char_length(notes) <= 1000),
  photo_path  text check (photo_path is null or char_length(photo_path) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists meals_user_date_idx on public.meals (user_id, meal_date desc, meal_time);

-- ---------- sleep_logs -----------------------------------------------
create table if not exists public.sleep_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bed_at      timestamptz not null,
  wake_at     timestamptz not null,
  wake_date   date not null,  -- fecha local en que te levantaste
  notes       text check (notes is null or char_length(notes) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (wake_at > bed_at),
  check (wake_at - bed_at <= interval '24 hours')
);
create index if not exists sleep_logs_user_date_idx on public.sleep_logs (user_id, wake_date desc);

-- ---------- updated_at triggers --------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','user_settings','hydration_settings','routines',
    'routine_exercises','workout_sessions','exercise_logs','fasting_sessions','meals','sleep_logs']
  loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I
                    for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------- Alta automática de perfil y configuración ---------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict do nothing;
  insert into public.hydration_settings (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_mun_vital on auth.users;
create trigger on_auth_user_created_mun_vital
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- usuarios que ya existan antes de esta migración
insert into public.profiles (id) select id from auth.users on conflict do nothing;
insert into public.user_settings (user_id) select id from auth.users on conflict do nothing;
insert into public.hydration_settings (user_id) select id from auth.users on conflict do nothing;

-- ---------- Row Level Security ---------------------------------------
alter table public.profiles            enable row level security;
alter table public.user_settings       enable row level security;
alter table public.hydration_settings  enable row level security;
alter table public.routines            enable row level security;
alter table public.routine_exercises   enable row level security;
alter table public.workout_sessions    enable row level security;
alter table public.exercise_logs       enable row level security;
alter table public.fasting_sessions    enable row level security;
alter table public.water_logs          enable row level security;
alter table public.meals               enable row level security;
alter table public.sleep_logs          enable row level security;

-- profiles: la clave es id
drop policy if exists "own_select" on public.profiles;
drop policy if exists "own_update" on public.profiles;
drop policy if exists "own_insert" on public.profiles;
create policy "own_select" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own_insert" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "own_update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- resto: la clave es user_id; CRUD completo solo sobre lo propio
do $$
declare t text;
begin
  foreach t in array array['user_settings','hydration_settings','routines','routine_exercises',
    'workout_sessions','exercise_logs','fasting_sessions','water_logs','meals','sleep_logs']
  loop
    execute format('drop policy if exists "own_select" on public.%I', t);
    execute format('drop policy if exists "own_insert" on public.%I', t);
    execute format('drop policy if exists "own_update" on public.%I', t);
    execute format('drop policy if exists "own_delete" on public.%I', t);
    execute format('create policy "own_select" on public.%I for select to authenticated
                    using (user_id = (select auth.uid()))', t);
    execute format('create policy "own_insert" on public.%I for insert to authenticated
                    with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own_update" on public.%I for update to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own_delete" on public.%I for delete to authenticated
                    using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ---------- Storage: fotos de comidas (bucket privado) ---------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 5242880,
        array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public = false;

-- cada archivo vive en  <user_id>/<archivo>
drop policy if exists "meal_photos_select" on storage.objects;
drop policy if exists "meal_photos_insert" on storage.objects;
drop policy if exists "meal_photos_update" on storage.objects;
drop policy if exists "meal_photos_delete" on storage.objects;
create policy "meal_photos_select" on storage.objects for select to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "meal_photos_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "meal_photos_update" on storage.objects for update to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "meal_photos_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
