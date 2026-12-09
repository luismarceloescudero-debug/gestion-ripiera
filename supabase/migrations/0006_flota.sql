-- /flota: tipos de service (editables) y registros por equipo (combustible, aceite, service, lecturas de km/horas, roturas).

-- Que servicios tiene cada tipo de equipo (nombre exacto de equipos.tipo). Es una tabla para poder editarla despues desde el bot.
create table tipos_service (
  id uuid primary key default gen_random_uuid(),
  tipo_equipo text not null,
  nombre text not null check (length(btrim(nombre)) > 0),
  activo boolean not null default true,
  unique (tipo_equipo, nombre)
);
alter table tipos_service enable row level security;

insert into tipos_service (tipo_equipo, nombre)
select t.tipo, s.nombre
from (values
  ('CAMIÓN','camion'), ('CAMION HIDROGRUA','camion'), ('CAMIÓN MIXER','camion'), ('CAMIÓN REGADOR','camion'),
  ('CAMIÓN VOLCADOR','camion'), ('CAMIONETA','camion'),
  ('PALA CARGADORA FRONTAL SOBRE RUEDAS','pala'), ('EXCAVADORA SOBRE ORUGAS','pala'), ('TOPADOR','pala'),
  ('BATEA','batea'),
  ('GRUPO ELECTRÓGENO','grupo')
) as t(tipo, familia)
join (values
  ('camion','Cambio de aceite'), ('camion','Filtros'), ('camion','Frenos'), ('camion','Neumáticos'), ('camion','Engrase'),
  ('pala','Cambio de aceite'), ('pala','Filtros'), ('pala','Engrase'), ('pala','Hidráulico'),
  ('batea','Engrase'), ('batea','Frenos'), ('batea','Neumáticos'),
  ('grupo','Cambio de aceite'), ('grupo','Filtros')
) as s(familia, nombre) on s.familia = t.familia;

-- Cada carga hecha sobre un equipo, con la fecha del dia (hora de Mendoza) y quien la informo.
create table registros_equipo (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos(id) on delete cascade,
  fecha date not null,
  tipo text not null check (tipo in ('combustible','aceite','service','lectura','rotura')),
  cantidad numeric check (cantidad is null or cantidad > 0),
  unidad text,
  servicio text,
  km numeric check (km is null or km >= 0),
  horas numeric check (horas is null or horas >= 0),
  nota text,
  persona_id uuid references personas(id),
  creada_en timestamptz not null default clock_timestamp(),
  check (tipo not in ('combustible','aceite') or cantidad is not null),
  check (tipo <> 'service' or servicio is not null),
  check (tipo <> 'lectura' or km is not null or horas is not null)
);
alter table registros_equipo enable row level security;
create index on registros_equipo (equipo_id, fecha);
create index on registros_equipo (fecha);
