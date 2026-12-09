-- Invitaciones: un codigo de un solo uso por persona para vincularse al bot desde un enlace (t.me/<bot>?start=inv_<codigo>).
-- Sin acceso desde la app (los codigos son secretos hasta que se usan).
create table invitaciones (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null references personas(id) on delete cascade,
  codigo text not null unique check (length(codigo) >= 10),
  creada_por uuid references personas(id) on delete set null,
  vence_en timestamptz not null,
  usada_en timestamptz,
  creada_en timestamptz not null default clock_timestamp()
);
alter table invitaciones enable row level security;
create index on invitaciones (persona_id);
