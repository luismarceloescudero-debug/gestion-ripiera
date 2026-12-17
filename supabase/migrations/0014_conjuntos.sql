-- Conjuntos tractor + acoplado (dueño, 15/12/2026): cada tractor tiene un acoplado asignado (batea o semi tanque),
-- no definitivo. Se guarda la historia con desde/hasta: cambiar un conjunto cierra el anterior, nunca lo borra.
-- Las guias de Telegram (acoplado real de cada viaje) van despues, en otra tabla que se compara por fecha.

alter table equipos add column if not exists ejes int check (ejes between 1 and 9);
alter table equipos add column if not exists baja_en date;
alter table equipos add column if not exists capacidad text;

create table if not exists conjuntos (
  id uuid primary key default gen_random_uuid(),
  tractor_id uuid not null references equipos(id),
  acoplado_id uuid not null references equipos(id),
  chofer text,
  desde date not null,
  hasta date,
  nota text,
  creada_en timestamptz not null default now(),
  check (tractor_id <> acoplado_id),
  check (hasta is null or hasta >= desde)
);
-- Un tractor y un acoplado tienen como mucho un conjunto vigente.
create unique index if not exists conjuntos_tractor_vigente on conjuntos (tractor_id) where hasta is null;
create unique index if not exists conjuntos_acoplado_vigente on conjuntos (acoplado_id) where hasta is null;
alter table conjuntos enable row level security;

-- Asigna un acoplado a un tractor desde una fecha. Cierra el conjunto vigente del tractor y el del acoplado, abre el
-- nuevo y anota cada paso en cambios_admin. Si el vigente ya es igual (mismo acoplado y chofer), no hace nada.
create or replace function cambiar_conjunto(p_tractor text, p_acoplado text, p_chofer text, p_desde date, p_persona uuid default null)
returns text language plpgsql as $$
declare
  v_tractor uuid; v_acoplado uuid; v_viejo conjuntos; v_nuevo uuid;
begin
  select id into v_tractor from equipos where interno = p_tractor;
  if v_tractor is null then raise exception 'No existe el equipo %', p_tractor; end if;
  select id into v_acoplado from equipos where interno = p_acoplado;
  if v_acoplado is null then raise exception 'No existe el equipo %', p_acoplado; end if;

  if exists (select 1 from conjuntos where tractor_id = v_tractor and acoplado_id = v_acoplado and hasta is null
             and chofer is not distinct from p_chofer) then
    return 'sin cambios';
  end if;

  for v_viejo in select * from conjuntos where hasta is null and (tractor_id = v_tractor or acoplado_id = v_acoplado) loop
    update conjuntos set hasta = greatest(p_desde, v_viejo.desde) where id = v_viejo.id;
    insert into cambios_admin(persona_id, tabla, registro, accion, antes, despues)
      values (p_persona, 'conjuntos', v_viejo.id::text, 'editar', jsonb_build_object('hasta', null),
              jsonb_build_object('hasta', greatest(p_desde, v_viejo.desde)));
  end loop;

  insert into conjuntos(tractor_id, acoplado_id, chofer, desde) values (v_tractor, v_acoplado, p_chofer, p_desde) returning id into v_nuevo;
  insert into cambios_admin(persona_id, tabla, registro, accion, despues)
    values (p_persona, 'conjuntos', v_nuevo::text, 'agregar',
            jsonb_build_object('tractor', p_tractor, 'acoplado', p_acoplado, 'chofer', p_chofer, 'desde', p_desde));
  return 'cambiado';
end $$;
