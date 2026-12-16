# Registro de decisiones

Lo que se decidió en el camino, para poder **volver y cambiarlo**. "Dueño" = decisión de Luis Marcelo; "Claude" = decisión tomada por Claude como propuesta, que sigue vigente hasta que el dueño la cambie. Cada una dice dónde está escrita y qué costaría cambiarla.

Regla (19/11/2026): toda decisión que tome Claude se anota acá en el mismo PR, con su motivo y su costo de cambio. Las decisiones de Claude **no se discuten de nuevo**: quedan así hasta que el dueño pida revisarlas.

## Orden de trabajo (dueño)
1. Base + chat de WhatsApp + etiquetas. 2. `/flota` (2a) y `/editar` (2b). 3. Requerimiento de las plantas de hormigón. 4. App Expo. Los trabajos aprobados en secuencia **no se frenan** para volver a preguntar.

## Trabajo 1: base, chat y etiquetas
| # | Decisión | Quién | Dónde | Cambiarla cuesta |
|---|---|---|---|---|
| 1.1 | Etiquetas de **texto libre** (una tabla `etiquetas`, un destino por etiqueta, `grupo` opcional) | Dueño | `0005_etiquetas.sql` | Migración nueva |
| 1.2 | El chat se carga **crudo, sin IA** (`estado = importado`); la IA se le pasa después a lo que valga | Dueño | `tools/chat-crudo.ts` | Bajo |
| 1.3 | Los mensajes repetidos del mismo minuto se conservan (se comparan por cantidad) | Claude (revisión) | `chat-crudo.ts` | Bajo |
| 1.4 | El grupo de una etiqueta va como **cuarto argumento** (`npm` se come `--grupo`) | Claude | `tools/chat-args.ts` | Bajo |
| 1.5 | `politicas.sql` se reaplica **siempre** (tablas nuevas quedaban abiertas) | Claude | `tools/aplicar-sql.ts` | Bajo |
| 1.6 | Toda migración activa su RLS ella misma (segunda barrera) | Claude | `0005`, `0006` | Bajo |

## Trabajo 2a: /flota
| # | Decisión | Quién | Dónde | Cambiarla cuesta |
|---|---|---|---|---|
| 2.1 | Qué se carga: combustible, aceite, service (con tipo si hay varios), km, horas de motor, rotura; botón "Volver a flota" | Dueño | `core/flota.ts` | — |
| 2.2 | "Tildado" **por día**, sale de los registros del día (hora de Mendoza); se puede cargar a cualquier hora | Dueño | `telegram-bot/flota.ts` | Bajo |
| 2.3 | Lista de service aprobada: camiones/volcadores (aceite, filtros, frenos, neumáticos, engrase); palas/excavadoras (aceite, filtros, engrase, hidráulico); bateas (engrase, frenos, neumáticos); grupos (aceite, filtros) | Dueño | tabla `tipos_service` (editable con `/editar`) | Se edita desde el bot |
| 2.4 | Hidrogrúa, mixer, regador, camioneta usan la lista de camiones; topador la de palas | Claude | `0006_flota.sql` | Se edita desde el bot |
| 2.5 | `/flota` **complementa** a `/jornada`; el combustible por equipo no se duplica con el de planta | Claude | `registros_equipo` | Medio |
| 2.6 | Rotura reusa `novedades_equipo`; "Operativo" cierra lo abierto, como `/jornada` | Claude | `flota.ts` | Bajo |
| 2.7 | Listado: por tipo (con `hoy/total`), de a 8 por página, con ✅ | Claude | `core/flota.ts` | Bajo |
| 2.8 | Un km/horas menor al anterior **avisa y guarda** (no bloquea) | Claude | `avisoLectura` | Bajo |
| 2.9 | La máquina de pasos vive en `flota-pasos.ts` (no en `flota.ts`) | Claude | — | Bajo |
| 2.10 | La app suma una pestaña **Flota** de solo lectura | Claude | `app/src/screens/flota.tsx` | Bajo |
| 2.11 | Menores diferidos: doble toque puede duplicar una carga; la fecha cambia si la conversación cruza la medianoche; números sin tope superior; botón >64 bytes callaría al bot | Claude | — | Medio |

