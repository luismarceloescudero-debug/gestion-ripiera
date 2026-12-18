-- Tope de 2 ejes = 15 tn (dueño, 18/12/2026): solo para el volcador suelto VL-11 (sin batea).
-- Los ejes de cada guia salen del vehiculo de la flota (tools/minero.ts, conEjesDelVehiculo), no de lo que dice la guia:
-- un tractor nunca cae en 2 aunque la guia diga «2». Se puede correr dos veces.
insert into configuraciones_eje(ejes, distribucion, tope_tn) values (2, '2', 15) on conflict (ejes) do nothing;
