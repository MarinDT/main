-- main · 0001 · cuentas (tarjetas incluidas) y gastos
-- Se corre una sola vez en Supabase: SQL Editor → pegar todo → Run.
--
-- Seguridad: cada fila tiene dueño (user_id) y RLS solo deja ver y tocar
-- las propias. Las tablas no se exponen solas a la API: se dan permisos
-- explícitos al rol "authenticated" y ninguno al rol anónimo.
-- Montos: enteros en centavos (bigint), igual que src/lib/cuotas.ts.

create type public.moneda as enum ('ARS', 'USD');
create type public.tipo_cuenta as enum ('tarjeta', 'cuenta');

-- ---------- cuentas ----------
create table public.cuentas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 40),
  tipo public.tipo_cuenta not null,
  moneda public.moneda not null default 'ARS',
  -- Nunca el número completo: solo los últimos 4.
  ultimos4 text check (ultimos4 ~ '^[0-9]{4}$'),
  dia_cierre smallint check (dia_cierre between 1 and 31),
  dia_vencimiento smallint check (dia_vencimiento between 1 and 31),
  -- Cierres que el banco corrió un mes puntual: {"2026-12": 29}
  cierres_corridos jsonb not null default '{}'::jsonb check (jsonb_typeof(cierres_corridos) = 'object'),
  archivada boolean not null default false,
  creada timestamptz not null default now(),
  -- Una tarjeta necesita cierre y vencimiento; una cuenta no los usa.
  constraint tarjeta_con_dias check (
    (tipo = 'tarjeta' and dia_cierre is not null and dia_vencimiento is not null)
    or (tipo = 'cuenta' and dia_cierre is null and dia_vencimiento is null)
  )
);

create index cuentas_user_id on public.cuentas (user_id);

alter table public.cuentas enable row level security;

create policy "cada uno ve sus cuentas" on public.cuentas
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "cada uno crea sus cuentas" on public.cuentas
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "cada uno edita sus cuentas" on public.cuentas
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "cada uno borra sus cuentas" on public.cuentas
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.cuentas to authenticated;

-- ---------- gastos ----------
-- Un gasto en cuotas se guarda una sola vez (total y cantidad de cuotas);
-- cada cuota se calcula con src/lib/cuotas.ts, no se guarda.
create table public.gastos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cuenta_id uuid not null references public.cuentas (id) on delete restrict,
  fecha date not null default current_date,
  monto_centavos bigint not null check (monto_centavos > 0),
  moneda public.moneda not null,
  cuotas smallint not null default 1 check (cuotas between 1 and 72),
  descripcion text check (char_length(descripcion) <= 80),
  categoria text check (char_length(categoria) <= 40),
  creado timestamptz not null default now()
);

create index gastos_user_fecha on public.gastos (user_id, fecha desc);
create index gastos_cuenta_id on public.gastos (cuenta_id);

alter table public.gastos enable row level security;

create policy "cada uno ve sus gastos" on public.gastos
  for select to authenticated using ((select auth.uid()) = user_id);
-- Al crear o editar, la cuenta también tiene que ser propia.
create policy "cada uno crea sus gastos" on public.gastos
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.cuentas c where c.id = cuenta_id and c.user_id = (select auth.uid()))
  );
create policy "cada uno edita sus gastos" on public.gastos
  for update to authenticated using ((select auth.uid()) = user_id) with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.cuentas c where c.id = cuenta_id and c.user_id = (select auth.uid()))
  );
create policy "cada uno borra sus gastos" on public.gastos
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.gastos to authenticated;

-- Las cuotas solo existen en tarjetas.
create function public.revisar_cuotas_en_tarjeta() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.cuotas > 1 and not exists (
    select 1 from public.cuentas c where c.id = new.cuenta_id and c.tipo = 'tarjeta'
  ) then
    raise exception 'Solo se puede pagar en cuotas con una tarjeta';
  end if;
  return new;
end;
$$;

create trigger gastos_cuotas_en_tarjeta
  before insert or update on public.gastos
  for each row execute function public.revisar_cuotas_en_tarjeta();
