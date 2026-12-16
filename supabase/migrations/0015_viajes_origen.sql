-- Viajes de volcador: el camion va en `interno` y `origen`/`destino` son lugares (dueño, 16/12/2026: «Pozo» es de donde
-- sale el crudo, no un destino; la Zaranda es la produccion del dia). Se puede repetir.
alter table movimientos add column if not exists interno text;
-- Viajes viejos: el origen era el camion. Pasa a `interno` y el origen queda «sin dato».
update movimientos set interno = origen, origen = 'sin dato'
  where unidad = 'viajes' and interno is null and origen ~ '^[A-Z]{1,4}-[0-9]{1,4}$';
-- «Pozo» cargado como destino (bot del 16/12): era el origen; el destino real no se sabe.
update movimientos set origen = 'pozo', destino = 'sin dato' where unidad = 'viajes' and destino = 'pozo';
