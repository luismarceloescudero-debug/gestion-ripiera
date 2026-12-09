-- Paradas superpuestas: el tiempo parado se calcula sobre la UNION de los intervalos (no se cuenta dos veces lo que se pisa).
create or replace function resumen_diario(p_planta uuid, p_fecha date) returns jsonb
language sql stable as $$
  with j as (
    select id, horas_jornada from jornadas where planta_id = p_planta and fecha = p_fecha
  ),
  pp as (
    select p.motivo, p.desde, p.hasta from paradas p join j on j.id = p.jornada_id
  ),
  -- Por motivo: islas de tiempo (un intervalo abre isla nueva si empieza despues de que termino todo lo anterior).
  pm as (
    select motivo, desde, hasta,
           max(hasta) over (partition by motivo order by desde, hasta rows between unbounded preceding and 1 preceding) as previo
    from pp
  ),
  im as (
    select motivo, desde, hasta,
           sum(case when previo is null or desde > previo then 1 else 0 end) over (partition by motivo order by desde, hasta) as isla
    from pm
  ),
  hp as (
    select motivo, sum(h) as h from (
      select motivo, isla, extract(epoch from (max(hasta) - min(desde))) / 3600.0 as h from im group by motivo, isla
    ) x group by motivo
  ),
  -- Total: lo mismo pero sin separar por motivo (clima y rotura al mismo tiempo cuentan una sola vez).
  pt as (
    select desde, hasta,
           max(hasta) over (order by desde, hasta rows between unbounded preceding and 1 preceding) as previo
    from pp
  ),
  it as (
    select desde, hasta,
           sum(case when previo is null or desde > previo then 1 else 0 end) over (order by desde, hasta) as isla
    from pt
  ),
  ht as (
    select coalesce(sum(h), 0) as h from (
      select extract(epoch from (max(hasta) - min(desde))) / 3600.0 as h from it group by isla
    ) x
  ),
  tot as (
    select coalesce(sum(horas_jornada), 0) as jornada,
           (select h from ht) as parada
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
