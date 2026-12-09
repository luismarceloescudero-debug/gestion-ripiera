-- Resumen de una jornada para la app (Task 9).
alter table jornadas add column horas_jornada numeric not null default 10 check (horas_jornada > 0);

create or replace function resumen_diario(p_planta uuid, p_fecha date) returns jsonb
language sql stable as $$
  with j as (
    select id, horas_jornada from jornadas where planta_id = p_planta and fecha = p_fecha
  ),
  hp as (
    select p.motivo, sum(extract(epoch from (p.hasta - p.desde)) / 3600.0) as h
    from paradas p join j on j.id = p.jornada_id
    group by p.motivo
  ),
  tot as (
    select coalesce(sum(horas_jornada), 0) as jornada,
           coalesce((select sum(h) from hp), 0) as parada
    from j
  )
  select jsonb_build_object(
    'horas_jornada', (select jornada from tot),
    'horas_parada', round((select parada from tot)::numeric, 2),
    -- Sin produccion ni paradas informadas (por ejemplo, solo un consumo) no se asume que la planta produjo.
    'horas_produccion', round(greatest(case
        when exists (select 1 from produccion where jornada_id in (select id from j))
          or exists (select 1 from paradas p join j on j.id = p.jornada_id)
        then (select jornada - parada from tot) else 0 end, 0)::numeric, 2),
    'paradas_por_motivo', coalesce((select jsonb_object_agg(motivo, round(h::numeric, 2)) from hp), '{}'::jsonb),
    'tn_producidas', coalesce((select sum(tn) from produccion where jornada_id in (select id from j)), 0),
    'tn_previstas', coalesce((select sum(tn_dia) from previsto where planta_id = p_planta), 0),
    'stock', coalesce((
      select jsonb_agg(jsonb_build_object('material', m.nombre, 'm3', s.m3, 'tn', s.tn) order by m.nombre)
      from stock_diario s join materiales m on m.id = s.material_id
      where s.planta_id = p_planta and s.fecha = p_fecha), '[]'::jsonb),
    'roturas_abiertas', coalesce((
      select jsonb_agg(jsonb_build_object('equipo', e.interno, 'estado', n.estado, 'desde', n.abierta_en) order by n.abierta_en)
      from novedades_equipo n join equipos e on e.id = n.equipo_id
      where n.cerrada_en is null), '[]'::jsonb)
  );
$$;
