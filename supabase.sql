-- Pega TODO esto en Supabase > SQL Editor > Run
create table public.movimientos (
  id        uuid primary key,
  usuario   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo      text not null check (tipo in ('ingreso','gasto','ahorro','retiro','inicial','omitida')),
  monto     numeric(12,2) not null check (monto >= 0),
  fecha     date not null,
  detalle   text not null default '',
  categoria text,
  semana    date,
  creado    timestamptz not null default now()
);

-- Un solo aporte (u omisión) por semana, aunque uses dos equipos a la vez
create unique index una_vez_por_semana on public.movimientos (usuario, semana) where semana is not null;

create table public.ajustes (
  usuario    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  porcentaje text not null default 'auto' check (porcentaje in ('auto','20','30','40','50')),
  reserva    numeric(12,2) not null default 0 check (reserva >= 0)
);

-- Seguridad: cada usuario solo puede ver y cambiar lo suyo
alter table public.movimientos enable row level security;
alter table public.ajustes enable row level security;
create policy "lo mio" on public.movimientos for all to authenticated
  using ((select auth.uid()) = usuario) with check ((select auth.uid()) = usuario);
create policy "lo mio" on public.ajustes for all to authenticated
  using ((select auth.uid()) = usuario) with check ((select auth.uid()) = usuario);
grant select, insert, update, delete on public.movimientos, public.ajustes to authenticated;
