# Trabajo 2b: /editar y administradores (diseno corto)

Parte del trabajo 2 (2a `/flota` ya hecho). Despues: 3 requerimiento de plantas de hormigon, 4 app Expo.

## Para que
Que el administrador cambie datos desde Telegram, sin tocar la base: tipos de service, choferes y personal, equipos (bateas, camiones, palas...) y etiquetas. Y que el administrador pueda designar a otros administradores.

## Decisiones del dueno (textual: "para mi, y quien figure como administrador en el grupo de Telegram, o alguien /asignar administrador y el DNI, o nombre")
- `/editar` es **solo para administradores**. Es administrador: (a) el dueno (el `TELEGRAM_ADMIN_CHAT_ID` que ya existe), (b) quien figure como administrador o creador del grupo de Telegram, (c) quien un administrador designe con `/asignar administrador <DNI o nombre>`.
- Se edita lo mismo "para cualquier apartado": servicios, choferes, bateas/equipos, etiquetas, etc.

## Objetivos
- `/editar` abre un menu: **Servicios · Choferes y personal · Equipos · Etiquetas**. En cada uno: ver la lista, **agregar**, **editar** un dato y **quitar**.
- **Cada cambio pide confirmacion** (resumen + SI / CORREGIR) antes de guardarse, como `/jornada`.
- `/asignar administrador <DNI o nombre>` y `/quitar administrador <DNI o nombre>` (solo administradores).
- Todo cambio queda registrado (quien, cuando, que) para poder revisarlo o deshacerlo a mano.

## No objetivos
- Edicion masiva, importar planillas, ni editar pesadas, produccion o paradas (son datos historicos).
- Cambiar quien es el administrador "de plata" del bot (el `TELEGRAM_ADMIN_CHAT_ID` sigue siendo el que aprueba altas).

## Mis calls (el dueno los puede corregir)
- **Quitar nunca borra**: si el dato tiene historial pasa a **inactivo** (equipo, servicio, persona) y deja de aparecer en listas y menus; se puede reactivar. Las etiquetas si se borran (no tienen historial).
- Migracion `0007`: `personas.dni` (texto, unico, opcional), `personas.es_admin` (booleano), `equipos.activo` y `personas.activa` (booleano, por defecto verdadero) y la tabla `cambios_admin(id, persona_id, tabla, registro, accion, antes jsonb, despues jsonb, creada_en)` para el registro de cambios.
- Administrador del grupo: el bot le pregunta a Telegram (`getChatMember`) cuando alguien escribe `/editar` o `/asignar` en el grupo; si Telegram no responde, **se niega** (nunca se habilita por error). En chat privado solo valen el dueno y los designados con `/asignar`.
- Equipos inactivos no aparecen en `/flota`; personas inactivas no pueden usar el bot (como una cuenta no habilitada).
- Datos editables: Servicios = nombre y tipo de equipo; Choferes y personal = nombre, DNI, telefono, cargo; Equipos = interno, tipo, marca, modelo, dominio, anio; Etiquetas = poner o sacar una etiqueta de texto a un equipo o persona.
- DNI y telefonos son datos personales: solo en la base privada y en el registro de cambios; nunca en el repo ni en los mensajes del bot (el bot muestra el nombre y los ultimos 3 digitos del DNI).
- La busqueda de una persona por DNI o nombre exige coincidencia exacta o unica; si hay dos, pide aclarar.

## Diseno
- Migracion `0007_admin_editar.sql` con lo de arriba (RLS en las tablas nuevas; `cambios_admin` solo lectura para el dueno via politicas, no para la app).
- `core/editar.ts`: menus, lectura de datos (DNI, telefono, anio) y textos (logica pura, con tests).
- `supabase/functions/telegram-bot/admin.ts` (quien es administrador, asignar y quitar) y `editar.ts` (conversacion y guardado), enganchados en `handler.ts` con cambios minimos (`/editar`, `/asignar`, `/quitar` y un modo de sesion `editar`). `Deps` suma `esAdminDelGrupo?(chatId, userId)`; `index.ts` lo implementa con `getChatMember`.
- Tests de punta a punta con el mismo estilo que `flujo-flota.test.ts`: un no administrador es rechazado en todos los comandos.

## Enfoques considerados
A) menu unico `/editar` con 4 secciones y confirmacion (**elegido**); B) un comando por dato (`/editar_servicio`...; mas comandos que recordar); C) pagina web de administracion (otro proyecto; no por ahora).
