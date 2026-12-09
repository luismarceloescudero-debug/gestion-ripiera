-- Dos plantas Dibacco en vez de una (pedido del dueño, 09/12/2026): PA07 (DIBACCO DB900) y PA04 (DIBACCO DB600).
-- Toneladas al sumar: una palada son 2 m3 y la densidad del esquema del dueño es 1,55 tn/m3 (ver tn_de).

insert into materiales(nombre) values ('tierra de embanque') on conflict (nombre) do nothing;

-- Toneladas de una fila de produccion, calculadas al sumar (pedido del dueño: «calcular despues en los totales»): la fila guarda lo
-- que se informo (paladas, m3) y no una tn fija. Si la fila trae tn, vale esa. Palada = 2 m3; densidad 1,55 tn/m3 (esquema del
-- dueño, confirmada el 09/12/2026). Las bateas no se pasan (no se sabe su carga). Unico lugar de estos numeros en la base.
create or replace function tn_de(p_cantidad numeric, p_unidad text, p_tn numeric) returns numeric
language sql immutable as $$
  select coalesce(p_tn, trim_scale(case p_unidad when 'paladas' then p_cantidad * 2 * 1.55 when 'm3' then p_cantidad * 1.55 when 'tn' then p_cantidad end));
$$;

-- El resumen de Hoy suma las tn con tn_de (el resto, igual que en 0010).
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
    'tn_producidas', coalesce((select sum(tn_de(cantidad, unidad, tn)) from produccion where jornada_id in (select id from j)), 0),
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

-- Base de produccion: la planta "Dibaco" tenia los partes de las dos zarandas juntos. En una base nueva no hay nada que pasar
-- (el seed ya trae las dos plantas).
do $$
declare a uuid; b uuid;
begin
  select id into a from plantas where nombre = 'Dibaco';
  if a is null then return; end if;
  update plantas set nombre = 'Dibacco PA07' where id = a;
  insert into plantas(nombre) values ('Dibacco PA04') returning id into b;

  insert into equipos(interno, tipo, marca, modelo, planta_id) values
    ('PA07', 'PLANTA ZARANDA', 'DIBACCO', 'DB900', a), ('PA04', 'PLANTA ZARANDA', 'DIBACCO', 'DB600', b)
  on conflict (interno) do update set marca = excluded.marca, modelo = excluded.modelo, planta_id = excluded.planta_id;

  -- Jornada (horas) y paradas van a las dos: paro el patio entero.
  insert into jornadas(planta_id, fecha, turno, informo_persona_id, horas_jornada)
    select b, fecha, turno, informo_persona_id, horas_jornada from jornadas where planta_id = a;
  create temp table par on commit drop as
    select ja.id as ja, jb.id as jb from jornadas ja join jornadas jb on jb.planta_id = b and jb.fecha = ja.fecha and jb.turno = ja.turno where ja.planta_id = a;
  insert into paradas(jornada_id, desde, hasta, motivo, equipo_id, nota)
    select par.jb, p.desde, p.hasta, p.motivo, p.equipo_id, p.nota from paradas p join par on par.ja = p.jornada_id;

  -- Produccion y despachos: mitad y mitad. Los viajes son enteros: el impar de mas va a PA04.
  insert into produccion(jornada_id, material_id, cantidad, unidad, tn)
    select par.jb, p.material_id, trim_scale(p.cantidad / 2), p.unidad, p.tn / 2 from produccion p join par on par.ja = p.jornada_id;
  update produccion p set cantidad = trim_scale(p.cantidad / 2), tn = p.tn / 2 from par where par.ja = p.jornada_id;
  insert into despachos(jornada_id, material_id, bateas, viajes, chofer, destino)
    select par.jb, d.material_id, trim_scale(d.bateas / 2), d.viajes - d.viajes / 2, d.chofer, d.destino from despachos d join par on par.ja = d.jornada_id;
  update despachos d set bateas = trim_scale(d.bateas / 2), viajes = d.viajes / 2 from par where par.ja = d.jornada_id;

  -- Stock: la foto del patio, la misma en las dos. Gasoil y agua (consumos) quedan una sola vez, en PA07.
  insert into stock_diario(planta_id, fecha, material_id, m3, tn)
    select b, fecha, material_id, m3, tn from stock_diario where planta_id = a;
end $$;
