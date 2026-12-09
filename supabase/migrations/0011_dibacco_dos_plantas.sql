-- Dos plantas Dibacco en vez de una (pedido del dueño, 09/12/2026): PA07 (DIBACCO DB900) y PA04 (DIBACCO DB600).
-- Toneladas solas: una palada son 2 m3 y la densidad del esquema del dueño es 1,55 tn/m3.

insert into materiales(nombre) values ('tierra de embanque') on conflict (nombre) do nothing;

-- tn de la produccion cuando no viene informada: paladas x 2 m3 x 1,55; m3 x 1,55; tn tal cual. Las bateas no (no se sabe su carga).
-- Si se corrige la cantidad o la unidad sin tocar la tn, se recalcula.
create or replace function produccion_tn() returns trigger language plpgsql as $$
begin
  if new.tn is null or (tg_op = 'UPDATE' and new.tn is not distinct from old.tn
      and (new.cantidad, new.unidad) is distinct from (old.cantidad, old.unidad)) then
    new.tn := trim_scale(case new.unidad when 'paladas' then new.cantidad * 2 * 1.55 when 'm3' then new.cantidad * 1.55 when 'tn' then new.cantidad end);
  end if;
  return new;
end $$;
drop trigger if exists produccion_tn on produccion;
create trigger produccion_tn before insert or update of cantidad, unidad, tn on produccion for each row execute function produccion_tn();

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
  update produccion set tn = null where tn is null; -- el disparador la calcula
  insert into produccion(jornada_id, material_id, cantidad, unidad, tn)
    select par.jb, p.material_id, trim_scale(p.cantidad / 2), p.unidad, trim_scale(p.tn / 2) from produccion p join par on par.ja = p.jornada_id;
  update produccion p set cantidad = trim_scale(p.cantidad / 2), tn = trim_scale(p.tn / 2) from par where par.ja = p.jornada_id;
  insert into despachos(jornada_id, material_id, bateas, viajes, chofer, destino)
    select par.jb, d.material_id, trim_scale(d.bateas / 2), d.viajes - d.viajes / 2, d.chofer, d.destino from despachos d join par on par.ja = d.jornada_id;
  update despachos d set bateas = trim_scale(d.bateas / 2), viajes = d.viajes / 2 from par where par.ja = d.jornada_id;

  -- Stock: la foto del patio, la misma en las dos. Gasoil y agua (consumos) quedan una sola vez, en PA07.
  insert into stock_diario(planta_id, fecha, material_id, m3, tn)
    select b, fecha, material_id, m3, tn from stock_diario where planta_id = a;
end $$;