## Trabajo 2b: /editar y administradores
| # | Decisión | Quién | Dónde | Cambiarla cuesta |
|---|---|---|---|---|
| 3.1 | `/editar` solo para administradores: el dueño, quien figure como administrador del grupo de Telegram, y quien se designe con `/asignar administrador <DNI o nombre>` | Dueño | `docs/superpowers/specs/2026-11-19-editar-design.md` | — |
| 3.2 | Se edita servicios, choferes/personal, equipos y etiquetas; cada cambio pide confirmación y queda registrado | Dueño + Claude | spec 2b | Medio |
| 3.3 | **Quitar nunca borra**: pasa a inactivo y se puede reactivar (las etiquetas sí se borran) | Claude | spec 2b | Bajo |
| 3.4 | Si Telegram no responde al preguntar por el administrador del grupo, **se niega** | Claude | `admin.ts` | Bajo |
| 3.5 | DNI y teléfonos solo en la base privada; el bot muestra nombre y los últimos 3 dígitos del DNI (teléfono: últimos 4) | Claude | `core/editar.ts` | Bajo |
| 3.6 | Lo escrito dentro de `/editar` y `/asignar` **no se guarda** en `mensajes_originales` (queda `[reservado: datos de /editar]`), porque la app lee esa tabla | Claude | `handler.ts` | Bajo |
| 3.7 | En un grupo, `/editar` avisa que lo escrito lo ve todo el grupo: DNI y teléfonos conviene cargarlos por el chat privado | Claude | `handler.ts` | Bajo |
| 3.8 | Una persona agregada desde `/editar` queda **sin habilitar**: se habilita cuando se vincula con `/start` y el dueño aprueba | Claude | `editar.ts` | Bajo |
| 3.9 | El tipo de equipo de un servicio tiene que ser uno que ya exista entre los equipos (si no, lista los válidos) | Claude | `editar.ts` | Bajo |
| 3.10 | El dueño es siempre administrador (por su ID de Telegram); `/quitar administrador` no le puede sacar eso | Claude | `admin.ts` | Bajo |
| 3.11 | El permiso de administrador se vuelve a comprobar en cada paso de una sesión de `/editar` abierta (en un grupo, solo al entrar) | Claude | `handler.ts` | Bajo |
| 3.12 | Ser administrador del grupo de Telegram **solo cuenta en el grupo configurado** (`TELEGRAM_GROUP_CHAT_ID`; se averigua con `/chatid`). Sin grupo configurado esa vía está apagada: así nadie se hace administrador creando su propio grupo | Claude (revisión) | `admin.ts`, `index.ts` | Bajo |
| 3.13 | No se puede quitar desde `/editar` a quien edita, al dueño ni al último administrador; el dueño entra aunque su persona figure sin habilitar | Claude (revisión) | `editar.ts`, `handler.ts` | Bajo |
| 3.14 | Reactivar una persona **no la habilita**: vuelve a como estaba antes de quitarla; un botón Habilitar viejo no sirve para una persona inactiva | Claude (revisión) | `editar.ts`, `handler.ts` | Bajo |
| 3.15 | `/asignar administrador` exige el nombre completo o el DNI: con una parte del nombre solo sugiere ("¿Quisiste decir…?") | Claude (revisión) | `admin.ts` | Bajo |
| 3.16 | Un texto que parece DNI o teléfono no se guarda tal cual en `mensajes_originales`, aunque no haya sesión de `/editar` | Claude (revisión) | `handler.ts` | Bajo |
| 3.17 | Diferidos (menores): dos administradores editando lo mismo a la vez pueden pisarse; el tipo de equipo de un servicio ofrece también tipos de equipos inactivos | Claude | — | Medio |

