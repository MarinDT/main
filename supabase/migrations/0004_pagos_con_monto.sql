-- 0004 · Pagar la tarjeta es el gasto (v0.7.0).
--
-- Se corre una sola vez en el SQL Editor de Supabase. No borra nada.
-- Desde ahora, comprar con tarjeta es solo un registro: lo que baja el
-- disponible es el pago del resumen, el día que lo pagás y por lo que pagaste.
-- - fecha: el día del pago. Los pagos que ya estaban toman el día en que se
--   marcaron (hora de Argentina).
-- - monto_ars / monto_usd: lo que pagaste, en centavos. Vacío = la suma de
--   las cuotas de ese resumen (así quedan los pagos viejos).
-- - Se puede editar un pago (cambiar monto o fecha). El trigger del historial
--   que ya tiene la tabla guarda cada cambio.

alter table public.pagos_resumen
  add column fecha date,
  add column monto_ars bigint check (monto_ars is null or monto_ars >= 0),
  add column monto_usd bigint check (monto_usd is null or monto_usd >= 0);

update public.pagos_resumen
  set fecha = (pagado at time zone 'America/Argentina/Buenos_Aires')::date
  where fecha is null;

alter table public.pagos_resumen
  alter column fecha set default current_date,
  alter column fecha set not null;

create policy "editar mis pagos" on public.pagos_resumen for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and public.es_mi_cuenta(cuenta_id));

grant update on public.pagos_resumen to authenticated;
