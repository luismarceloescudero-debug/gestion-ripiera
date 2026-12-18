# Check list de equipos: app complementaria (plan 18/12/2026)

Estado: **aprobado por el dueño el 18/12 con los cambios de abajo.** Nada en la base real todavía (las migraciones esperan su OK textual).

## Decisiones del dueño (18/12) — mandan sobre el resto del plan
1. **Falla grave:** el equipo queda «fuera de servicio» **y** se avisa.
2. **Aviso a un grupo**, no a personas sueltas: un grupo de Telegram (el id del grupo va en un secreto, no en git).
3. **Señal:** poca, pero hay internet. Hoy los choferes mandan sus mensajes por un **grupo de WhatsApp**; se pensaba mudarlo a Telegram, pero el dueño quiere evaluar un repo nuevo que usa WhatsApp **sin la API oficial**. Por eso:
   - El check list **no depende de Telegram**: es una página web propia que se abre con un **enlace personal** (un código por persona, como las invitaciones del bot) que se puede mandar por WhatsApp o por Telegram. Abrirla como Mini App de Telegram queda como extra.
   - Los avisos salen por un **«avisador»** con una sola función (`avisar(texto, foto?)`): hoy manda al grupo de Telegram; si la evaluación de WhatsApp da bien, se cambia solo esa pieza.
   - La evaluación del repo de WhatsApp es una tarea aparte (T0), **solo lectura: no se instala nada** sin la ficha `decision-del-dueno` y su OK.
4. **Edición total desde la app:** los puntos del check list, los productos y los equipos se agregan, quitan (dar de baja, nunca borrar), renombran y ordenan **desde la app**, no solo desde el bot. Tarea nueva T7.

**Cambios que esto trae al resto del plan:** donde dice «firma de Telegram» se lee «enlace personal (código por persona)»; donde dice «el bot avisa al encargado y al dueño» se lee «el avisador manda al grupo». T6 (bot) queda chica: mandar el enlace personal y el recordatorio.

## Lo que hay hoy (punto de partida)
- `registros_equipo` (migración 0006): combustible, aceite, service, lectura (km/horas) y rotura. Lo carga el bot (`/flota`).
- `novedades_equipo` (0001): rotura / fuera de servicio con estado y fecha de apertura y cierre.
- En la pantalla **Equipos** ya hay un «Checklist 0/6» (aceite, agua, luces, frenos, neumáticos, fugas) que se guarda **solo en el aparato** (`core/grupos.ts`, `ITEMS_CHECKLIST`, `AsyncStorage`). No llega a la base: nadie más lo ve. Este plan lo reemplaza.
- En el mapa de zoom de Hoy (`VistaMantenimiento`, `app/src/components/detalle-contenido.tsx`) dice «El check list todavía no se carga».
- Los choferes ya usan el bot de Telegram (`personas.telegram_id`, `habilitada`, invitaciones). No tienen usuario de la app.

## (a) Qué es el check list de un equipo
**Quién:** el chofer u operador que va a usar el equipo. En las plantas fijas (zaranda, trituradora, tornillos de lavado) lo llena el encargado de planta.
**Cuándo:** al empezar el turno, antes de arrancar. Uno por equipo, por día y por turno. Si se equivocó, lo puede rehacer en el mismo turno (vale el último).
**Qué se carga:**
1. Equipo (la lista ofrece primero el que usó ayer esa persona).
2. Horómetro o km (un número; opcional pero sugerido). Va a `registros_equipo` como `lectura`: alimenta las horas reales.
3. Los puntos de su tipo, cada uno **Bien / Falla / No aplica**. Arranca todo en «Bien»: si está todo bien, es un toque.

**Puntos por tipo** (quedan en una tabla editable, como `tipos_service`; esta es la carga inicial):

| Tipo (grupo de `grupoDe`) | Puntos |
|---|---|
| Camión: TR, VL, MX, AG, CM, CH | Aceite motor · Agua/refrigerante · Luces y balizas · Frenos · Neumáticos · Pérdidas (aceite, gasoil, aire) · Espejos y vidrios · Matafuego · Cinturón · Alarma de retroceso |
| Batea y acoplados: BA, ST, TO | Neumáticos · Frenos · Luces · Enganche y perno · Compuerta/traba · Pérdidas hidráulicas |
| Pala y excavadora: CF, EX, TP | Aceite motor · Agua/refrigerante · Hidráulico (nivel y mangueras) · Engrase de pernos · Balde/uñas/cuchilla · Neumáticos u orugas · Luces y alarma de retroceso · Matafuego · Cinturón |
| Grupo electrógeno: GE | Aceite · Agua · Gasoil · Pérdidas · Tablero y protecciones |
| Zaranda | Mallas (roturas) · Resortes/amortiguadores · Correas · Engrase · Guardas de seguridad · Pérdidas |
| Trituradora | Mandíbulas/conos (desgaste) · Correas · Engrase · Guardas · Parada de emergencia |
| Planta / tornillos de lavado | Cintas (rodillos, empalmes) · Tornillos · Bombas y agua · Guardas · Parada de emergencia · Tablero eléctrico |

