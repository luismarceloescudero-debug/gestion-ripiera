-- Requerimiento de las plantas de hormigon (trabajo 3): lo que informan al final del dia para el dia siguiente, y la receta para pasarlo a viajes.
-- Un viaje = una batea de 20 m3.

-- Cuantos m3 de cada material lleva 1 m3 de hormigon. NACE VACIA: no se inventa; se carga con /editar -> Recetas de hormigon.
create table recetas_hormigon (
  id uuid primary key default gen_random_uuid(),
  material text not null check (length(btrim(material)) > 0),
  m3_por_m3 numeric not null check (m3_por_m3 > 0 and m3_por_m3 <= 5),
  activo boolean not null default true
);
create unique index recetas_hormigon_material on recetas_hormigon (lower(btrim(material)));
alter table recetas_hormigon enable row level security;

-- Lo que informa una planta de hormigon: m3 de hormigon a producir, o viajes de un material (requerido o ya en la planta).
create table requerimientos (
  id uuid primary key default gen_random_uuid(),
  fecha_objetivo date not null,
  planta_hormigon text not null check (length(btrim(planta_hormigon)) > 0),
  concepto text not null default 'requerido' check (concepto in ('requerido','en_planta')),
  material text,
  viajes numeric check (viajes is null or viajes >= 0),
  m3_hormigon numeric check (m3_hormigon is null or m3_hormigon >= 0),
  texto_original text,
  persona_id uuid references personas(id) on delete set null,
  creada_en timestamptz not null default clock_timestamp(),
  check (m3_hormigon is not null or (material is not null and length(btrim(material)) > 0 and viajes is not null)),
  check (concepto = 'requerido' or (material is not null and viajes is not null))
);
alter table requerimientos enable row level security;
create index on requerimientos (fecha_objetivo);
