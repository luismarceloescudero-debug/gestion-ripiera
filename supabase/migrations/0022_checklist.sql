-- Check list de equipos al inicio del turno (plan docs/planes/2026-12-18-checklist-equipos.md, tarea T1).
-- Tablas con prefijo checklist_. La app solo lee; escribe unicamente la funcion `checklist` con la clave de servicio.
-- Se puede correr dos veces sin romper ni duplicar nada.

-- Plantilla editable: un punto por tipo. Quitar = activo=false, nunca borrar.
-- `tipo` usa los codigos de grupoDe (core/grupos.ts) y tres propios de plantas fijas: zaranda, trituradora, planta.
create table if not exists checklist_puntos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null,
  punto text not null check (length(btrim(punto)) > 0),
  orden int not null default 0,
  activo boolean not null default true,
  unique (tipo, punto)
);

-- Un check list hecho. El id lo genera el celular: mandarlo dos veces no duplica.
create table if not exists checklist_hechos (
  id uuid primary key,
  equipo_id uuid not null references equipos(id),
  persona_id uuid not null references personas(id),
  fecha date not null,
  turno text not null default 'dia',
  hora timestamptz not null,
  horometro numeric check (horometro >= 0),
  km numeric check (km >= 0),
  origen text not null check (origen in ('web','bot')),
  tarde boolean not null default false,
  creada_en timestamptz not null default clock_timestamp()
);
create index if not exists checklist_hechos_fecha on checklist_hechos (fecha, equipo_id);

-- Guarda el TEXTO del punto tal como se respondio (la plantilla puede cambiar despues).
create table if not exists checklist_respuestas (
  id uuid primary key default gen_random_uuid(),
  hecho_id uuid not null references checklist_hechos(id) on delete cascade,
  punto text not null,
  estado text not null check (estado in ('bien','falla','no_aplica')),
  grave boolean not null default false,
  nota text,
  foto text,
  unique (hecho_id, punto),
  check (estado <> 'falla' or nullif(btrim(coalesce(nota, '')), '') is not null or nullif(btrim(coalesce(foto, '')), '') is not null),
  check (not grave or estado = 'falla')
);

-- Enlace personal: un codigo por persona (como invitaciones). Secreto: la app no lo lee.
create table if not exists checklist_enlaces (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null references personas(id) on delete cascade,
  codigo text not null unique check (length(codigo) >= 10),
  activo boolean not null default true,
  creada_en timestamptz not null default clock_timestamp()
);
create index if not exists checklist_enlaces_persona on checklist_enlaces (persona_id);

create or replace view checklist_del_dia as
select h.id as hecho_id, e.id as equipo_id, e.interno, h.fecha, h.turno, h.hora, p.nombre as quien, h.tarde,
       count(r.id) filter (where r.estado = 'falla') as fallas,
       count(r.id) filter (where r.grave) as graves
from checklist_hechos h
join equipos e on e.id = h.equipo_id
join personas p on p.id = h.persona_id
left join checklist_respuestas r on r.hecho_id = h.id
group by h.id, e.id, e.interno, h.fecha, h.turno, h.hora, p.nombre, h.tarde;

-- Carga inicial de puntos (tabla «Puntos por tipo» del plan).
do $$
declare
  grupo record;
  p text;
  i int;
begin
  for grupo in
    select * from (values
      ('TR,VL,MX,AG,CM,CH', array['Aceite motor','Agua/refrigerante','Luces y balizas','Frenos','Neumáticos','Pérdidas (aceite, gasoil, aire)','Espejos y vidrios','Matafuego','Cinturón','Alarma de retroceso']),
      ('BA,ST,TO', array['Neumáticos','Frenos','Luces','Enganche y perno','Compuerta/traba','Pérdidas hidráulicas']),
      ('CF,EX,TP', array['Aceite motor','Agua/refrigerante','Hidráulico (nivel y mangueras)','Engrase de pernos','Balde/uñas/cuchilla','Neumáticos u orugas','Luces y alarma de retroceso','Matafuego','Cinturón']),
      ('GE', array['Aceite','Agua','Gasoil','Pérdidas','Tablero y protecciones']),
      ('zaranda', array['Mallas (roturas)','Resortes/amortiguadores','Correas','Engrase','Guardas de seguridad','Pérdidas']),
      ('trituradora', array['Mandíbulas/conos (desgaste)','Correas','Engrase','Guardas','Parada de emergencia']),
      ('planta', array['Cintas (rodillos, empalmes)','Tornillos','Bombas y agua','Guardas','Parada de emergencia','Tablero eléctrico'])
    ) as v(tipos, puntos)
  loop
    foreach p in array string_to_array(grupo.tipos, ',') loop
      for i in 1 .. array_length(grupo.puntos, 1) loop
        insert into checklist_puntos(tipo, punto, orden) values (p, grupo.puntos[i], i) on conflict (tipo, punto) do nothing;
      end loop;
    end loop;
  end loop;
end $$;

alter table checklist_puntos enable row level security;
alter table checklist_hechos enable row level security;
alter table checklist_respuestas enable row level security;
alter table checklist_enlaces enable row level security;
