-- /editar y administradores: DNI y marca de administrador en personas, "activo" para no borrar, y registro de cambios.
alter table personas add column dni text unique;
alter table personas add column es_admin boolean not null default false;
alter table personas add column activa boolean not null default true;
alter table equipos add column activo boolean not null default true;

-- Cada cambio hecho desde /editar o /asignar: quien, que tabla, que accion y como estaba antes y despues.
-- Sin politicas: la app no la lee (puede tener DNI y telefonos).
create table cambios_admin (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid references personas(id) on delete set null,
  tabla text not null,
  registro text,
  accion text not null check (accion in ('agregar','editar','quitar','reactivar','asignar_admin','quitar_admin')),
  antes jsonb,
  despues jsonb,
  creada_en timestamptz not null default clock_timestamp()
);
alter table cambios_admin enable row level security;
create index on cambios_admin (creada_en);
