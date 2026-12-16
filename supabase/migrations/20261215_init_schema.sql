-- Aplicado no projeto Supabase "diego-gym" (sa-east-1) em 15/12/2026.
create table public.plans (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, version int not null, active boolean not null default true, note text, days jsonb not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted boolean not null default false);
create table public.sessions (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, day_code text not null, started_at timestamptz not null, ended_at timestamptz, warmup_s int, checkin jsonb, summary jsonb, updated_at timestamptz not null default now(), deleted boolean not null default false);
create table public.set_logs (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, session_id uuid not null references public.sessions(id) on delete cascade, exercise_id text not null, set_index int not null, weight_kg numeric(6,2) not null default 0, reps int not null, rir int, technique_ok boolean not null default true, rest_planned_s int, rest_actual_s int, logged_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted boolean not null default false);
create table public.body_weights (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, date date not null, kg numeric(5,2) not null, updated_at timestamptz not null default now(), deleted boolean not null default false);
create table public.measurements (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, date date not null, values jsonb not null, updated_at timestamptz not null default now(), deleted boolean not null default false);
create table public.pains (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, date date not null, region text not null, score int not null check (score between 0 and 10), kind text not null check (kind in ('muscular','articular')), alarm boolean not null default false, session_id uuid, exercise_id text, note text, updated_at timestamptz not null default now(), deleted boolean not null default false);
create table public.habits (id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, date date not null, kind text not null, done boolean not null default true, updated_at timestamptz not null default now(), deleted boolean not null default false);
create table public.settings (user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
create index on public.plans(user_id);
create index on public.sessions(user_id, started_at);
create index on public.set_logs(user_id, exercise_id);
create index on public.set_logs(session_id);
create index on public.body_weights(user_id, date);
create index on public.measurements(user_id, date);
create index on public.pains(user_id, date);
create index on public.habits(user_id, date);
do $$
declare t text;
begin
  foreach t in array array['plans','sessions','set_logs','body_weights','measurements','pains','habits','settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own_select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "own_insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own_update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own_delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
