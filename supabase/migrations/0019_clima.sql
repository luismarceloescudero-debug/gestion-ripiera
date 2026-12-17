-- Clima guardado por la propia base (pedido del dueno, 17/12/2026; spec clima-del-dia-en-la-escena seccion 9).
-- NASA POWER llega con 2-3 dias de atraso y MET Norway no da historia: una tarea cada hora guarda la hora en curso
-- y de ahi sale el resumen del dia. Solo se guarda clima de la Ripiera (sin datos de personas).
-- Deshacer: drop table clima_diario, clima_horas cascade; drop function resumir_clima_dia(date);

create table if not exists clima_horas (
  hora timestamptz primary key,
  temperatura numeric not null,
  lluvia_mm numeric not null default 0 check (lluvia_mm >= 0),
  viento_kmh numeric not null default 0 check (viento_kmh >= 0),
  simbolo text not null default ''
);

create table if not exists clima_diario (
  fecha date primary key,
  t_max numeric not null,
  t_min numeric not null,
  lluvia_mm numeric not null check (lluvia_mm >= 0),
  viento_max_kmh numeric not null check (viento_max_kmh >= 0),
  nublado boolean not null,
  horas int not null check (horas > 0),
  fuente text not null default 'MET Norway'
);

-- Resume un dia de Mendoza (UTC-3) desde sus horas guardadas. Con menos de 6 horas no guarda nada (seria engañoso).
create or replace function resumir_clima_dia(p_fecha date) returns void
language plpgsql as $$
begin
  insert into clima_diario (fecha, t_max, t_min, lluvia_mm, viento_max_kmh, nublado, horas)
  select p_fecha, max(temperatura), min(temperatura), coalesce(sum(lluvia_mm), 0), max(viento_kmh),
         count(*) filter (where simbolo !~ '^(clearsky|fair)') * 2 > count(*), count(*)
  from clima_horas
  where (hora at time zone 'America/Argentina/Mendoza')::date = p_fecha
  having count(*) >= 6
  on conflict (fecha) do update set t_max = excluded.t_max, t_min = excluded.t_min, lluvia_mm = excluded.lluvia_mm,
    viento_max_kmh = excluded.viento_max_kmh, nublado = excluded.nublado, horas = excluded.horas, fuente = excluded.fuente;
end $$;
