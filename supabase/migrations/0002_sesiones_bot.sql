-- Estado de la conversacion del bot (checklist o confirmacion) por persona.
create table sesiones_bot (
  persona_id uuid primary key references personas(id) on delete cascade,
  estado jsonb not null,
  actualizado_en timestamptz not null default now()
);