## Trabajos 3 y 4: requerimiento de hormigón y app
| # | Decisión | Quién | Dónde | Cambiarla cuesta |
|---|---|---|---|---|
| 4.1 | Las plantas de hormigón informan por **texto libre** en el grupo; el intérprete devuelve el evento `requerimiento` y se confirma con SÍ/CORREGIR | Dueño | `core/interprete.ts` | Bajo |
| 4.2 | **La receta no se inventa**: `recetas_hormigon` nace vacía y se carga con `/editar` → Recetas de hormigón; sin receta no se calculan viajes y el bot lo dice | Dueño | `0008`, `editar.ts` | — |
| 4.3 | Un viaje = una batea = **20 m3**; el requerido por material se redondea **hacia arriba** después de sumar todas las plantas | Dueño + Claude | `core/requerimiento.ts` | Bajo |
| 4.4 | Dos tipos de dato por material: `requerido` ("necesito 10 viajes de ripio") y `en_planta` ("tengo 5 viajes de arena"). Lo `en_planta` se muestra aparte y **no resta** del requerido | Claude | `core/requerimiento.ts` | Bajo |
| 4.5 | La fecha objetivo es el día siguiente al informe salvo que el texto diga otra; una fecha anterior al día del informe se descarta con aviso | Claude | `guardar.ts` | Bajo |
| 4.6 | Si una planta informa de nuevo lo mismo (misma planta y material, o sus m3 de hormigón) **vale el último**; no se suman | Claude | `core/requerimiento.ts` | Bajo |
| 4.7 | La comparación con la producción se arma aparte (`core/requerimiento.ts` + `/requerimiento` + app) y **no cambia `resumen_diario`**. Producido = bateas + m3/20 de todas las plantas ese día; paladas y toneladas no se convierten y se avisan | Claude | `core/requerimiento.ts` | Medio |
| 4.8 | La planta de hormigón es el nombre que dice el texto o, si no lo dice, el de la persona que informa (sin tabla de plantas de hormigón; sin etiquetas obligatorias) | Claude | `guardar.ts` | Bajo |
| 4.9 | Un informe que solo trae requerimientos no pregunta "¿de qué planta es?" ni crea jornada; si viene mezclado con datos de la ripiera sí pregunta y guarda todo junto | Claude | `handler.ts`, `guardar.ts` | Bajo |
| 4.10 | El texto original del requerimiento (hasta 500 caracteres) queda en `requerimientos.texto_original` | Claude | `guardar.ts` | Bajo |
| 4.11 | `/requerimiento` muestra el de hoy contra lo producido y el de mañana | Claude | `handler.ts` | Bajo |
| 4.12 | La app suma pestañas **Hormigón** y **Chat** (8 pestañas en total) | Claude | `app-tabs.tsx` | Bajo |
| 4.13 | La pantalla Chat muestra **solo conteos** (por mes, temas, equipos nombrados, cuántos autores y su reparto como "Persona 1, 2…"); la app no pide nombres de personas ni muestra mensajes | Claude | `core/informe-chat.ts` | Bajo |
| 4.14 | La lógica de la app vive en `core/` y `app/src/lib` (probada con vitest); las pantallas se probaron con `expo export --platform web` en modo demo | Claude | `app/` | — |
| 4.15 | Revisión: el requerimiento sin fecha propia es para el día siguiente al de HOY aunque el intérprete devuelva una fecha global; fechas inexistentes se ignoran y las de más de 60 días se descartan | Claude (revisión) | `handler.ts`, `interprete.ts`, `guardar.ts` | Bajo |
| 4.16 | Revisión: sin nombre de planta se reutiliza la última planta que informó esa persona (evita sumar dos veces los m3); `texto_original` y `persona_id` de `requerimientos` **no** son legibles desde la app (permiso por columna) | Claude (revisión) | `guardar.ts`, `politicas.sql` | Bajo |
| 4.17 | Diferidos (menores): la app baja el texto del chat para contar y anonimiza en el cliente (conviene una función SQL que devuelva solo conteos); el material de recetas y pedidos es texto libre y no se valida contra `materiales` (un nombre distinto da producido 0); "Persona 1…" del chat podría identificar a alguien en un grupo chico; una receta quitada y vuelta a cargar choca con el índice único (hay que reactivarla); el índice de recetas no ignora tildes | Claude | — | Medio |

