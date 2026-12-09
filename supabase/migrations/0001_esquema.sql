-- Esquema base de la ripiera (Task 1). Postgres puro: las politicas RLS de Supabase van en supabase/politicas.sql.
create type motivo_parada as enum ('clima','rotura','mantenimiento','cambio_mallas','falta_personal','otro');
create type tipo_novedad as enum ('rotura','fuera_de_servicio','service','engrase','mantenimiento');
create type estado_equipo as enum ('fuera_de_servicio','en_reparacion','operativo');

create table plantas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique
);

create table equipos (
  id uuid primary key default gen_random_uuid(),
  interno text not null unique,
  tipo text not null,
  marca text, modelo text, dominio text, anio int,
  ubicacion text check (ubicacion in ('San Juan','Mendoza')),
  planta_id uuid references plantas(id)
);

create table materiales (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  unidad_base text not null default 'tn'
);

create table personas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  rol text,
  telefono text,
  telegram_id bigint unique
);

create table jornadas (
  id uuid primary key default gen_random_uuid(),
  planta_id uuid not null references plantas(id),
  fecha date not null,
  turno text not null default 'dia',
  informo_persona_id uuid references personas(id),
  unique (planta_id, fecha, turno)
);

create table produccion (
  id uuid primary key default gen_random_uuid(),
  jornada_id uuid not null references jornadas(id) on delete cascade,
  material_id uuid not null references materiales(id),
  cantidad numeric not null check (cantidad >= 0),
  unidad text not null check (unidad in ('bateas','paladas','m3','tn')),
  tn numeric
);
create index on produccion (jornada_id);

create table despachos (
  id uuid primary key default gen_random_uuid(),
  jornada_id uuid not null references jornadas(id) on delete cascade,
  material_id uuid not null references materiales(id),
  bateas numeric, viajes int, chofer text, destino text
);
create index on despachos (jornada_id);

create table paradas (
  id uuid primary key default gen_random_uuid(),
  jornada_id uuid not null references jornadas(id) on delete cascade,
  desde timestamptz not null,
  hasta timestamptz not null,
  motivo motivo_parada not null,
  equipo_id uuid references equipos(id),
  nota text,
  check (hasta > desde)
);
create index on paradas (jornada_id);

create table novedades_equipo (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id),
  tipo tipo_novedad not null,
  estado estado_equipo not null,
  abierta_en timestamptz not null default now(),
  cerrada_en timestamptz,
  nota text
);
create index on novedades_equipo (equipo_id);
create index novedades_abiertas on novedades_equipo (abierta_en) where cerrada_en is null;

create table stock_diario (
  id uuid primary key default gen_random_uuid(),
  planta_id uuid not null references plantas(id),
  fecha date not null,
  material_id uuid not null references materiales(id),
  m3 numeric, tn numeric,
  unique (planta_id, fecha, material_id)
);

create table consumos (
  id uuid primary key default gen_random_uuid(),
  jornada_id uuid not null references jornadas(id) on delete cascade,
  equipo_id uuid references equipos(id),
  tipo text not null,
  cantidad numeric not null,
  unidad text not null default 'litros',
  nota text
);
create index on consumos (jornada_id);

create table gastos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  concepto text not null,
  monto numeric not null,
  nota text
);

create table movimientos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  origen text not null,
  destino text not null,
  material_id uuid references materiales(id),
  cantidad numeric, unidad text, nota text
);

create table previsto (
  id uuid primary key default gen_random_uuid(),
  planta_id uuid not null references plantas(id),
  material_id uuid not null references materiales(id),
  tn_dia numeric not null,
  unique (planta_id, material_id)
);

create table configuraciones_eje (
  ejes int primary key,
  distribucion text not null,
  tope_tn numeric not null
);

create table guias (
  id uuid primary key default gen_random_uuid(),
  patente text not null,
  ejes int not null references configuraciones_eje(ejes),
  tn numeric not null,
  fecha date not null,
  numero text
);

create table pesadas (
  id uuid primary key default gen_random_uuid(),
  numero int not null unique,
  movimiento text not null check (movimiento in ('IN','OUT')),
  producto text not null,
  patente text not null,
  chofer text not null,
  apertura timestamptz not null,
  cierre timestamptz not null,
  bruto_kg int not null,
  tara_kg int not null,
  neto_kg int not null,
  check (neto_kg > 0 and bruto_kg > tara_kg)
);
create index on pesadas (apertura);

create table mensajes_originales (
  id uuid primary key default gen_random_uuid(),
  telegram_update_id bigint unique,
  persona_id uuid references personas(id),
  texto text not null,
  interpretado jsonb,
  confianza numeric,
  estado text not null default 'pendiente' check (estado in ('pendiente','confirmado','a_revisar','descartado','importado')),
  recibido_en timestamptz not null default now()
);
create index mensajes_a_revisar on mensajes_originales (recibido_en) where estado = 'a_revisar';
