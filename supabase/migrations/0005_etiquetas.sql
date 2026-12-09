-- Etiquetas de texto libre para equipos y personas (ej. "CONJUNTO HABITUAL 5 EJES 2+3", "CHOFER", "OPERARIO LNC E1").
-- Cada etiqueta cuelga de UN equipo o de UNA persona. `grupo` es opcional y une piezas de un mismo conjunto (ej. "TR18+BA15").
create table etiquetas (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid references equipos(id) on delete cascade,
  persona_id uuid references personas(id) on delete cascade,
  texto text not null check (length(btrim(texto)) > 0),
  grupo text,
  creada_en timestamptz not null default now(),
  check ((equipo_id is null) <> (persona_id is null))
);
-- Segunda barrera: aunque politicas.sql no se aplique, la tabla no queda abierta.
alter table etiquetas enable row level security;
create index on etiquetas (equipo_id);
create index on etiquetas (persona_id);
create index on etiquetas (grupo) where grupo is not null;
