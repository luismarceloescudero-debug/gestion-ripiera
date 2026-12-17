# Mapa del proyecto

Dónde vive cada pieza y qué hace.

| Carpeta / archivo | Qué es |
|---|---|
| `docs/diseno-ripiera.md` | Diseño aprobado (qué se construye y por qué) |
| `docs/plan-ripiera.md` | Plan de construcción, etapas 0 a 2 |
| `docs/despliegue.md` | Cómo poner todo en marcha y qué falta probar |
| `supabase/migrations/` | Esquema de la base: tablas (`0001`), sesiones del bot (`0002`), resumen diario (`0003`), habilitación de personas (`0004`), etiquetas de texto libre (`0005`), flota: tipos de service y registros por equipo (`0006`), administradores, `activo` y registro de cambios (`0007`), requerimientos de plantas de hormigón y recetas (`0008`), invitaciones (`0009`) |
| `supabase/seed.sql` | Plantas, materiales y topes de guía (6 ejes = 45 tn, 5 ejes = 42 tn) |
| `supabase/politicas.sql` | Quién puede leer qué (solo usuarios con sesión; nadie escribe desde la app). Se reaplica en cada `npm run configurar base`, así las tablas nuevas quedan protegidas |
| `supabase/functions/telegram-bot/handler.ts` | Repartidor del bot: vincula personas, pasa cada comando por el portero y cada respuesta a su conversación |
| `supabase/functions/telegram-bot/sesiones.ts` | Libreta de la conversación: único lugar que lee o escribe `sesiones_bot` (vence a las 6 h, doble toque, toma atómica) |
| `supabase/functions/telegram-bot/portero.ts` | Portero: tabla de permisos por comando (`quien` obligatorio, `soloPrivado`) y por conversación |
| `supabase/functions/telegram-bot/jornada-pasos.ts` | Parte del día: checklist de `/jornada` y texto libre, hasta confirmar y guardar (misma forma que `flota-pasos.ts`) |
| `supabase/functions/telegram-bot/guardar.ts` | Guarda los eventos confirmados en las tablas y anota cada carga para `/deshacer` (`cargas_bot`, migración `0017`) |
| `supabase/functions/telegram-bot/index.ts` | Entrada de la Edge Function (Deno). **Sin probar todavía** |
| `core/tn.ts` | Toneladas, topes por ejes y estado de la carga |
| `core/horas.ts` | Duración de una parada (cruza la medianoche) |
| `core/interprete.ts` | Interpreta texto libre con Claude (`claude-haiku-5-5`) |
| `core/flota.ts` | Menús, páginas y lectura de números de `/flota` (lógica pura, con tests) |
| `supabase/functions/telegram-bot/flota.ts`, `flota-pasos.ts` | `/flota`: consultas y guardado, y la conversación paso a paso (el estado va en `sesiones_bot`) |
| `core/editar.ts` | Parsers (DNI, teléfono, año) y menús de `/editar` (lógica pura, con tests) |
| `supabase/functions/telegram-bot/admin.ts`, `editar.ts` | Quién es administrador, `/asignar` y `/quitar administrador`, y la conversación de `/editar` (servicios, personal, equipos, etiquetas) con confirmación y registro en `cambios_admin` |
| `core/requerimiento.ts` | Requerimiento de las plantas de hormigón (lógica pura, con tests): viajes de 20 m3, recetas, "último informe gana", comparación con la producción y texto para el bot |
| `supabase/functions/telegram-bot/requerimiento.ts` | Lee requerimientos, recetas y producción de un día y arma el texto (`/requerimiento` y la respuesta al guardar) |
| `core/importar.ts` | Lee la planilla de `/importar` (hojas Personal, Equipos, Servicios) y valida cada fila (lógica pura, con tests) |
| `supabase/functions/telegram-bot/importar.ts`, `invitar.ts` | `/importar`: arma el plan (nuevos, actualizados, iguales, errores) y lo aplica todo o nada; invitaciones: códigos, canje con `/start inv_<código>`, `/invitar` y enlaces de WhatsApp |
| `docs/plantillas/plantilla-importacion.xlsx` | Planilla en blanco para completar y mandar con `/importar` |
| `.claude/skills/ciclo/` | Skill `ciclo`: todo cambio o algo desde cero arranca con un plan de tarea, carriles y criterio de término (topes, frenos, plantilla) |
| `tools/revisar-plan.ts` | `npm run plan -- revisar <plan.md>` revisa un plan; `npm run plan -- medir` mide el cambio contra los topes (`TOPES`, fuente única) |
| `docs/specs/comportamiento-app.md` | Cómo debería comportarse la app según los videos de `video-ripiera/out/`, medible, y su comparación con la app de hoy |
| `docs/planes/` | Un plan por trabajo, `AAAA-MM-DD-<nombre>.md`, con `Estado: hecho` al cerrar |
| `core/informe-chat.ts` | Informe del chat de WhatsApp como lógica pura y su versión anónima (solo conteos) para la app |
| `docs/decisiones.md` | Registro de decisiones (del dueño y de Claude) para poder volver a revisarlas |
| `core/checklist.ts` | Máquina de pasos del checklist con botones |
| `core/conjuntos.ts` | Conjuntos tractor + acoplado: completo/incompleto y disponibles (lógica pura, con tests). La historia vive en la tabla `conjuntos` y se cambia con `cambiar_conjunto` (migración 0014) |
| `tools/chat-crudo.ts`, `informe-chat.ts`, `etiquetas.ts`, `chat-cli.ts` | Carga del chat sin IA (con prueba sin guardar: `simular`), informe de conteos y etiquetas de texto libre; se usan con `npm run chat <paso>` (con tests) |
| `tools/partes.ts` | Reconocedor sin IA de los partes diarios del grupo de producción (stock, paladas, bateas, horario y paradas, gasoil, viajes por camión, agua, asistencia): propone filas y avisa lo dudoso; `npm run chat partes <ruta>` lo muestra sin tocar la base (con tests) |
| `tools/vista-previa.ts`, `.github/workflows/pages.yml` | Vista previa en vivo por PR en GitHub Pages (`/pr-N/`, datos de ejemplo, enlace comentado en el PR, se borra al cerrar); guía del dueño en `docs/vista-previa.md` (con tests) |
| `tools/vista-local.ps1` | La app de la rama de la sesión en `http://localhost:3000`, se actualiza sola al guardar (Ctrl+C la apaga) |
| `tools/importar-*.ts` | Importadores de equipos, pesadas y chat de WhatsApp |
| `tools/configurar-cli.ts` | Comando `npm run configurar <paso>`: aplica la base, despliega el bot y conecta Telegram |
| `tools/aplicar-sql.ts`, `telegram.ts`, `preparar-despliegue.ts` | Piezas de ese comando (con tests) |
| `app/` | App Expo de lectura (Hoy, Histórico, Equipos, Flota, Pesadas, Hormigón, Chat, A revisar) |
| `app/src/lib/consultas*.ts` | Lo que la app lee: Supabase o datos de ejemplo |
| `tests/db/` | Tests de la base con PGlite (Postgres en memoria) |
| `video-ripiera/` | Video tutorial del diseño (Remotion) |
| `datos-reales/`, `privado/`, `.env*` | **Ignorados por git**: datos reales, estado interno y claves |

