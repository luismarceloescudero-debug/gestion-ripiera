-- Guias de transporte minero leidas de la API de transporteminero.mendoza.gov.ar (solo lectura, tools/cargar-guias-minero.ts).
-- Se amplia `guias` (patente = tractor, tn = neto en toneladas, numero = numero de guia). No se guarda DNI ni nombre del chofer.
alter table guias
  add column if not exists guia_id text,
  add column if not exists batea text,
  add column if not exists mineral text,
  add column if not exists origen text,
  add column if not exists destino text,
  add column if not exists depto text,
  add column if not exists provincia_destino text,
  add column if not exists hora text,
  add column if not exists bruto_tn numeric,
  add column if not exists tara_tn numeric,
  add column if not exists actualizada_en timestamptz not null default now();
-- Una guia es una fila: volver a cargar la misma actualiza, no duplica.
create unique index if not exists guias_guia_id_key on guias (guia_id);
create index if not exists guias_fecha_patente_idx on guias (fecha, patente);
