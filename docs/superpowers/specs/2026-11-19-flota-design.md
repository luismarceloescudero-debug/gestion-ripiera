# Trabajo 2a: /flota por eventos (diseno corto)

Segundo de cuatro trabajos (1 base+chat+etiquetas, **2 /flota** [2a] y **/editar** [2b], 3 requerimiento de plantas de hormigon, 4 app Expo).

## Para que
Que un chofer o jefe de turno cargue, equipo por equipo y en cualquier momento del dia, combustible, aceite, service, km, horas de motor y roturas; y que al cierre se vea que equipos tuvieron carga hoy y cuales faltan. Sirve para planificar el dia siguiente.

## Objetivos
- Comando `/flota` en el bot: lista de equipos, pantalla por equipo con opciones y boton "Volver a flota" para cargar varios seguidos.
- Se puede usar durante la jornada (eventos sueltos) y al final junto con produccion y checklist.
- "Tildado" **por dia**: un equipo aparece con tilde (hoy) si tiene algun registro de la fecha de hoy (hora de Mendoza). El tilde sale de los registros, no se carga aparte.
- Tipos de service **en una tabla editable** (para que `/editar` los cambie despues).

## No objetivos
- `/editar` y `/asignar administrador` (trabajo 2b). Requerimientos de plantas (3). Mantenimiento programado con avisos por km/horas (etapa posterior).
- Cambiar `core/checklist.ts` ni la logica de `/jornada`.

## Decisiones del dueno
- Combustible, aceite, service (con tipo si hay mas de uno), km, horas de funcionamiento total, rotura; boton "Volver a flota".
- Tipos de service aprobados: camiones y volcadores: cambio de aceite, filtros, frenos, neumaticos, engrase; palas cargadoras y excavadoras: cambio de aceite, filtros, engrase, hidraulico; bateas: engrase, frenos, neumaticos; grupos electrogenos: cambio de aceite, filtros.
- Eventos en cualquier momento del dia + cierre con produccion/checklist.

## Mis calls (el dueno los puede corregir)
- Los 11 tipos de `equipos.tipo` se cubren asi: CAMION, CAMION HIDROGRUA, CAMION MIXER, CAMION REGADOR, CAMIONETA y CAMION VOLCADOR usan la lista de camiones; PALA CARGADORA..., EXCAVADORA... y TOPADOR la de palas; BATEA la de bateas; GRUPO ELECTROGENO la suya.
- `/flota` **complementa** a `/jornada`: el combustible por equipo queda en `registros_equipo`; el combustible de planta de `/jornada` no cambia ni se duplica.
- Rotura reusa `novedades_equipo` (tipo `rotura`, estado fuera de servicio / en reparacion + nota).
- Lista de equipos: primero por tipo (11 botones, con "hoy X de N"), despues los equipos del tipo de a 8 por pagina con tilde. Los botones llevan el texto como dato (igual que hoy en el bot), maximo 64 bytes.
- Km y horas: se muestra la ultima lectura y se avisa (sin bloquear) si el numero nuevo es menor.
- Quien puede usarlo: cualquier persona habilitada (como `/jornada`).
- App Expo: pantalla de solo lectura "Flota" con ultima carga, ultimo km/horas y service reciente por equipo (al final, si alcanza la memoria para correrla).

## Diseno
- Migracion `0006_flota.sql`: `tipos_service(id, tipo_equipo, nombre, activo, unique(tipo_equipo,nombre))` con la lista aprobada; `registros_equipo(id, equipo_id, fecha date, tipo in ('combustible','aceite','service','lectura'), cantidad numeric, unidad text, servicio text, km numeric, horas numeric, nota, persona_id, creada_en)`; politicas de lectura para la app; RLS en la propia migracion.
- `core/flota.ts`: logica pura (sin base): agrupar por tipo, paginar, menus, pasos de cada carga y validaciones. `supabase/functions/telegram-bot/flota.ts`: consultas y guardado. Enganche en `handler.ts` con cambios minimos (comando `/flota` y un modo de sesion `flota` en `sesiones_bot`).
- Tests: logica pura con vitest; guardado con PGlite; el bot de punta a punta con el handler. De a un archivo (memoria).

## Enfoques considerados
A) `/flota` primero con tipos de service en tabla y `/editar` despues (**elegido**); B) todo junto (demasiado grande); C) tipos escritos en el codigo (no se pueden editar).
