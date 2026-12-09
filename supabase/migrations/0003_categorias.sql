-- 0003 · Tres categorías: necesidad, gusto y ahorro (v0.6.0).
--
-- Se corre una sola vez en el SQL Editor de Supabase. No borra nada.
-- - gastos.categoria ya existía (texto libre, sin usar): desde ahora solo
--   acepta 'necesidad', 'gusto' o 'ahorro'. Vacío = gasto viejo sin categoría.
-- - suscripciones.categoria es nueva; las que ya existen quedan como necesidad
--   y se pueden cambiar desde la app.
-- Los cambios quedan en el historial por los triggers que ya tienen las dos tablas.

-- Por las dudas: cualquier valor que no sea una de las tres queda vacío.
update public.gastos
  set categoria = null
  where categoria is not null and categoria not in ('necesidad', 'gusto', 'ahorro');

alter table public.gastos
  add constraint gastos_categoria_valida
  check (categoria is null or categoria in ('necesidad', 'gusto', 'ahorro'));

alter table public.suscripciones
  add column categoria text not null default 'necesidad'
  check (categoria in ('necesidad', 'gusto', 'ahorro'));