**Qué pasa con una Falla:** la app pregunta una sola cosa: **«¿Se puede trabajar igual?»**
- **Sí, con cuidado** → queda como **aviso** (sale en «Hay que atender» de Hoy y en el mantenimiento del equipo). No frena nada.
- **No** → **falla grave**: se abre una `novedades_equipo` de tipo `rotura`, estado `fuera_de_servicio`, y el bot **avisa** al encargado y al dueño por Telegram con el equipo, el punto, la nota y la foto. No se inventa una parada con hora de fin: la parada/rotura la cierra el encargado como hoy (`/flota`, `/jornada`).
- Una falla pide **una nota corta o una foto** (al menos una de las dos).

## (b) Arquitectura modular
**Recomendación: módulo dentro de este mismo repo (no repo aparte), en su propia carpeta `checklist/`, con sus propias tablas en la misma base de Supabase y una sola puerta de entrada (una función).**
Por qué en una línea: comparte la base, los tipos de `core/`, los tests y la CI sin copiar nada, y sigue siendo separable porque solo se toca por su contrato.

**Las piezas:**
1. **Tablas propias** (migración `0022_checklist.sql`), con prefijo `checklist_` en el esquema `public` (otro esquema obligaría a configurar Supabase aparte; el prefijo alcanza):
   - `checklist_puntos` (tipo, punto, orden, activo): la plantilla editable.
   - `checklist_hechos` (id que genera el celular, equipo_id, persona_id, fecha, turno, hora, horometro, km, origen `miniapp`/`bot`).
   - `checklist_respuestas` (hecho_id, punto, estado `bien`/`falla`/`no_aplica`, grave, nota, foto).
   - RLS: la app (usuarios con login) **solo lee**. Nadie escribe directo: escribe solo la función.
2. **Una función de Supabase `checklist`** (Edge Function, la única puerta de escritura): verifica que quien manda es una persona habilitada del bot (con la firma que Telegram pone en la Mini App), guarda todo junto, y si hay falla grave abre la novedad y manda el aviso. Si el mismo check list llega dos veces (por reintentos sin señal), no se duplica: usa el id que generó el celular.
3. **La app del chofer: una Telegram Mini App** (una página web chiquita que se abre desde un botón del bot, dentro de Telegram). Vive en `checklist/` y se publica en GitHub Pages junto a la app (`/checklist/`).
   Por qué Mini App y no una app para instalar: el chofer ya tiene Telegram y ya está dado de alta en el bot; no hay que instalar nada, ni usuario, ni contraseña. Telegram ya nos dice quién es.
4. **gestion-ripiera solo lee** las tablas `checklist_*` y una vista `checklist_del_dia` (equipo, hora, quién, cantidad de fallas, graves). Es el contrato: si mañana el check list se va a otro repo, la app no cambia.

**Cómo alimenta lo que ya existe:**
- **Jornada:** la hora del check list es la **hora de arranque** del equipo cuando no hay tramo cargado (se muestra como «check list 06:12», nunca reemplaza un tramo real).
- **Horas reales:** el horómetro va a `registros_equipo` como `lectura`.
- **Paradas y roturas:** falla grave → `novedades_equipo` abierta (el equipo sale «fuera de servicio» en Equipos). El cierre sigue siendo manual.
- **Mapa de zoom de Hoy:** el nodo 🔧 **mantenimiento** del equipo muestra «Check list 06:12 · Juan · 14 bien, 1 falla (frenos, con foto)»; el **equipo** suma un satélite ✅ (todo bien) o ⚠️ (con fallas); «Hay que atender» lista las fallas del día; la pantalla **Equipos** cambia el checklist del aparato por el de la base («Check list de hoy: 06:12 ✓» o «sin check list»).

## (c) Cómo se carga en el celular
- **Formulario muy corto:** 1) elegir equipo, 2) número del horómetro, 3) «Todo bien» → Enviar. Con todo bien son 3 toques. Solo si algo falla se abre ese punto (Falla → ¿se puede trabajar? → nota o foto).
- **Sin señal:** el formulario se guarda en el celular apenas se toca; «Enviar» queda en cola y reintenta solo cuando vuelve la señal (cartel «Guardado, se manda cuando haya señal»). La Mini App necesita señal para **abrirse** la primera vez del día: si en el frente no hay, hay plan B: el bot acepta `/checklist CF-27 todo bien 4512` por texto (Telegram guarda el mensaje y lo manda solo cuando hay señal).
- **Fotos:** opcionales, solo en una falla. Se achican en el celular (~200 KB) y se suben a un depósito privado de Supabase (`checklist-fotos`). Con el plan gratis (1 GB) alcanzan para unas 5.000 fotos; se borran a los 90 días.
- Letras grandes, botones grandes (para usar con guantes y al sol), sin animaciones.

