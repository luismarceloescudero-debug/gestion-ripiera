-- Tramos horarios por equipo o planta (dueño, 16/12/2026: horas reales sin desayuno ni almuerzo, para rendimiento,
-- services y vida util). Spec: docs/specs/horas-reales.md. Se puede repetir sin borrar nada.
do $$ begin
  create type estado_tramo as enum ('trabajando', 'descanso', 'rotura', 'mantenimiento', 'parado');
exception when duplicate_object then null;
end $$;

create table if not exists tramos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  equipo_id uuid references equipos(id) on delete cascade,
  planta_id uuid references plantas(id) on delete cascade,
  desde timestamptz not null,
  hasta timestamptz not null,
  estado estado_tramo not null,
  lugar text,
  nota text,
  creada_en timestamptz not null default now(),
  check (hasta > desde),
  -- Un tramo es de un equipo o de una planta, nunca de los dos ni de ninguno.
  check ((equipo_id is null) <> (planta_id is null))
);
create index if not exists tramos_equipo_fecha on tramos (equipo_id, fecha);
create index if not exists tramos_planta_fecha on tramos (planta_id, fecha);

-- Un tramo no se pisa con otro del mismo equipo o de la misma planta.
create or replace function tramos_no_se_pisan() returns trigger language plpgsql as $$
begin
  if exists (
    select 1 from tramos t
    where t.id <> new.id and t.desde < new.hasta and new.desde < t.hasta
      and (t.equipo_id = new.equipo_id or t.planta_id = new.planta_id)
  ) then
    raise exception 'El tramo % - % se pisa con otro del mismo equipo o planta', new.desde, new.hasta;
  end if;
  return new;
end $$;
drop trigger if exists tramos_no_se_pisan on tramos;
create trigger tramos_no_se_pisan before insert or update on tramos for each row execute function tramos_no_se_pisan();

alter table tramos enable row level security;
