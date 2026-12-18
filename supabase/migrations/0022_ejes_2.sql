-- Guias de camiones de 2 ejes: tope 15 tn (dueño, 18/12/2026). 5 ejes (2+3) = 42 tn y 6 ejes (3+3) = 45 tn ya estaban.
-- Faltan los topes de 3 y 4 ejes: no se inventan, el dueño tiene que decirlos.
insert into configuraciones_eje(ejes, distribucion, tope_tn) values (2, '2', 15) on conflict (ejes) do nothing;
