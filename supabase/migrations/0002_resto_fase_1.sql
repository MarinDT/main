-- main · 0002 · todo lo que falta de la Fase 1 + historial de cambios
-- Se corre una sola vez en Supabase: SQL Editor → New query → pegar todo → Run.
-- Si dice "already exists", ya estaba corrida: no hace falta repetirla.
--
-- Tablas: ingresos, suscripciones, objetivos, aportes, pagos_resumen, preferencias.
-- Historial: cada alta, cambio o baja en cualquier tabla queda guardado con
-- el antes y el después, para poder consultar datos anteriores.
-- Calendario: una función que devuelve los datos del feed .ics a partir de un
-- link privado, sin necesitar sesión ni claves secretas.

-- ---------- ayuda: ¿la cuenta es mía? ----------
create function public.es_mi_cuenta(p_cuenta uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.cuentas c where c.id = p_cuenta and c.user_id = (select auth.uid()));
$$;

-- ---------- ingresos ----------
create table public.ingresos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cuenta_id uuid not null references public.cuentas (id) on delete restrict,
  fecha date not null default current_date,
  monto_centavos bigint not null check (monto_centavos > 0),
  moneda public.moneda not null,
  concepto text not null check (char_length(concepto) between 1 and 40),
  se_repite boolean not null default false,
  creado timestamptz not null default now()
);
create index ingresos_user_fecha on public.ingresos (user_id, fecha desc);

-- ---------- suscripciones ----------
create table public.suscripciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cuenta_id uuid not null references public.cuentas (id) on delete restrict,
  nombre text not null check (char_length(nombre) between 1 and 40),
  monto_centavos bigint not null check (monto_centavos > 0),
  moneda public.moneda not null,
  dia_cobro smallint not null check (dia_cobro between 1 and 31),
  activa boolean not null default true,
  creada timestamptz not null default now()
);
create index suscripciones_user on public.suscripciones (user_id);

-- ---------- objetivos y aportes ----------
create table public.objetivos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 40),
  moneda public.moneda not null default 'ARS',
  meta_centavos bigint not null check (meta_centavos > 0),
  fecha_meta date,
  archivado boolean not null default false,
  creado timestamptz not null default now()
);
create index objetivos_user on public.objetivos (user_id);

create table public.aportes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  objetivo_id uuid not null references public.objetivos (id) on delete cascade,
  fecha date not null default current_date,
  -- Negativo = retiro.
  monto_centavos bigint not null check (monto_centavos <> 0),
  creado timestamptz not null default now()
);
create index aportes_objetivo on public.aportes (objetivo_id);

-- ---------- resúmenes pagados ----------
create table public.pagos_resumen (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cuenta_id uuid not null references public.cuentas (id) on delete cascade,
  periodo text not null check (periodo ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  pagado timestamptz not null default now(),
  unique (user_id, cuenta_id, periodo)
);

-- ---------- preferencias (una fila por usuario) ----------
create table public.preferencias (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- Link privado del calendario: 64 caracteres al azar.
  calendario_token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  cal_vencimientos boolean not null default true,
  cal_cierres boolean not null default false,
  cal_suscripciones boolean not null default true,
  cal_ultimas boolean not null default true,
  cal_objetivos boolean not null default true,
  cal_montos boolean not null default true,
  cal_aviso_dias smallint not null default 1 check (cal_aviso_dias between 0 and 2),
  actualizado timestamptz not null default now()
);

-- ---------- RLS: cada uno ve y toca solo lo suyo ----------
alter table public.ingresos enable row level security;
alter table public.suscripciones enable row level security;
alter table public.objetivos enable row level security;
alter table public.aportes enable row level security;
alter table public.pagos_resumen enable row level security;
alter table public.preferencias enable row level security;

create policy "ver mis ingresos" on public.ingresos for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear mis ingresos" on public.ingresos for insert to authenticated with check ((select auth.uid()) = user_id and public.es_mi_cuenta(cuenta_id));
create policy "editar mis ingresos" on public.ingresos for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and public.es_mi_cuenta(cuenta_id));
create policy "borrar mis ingresos" on public.ingresos for delete to authenticated using ((select auth.uid()) = user_id);

create policy "ver mis suscripciones" on public.suscripciones for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear mis suscripciones" on public.suscripciones for insert to authenticated with check ((select auth.uid()) = user_id and public.es_mi_cuenta(cuenta_id));
create policy "editar mis suscripciones" on public.suscripciones for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and public.es_mi_cuenta(cuenta_id));
create policy "borrar mis suscripciones" on public.suscripciones for delete to authenticated using ((select auth.uid()) = user_id);

create policy "ver mis objetivos" on public.objetivos for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear mis objetivos" on public.objetivos for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "editar mis objetivos" on public.objetivos for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "borrar mis objetivos" on public.objetivos for delete to authenticated using ((select auth.uid()) = user_id);