## (d) Spec: criterios medibles, invariantes y casos borde
**Criterios medibles**
1. Un check list con todo bien se carga en **3 toques y menos de 30 segundos** desde que se abre.
2. Lo cargado aparece en la app (Hoy y Equipos) en **menos de 1 minuto** con señal.
3. Una falla grave manda el aviso de Telegram en **menos de 1 minuto** y deja el equipo «fuera de servicio» en Equipos.
4. Sin señal: lo cargado **no se pierde** al cerrar Telegram y se manda solo al volver la señal (test con la cola simulada).
5. La Mini App pesa menos de 150 KB (que abra rápido con poca señal).

**Invariantes (cada uno es un test)**
1. Cada punto de la plantilla del tipo tiene exactamente una respuesta: ni vacíos ni repetidos.
2. Una falla tiene nota o foto; una falla grave abre **exactamente una** novedad (mandarlo dos veces no abre dos).
3. El mismo check list mandado N veces queda guardado **una vez** (id del celular).
4. Solo personas `habilitada` y `activa` pueden mandar; una firma de Telegram falsa o vencida se rechaza.
5. Sin check list → la app dice «sin check list», **nunca** «todo bien». Nada inventado.
6. La app no puede escribir en las tablas `checklist_*` (RLS).
7. Un equipo de baja o fuera de servicio no se ofrece en la lista (se muestra aparte: «avisá al encargado»).
8. El horómetro no puede ser menor que la última lectura del equipo (se pide confirmar si lo es).

**Casos borde**
- Dos choferes en el mismo equipo y turno: valen los dos, se muestra el último y el detalle tiene ambos.
- Check list cargado tarde (después de las 12 h del turno): se guarda con su hora real y se marca «cargado tarde».
- Equipo nuevo que no está en la lista: botón «no está mi equipo» → aviso al encargado (no se crea el equipo desde la Mini App).
- Conjunto tractor + batea: se hacen los dos check list seguidos en la misma pantalla (el tractor y su acoplado).
- Plantilla cambiada a mitad de día: el check list guarda el texto del punto tal como se respondió.
- Persona sin Telegram vinculado: la Mini App dice «pedile al encargado la invitación del bot».

## (e) Tareas (independientes, en orden) y modelo sugerido
Cada una en su propia sesión y worktree, con commits chicos, tests en rojo antes del código, PR con todos los checks en verde.

| # | Tarea | Carpeta | Modelo | Depende de |
|---|---|---|---|---|
| T1 | Migración `0022_checklist.sql` (3 tablas, vista `checklist_del_dia`, RLS solo lectura, carga inicial de puntos) + tests de base. **No se aplica** en producción sin OK textual. | `supabase/`, `tests/db/` | Sonnet | — |
| T2 | Lógica pura `core/checklist-equipo.ts`: plantilla por tipo, validar respuestas, consecuencias de una falla, cola sin señal, plan B por texto. Tests de los invariantes 1, 2, 3, 5, 7, 8. | `core/` | Sonnet | — |
| T3 | Función `checklist` (firma de Telegram, guardar idempotente, novedad, aviso, foto). Tests invariantes 2, 3, 4, 6. | `supabase/functions/checklist/` | Sonnet | T1, T2 |
| T4 | Mini App del chofer (página chica, cola sin señal, fotos achicadas). **Visible:** capturas celular y compu y visto bueno del dueño antes del merge. | `checklist/` | Sonnet | T2 |
| T5 | gestion-ripiera lee el check list: mantenimiento y satélite en el mapa, «Hay que atender», Equipos sin `AsyncStorage`. **Visible:** capturas y visto bueno. | `app/`, `core/mapa.ts` | Sonnet | T1 |
| T6 | Bot: botón «Check list» que abre la Mini App, recordatorio al inicio del turno y plan B `/checklist` por texto. | `supabase/functions/telegram-bot/` | Sonnet | T3 |

| T0 | Evaluar el repo de WhatsApp sin API oficial (y alternativas): riesgo de bloqueo del número, términos de WhatsApp, licencia, actividad, qué haría falta correr. Solo lectura, sin instalar. Informe en `docs/planes/2026-12-18-whatsapp-sin-api.md`. | `docs/` | Sonnet | — |
| T7 | Edición total desde la app: puntos del check list, productos y equipos (agregar, dar de baja, renombrar, ordenar). Una sola puerta de escritura (función que verifica login + `es_admin` y anota en `cambios_admin`). Spec propia antes del código. **Visible.** | `app/`, `supabase/functions/` | Sonnet | T1 |

**Orden:** T0, T1 y T2 a la vez → T3, T4, T5 y T7 → T6 → con el OK del dueño: aplicar `0022`, desplegar función y bot, y una prueba real con un chofer.

## Preguntas al dueño (con la opción que recomiendo)
1. **Falla grave:** ¿deja el equipo «fuera de servicio» solo, o solo avisa y el encargado decide? *Recomiendo: lo deja fuera de servicio y avisa* (es más seguro; el encargado lo vuelve a habilitar con un toque).
2. **A quién avisar:** ¿al encargado de la planta y a vos? *Recomiendo: a los dos.*
3. **Señal en los frentes:** ¿hay señal donde arrancan los equipos? Si no, el plan B por texto pasa a ser lo principal.
4. **Los puntos de la tabla de arriba:** ¿sumás o sacás alguno? (Se pueden cambiar después sin programar.)
