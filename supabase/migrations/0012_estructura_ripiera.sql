-- Estructura de la Ripiera (dueño, 15/12/2026: «Tecmaq ya no existe; es Ripiera»): Dibacco PA07 (DB900 + zaranda),
-- Dibacco PA04 (DB600 + zaranda + trituradora) y Lavado de arena (3 tornillos de 110, 110 y 180 m3 por turno).
-- «Ripiera» es solo el nombre del lugar (texto en el bot): no hace falta una tabla.

alter table plantas add column if not exists activa boolean not null default true;
-- Capacidad con su unidad, como la informa el dueño ("110 m3/turno").
alter table equipos add column if not exists capacidad text;

-- Tecmaq se borra si nada la usa; si algo la usa (jornadas, stock, equipos...), queda inactiva y no se pierde nada.
do $$
begin
  delete from plantas where nombre = 'Tecmaq';
exception when foreign_key_violation then
  update plantas set activa = false where nombre = 'Tecmaq';
end $$;

-- Equipos nuevos. Marca, modelo e interno real no se saben: «a confirmar». Repetir no pisa lo que se cargue a mano.
-- En una base nueva las plantas todavia no existen aca (las crea el seed): no se agrega nada, y los equipos se dan de alta con /editar.
insert into equipos(interno, tipo, marca, modelo, capacidad, planta_id)
  select x.interno, x.tipo, 'a confirmar', 'a confirmar', x.capacidad, p.id
  from (values ('TRIT-PA04', 'TRITURADORA', null, 'Dibacco PA04'),
               ('TORN-1', 'TORNILLO LAVADOR', '110 m3/turno', 'Lavado de arena'),
               ('TORN-2', 'TORNILLO LAVADOR', '110 m3/turno', 'Lavado de arena'),
               ('TORN-3', 'TORNILLO LAVADOR', '180 m3/turno', 'Lavado de arena')) as x(interno, tipo, capacidad, planta)
  join plantas p on p.nombre = x.planta
on conflict (interno) do nothing;