## Trabajo 5: /importar con planilla e invitaciones
| # | Decisión | Quién | Dónde | Cambiarla cuesta |
|---|---|---|---|---|
| 5.1 | `/importar`: el administrador manda el `.xlsx` **por chat privado** con `/importar` como leyenda (en un grupo se rechaza); tope 1 MB y 500 filas por hoja; el archivo no se guarda y el mensaje queda `[reservado]` | Dueño + Claude | `handler.ts`, `core/importar.ts` | Bajo |
| 5.2 | Contrato de columnas fijo (hojas Personal, Equipos, Servicios; etiquetas con `;`; Invitar SI/NO; filas EJEMPLO y vacías ignoradas; celda vacía no borra) | Claude | `docs/plantillas/plantilla-importacion.xlsx` | Medio |
| 5.3 | Vista previa con conteos y errores por fila (DNI y teléfonos nunca se muestran) y SÍ/CORREGIR; se aplica **todo o nada** y cada fila queda en `cambios_admin`; las filas con error no se importan | Claude | `telegram-bot/importar.ts` | Bajo |
| 5.4 | Personas por DNI y si no por nombre exacto sin tildes; si DNI y nombre apuntan a personas distintas, error; inactivas y repetidas, error; nunca se renombra ni se borra nada | Claude | `importar.ts` | Bajo |
| 5.5 | Equipos por interno normalizado (`TR 18` = `TR-18`); servicios por (tipo, nombre) y el tipo tiene que existir entre los equipos o venir en la misma planilla; un servicio inactivo se reactiva | Claude | `importar.ts` | Bajo |
| 5.6 | Invitaciones: código de 16 caracteres, un solo uso, vence a los 7 días, tabla sin acceso desde la app; `/start inv_<código>` vincula y **habilita sin aprobación**; reinvitar deja sin efecto los enlaces anteriores | Claude | `0009`, `invitar.ts` | Bajo |
| 5.7 | El bot no puede escribirle a quien no tiene Telegram: le da al administrador un enlace de WhatsApp con el mensaje listo (si hay teléfono; 10 dígitos reciben el prefijo 549 de Argentina) o el enlace de Telegram suelto | Claude | `invitar.ts` | Bajo |
| 5.8 | El usuario del bot sale de `TELEGRAM_BOT_USERNAME` o, si falta, de `getMe` | Claude | `index.ts` | Bajo |
| 5.9 | `/invitar <DNI o nombre>` y `/importar` solo para administradores y solo en chat privado | Claude | `handler.ts` | Bajo |
| 5.10 | Revisión: lectura de la planilla con tope (`sheetRows`, 26 columnas, 1 MB medido sobre lo descargado); el canje de un código es atómico (`update … where usada_en is null`); un doble toque en SÍ no importa dos veces; un DNI que apunta a otra persona (o un mismo nombre con otro DNI) es error; quien ya tocó `/start` puede canjear (se libera su fila pendiente); un error al descargar o aplicar contesta con un mensaje y no se reintenta en bucle; una planilla sin leyenda en el chat privado se toma como `/importar` | Claude (revisión) | `core/importar.ts`, `invitar.ts`, `importar.ts`, `handler.ts` | Bajo |
| 5.11 | Diferidos: la librería `xlsx` 0.18.5 (la de npm) tiene avisos de seguridad conocidos (prototype pollution y ReDoS) y la usa solo un administrador por chat privado; conviene pasar a la versión de cdn.sheetjs.com; el plan se guarda en la sesión hasta 6 h y no se rearma al confirmar (si la base cambió falla con aviso y no guarda); el canje vuelve a habilitar a alguien deshabilitado a mano; un teléfono con `0`/`15` genera un enlace de WhatsApp roto; el plan con DNI queda en `sesiones_bot` si se abandona | Claude | — | Medio |

## Trabajo 6: correcciones de la revisión (CI, despliegue, menores)
| # | Decisión | Quién | Dónde | Cambiarla cuesta |
|---|---|---|---|---|
| 6.1 | CI mínima en GitHub Actions (`npm ci`, `npm run tipos`, `npm test`); exigirla para mergear (protección de rama) queda para el dueño | Claude | `.github/workflows/ci.yml` | Bajo |
| 6.2 | `diferenciasDespliegue` compara `.deploy/` con lo que armaría hoy `prepararDespliegue` (ignora CRLF); un test falla si `.deploy` quedó viejo: correr `npm run configurar bot` | Claude | `tools/preparar-despliegue.ts` | Bajo |
| 6.3 | Mensajes de sistema del chat con `": "` (asunto con comillas, "añadió a") no crean autores falsos | Claude | `tools/importar-chat.ts` | Bajo |
| 6.4 | Botones de más de 64 bytes salen del teclado y se ofrecen en el texto para escribirlos; si Telegram rechaza el teclado se reenvía el texto solo | Claude | `handler.ts` (`tecladoSeguro`), `index.ts` | Bajo |
| 6.5 | Paradas que se pisan cuentan una sola vez (unión de intervalos) por motivo y en total; la suma por motivo puede dar más que el total | Claude | migración 0010, `core/horas.ts` | Medio |
| 6.6 | Doble toque: el mismo botón del mismo mensaje se procesa una sola vez (marcador `ultimo_boton` en la sesión, atómico) y se contesta `answerCallbackQuery` | Claude | `handler.ts`, `index.ts` | Medio |
| 6.7 | Dos reportes de la misma planta y día **suman** (sin cambios): en la base real no hay jornadas ni producción cargadas todavía (0 filas), así que no hay datos duplicados que corregir. Se revisa cuando haya datos reales; si aparecen partes repetidos, se pasa a "el último corrige" con aviso en la confirmación | Claude | `guardar.ts` | Medio |
| 6.8 | `/editar` permite cambiar **varios datos de un registro en un solo mensaje** (una línea `Dato: valor`, `-` para vaciar) con **una** confirmación y un solo registro en `cambios_admin`; se valida todo, se muestran todos los errores juntos y se guarda todo o nada. Sigue el botón de un dato. Pedido por el dueño el 20/11/2026. Spec: `docs/specs/editar-varios.md` | Dueño + Claude | `core/editar.ts`, `telegram-bot/editar.ts` | Bajo |