create policy "ver mis aportes" on public.aportes for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear mis aportes" on public.aportes for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.objetivos o where o.id = objetivo_id and o.user_id = (select auth.uid())));
create policy "borrar mis aportes" on public.aportes for delete to authenticated using ((select auth.uid()) = user_id);

create policy "ver mis pagos" on public.pagos_resumen for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear mis pagos" on public.pagos_resumen for insert to authenticated with check ((select auth.uid()) = user_id and public.es_mi_cuenta(cuenta_id));
create policy "borrar mis pagos" on public.pagos_resumen for delete to authenticated using ((select auth.uid()) = user_id);

create policy "ver mis preferencias" on public.preferencias for select to authenticated using ((select auth.uid()) = user_id);
create policy "crear mis preferencias" on public.preferencias for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "editar mis preferencias" on public.preferencias for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.ingresos, public.suscripciones, public.objetivos to authenticated;
grant select, insert, delete on public.aportes, public.pagos_resumen to authenticated;
grant select, insert, update on public.preferencias to authenticated;

-- ---------- historial de cambios ----------
create table public.historial (
  id bigint generated always as identity primary key,
  -- Sin referencia a auth.users a propósito: el historial no debe frenar ni
  -- romper el borrado de una cuenta.
  user_id uuid not null,
  tabla text not null,
  fila_id text,
  accion text not null check (accion in ('INSERT', 'UPDATE', 'DELETE')),
  antes jsonb,
  despues jsonb,
  cuando timestamptz not null default now()
);
create index historial_user_cuando on public.historial (user_id, cuando desc);

alter table public.historial enable row level security;
create policy "ver mi historial" on public.historial for select to authenticated using ((select auth.uid()) = user_id);
-- Solo lectura desde la app: lo escriben los triggers, nadie lo puede editar ni borrar.
grant select on public.historial to authenticated;

create function public.registrar_historial() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  fila jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  if tg_op = 'UPDATE' and to_jsonb(old) = to_jsonb(new) then
    return new;
  end if;
  insert into public.historial (user_id, tabla, fila_id, accion, antes, despues)
  values (
    (fila ->> 'user_id')::uuid,
    tg_table_name,
    fila ->> 'id',
    tg_op,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
revoke all on function public.registrar_historial() from public, anon, authenticated;

create trigger historial_cuentas after insert or update or delete on public.cuentas for each row execute function public.registrar_historial();
create trigger historial_gastos after insert or update or delete on public.gastos for each row execute function public.registrar_historial();
create trigger historial_ingresos after insert or update or delete on public.ingresos for each row execute function public.registrar_historial();
create trigger historial_suscripciones after insert or update or delete on public.suscripciones for each row execute function public.registrar_historial();
create trigger historial_objetivos after insert or update or delete on public.objetivos for each row execute function public.registrar_historial();
create trigger historial_aportes after insert or update or delete on public.aportes for each row execute function public.registrar_historial();
create trigger historial_pagos after insert or update or delete on public.pagos_resumen for each row execute function public.registrar_historial();

-- ---------- calendario: datos para el feed .ics ----------
-- Recibe el link privado y devuelve lo necesario para armar los eventos.
-- Sin token válido devuelve null. No expone nada más.
create function public.calendario(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid;
  prefs public.preferencias;
begin
  if p_token is null or char_length(p_token) < 32 then
    return null;
  end if;
  select * into prefs from public.preferencias where calendario_token = p_token;
  if not found then
    return null;
  end if;
  uid := prefs.user_id;
  return jsonb_build_object(
    'prefs', to_jsonb(prefs) - 'calendario_token' - 'user_id',
    'cuentas', coalesce((select jsonb_agg(to_jsonb(c) - 'user_id') from public.cuentas c where c.user_id = uid and not c.archivada), '[]'::jsonb),
    'gastos', coalesce((select jsonb_agg(to_jsonb(g) - 'user_id' - 'descripcion' - 'categoria')
                        from public.gastos g join public.cuentas c on c.id = g.cuenta_id
                        where g.user_id = uid and c.tipo = 'tarjeta' and g.fecha > current_date - interval '7 years'), '[]'::jsonb),
    'descripciones', coalesce((select jsonb_object_agg(g.id, g.descripcion) from public.gastos g where g.user_id = uid and g.cuotas > 1 and g.descripcion is not null), '{}'::jsonb),
    'suscripciones', coalesce((select jsonb_agg(to_jsonb(s) - 'user_id') from public.suscripciones s where s.user_id = uid and s.activa), '[]'::jsonb),
    'objetivos', coalesce((select jsonb_agg(to_jsonb(o) - 'user_id') from public.objetivos o where o.user_id = uid and not o.archivado and o.fecha_meta is not null), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.calendario(text) from public, anon, authenticated;
grant execute on function public.calendario(text) to anon, authenticated;

revoke all on function public.es_mi_cuenta(uuid) from public, anon;
grant execute on function public.es_mi_cuenta(uuid) to authenticated;

-- Las cuentas y gastos ya cargados también quedan en el historial desde ahora.
-- (Lo anterior a esta migración no tiene historial.)
