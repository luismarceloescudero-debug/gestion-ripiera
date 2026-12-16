-- /deshacer (dueño, 16/12/2026): cada carga del bot anota que filas toco y como estaban antes y despues, para que quien
-- la cargo la pueda borrar. Spec: docs/specs/deshacer.md. Se puede repetir.
create table if not exists cargas_bot (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null references personas(id) on delete cascade,
  tipo text not null check (tipo in ('viajes', 'flota', 'parte')),
  resumen text not null,
  -- [{tabla, id, antes, despues}]: antes = null si la fila la creo la carga.
  pasos jsonb not null,
  -- El dia (hora de Mendoza) en que se cargo: /deshacer solo ofrece lo de hoy.
  dia date not null default (now() at time zone 'America/Argentina/Mendoza')::date,
  creada_en timestamptz not null default clock_timestamp(),
  deshecha_en timestamptz
);
-- Sin politicas: la app no la lee.
alter table cargas_bot enable row level security;
create index if not exists cargas_bot_persona on cargas_bot (persona_id, creada_en desc);

-- El borrado queda tambien en cambios_admin.
alter table cambios_admin drop constraint if exists cambios_admin_accion_check;
alter table cambios_admin add constraint cambios_admin_accion_check
  check (accion in ('agregar','editar','quitar','reactivar','asignar_admin','quitar_admin','deshacer'));
