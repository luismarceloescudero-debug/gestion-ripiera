-- Productos gestionables desde /editar (pedido del dueño, 17/12/2026): dar de baja sin borrar y conversion a tn editable por producto.
-- Nada cambia para los productos de hoy: sin conversion propia valen 2 m3 por palada y 1,55 tn/m3, como antes.

alter table materiales add column if not exists activo boolean not null default true;
alter table materiales add column if not exists tn_por_m3 numeric check (tn_por_m3 is null or tn_por_m3 > 0);
alter table materiales add column if not exists m3_por_palada numeric check (m3_por_palada is null or m3_por_palada > 0);
create unique index if not exists materiales_nombre_norm on materiales (lower(btrim(nombre)));

-- Igual que tn_de de 3 parametros, pero con la conversion del producto (si la tiene). Los numeros por defecto siguen siendo los de 0011.
create or replace function tn_de(p_cantidad numeric, p_unidad text, p_tn numeric, p_material uuid) returns numeric
language sql stable as $$
  select coalesce(p_tn, trim_scale(case p_unidad
    when 'paladas' then p_cantidad * coalesce(m.m3_por_palada, 2) * coalesce(m.tn_por_m3, 1.55)
    when 'm3' then p_cantidad * coalesce(m.tn_por_m3, 1.55)
    when 'tn' then p_cantidad end))
  from (select 1) x left join materiales m on m.id = p_material;
$$;

-- El resumen de Hoy suma con la conversion de cada producto. Se cambia solo la linea que suma; si no se encuentra, falla fuerte.
do $$
declare def text := pg_get_functiondef('resumen_diario(uuid, date)'::regprocedure);
begin
  if position('sum(tn_de(cantidad, unidad, tn))' in def) = 0 then raise exception 'resumen_diario no tiene la linea esperada'; end if;
  execute replace(def, 'sum(tn_de(cantidad, unidad, tn))', 'sum(tn_de(cantidad, unidad, tn, material_id))');
end $$;