## Decisiones que conviene recordar

- Los tests de base usan **PGlite**, no Docker (Docker Desktop no arrancaba por un error de WSL).
- Las toneladas de producción quedan vacías salvo que la unidad ya sea tn; el factor "batea → tn" se va a calcular con las pesadas reales.
- Los equipos de la planta (cinta, tolva, zaranda) se crean solos, por nombre, la primera vez que se informa una rotura.
- Un material que el bot no reconoce no se guarda: se avisa y queda el texto original.
- Las etiquetas son **texto libre** (una sola tabla `etiquetas`, colgada de un equipo o de una persona, con un `grupo` opcional para unir un conjunto como camión + batea): primero se escriben como se nos ocurra y después se ordenan.
- El chat de WhatsApp se carga **crudo, sin IA** (`estado = importado`); la IA se le pasa después, a lo que valga la pena.
- Sin protección una tabla nueva queda abierta en Supabase (permisos por defecto para `anon`): por eso `politicas.sql` se reaplica siempre y tiene un test de que se puede repetir.
- `/flota` **complementa** a `/jornada`: el combustible por equipo queda en `registros_equipo`; el de planta de `/jornada` no cambia. El tilde "hoy" de un equipo sale de sus registros de la fecha (hora de Mendoza), no se carga aparte.
- Los tipos de service viven en la tabla `tipos_service` (editable): camiones y volcadores, palas y excavadoras, bateas y grupos electrógenos. El bot los lee de ahí; `/editar` (trabajo 2b) los va a cambiar desde Telegram.
- El despliegue del bot copia una **lista fija** de archivos (`tools/preparar-despliegue.ts`): todo archivo nuevo del bot o de `core/` hay que sumarlo ahí (hay un test que lo vigila).
- Administrador del bot = el dueño (`TELEGRAM_ADMIN_CHAT_ID`), quien figure como administrador o creador del grupo de Telegram (se pregunta con `getChatMember` solo en grupos y, si falla, se niega) o quien se designe con `/asignar administrador <DNI o nombre>`. Solo ellos usan `/editar`, `/asignar` y `/quitar`.
- "Quitar" desde `/editar` nunca borra: deja el equipo, servicio o persona **inactivo** (las etiquetas sí se borran); `/flota` y la app no muestran los inactivos.
- Requerimiento de plantas de hormigón: las plantas informan por texto libre; el intérprete devuelve el evento `requerimiento` (m3 de hormigón, o viajes de un material "requerido" / "en_planta"). Un viaje = una batea de 20 m3. `recetas_hormigon` nace **vacía** y se carga con `/editar` → Recetas de hormigón: sin receta el bot guarda los m3 pero no calcula viajes. Si una planta repite un informe, vale el último.
- La app muestra el chat de WhatsApp **solo con conteos** (sin nombres de personas ni textos): `core/informe-chat.ts` → `anonimizar`.