## Trabajo 7: Cantera ilustrada (20/11/2026 tarde-noche)

| # | Decisión | Quién | Dónde | Cambiarla cuesta |
|---|---|---|---|---|
| 7.1 | Clima: **MET Norway Locationforecast 2.0** (gratis, sin clave, CC BY 4.0, limit 20 req/s, User-Agent obligatorio). Open-Meteo descartado: solo no comercial gratis, y la ripiera es un uso comercial. SMN Argentina sin API pública verificada. | Claude (navegó links reales) | `app/src/lib/clima.ts` | Bajo (cambiar la URL base y el parseo) |
| 7.2 | **Tipografías**: Barlow Condensed (display/números) + Barlow (texto) mantenidas. Alternativa evaluada: Space Grotesk + Inter. Barlow gana por x-height elevado, grosor uniforme al 800 y mejor contraste al sol en móvil. | Claude | `app/src/constants/theme.ts` | Bajo |
| 7.3 | **Paleta clara** agregada: fondo crema (#f7f4ee), texto oscuro (#1a1f2e). La paleta oscura existente no se modificó. Selector de tema 3 vías (Claro/Oscuro/Auto) con AsyncStorage. | Claude | `constants/theme.ts`, `hooks/tema.ts`, `hooks/use-color-scheme.ts` | Bajo |
| 7.4 | **Escena ilustrada**: SVG con pilas de material proporcionales al stock, camión, franja de jornada y cielo según hora/clima. Lluvia estática (sin animación continua) para respetar reducir-movimiento y la regla React de no acceder a refs durante render. | Claude | `components/escena.tsx` | Bajo |
| 7.5 | **Auditoría 1 — npm audit**: 3 vulnerabilidades moderadas (minimatch vía @expo/fingerprint vía expo). La corrección requiere bajar expo 58→52 (cambio mayor); se deja sin aplicar. Riesgo en producción bajo: módulo solo en build tools. | Claude (ejecutado) | — | Requiere decisión del dueño |
| 7.6 | **Auditoría 2 — Lint (expo)**: 0 errores después de corregir refs-durante-render en Lluvia y setState-en-effect en use-clima. Ambos errores detectados y corregidos en la misma sesión. | Claude (ejecutado) | — | — |
| 7.7 | **Test preparar-despliegue.test.ts** falla en Windows por CRLF doble (bug pre-existente: `writeFileSync(f, readFileSync(f).replaceAll("\n","\r\n"))` duplica CRLF cuando el origen ya tiene CRLF). Pasa en Ubuntu CI (LF). No se toca; comentario en continuidad.md. | Claude (investigado) | — | Requiere normalizar tn.ts a LF o corregir el test |
| 7.8 | **Clima de días pasados: NASA POWER Daily API** (16/12/2026). Gratis, sin clave, CORS abierto, datos del gobierno de EE. UU.; su guía pide citar a POWER (no dice nada de uso comercial: no hay licencia que lo prohíba). Llega con 2-3 días de atraso: ayer y anteayer = «sin dato». Open-Meteo sigue descartado (7.1). Para hoy y los próximos 8 días se sigue usando MET Norway. | Claude (probó la API y leyó https://power.larc.nasa.gov/docs/referencing/) | `app/src/lib/clima.ts` (`obtenerHistorico`) | Bajo |

## Sobre cómo se trabaja
- **Agentes de a uno**, secuenciales, y bajar el consumo de tokens (skill `karpathy-guidelines`, sección 7). — Dueño
- Tests de a un archivo (memoria corta): si PGlite se cae por "out of memory", reintentar o cerrar Chrome. — Dueño
- Nada de datos reales (nombres, teléfonos, DNI, chat) en el repo; viven en `datos-reales/` y en la base privada. — Dueño
