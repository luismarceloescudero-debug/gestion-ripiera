# Continuidad (resumen público; el detalle con datos privados vive en `privado/continuidad.md`, que no se sube)

## 20/11/2026 - Rediseño de la app (rama `feat/rediseno-app`)
**Qué se hizo**
- Dirección elegida con el dueño: oscuro, colorido y didáctico (base "capas de terreno"). Spec en `docs/specs/rediseno-app.md`; producto en `PRODUCT.md`.
- Tokens oscuros en `app/src/constants/theme.ts`, componente `Icono` (expo-symbols: SF en iOS, Material en Android/web), `Tarjeta`, `Barra`, `Chip`, `Pantalla`, `SelectorDia`, `AppTabs` y `CapasDelDia`; pantalla Hoy rehecha.
- Las otras 7 pantallas heredan tokens y componentes.

**Qué falta**
- Visto bueno del dueño sobre la vista previa (capturas de Hoy y Flota); no se mergea antes.
- Tipografía propia (fuente libre, instalar con `@expo/agent-cli install`), repaso de las otras 7 pantallas, video nuevo de la app, PR y merge.

**Qué NO rehacer**
- No tocar `core/` ni `app/src/lib` (la lógica es la misma). No volver a la paleta clara.
- Capturas: Edge headless sin redirigir a `/dev/null`, o Playwright con 3,5 s de espera (las animaciones tardan).

## 20/11/2026 (tarde) - Cambios pedidos al rediseño
- El dueño vio la vista previa y pidió más novedad: chapas de color (también blancas), tipografía con color, íconos de dibujo técnico en color. Nueva dirección "Plano de cantera" en `docs/specs/rediseno-app.md`. Falta aplicarla (orden de trabajo 1-5 de esa spec) y mostrar capturas antes de repasar las otras 7 pantallas.

## 20/11/2026 (tarde, 2) - Plano de cantera aplicado en Hoy
- Hecho: react-native-svg y fuentes Barlow Condensed/Barlow instaladas; `Dibujo` (íconos técnicos en color), `Tarjeta` con chapas de color (papel, amarillo, celeste, verde, naranja, rojo) y contexto de tono (`useTono`) para que el texto siempre se lea; Hoy rehecha; fuentes cargadas en `_layout.tsx`. Las otras 7 pantallas heredan títulos, chips, pestañas y fuentes.
- Falta: visto bueno del dueño sobre las capturas; después repasar las otras 7 pantallas con chapas de color y dibujos propios, video nuevo, PR y merge. No tocar `core/` ni `app/src/lib`.

## 20/11/2026 (tarde, 3) - Segunda ronda: paletas, compu vs celular, didáctico
- Hecho en Hoy y componentes comunes: 4 paletas elegibles (Cantera, Río, Atardecer, Señal; se recuerdan con AsyncStorage), barra lateral y dos columnas desde 900 px, producción primero y gigante, botón "?" con globo explicativo en cada tarjeta, número que cuenta hasta su valor, filtros que rebotan. Spec actualizada (sección Segunda ronda).
- Falta: visto bueno del dueño; después las otras 7 pantallas (chapas de color, dibujos, `ayuda` didáctica y disposición propia en compu), video nuevo, PR y merge. No tocar `core/` ni `app/src/lib`.

## 20/11/2026 (tarde, 4) - Decisión: Cantera ilustrada + clima + dos auditorías externas
- El dueño descartó el Plano de cantera y las maquetas A/B/C/D/F y eligió **E Cantera ilustrada** con tema oscuro, ilustraciones más realistas, mejor tipografía, fecha, clima y pronóstico por horas con el clima integrado a la escena. Spec completa y el pedido de DOS auditorías externas (navegar enlaces primero, consultar a Opus, informe corto por email con paso a paso): `docs/specs/rediseno-cantera-ilustrada.md`.
- Se programó una sesión nueva con Remote Control (`claude --remote-control rediseno-cantera`) para el 20/11 a las 16:45, cuando se renueva el límite de uso (tarea de Windows `ClaudeRedisenoRC`; si la PC está apagada corre al prenderla). Para cancelarla: `Unregister-ScheduledTask -TaskName ClaudeRedisenoRC -Confirm:$false`.
- Falta todo lo de la spec; la rama `feat/rediseno-app` no se mergea hasta tener el nuevo diseño y las auditorías.

## 20/11/2026 (noche) - Cantera ilustrada EJECUTADO

**Hecho en esta sesión**
- `app/src/lib/clima.ts` — servicio MET Norway Locationforecast 2.0 (gratis, sin clave, CC BY 4.0, User-Agent requerido). Coordenadas Mendoza por defecto. Tipos: `CondicionClima`, `DatoClimaActual`, `PronósticoHora`.
- `app/src/lib/clima.test.ts` — 24 tests (vitest). Todos pasan.
- `app/src/hooks/use-clima.ts` — hook React, recarga cada 30 min.
- `app/src/hooks/tema.ts` — contexto `TemaProvider` (Claro/Oscuro/Auto + AsyncStorage). Usa `React.createElement` porque es `.ts` (no `.tsx`).
- `app/src/components/escena.tsx` — escena SVG: cielo según hora/clima, pilas de material proporcionales, camión con producción, franja de jornada. Lluvia estática (sin animación) para evitar error de refs-durante-render.
- `app/src/constants/theme.ts` — split en `PALETA_CLARA` (#f7f4ee fondo crema) y `PALETA_OSCURA` (ya existía).
- `app/src/hooks/use-color-scheme.ts` y `.web.ts` — 3 modos, re-exporta desde `tema.ts`.
- `app/src/components/paleta.tsx` — `SelectorTema` (☀ / A / ◑).
- `app/src/components/pantalla.tsx` — incluye `SelectorTema`.
- `app/src/app/_layout.tsx` — envuelto con `TemaProvider`.
- `app/src/screens/hoy.tsx` — reescrita: `EscenaCantera` + `ClimaActual` + `TiraHoras` + fecha en español.
- 7 pantallas restantes (historico, equipos, flota, pesadas, requerimiento, chat, a-revisar) — `Fuentes.*` y `tabular-nums` donde corresponde.
- `.deploy` regenerado con `prepararDespliegue` para alinear con cambios en `editar.ts`.
- `docs/decisiones.md` — sección 7 completa (MET Norway, Barlow, paleta clara, escena, auditorías, test Windows).

**Auditorías ejecutadas**
1. `npm audit` — 3 vulnerabilidades moderadas en `minimatch` vía `@expo/fingerprint`. No aplicables en producción (solo build tools). No se bajan a expo 52 sin decisión del dueño.
2. `npx @expo/agent-cli lint` — 0 errores después de corregir refs-durante-render (Lluvia) y setState-en-effect (use-clima, use-color-scheme.web).

**Tests**
- 507/508 pasan. 1 fallo pre-existente de Windows (`diferenciasDespliegue detecta...` en `tools/preparar-despliegue.test.ts`): `tn.ts` tiene CRLF en Windows; el test escribe CRLF doble que `normal()` no normaliza del todo. En Ubuntu CI (LF) pasa. No relacionado con este rediseño.

**Falta**
- Commit, PR, CI verde, merge y limpieza.
- Email al dueño con informe de las auditorías (Gmail MCP).
- Decisión del dueño sobre las 3 vulns moderadas de `minimatch` (ver sección 7.5 en `docs/decisiones.md`).

**NO rehacer**
- No tocar `core/` ni `app/src/lib`. Las pantallas solo usan `Fuentes.*`, no deshacen la lógica.

## 21/11/2026 — Pedidos del dueño sobre el demo (sesión cortada por límite)

### Cambios pedidos al demo interactivo (artefacto https://claude.ai/artifact/15RT2cXxSQmVEuTNJc26fD)

1. **Ruedas del camión**: arreglado en v2 (translate Y 142→157 para que toquen el piso).

2. **Slider de hora → control de jornada laboral**: reemplazar "Hora del día" por un control de duración de jornada (ej. 8 h, ingresable/editable). La escena muestra el avance de la jornada, no la hora del reloj.

3. **Más datos en el demo**:
   - Producción por material: Ripio, Arena, Granza (tn y m³ por equipo)
   - Personal: choferes, operadores, toneladas por chofer
   - Equipos con nombre real: Zaranda Dibaco, Teqmac, Retroexcavadora CAT EX01, Pala, Cargador
   - Producción asociada a cada equipo (quién produjo qué)

4. **Navegación tipo "zoom hiperbólico"** (idea central del dueño):
   - Pantalla inicial: vista general de todo
   - Cada toque en cualquier elemento abre más detalle (zoom in)
   - Ejemplo: Producción → 2026 → por mes → por día → por equipo → por carga individual
   - Si aparece un dato anómalo (ej. EX01 roto de 10:00 a 14:00), toco y pivoteo a: Equipos fuera de servicio → Compras de repuestos → Seguimiento de la compra
   - Se puede saltar entre ramas en cualquier momento
   - Siempre se puede volver al principio
   - Aplica a: producción, flota, equipos, personal, histórico, compras, mantenimiento

5. **Nuevo artefacto con datos reales** (pedido explícito al Opus):
   - Consultar con Opus la mejor forma de estructurar la navegación tipo zoom
   - Armar un segundo artefacto con datos reales de la base (Supabase) para detectar errores de interpretación
   - Comparar con el artefacto de demo para ver divergencias

### Ejecutado el 22/11/2026

- Control de jornada: ya estaba en v2 del demo (duración editable + avance en slider).
- **Nuevo artefacto creado**: https://claude.ai/artifact/FxPfMFuZ34hpS1YsBSNYXX
  - Navegación zoom hiperbólico completa (stack-based, animaciones slide)
  - Datos de ejemplo de `app/src/lib/consultas-demo.ts` (marcados "⚠ Datos de ejemplo")
  - 30+ nodos: Producción → por material → por carga → chofer/batea
  - Pivotes morados: Rotura PC-950 → Compras; Stock bajo arena → Cinta de lavado
  - Equipo real: PC-950 (Pala CAT 950), CINTA DE LAVADO, BA-05, BA-14, GE-03
  - Choferes: Juan Pérez, Ana Gómez, Luis Sosa, Paz Ruiz
  - Plantas: Dibaco (zaranda), Tecmaq (lavado de arena)

### Pendiente

- Validar con el dueño si los datos demo coinciden con la realidad (explorar el artefacto zoom y buscar inconsistencias)
- Consulta a Opus sobre estructura de datos para navegación zoom (no ejecutado — fork no puede sub-delegar)
- Conectar con Supabase real cuando haya credenciales disponibles en la sesión
- Pulir más ramas del árbol (Compras y Administración son stubs)

### Próximo comando
```
Abrir https://claude.ai/artifact/FxPfMFuZ34hpS1YsBSNYXX y recorrer el árbol buscando:
1. Datos que no tienen sentido o contradicen la realidad operativa
2. Ramas que faltan (p.ej. Hormigón, Requerimiento)
3. Consultar a Opus sobre la mejor estructura de grafo para soportar pivotes N:N
4. Agregar rama Administración (reclamos, seguimiento de compras)
```

## 03/12/2026 - Revisión de arquitectura del bot (3 mejoras, todas mergeadas)
- Pedido del dueño del 02/12 (`~/.claude/progreso/repos-2026-12-02/pedido.md`). Se eligió **arquitectura** y no auditoría: no había revisión en los últimos 7 días.
- Página con las 3 mejoras y dibujos antes/después: `docs/arquitectura/mejoras-2026-12-03.html`. Preguntas y respuestas del grilling (contestadas por Opus, aceptadas de antemano por el dueño): `docs/arquitectura/grilling-2026-12-03.md`.
- PR 8 (docs), PR 9 libreta `sesiones.ts`, PR 10 portero `portero.ts`, PR 11 parte del día `jornada-pasos.ts`. CI verde en los 4. `handler.ts` bajó de 441 a 344 líneas y quedó como repartidor.
- Único cambio de comportamiento: en una conversación de `/importar` el permiso de administrador se revisa en cada paso (antes solo al tocar SÍ).
- **Pendiente:** redesplegar el bot con `npm run configurar bot` (toca producción y usa `.env`; el bot desplegado sigue andando igual porque no cambió el comportamiento). La app no se tocó (rama `claude/jolly-dewdney-1db4fd` abierta).
- Carpeta renombrada el 02/12 de `GESTION RIPIERA` a `gestion-ripiera`: no había rutas viejas dentro del repo versionado.
- Para agregar un comando nuevo al bot: una fila en `PERMISOS` (`portero.ts`) y su acción en `COMANDOS` (`handler.ts`); TypeScript no compila si falta una de las dos. Archivo nuevo del bot = sumarlo a `FUNCION` en `tools/preparar-despliegue.ts` (lo exige un test).

### Evidencia (03/12/2026)
| Qué se probó | Cómo | Resultado |
|---|---|---|
| Tests nuevos fallan antes del código | `vitest run` de `sesiones`, `portero`, `jornada-pasos` sin el módulo | Rojo ("Cannot find module") en los 3 |
| Tests del bot | `node node_modules/vitest/vitest.mjs run` archivo por archivo (sesiones 8, portero 10, jornada-pasos 8, handler 8, flujo 8, flujo-flota 22, flujo-editar 17, flujo-importar 7, flujo-requerimiento 6, seguridad 13, admin 18, invitar 11, guardar 13) | Todos verdes en Windows |
| Tipos | `tsc --noEmit` en cada PR | Sin errores |
| Despliegue | `tools/preparar-despliegue.test.ts` | Verde salvo `diferenciasDespliegue ... fines de linea` (falla conocida de Windows desde el 20/11; pasa en Linux) |
| CI | `gh pr checks` de PRs 8, 9, 10, 11, 12 y corridas de `main` | Todas `pass` |
| Página de mejoras | skill `capturas` (celular 390 px y compu 1366 px) | Se lee bien, sin errores de consola |

**No verificado:** el bot desplegado no se redesplegó (motivo: toca producción y usa las claves de `.env`). Sigue funcionando con el código anterior, que hace lo mismo. Lo cierra el dueño o la próxima sesión con `npm run configurar bot` y una prueba de `/jornada` y `/flota` en Telegram.

## 09/12/2026 - Datos reales fuera de los tests (antes de hacer público el repo)
- **Hecho:** en `core/importar-flexible.test.ts` se reemplazaron un CUIL con apellido y nombre de una nómina de ART y un teléfono que podían ser reales por valores inventados (PR 15). Barrido de CUIL en todo el repo: no hay más (los de `tools/importar-pesadas.test.ts` son inventados). Claves en toda la historia: ninguna. `datos-reales/` y `privado/` nunca se commitearon.
- **Falta:** los valores viejos siguen en la historia (commit `eadf35e`, 19/11/2026), en las 5 ramas remotas y en las copias que guardan los PRs 1 a 13. Por eso el repo **no** se pasó a público. Propuesta al dueño: repo público nuevo con `main` en un solo commit y este repo privado como archivo (`gestion-ripiera-archivo`). Espera su respuesta.
- **No rehacer:** no reescribir la historia de este repo para publicarlo; las copias de los PRs viejas igual quedarían visibles y solo el soporte de GitHub las borra. Nunca copiar datos de `datos-reales/` a tests: usar valores como `20000000001` o `261 555-0101`.

### Evidencia (09/12/2026)
| Qué se probó | Cómo | Resultado |
|---|---|---|
| Test cambiado sigue andando | `vitest run core/importar-flexible.test.ts` | 5 de 5 en verde |
| Otros CUIL en el repo | `git grep` de números de 11 dígitos que empiezan con 20/23/24/27/30/33 | Solo el reemplazado; el resto, inventados |
| Claves en la historia | `git log --all -p` buscando claves de Anthropic, GitHub, Telegram y JWT | 0 |
| Dónde están los valores viejos | `git log --all -S` y `git branch -r --contains` | Commit `eadf35e`, en las 5 ramas remotas |
## 09/12/2026 - Skill `ciclo` (planificar con tarea, carriles y criterio de término)
- Pedido del dueño: «una skill de ciclo, medible con límites, para planificar modificaciones o empezar desde cero con la app». Después pidió sumar el video «El creador de Claude Code dice que borres tus skills» (B. Cordero, 01/09/2026, sobre la entrevista a Boris Cherny).
- Del video se tomó: el plan dice **qué y hasta dónde, nunca el cómo** (tarea + carriles + criterio de término, con una forma de verificarse solo); una receta de pasos traba al modelo; ablación periódica de skills (revisión de esta el 2027-06-09). La skill pasa el filtro de las 3R: repetible (cada cambio), requisito (rutas, topes y reglas propias del repo) y repartible (otras sesiones).
- Pedido del dueño (ambición): sin techo en la tarea (los topes parten PRs, no achican la meta; `revisar` avisa si la tarea dice intentar, básico o mínimo), reescribir en otro lenguaje si mejora, código abierto (licencias libres, nada de `privado/` ni `datos-reales/` afuera) y no parar hasta que el criterio de término esté completo.
- Skill del proyecto en `.claude/skills/ciclo/` (no global: no suma a las 20). Modos **cambio** (hitos opcionales, hasta 5) y **desde-cero** (primera versión de hasta 3 funciones y hasta 6 fases, con `grilling` y `prototype` antes).
- `npm run plan -- revisar docs/planes/<plan>.md` rechaza: tarea de más de una línea, carriles sin viñetas o con topes por encima del máximo, criterio sin `comando`, `[DUDA]` abiertas y marcadores sin completar; pide visto bueno si el trabajo toca `app/` y avisa si toca producción. `npm run plan -- medir` cuenta archivos y líneas de código contra `origin/main` (8 y 300; tests y `.md` no cuentan).
- Los topes viven solo en `TOPES` (`tools/revisar-plan.ts`); un test falla si la tabla de `SKILL.md` dice otra cosa.
- Primer plan real: `docs/planes/2026-12-09-skill-ciclo.md`.
- **PR 14 sin mergear:** GitHub no corrió la CI por un problema de cobro de la cuenta («recent account payments have failed or your spending limit needs to be increased»). En local: tipos OK; todos los tests en verde salvo los dos de `preparar-despliegue` que también fallan en `main` en Windows.
- **Para el próximo trabajo** (por ejemplo, el redespliegue del bot o Ritmo en Hoy): arrancar con la skill `ciclo`.

## 09/12/2026 - Repo público nuevo (historia privada en `gestion-ripiera-archivo`)
- **Hecho:** a pedido del dueño el repo pasó a público para tener CI gratis y por la filosofía de código abierto. Como la historia vieja tenía datos reales (ver la sección anterior), no se cambió la visibilidad del repo viejo: se renombró a `gestion-ripiera-archivo` (privado, con toda la historia y los PRs 1 a 15) y se creó `gestion-ripiera` público con `main` en un solo commit (`015713f`). CI en verde en el primer push.
- PR 14 (skill `ciclo`) y PR 15 (datos inventados) entraron en ese commit y se cerraron en el archivo.
- En la carpeta local: `origin` es el repo público y `archivo` el viejo. Las ramas viejas (`feat/core-jornada`, `claude/jolly-dewdney-1db4fd`, `claude/video-v3-opus-67f843`, `worktree-demo-*`, `claude/dreamy-liskov-f18555`) siguen la historia vieja y apuntan a `archivo`.
- **Guardia:** `.git/hooks/pre-push` (local, no versionado) bloquea cualquier push al repo público de una rama que tenga la raíz de la historia vieja (`111626b`).
- **No rehacer:** no subir ramas viejas a `origin`. Para seguir una de ellas: rama nueva desde `origin/main` y traer los cambios con `git diff archivo/main...<rama> | git apply` o `git cherry-pick`, revisando que no traigan datos reales. Datos personales reales nunca en tests ni en docs.

### Evidencia (09/12/2026)
| Qué se probó | Cómo | Resultado |
|---|---|---|
| Árbol publicado sin los datos reales | `git grep` de los valores viejos y revisión de binarios y planilla | Ninguno; planilla en blanco; sin `datos-reales/` ni `privado/` |
| CI del repo público | `gh run watch` del primer push | `success` (tipos y todos los tests en Linux) |
| Guardia anti-fuga | `pre-push` con rama vieja → público, commit nuevo → público, rama vieja → archivo | Bloquea, pasa, pasa |
| Repo viejo | `gh repo view` | `gestion-ripiera-archivo`, `PRIVATE` |

## 09/12/2026 - Comportamiento de la app según los videos
- **Hecho:** se miraron `ripiera.mp4`, `app-real.mp4` y `trabajo1-liviano.mp4` (carpeta local `video-ripiera/out/`, fuera de git) con cuadros de `ffmpeg` y el guion de `scripts/preparar*.py`. Spec medible en `docs/specs/comportamiento-app.md`: cada comportamiento con video y segundo, cómo se comprueba (test o captura) y una tabla ya está / distinto / falta con `archivo:línea`. Plan: `docs/planes/2026-12-09-comportamiento-app.md`. No se tocó código.
- **Las 3 diferencias más importantes:** (1) el bot hace escribir el horario de la parada y vuelve a preguntar la planta en el texto libre; (2) CORREGIR descarta todo en vez de dejar corregir; (3) Hoy no dice «N h produjo · M h paró», no tiene el aviso de datos de ejemplo y el ejemplo usa 10 h y «PC-950». Después: gastos y movimientos (etapa 3).
- **Falta:** un plan propio (skill `ciclo`) por cada arreglo. Los videos son del 19-20/11: donde chocan con decisiones posteriores (12 h, CF-27, clima y detalle por hora en Hoy) manda la decisión.
- **No rehacer:** no subir cuadros ni videos al repo; los cuadros se sacan de nuevo con `ffmpeg -vf "fps=1/3,...,tile=6x1"` en el scratchpad.

## 09/12/2026 - Bot redesplegado (refactor del 03/12 en producción)
- Pedido del dueño: «redesplegá el bot con la skill ciclo». Plan: `docs/planes/2026-12-09-redespliegue-bot.md` (`revisar` → `OK`).
- **Hallazgo:** el primer `npm run configurar bot` falló con `status 'INACTIVE'`: Supabase gratis había **pausado** el proyecto `ripiera` por 7 días sin uso. O sea, el bot **no estaba contestando**, no "seguía andando igual". Se restauró por la API de gestión (gratis, sin borrar datos, unos 3 minutos) y el segundo deploy salió bien. El otro proyecto de la cuenta (`gestion-ripiera`) sigue pausado: no se tocó.
- **Hecho:** función `telegram-bot` desplegada desde `main` (`d67cdd7`) con 23 archivos, secretos cargados, webhook conectado a `@ripiera_bot`.
- **Prueba en Telegram hecha** por el dueño (09/12, 09:45 hora local): `/jornada` pregunta las horas de la jornada con botones (10, 12 y 14 h) y `/flota` muestra los tipos de equipo con su conteo del día. El bot se llama «arenita» (`@ripiera_bot`); «Planta_Aridos» es otro bot, que no sale de este repo.
- **Menú de comandos agregado** (pedido del dueño, «Sí»): antes estaba vacío (el código nunca llamaba a `setMyCommands`). Ahora `npm run configurar telegram` lo carga en tres alcances: todos (6 comandos), administradores de grupo (9) y chat del dueño (11). `/importar` y `/invitar` no aparecen en grupos porque tienen datos personales. Los textos están en `MENU` (`tools/telegram.ts`), atados por tipo a `PERMISOS`. Plan: `docs/planes/2026-12-09-menu-comandos-bot.md`. No tocó la función, así que no hubo que redesplegar.
- **Ojo:** si el bot pasa 7 días sin mensajes, Supabase lo vuelve a pausar. Cómo restaurar: `docs/despliegue.md`, «Si algo falla».

### Evidencia (09/12/2026)
| Qué se probó | Cómo | Resultado |
|---|---|---|
| Valores de `.env` | `npm run configurar revisar` | 7 de 7 `listo` (sin mostrarlos) |
| Proyecto prendido | API de gestión, `POST /restore` y `GET /projects/<ref>` | `INACTIVE` → `COMING_UP` → `ACTIVE_HEALTHY` (12:29 UTC) |
| Despliegue | `npm run configurar bot` | `Deployed Functions` y `Bot desplegado en …/telegram-bot` |
| Telegram | `npm run configurar telegram` y `getWebhookInfo` | Token válido, webhook a la función, 0 pendientes, sin errores |
| La función arranca | `POST` sin secreto a la URL del bot | `401 no autorizado` (rechaza a desconocidos) |
| `.deploy` al día | `vitest run tools/preparar-despliegue.test.ts` | «.deploy local esta al dia» en verde; 9 de 10 (el de fines de línea falla solo en Windows desde el 20/11) |
| Sin código nuevo | `npm run plan -- medir` | 0/8 archivos, 0/300 líneas |
| Bot en Telegram | El dueño manda `/jornada` y `/flota` a @ripiera_bot | Contestan: botones de horas y tipos de equipo |
| Tests del menú en rojo antes del código | `vitest run tools/telegram.test.ts` sin `MENU` | 5 fallan («is not a function»), 5 pasan |
| Tests del menú después | `vitest run tools/telegram.test.ts` y `tsc --noEmit` | 11 de 11 en verde, sin errores de tipos |
| Menú cargado | `npm run configurar telegram` y `getMyCommands` por alcance | 6, 9 y 11 comandos, con `/jornada` y `/flota` primero |
| Topes del menú | `npm run plan -- medir` | 2/8 archivos, 53/300 líneas (tope del plan: 80) |
| El dueño ve el menú | Escribe `/` en el chat con arenita | «Sí, aparece» (09/12) |

## 09/12/2026 - Chat de Producción Planta exportado el 09/12
- Pedido del dueño: «sumo chat exportado de la producción diaria». Plan: `docs/planes/2026-12-09-chat-produccion-planta.md` (`revisar` → `OK`). Detalle con nombres: `privado/continuidad.md`.
- **Qué trae:** solo texto (sin fotos ni audios), del 17/11 al 09/12/2026, 95 mensajes útiles de 6 personas. Son los partes diarios del grupo: stock en m3 por material, asistencia, paladas producidas y bateas despachadas por material, parte horario de la planta (arranque, paradas y motivo, litros de gasoil del generador), viajes de los camiones (zaranda, acopio, destape) y viajes de agua del regador.
- **Hallazgos:** (1) este teléfono exporta la fecha corta (`17/11/26 20:17`) y el lector solo entendía `17/11/2026, 8:17 p. m.`: habría cargado 0 mensajes. (2) Los autores llevan «HSV» al final y en la base ya estaban sin eso: se habrían creado personas repetidas. Arreglado los dos, con tests. También se saltean los mensajes eliminados y vacíos.
- **Nuevo:** `npm run chat simular [ruta]` muestra qué entraría (mensajes nuevos y personas nuevas) sin escribir en la base. Contra la base real: 94 nuevos, 0 personas nuevas; el chat viejo da 0 nuevos (no duplica).
- **Carga hecha** con el OK del dueño («Sí, cargalos», 09/12): 94 mensajes nuevos, 0 personas nuevas; repetirla da 0 nuevos. El chat en la base pasó de 515 a 609 mensajes `importado`.
- **Falta:** reconocer los partes diarios para pasar los números a sus tablas (stock, producción, despachos, paradas, gasoil); hoy quedan como texto (`importado`).
- **No rehacer:** no copiar textos del chat a tests; los tests usan «Ana Test HSV» y parecidos.
- **Persona repetida unida** (pedido del dueño, 09/12): una misma persona tenía dos fichas, una con DNI y otra creada por el chat viejo con la empresa al final del nombre. Sus 57 mensajes pasaron a la ficha con DNI y la repetida se borró (no tenía DNI, teléfono, Telegram ni etiquetas), en una sola transacción y anotado en `cambios_admin`. Volver a simular los dos chats da 0 nuevos y 0 personas nuevas. Nombres en `privado/continuidad.md`.

### Evidencia (09/12/2026)
| Qué se probó | Cómo | Resultado |
|---|---|---|
| Tests nuevos en rojo antes del código | `vitest run tools/importar-chat.test.ts tools/chat-crudo.test.ts` | 4 fallan, 12 pasan |
| Tests después | el mismo comando y `npm run tipos` | 16 de 16; sin errores de tipos |
| Todo el repo en Windows | `vitest run` | 537 pasan; fallan los 4 archivos de `app/` (sin `app/node_modules` en el worktree) y el de fines de línea conocido |
| CI | `gh pr checks 8 --watch` | `pass`; mergeado con `--rebase` |
| Topes | `npm run plan -- medir` | 3/8 archivos, 78/300 líneas (tope del plan: 120) |
| Prueba sin guardar | `npm run chat simular` (chat nuevo y chat viejo) | 94 nuevos y 0 personas nuevas; el viejo, 0 nuevos |
| Carga real | `npm run chat cargar <ruta>` | 94 nuevos, 0 personas nuevas |
| Sin duplicar | `npm run chat cargar` otra vez y `npm run chat informe` | 0 nuevos; 609 mensajes en total |
## 09/12/2026 - Reconocer los partes diarios del chat (hito 1 de 2)
- Pedido: que los partes del grupo de producción pasen a sus tablas sin IA, mostrando antes qué se carga. Plan: `docs/planes/2026-12-09-partes-diarios.md` (`revisar` → `OK`).
- **Hecho (hito 1):** `tools/partes.ts` reconoce stock (m3), producción (paladas), despacho (bateas), parte horario (paradas con motivo, sin contar desayuno ni almuerzo; gasoil del generador; horas de la jornada), viajes por camión (`VL-09`, `VL-10`: zaranda, acopio, destape, grilla, rechazo, desacopio) y agua del regador; la asistencia solo se muestra (no hay tabla). `npm run chat partes <ruta>` lo muestra día por día, sin tocar la base. 23 tests con datos inventados (vistos en rojo antes).
- **Lo dudoso no se propone, sale como aviso:** material repetido en un stock, día de la semana que no coincide con la fecha, total de viajes que no da, dos partes del mismo camión el mismo día, despacho en paladas, material que no existe (tierra de embanque, crudo). Dos partes de producción o despacho del mismo día se suman (decisión 6.7).
- **Con el chat del 09/12:** 245 filas propuestas (stock 37, producción 63, despachos 34, paradas 24, consumos 32, jornadas 14, viajes 41), 15 avisos y 1 mensaje sin reconocer.
- **Falta (hito 2, PR aparte porque el 1 ya usa 275 de 300 líneas):** `tools/partes-carga.ts`: elegir la planta (no se adivina: la elige el dueño), crear jornadas con sus horas, escribir todo en una transacción sin duplicar (`stock_diario` único por planta, fecha y material; si la jornada ya tiene filas de esa tabla, no se carga) y `npm run chat partes-cargar <ruta> <planta>`. Viajes a `movimientos` (`origen` = interno, `destino`, `unidad = 'viajes'`). Después: mostrarle al dueño la prueba y esperar su OK antes de escribir en producción.
- **No rehacer:** no copiar textos del chat a tests. Los tests de `app/` no cargan en un worktree sin `npm ci` dentro de `app/`: no es un fallo del cambio.

## 09/12/2026 - Autor del chat que es un número de teléfono
- Problema: tras unir en la base la ficha de un número con la persona que tiene ese mismo teléfono cargado, re-simular el chat viejo daba «Nuevos: 98, Personas nuevas: 1»: el importador reconocía a la persona por nombre, no por teléfono, y volver a cargarlo habría duplicado mensajes. Plan: `docs/planes/2026-12-09-autor-por-telefono.md` (`revisar` → `OK`).
- **Hecho:** `buscarPersona` (`tools/importar-chat.ts`), si el autor empieza con «+», busca la persona con el mismo teléfono comparando los últimos 10 dígitos (sin `+54 9`, espacios ni guiones). Un teléfono con menos de 10 dígitos no se compara. 4 tests con datos inventados («Ana Test», `+54 9 261 555-0101`), vistos en rojo antes del código.
- **No rehacer:** el chat viejo NO se volvió a cargar (no hacía falta: la simulación da 0 nuevos).

### Evidencia (09/12/2026)
| Qué se probó | Cómo | Resultado |
|---|---|---|
| Línea base (antes del arreglo) | `npm run chat simular datos-reales/chat-whatsapp.txt` | 98 nuevos, 1 persona nueva (el número) |
| Tests nuevos en rojo | `vitest run tools/importar-chat.test.ts` | 3 fallan, 10 pasan |
| Tests después | `vitest run tools/importar-chat.test.ts tools/chat-crudo.test.ts` | 20 de 20 |
| Chat viejo | `npm run chat simular datos-reales/chat-whatsapp.txt` | 499 leídos, 0 nuevos, 0 personas nuevas |
| Chat de Producción Planta | `npm run chat simular datos-reales/chat-produccion-planta-2026-12-09/produccion-planta.txt` | 95 leídos, 0 nuevos, 0 personas nuevas |
| Topes | `npm run plan -- medir` | 1/8 archivos, 11/300 líneas (tope del plan: 30) |

## 09/12/2026 - La app para probar en el celular y la compu (GitHub Pages)
- Pedido del dueño: «¿ya tenemos la app para probar?» y después «publicar». Plan: `docs/planes/2026-12-09-app-para-probar.md` (`revisar` → `OK`).
- **Estado encontrado:** la app de `main` arma bien su versión web; con Supabase pide mail y clave (pantalla Ingresar) y sin Supabase muestra datos de ejemplo. Supabase: proyecto activo, registro abierto **apagado** y 1 usuario creado (revisado por la API de gestión y la base, sin imprimir claves).
- **Hecho:** `.github/workflows/pages.yml` publica la app en `https://luismarceloescudero-debug.github.io/gestion-ripiera/` en cada cambio de `app/` o `core/` en `main`; `app/app.config.js` pone la subcarpeta con `EXPO_BASE_URL` (sin la variable no cambia nada). Pasos en `docs/despliegue.md` (C.4).
- **No rehacer:** en Git Bash de Windows, `EXPO_BASE_URL=/gestion-ripiera` se convierte en `C:/Program Files/Git/gestion-ripiera`; armarla a mano desde PowerShell. Las capturas de Hoy necesitan unos 4 s de espera (animaciones) o salen en blanco.
- **Visto en las capturas (para otra tarea):** en la compu la escena de Hoy ocupa toda la pantalla y el «1850 tn» se monta sobre «ARENA LAVADA».
- **Publicada el 09/12** (PR 13): Pages prendido con origen GitHub Actions y variables `PAGES_ACTIVO`, `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` cargadas en el repo. El usuario de la app es el mail del dueño; todavía no entró nunca. La app no maneja el enlace de «recuperar clave» (`detectSessionInUrl: false`): si el dueño no recuerda la clave, hay que resolverlo en otra tarea.

### Evidencia (09/12/2026)
| Qué se probó | Cómo | Resultado |
|---|---|---|
| Plan | `npm run plan -- revisar` | `OK` |
| Versión web en subcarpeta | `expo export --platform web` con `EXPO_BASE_URL` (PowerShell) | Sin errores, rutas `/gestion-ripiera/_expo/...` |
| Capturas locales | Playwright con 4 s de espera, celular y compu | Ingreso (real) y Hoy (ejemplo) sin errores de consola |
| Topes | `npm run plan -- medir` | 2/8 archivos, 59/300 líneas |
| CI del PR 13 | `gh pr checks 13 --watch` | `verificar` pass |
| Publicación | `gh run watch` de «Publicar app web» | Completa |
| Enlace | `curl -sI https://luismarceloescudero-debug.github.io/gestion-ripiera/` | `HTTP/1.1 200 OK`; capturas: pantalla Ingresar en celular y compu, sin errores |
| Ingreso con datos reales | — | **Sin verificar**: necesita la clave del dueño |

## 09/12/2026 - Partes diarios, hito 2: la carga en la base
- Pedido del dueño: «Sí, cargar partes». Plan: `docs/planes/2026-12-09-partes-diarios.md` (hito 2).
- **Hecho:** `tools/partes-carga.ts` (`cargarPartes`): crea la jornada de la planta elegida si falta (horas del parte de horario, si no 12), escribe stock, producción (en paladas), despachos, paradas, consumos y viajes en una transacción y sin duplicar; con `simular` solo cuenta. CLI: `npm run chat partes <ruta> <planta>` (prueba contra la base) y `partes-cargar <ruta> <planta>`. 8 tests con PGlite vistos en rojo antes del código.
- **Prueba sin guardar contra la base real (09/12):** chat de Producción Planta (17/11 al 07/12) → 246 filas nuevas y 15 avisos (lo dudoso no se carga). El chat viejo (16/02 al 17/11) → 925 filas pero 467 avisos: no conviene cargarlo sin revisar.
- **Falta:** que el dueño elija la planta y dé el OK para escribir en producción. La app muestra la producción en toneladas: con paladas, Hoy e Historia van a mostrar 0 tn hasta saber cuántas tn lleva una palada.
- **No rehacer:** la base estaba vacía de jornadas, producción y stock al 09/12; cargar dos veces no duplica (test y conteo `Ya estaban`).
- **Cargado el 09/12 en la planta Dibaco**, que eligió el dueño. Según su esquema, son dos zarandas Dibacco (PA07 y PA04) que alimentan el lavado. En la base es una sola planta y los partes informan el total de las dos: no se repartió nada. Se cargaron 246 filas (jornadas 15, stock 37, producción 63, despachos 34, paradas 24, consumos 32, viajes 41) del 17/11 al 07/12; repetir la prueba da `0 filas nuevas`. `resumen_diario` del 07/12: jornada 12 h, 0,83 h parada por mantenimiento y stock de 3 materiales; `tn_producidas` 0 porque la producción está en paladas.
- **Falta:** las tn por palada, para que Hoy e Historia muestren toneladas, y decidir si PA07 y PA04 se cargan como equipos. El chat viejo sigue sin cargar (467 avisos).

### Evidencia (09/12/2026, partes)
| Qué se probó | Cómo | Resultado |
|---|---|---|
| Tests de la carga | `vitest run tools/partes-carga.test.ts` | Rojo sin código; 8/8 con código |
| Todo el repo | `npm test` (Windows) | 620 pasan; falla solo el de fines de línea conocido |
| CI del PR 15 | `gh pr checks 15` | `verificar` pass |
| Prueba sin guardar | `npm run chat partes <chat> Dibaco` | 246 nuevas, 0 ya estaban |
| Carga real | `npm run chat partes-cargar <chat> Dibaco` | 246 cargadas |
| No duplica | repetir `npm run chat partes <chat> Dibaco` | `0 filas nuevas`; ya estaban 246 |
| Lo que lee la app | `resumen_diario(Dibaco, 07/12)` | 12 h, 0,83 h parada, stock de 3 materiales, 0 tn |
| Ver los datos en la app con usuario | — | **Sin verificar**: necesita la clave del dueño |

## 09/12/2026 - Dos plantas Dibacco (PA07 y PA04), 50/50, y toneladas por palada
- Pedido del dueño: «son dos plantas, 50/50 por ahora, y salvo que se indique expresamente en los mensajes»; «las paladas son todas de 2 m3»; PA07 es DIBACCO DB900 y PA04 DIBACCO DB600. Plan: `docs/planes/2026-12-09-dibacco-dos-plantas.md` (`revisar` → `OK`).
- **Decisión (qué se reparte):** producción y despachos, mitad y mitad (salvo que el mensaje nombre PA07/DB900 o PA04/DB600: va entero a esa); jornada, paradas y stock, en las dos (paró el patio entero; el stock es la foto del patio); gasoil del generador y agua del regador, una sola vez en PA07 (consumos del patio: no se cuentan dos veces); viajes de camiones, una vez (no tienen planta).
- **Hecho en código (PR 17):** migración `0011` (renombra `Dibaco` → `Dibacco PA07` con el mismo id, crea `Dibacco PA04`, equipos PA07/PA04, reparte lo cargado, material `tierra de embanque`, función `tn_de` que calcula las tn al sumar: palada × 2 m3 × 1,55 tn/m3, m3 × 1,55; `resumen_diario` la usa; `produccion.tn` queda vacía salvo que se informe en tn); `cargarPartes` acepta varias plantas; el bot ofrece las dos plantas (test: la lista del bot = la de la base); `tools/consultar.ts` de solo lectura.
- **Densidad:** 1,55 tn/m3, confirmada por el dueño el 09/12 (en el esquema hay otra celda con 1700 sin nombre: no se usa). El dueño pidió «calcular después en los totales y agregar equivalencias visible»: por eso las tn no se guardan por fila (primero se había hecho un disparador que las guardaba; se cambió antes de mergear).
- **Falta (otro PR, toca `app/`):** Historia suma `produccion.tn` en la app (`produccionPorDia`): tiene que calcular con la misma cuenta; y mostrar a la vista «1 palada = 2 m3 ≈ 3,1 tn». Lleva capturas en celular y compu y el visto bueno del dueño.
- **Dudosos:** el dueño aprobó cargar los 12 como se propusieron (09/12). Script con datos reales en `privado/dudosos.ts` (no sube): prueba sin guardar por defecto, `--cargar` para escribir, sin duplicar.
- **Hecho en producción (09/12):** `0011` aplicada (`npm run configurar base`); la planta `Dibaco` pasó a `Dibacco PA07` y se creó `Dibacco PA04`, 15 jornadas cada una, 2.750,5 paladas cada una; equipos PA07 y PA04 cargados. Los 12 dudosos, cargados (26 filas) con `privado/dudosos.ts --cargar`. Bot redesplegado (`npm run configurar bot`) con los botones de las dos plantas.
- **Para cargas futuras:** `npm run chat partes-cargar <ruta> "Dibacco PA07" "Dibacco PA04"`.
- **No rehacer:** la migración ya parte las cantidades a la mitad; no volver a cargar el chat en `Dibaco` (ya no existe). La prueba de la migración contra la base real se hace dentro de una transacción deshecha (`privado/probar-0011.ts`).

### Evidencia (09/12/2026, hasta ahora)
| Qué se probó | Cómo | Resultado |
|---|---|---|
| Plan | `npm run plan -- revisar` | `OK` |
| Tests nuevos en rojo | `vitest run tools/partes-carga.test.ts tools/partes.test.ts tests/db/dos-plantas.test.ts` | 8 fallan antes del código; después 42/42 |
| Todo el repo | `vitest run` y `npm run tipos` | 581 pasan; fallan solo los 4 de `app/` (sin `app/node_modules`) y el de fines de línea conocido; tipos sin errores |
| Topes | `npm run plan -- medir` | 7/8 archivos, 220/300 líneas |
| Migración contra la base real, sin guardar | `privado/probar-0011.ts` (transacción deshecha) | 5.501 paladas → 2.750,5 por planta, 8.526,55 tn en cada una; 15 jornadas cada una; equipos PA07 DB900 y PA04 DB600 |
| CI del PR 17 | `gh pr checks 17 --watch` | `verificar` pass; mergeado con `--rebase` |
| Migración en producción | `npm run configurar base` | `Aplicados: migrations/0011_dibacco_dos_plantas.sql, politicas.sql` |
| Recargar el chat no duplica | `npm run chat partes <chat> "Dibacco PA07" "Dibacco PA04"` | `0 filas nuevas`; ya estaban jornadas 30, stock 74, producción 126, despachos 72, paradas 48, consumos 32, viajes 41 |
| Dudosos, prueba sin guardar | `privado/dudosos.ts` | 26 filas nuevas |
| Dudosos, carga real y repetición | `privado/dudosos.ts --cargar` y otra vez sin `--cargar` | 26 cargadas; después `0 filas nuevas`, ya estaban 26 |
| Toneladas que ve la app (Hoy) | `resumen_diario(<planta>, '2026-12-07')` | 840,10 tn en cada planta (542 paladas ÷ 2 × 3,1) |
| Parada del 04/12 | `resumen_diario(<planta>, '2026-12-04')` | 3,25 h paradas en cada planta (incluye la hora aproximada) |
| Equipos | `tools/consultar.ts` | PA07 DIBACCO DB900 en Dibacco PA07; PA04 DIBACCO DB600 en Dibacco PA04 |
| Bot | `npm run configurar bot` | `Deployed Functions.`; el paquete trae `PLANTAS = [Dibacco PA07, Dibacco PA04, Lavado de arena]` (desde el 15/12, sin Tecmaq) |
| Ver las tn en la app con usuario | — | **Sin verificar**: necesita la clave del dueño. Historia todavía suma `produccion.tn` (vacía): muestra 0 hasta el PR de `app/` |

## 15/12/2026 - Spec del checklist del bot
- Pedido del dueño: preguntas del bot para que no haya confusiones si el trabajo pasa a Telegram. Spec: `docs/specs/checklist-bot.md` (por persona: `/jornada`, `/viajes`, `/agua`, `/despacho`, `/combustible` aparte, `/novedad`; equipos nuevos con [Otro / agregar] y altas, bajas y traslados de equipos entre plantas (1 en San Juan, 4 en Mendoza); medidas: palada 2 m3, batea 20 m3 solo para stock y despacho).
- También del 15/12: PR 19 (horas «7.10am» en los partes horarios; el chat viejo bajó de 541 a 445 avisos).
- **Falta:** construirla por partes (orden al final de la spec), cada una con su plan `ciclo`.

## 15/12/2026 (noche) - Estructura de la Ripiera (tarea programada 1 de 3): HECHA en código, falta el OK del dueño para la base y el bot
**Qué se hizo** (plan `docs/planes/2026-12-15-estructura-ripiera.md`)
- «Ripiera» es el lugar que agrupa las plantas: un texto (`LUGAR` en `core/checklist.ts`), sin tablas. El bot pregunta «¿De qué planta de la Ripiera es el parte?».
- Tecmaq fuera de la lista del bot (`PLANTAS` = Dibacco PA07, Dibacco PA04, Lavado de arena), del seed y de los tests.
- Migración `supabase/migrations/0012_estructura_ripiera.sql`: columnas `plantas.activa` y `equipos.capacidad`; borra Tecmaq si nada la usa (si algo la usa, queda `activa = false`); suma `TRIT-PA04` (trituradora, en PA04) y `TORN-1`, `TORN-2`, `TORN-3` (tornillos lavadores de 110, 110 y 180 m3/turno, en el lavado), con marca y modelo «a confirmar». Repetirla no duplica ni pisa lo cargado a mano.
- Paradas y roturas del bot: cada planta muestra solo sus equipos (PA07: planta zaranda DB900, tolva, cargadora; PA04: planta zaranda DB600, trituradora, tolva, cargadora; lavado: tornillos 1-3 y cinta de lavado). El botón se guarda con el interno de la base (no crea equipos repetidos).
- La zaranda NO se separó de su planta (sigue el equipo «PLANTA ZARANDA»): lo decide el dueño.
- `app/` no se tocó: la app lee las plantas de la base, así que Tecmaq desaparece sola al aplicar la migración. Un título «Ripiera» en la app va en un PR de app con capturas.

**Evidencia**
| Qué | Cómo | Resultado |
|---|---|---|
| Tests nuevos en rojo antes del código | `npx vitest run core/checklist.test.ts tests/db/estructura-ripiera.test.ts tests/db/dos-plantas.test.ts` | 5 fallas (commit de tests aparte) |
| Todo en verde | `npx vitest run` | 591 pasan; 1 falla conocida de fines de línea de `preparar-despliegue` (Windows) |
| Tipos | `npm run tipos` | sin errores |
| Topes | `npm run plan -- medir` | 4/8 archivos, 58/300 líneas |
| Migración contra la base real, sin guardar | script privado en transacción deshecha | Tecmaq (0 jornadas, 0 equipos, 0 stock) se borra; 4 equipos nuevos; repetirla deja 4; después Tecmaq sigue y no existe la columna `activa`: la base no cambió |

**Qué tiene que aprobar el dueño a la mañana** (en este orden)
1. Aplicar la migración: desde la carpeta principal, `npm run configurar base` → aplica la 0012. Comprobar: en la app ya no aparece Tecmaq.
2. Redesplegar el bot: `npm run configurar bot` → `Deployed Functions.`. Comprobar en Telegram: `/jornada` ofrece las 3 plantas y, en PA04, la parada muestra «Trituradora».
3. Decidir si la zaranda va como equipo aparte de cada planta Dibacco (hoy es uno solo, «PLANTA ZARANDA»).
4. Pasar marca, modelo e interno real de la trituradora y de los 3 tornillos (hoy «a confirmar»); se cargan con `/editar` → Equipos.

## 16/12/2026 (madrugada) - Chat viejo con las reglas del dueño (tarea programada 2 de 3): HECHO en código, NO cargado
**Qué se hizo** (plan `docs/planes/2026-12-16-reglas-chat-viejo.md`)
- `tools/partes.ts` aplica las reglas del dueño del 15/12: paladas sin material = **crudo** (las dos Dibacco, 50/50 al cargar); la **batea nunca es producción** (va a consultas: «¿es despacho?»); ripio sin medida = 6/25 sin aviso; parada sin hora = hora del mensaje con 1 h aproximada y la pregunta de cuánto duró, salvo publicada al final del turno (18 a 7 h: consulta, no se carga); regador VW = `MX-89`, Scania = `MX-63` (el agua queda con su camión).
- Formatos del chat viejo que antes se perdían sin avisar: material en un renglón y paladas en el siguiente, «a lavada : 8 bateas», stock en m3 dentro del parte, «PRODUCCIÓN:» y «DESPACHADO» con signos, lista de equipos (se ignora). Las paladas sueltas («61 paladas arena lavada») ahora son producción; las de «la cargadora» siguen sin cargarse (decisión del 09/12).
- **No se descarta nada:** cada cosa sin cargar queda como **consulta del mensaje**, con autor, día, hora, texto y la pregunta. `npm run chat consultas <ruta> <salida.html>` arma la página (una sección por autor, índice arriba, fotos y audios aparte). La charla (ok, gracias, emojis) solo se cuenta.
- Migración `supabase/migrations/0013_material_crudo.sql` (NO aplicada): suma el material `crudo`. Sin ella, la carga avisa «el material crudo no está en la base» y no carga esas filas.
- Avisos (chat viejo): antes 365 + 81 sin reconocer (los «445»); ahora 461 + 78, pero 172 de esos son renglones que antes se perdían callados. En las mismas categorías de antes bajan de 365 a 289. Filas propuestas: 845 → 1006 (producción 257 → 345, stock 54 → 115). Consultas: 245 mensajes de 7 personas.

**Evidencia**
| Qué | Cómo | Resultado |
|---|---|---|
| Tests nuevos en rojo antes del código | `npx vitest run tools/partes.test.ts tools/partes-carga.test.ts tools/consultas.test.ts` | 16 fallas, después 3 más (formatos); commits de tests aparte |
| Todo en verde | `npx vitest run tools tests` | 252 pasan; 1 falla conocida de fines de línea de `preparar-despliegue` (Windows). Los de `app/` necesitan `app/node_modules` (en la CI sí) |
| Tipos | `npm run tipos` | sin errores |
| Topes | `npm run plan -- medir` | 5/8 archivos, 260/300 líneas |
| Simulación sin planta (no toca la base) | `npm run chat partes datos-reales/chat-whatsapp.txt` | 1006 filas, 461 avisos, 245 consultas, 13 de charla |
| Página de consultas | captura celular (375 px) y compu (1366 px) | se lee; índice por autor arriba |
| Detalle de los datos | — | en `privado/continuidad.md` (16/12) |

**Qué tiene que aprobar el dueño a la mañana** (en este orden)
1. Mirar en el celular `privado/consultas-chat-viejo-por-autor.html`: un botón por persona; en cada mensaje, el día, la hora, el texto y la pregunta. Ir preguntando (marcando el mensaje en WhatsApp o reenviando una captura).
2. Mirar `privado/carga-chat-viejo-propuesta.txt`: lo que se cargaría en Dibacco PA07 y en Dibacco PA04.
3. Si está de acuerdo: aplicar las migraciones con `npm run configurar base` (aplica 0012 y 0013).
4. Con su OK, cargar: `npm run chat partes-cargar datos-reales/chat-whatsapp.txt "Dibacco PA07" "Dibacco PA04"`. Repetirlo tiene que dar 0 filas nuevas.
5. Lo que respondan los autores se corrige después, mensaje por mensaje.

## 16/12/2026 (madrugada) - Checklist del bot, parte 1 (tarea programada 3 de 3): HECHO en código, bot NO redesplegado
**Qué se hizo** (plan `docs/planes/2026-12-16-checklist-viajes.md`, punto 1 del «Orden sugerido» de `docs/specs/checklist-bot.md`)
- **CORREGIR cambia una sola línea** (diferencia 2 de `docs/specs/comportamiento-app.md`, resuelta). En el resumen de `/jornada` (y del texto libre), CORREGIR ya no descarta: muestra las líneas numeradas con un botón por línea y [Volver al resumen]. Al elegir una pide el dato nuevo en la misma unidad (cantidad, litros, horario «13:00 a 14:30» o estado del equipo) o [Borrar línea], y vuelve al resumen con SÍ / CORREGIR sin tocar las demás. Código: `supabase/functions/telegram-bot/jornada-pasos.ts`.
- **`/viajes` para choferes de volcador** (`core/viajes.ts`): camión con botones (internos activos de tipo `CAMIÓN VOLCADOR` de la base) + [Otro / agregar] (escribe el interno; queda `VL-12`, con guion y mayúsculas); destino [Zaranda] [Acopio] [Destape] [Rechazo] [Desacopio arena lavada] [Grilla]; cantidad (número entero) y «¿Otro destino?». El mismo destino dos veces se suma. El bot muestra el total y [SÍ] / [CORREGIR] (CORREGIR: cambiar el camión o la cantidad de un destino; 0 saca la línea).
- Se guarda en `movimientos` (origen = interno, destino en minúsculas como el chat, cantidad, unidad `viajes`, nota `bot /viajes`). **Si se repite el mismo camión, día y destino no se duplica: queda la cantidad nueva** (decisión de esta tarea: el último parte del chofer manda, así un error se arregla mandándolo de nuevo). `guardarViajes` en `guardar.ts`.
- `/viajes` sumado al menú de Telegram (`tools/telegram.ts`) y `core/viajes.ts` a la lista del despliegue (`tools/preparar-despliegue.ts`; sin eso el bot desplegado no arrancaba).
- No hace: dar de alta el camión escrito con [Otro / agregar] (eso es el punto 2 de la spec, «a confirmar»).

**Evidencia**
| Qué | Cómo | Resultado |
|---|---|---|
| Plan | `npm run plan -- revisar docs/planes/2026-12-16-checklist-viajes.md` | OK |
| Tests nuevos en rojo antes del código | `npx vitest run core/viajes.test.ts .../jornada-pasos.test.ts .../flujo-viajes.test.ts .../flujo.test.ts` | 9 fallas + `core/viajes.test.ts` sin módulo (commit `test:` aparte) |
| Tests nuevos en verde | mismos archivos | 10 + 13 + 3 + flujo en verde |
| Todo | `npx vitest run tools supabase core tests` | 628 pasan; 1 falla conocida de fines de línea de `preparar-despliegue` (Windows). Los de `app/` necesitan `app/node_modules` (en la CI sí) |
| Tipos | `npm run tipos` | sin errores |
| Topes | `npm run plan -- medir` | 7/8 archivos, 229/300 líneas |
| CI y merge | `gh pr checks --watch` | ver el PR |
| Bot en Telegram | — | **sin verificar**: no se redesplegó (espera el OK del dueño) |

**Qué tiene que hacer el dueño a la mañana** (en este orden)
1. **Dar el OK para redesplegar el bot.** Ojo: el redespliegue lleva también lo de la tarea 1 (Trituradora, sin Tecmaq), así que primero va la migración de esa tarea (paso 1 de la sección «Estructura de la Ripiera»: `npm run configurar base`).
2. Desde la carpeta del proyecto: `npm run configurar bot` → tiene que decir `Deployed Functions.`
3. `npm run configurar telegram` → carga el menú; al escribir «/» en Telegram aparece `/viajes — Cargar los viajes del volcador por destino`.
4. **Probar `/viajes`** en el chat privado con el bot:
   - Escribí `/viajes` → «¿Con qué camión hiciste los viajes? Tocá el interno.» y botones con los volcadores (VL-…) y [Otro / agregar].
   - Tocá un volcador → «¿A qué destino fueron los viajes de VL-…?» con 6 botones.
   - Tocá [Zaranda] → «¿Cuántos viajes a Zaranda? Escribí solo el número.» Escribí `3`.
   - → «Anotado: 3 viajes a Zaranda. ¿Otro destino?» [SÍ] [NO]. Tocá [SÍ], [Acopio], escribí `2`, tocá [NO].
   - → «Entendí esto (camión VL-…): • Zaranda: 3 viajes • Acopio: 2 viajes · Total: 5 viajes · ¿Está bien?» [SÍ] [CORREGIR].
   - Tocá [CORREGIR] → «¿Qué línea querés cambiar?» con [Camión: VL-…] [Zaranda: 3] [Acopio: 2] [Volver al resumen]. Tocá [Zaranda: 3], escribí `4` → el resumen vuelve con Zaranda 4, Acopio 2, Total 6.
   - Tocá [SÍ] → «Guardado: 6 viajes de VL-… el <fecha>.» Repetilo igual: dice que los destinos ya estaban y **no** se duplican.
   - Si era una prueba, borrá esas filas desde la app o pedime que las borre (nota `bot /viajes`).
5. **Probar CORREGIR en `/jornada`:** hacé un parte corto (12 horas, una planta, NO paró, una producción con su cantidad, Listo, Listo, Omitir, NO). En el resumen tocá [CORREGIR] → «¿Qué línea querés cambiar? 1. Producción: …» con botones [1] … [Volver al resumen]. Tocá [1] → «Escribí la cantidad nueva de … (en paladas).» Escribí otro número → vuelve el resumen con el número nuevo y las demás líneas iguales. Tocá [SÍ] → «Guardado: N dato(s).» (Si era prueba, avisame para borrarlo.)

## 16/12 (tarde) - Respuestas del dueño en el bot y el lector de partes (plan `docs/planes/2026-12-16-respuestas-del-dueno.md`)
- Bot `/viajes`: destino nuevo **Pozo** (de donde se saca el crudo). Se guarda en `movimientos` como `pozo`: **no hace falta migración** (`destino` es texto libre). Bot **NO redesplegado** (espera el OK del dueño, junto con lo de las tareas 1 y 3).
- Lector de partes (`tools/partes.ts`), reglas del dueño del 16/12:
  - arena sin aclarar = **arena común** (lavada solo si lo dice); antes iba a consulta.
  - «PLANTA LAVADO/LAVADORA N paladas» en un renglón = **crudo** que va a la zaranda (antes ese renglón se perdía sin aviso dentro del parte).
  - «6/30» = **ripio 6/25**.
  - **pozo** es destino de viajes del camión.
  - «Horas trabajadas de los equipos» (o 2+ renglones «VL 10: 7.00 a 18.30 (pozo)») = actividad: **no da filas**. Antes el parte del 15/12 inventaba «agua 45 viajes» y «VL-09 desacopio arena lavada 20» con las horas.
- Parte del 15/12 releído: queda jornada 12 h, paradas 15:45-18:00 y 18:00-19:00, gasoil 234 L. Lo que dijo el dueño (viajes VL-09 16 y VL-10 53 a zaranda, MX-63 3 de agua, trituradora parada hasta las 19:00) se carga a mano en la sesión de carga, no lo saca el lector.
- Sigue abierto: paladas de 00 a 06 h (Sergio Brino); «arena 05/07» de Cristian ahora se lee como arena común (si eran plantas, avisar).

## 16/12/2026 (madrugada) - Equipos con estado y conjuntos tractor + acoplado (tarea programada 4): PR 24 ABIERTO, espera visto bueno

**Qué se hizo** (spec `docs/specs/equipos-conjuntos.md`, plan `docs/planes/2026-12-16-equipos-conjuntos.md`)
- Pantalla Equipos: estado con fecha (Operativo / En taller / Fuera de servicio / Baja) y nota; filtro «Solo operativos»; vista «Conjuntos» con tractor + acoplado (batea o semi tanque), ejes sumados, chofer, Completo/Incompleto y «Disponibles para armar conjunto».
- Migración `supabase/migrations/0014_conjuntos.sql` (**NO aplicada**): `equipos.ejes`, `equipos.baja_en`, tabla `conjuntos` con `desde`/`hasta` y `cambiar_conjunto` (cierra el anterior, nunca borra, anota en `cambios_admin`). Política: la app lee `conjuntos` y no escribe.
- Estado de cada equipo sin columna nueva: novedad abierta de `novedades_equipo` (taller / fuera de servicio, con `abierta_en` y `nota`) o `activo = false` con `baja_en`.
- Carga de los conjuntos reales: script en `privado/` (no va a git), por defecto solo simula. Las guías de Telegram quedan para después (otra tabla, comparada con `conjuntos` por fecha).
- Ojo: la app publicada lee `ejes` y `baja_en`: **aplicar la 0014 antes de mergear el PR 24**.

**Evidencia**
| Qué | Cómo | Resultado |
|---|---|---|
| Plan | `npm run plan -- revisar docs/planes/2026-12-16-respuestas-del-dueno.md` | OK |
| Tests en rojo antes | `npx vitest run core/viajes.test.ts tools/partes.test.ts` | 7 fallas (commit `test:` aparte) |
| Tests en verde | mismos | 57 pasan |
| Todo | `npx vitest run` | 635 pasan; 1 falla conocida de fines de línea de `preparar-despliegue` (Windows) |
| Tipos | `npm run tipos` | sin errores |
| Parte 15/12 | `npx tsx tools/chat-cli.ts partes <copia en el scratchpad>` | 4 filas, sin viajes ni agua inventados |
| Topes | `npm run plan -- medir` | 2/8 archivos, 24/300 líneas |
| Bot en Telegram | — | **sin verificar**: no se redesplegó |

## 16/12 (tarde) - Base y bot redesplegados con el OK del dueño
- `npm run configurar base`: aplicadas **0012** (estructura Ripiera: sin Tecmaq, trituradora PA04 y 3 tornillos) y **0013** (material `crudo`) + políticas. La **0014** (PR 24) NO: no está en `main`.
- `npm run configurar bot` → «Deployed Functions.»; `npm run configurar telegram` → token ok (@ripiera_bot), webhook conectado, menú cargado.
- Verificado: el paquete desplegado trae «Pozo» en `/viajes`; `getWebhookInfo` sin errores (0 pendientes).
- Falta: que el dueño pruebe `/viajes` (con Pozo) y CORREGIR en Telegram, como dice la sección «16/12 tarea 3»; borrar las filas de prueba (nota `bot /viajes`).

## 16/12 (tarde) - Pantalla «Esquema» editable (pedido del dueño)
- Pestaña nueva «Esquema» (`app/src/screens/esquema.tsx`, lógica en `app/src/lib/esquema.ts`, spec `docs/specs/esquema-editable.md`).
  Pozo → tolvas Dibacco PA04/PA07 → zarandas → trituradora (#>25), ripio 6/25, lavado de arena (3 tornillos) → arena lavada y piletas 1-3.
- Cajas que se arrastran (dedo y mouse), flechas que se agregan, invierten y borran; «Volver al esquema original» con doble toque.
- Se guarda **en el aparato** (AsyncStorage/localStorage), sin migración: no necesita OK de base. Lo corregido en el celular no se ve en la compu.
  Si el dueño quiere verlo igual en todos lados: tabla nueva con RLS + `cambios_admin` (migración con su OK).
- Estado: PR abierto, espera el visto bueno del dueño con las capturas antes del merge.

## 16/12 (tarde, 2) - /viajes con origen y destino (plan `docs/planes/2026-12-16-viajes-origen-destino.md`)
- Corrección del dueño: «Pozo» NO es destino, es de donde sale el crudo; la Zaranda es la producción del día (50/50 PA07/PA04).
- Bot `/viajes`: camión → **origen** → **destino** (solo los que tienen sentido para ese origen) → cantidad → «¿Otro viaje?». Tabla en `docs/specs/checklist-bot.md`. Grilla = parrilla de descarga de las Dibacco = Zaranda (ya no es botón).
- `movimientos.interno` (migración **0015**, se puede repetir): el camión va ahí; `origen`/`destino` son lugares. Lo viejo pasa a `interno` con `origen = 'sin dato'`; «pozo» cargado como destino pasa a origen con destino `sin dato`.
- Lector de partes: el camión en `interno`; un renglón con «pozo» va a consulta (¿adónde lo llevó?); «grilla» = zaranda.
- Trituradora: la usan PA04 y PA07 (corrección del dueño): aparece en las paradas de las dos con el mismo interno `TRIT-PA04`.
- Pendiente aparte: que la app muestre los viajes a Zaranda como producción del día 50/50 (lleva capturas y visto bueno); reproceso de arena común no se cuenta como producción (para no contarla dos veces) — confirmar con el dueño.
- Para que llegue a Telegram: `npm run configurar base` (aplica 0015) y después `npm run configurar bot` y `npm run configurar telegram`, con el OK del dueño.

## 16/12 (tarde) - App: RIPIERA HORMISERV con PA04 y PA07 al 50 % (PR 27, HECHO con visto bueno)
**Qué se hizo**
- Hoy e Histórico: botones «RIPIERA HORMISERV» (Total / Dibacco PA04 / Dibacco PA07) y «Lavado de arena» aparte. Total tn = PA04 + PA07 (la base ya guarda la mitad en cada una); viajes a zaranda de `movimientos` totales y 50 % por planta; parada de un equipo que no es tipo PLANTA (trituradora) aparte, sin bajar «Trabajó»; agua y gasoil (en PA07). Lógica en `app/src/lib/ripiera.ts`. Spec `docs/specs/ripiera-hormiserv-app.md`.
- `supabase/politicas.sql`: la app puede leer `movimientos` (solo lectura con sesión).

**Qué falta**
- Nada del PR. El dueño dio el visto bueno y el OK el 16/12: `npm run configurar base` aplicó `politicas.sql` (la app lee `movimientos`; comprobado con rol authenticated: 15/12 = 69 viajes a zaranda, agua 3, gasoil 234). Lavado va adentro de la Ripiera (dueño 16/12): en el Total sus tn van aparte, sin sumar.
- Revisar en la app publicada el 15/12 cuando se redespliegue la web.

**Qué NO rehacer**
- No volver a partir las tn al sumar el Total (ya están partidas por la migración 0011). No poner viajes a zaranda en Lavado. No sumar las tn del Lavado al Total (doble conteo según el esquema).

## 16/12/2026 - Vista previa en vivo por PR (plan `docs/planes/2026-12-16-vista-previa-por-pr.md`)
- Pedido del dueño: ver cada cambio en vivo antes del merge (enlace por sesión/PR o puerto 3000).
- `pages.yml` arma `main` en la raíz y cada PR abierto del mismo repo en `/gestion-ripiera/pr-N/` con datos de ejemplo; comenta el enlace en el PR (un solo comentario, se edita) y lo borra al cerrar. Lógica y tests en `tools/vista-previa.ts`.
- En la PC: `tools/vista-local.ps1` (puerto 3000, DEMO; `-Real` con `app\.env`). Guía del dueño: `docs/vista-previa.md`.
- Desde ahora, en cada PR que toque `app/`: pasarle al dueño el enlace del comentario «Vista previa en vivo» (además de las capturas).
- HECHO (PR 32 + 34): el disparador es `workflow_run` de la CI, no `pull_request_target` (GitHub lo bloquea por defecto en repos públicos). Probado el 16/12 con el PR 35: enlace comentado, se ve en celular y compu sin errores de consola, y al cerrarlo la vista da 404 con redirección y el comentario pasa a «borrada». `tools\vista-local.ps1` probado en el puerto 3000.
- Límite conocido: en un PR cuyo push cambia `pages.yml` o `ci.yml`, el cambio vale recién tras el merge. Un PR nuevo tarda unos 5 minutos en tener vista (CI + armado).


## 16/12/2026 - Bot: /deshacer (plan `docs/planes/2026-12-16-deshacer.md`, spec `docs/specs/deshacer.md`)
**Qué se hizo**
- `/deshacer` muestra lo último que guardó **esa persona hoy** (viajes, `/flota` o parte) con SÍ / NO; con SÍ lo borra y avisa. Todo o nada: si otra carga cambió la fila después, no borra y lo dice.
- Migración **0017** (`cargas_bot`: quién, resumen, filas tocadas con antes y después, `dia`, `deshecha_en`; y `deshacer` en `cambios_admin.accion`). Se puede repetir. El borrado queda en `cambios_admin`.
- Código en `guardar.ts` (Anotador, `conCarga`, `deshacerCarga`, `ultimaCarga`), `flota.ts`, `handler.ts`, `portero.ts`, menú de Telegram. Tests: `flujo-deshacer.test.ts`.
- Un `/viajes` que reemplazó una cantidad vuelve a la cantidad anterior al deshacer (no borra la fila).

**Hecho en producción (16/12, con OK del dueño)**
- `configurar base` aplicó la 0017; `configurar bot` y `configurar telegram` hechos; webhook sin errores (0 pendientes, sin último error).
- Tip: en un worktree, `node_modules` tiene que apuntar al del repo (junction) o `configurar bot` falla por `zod`.

**Qué falta**
- Que el dueño lo pruebe en Telegram: `/deshacer` después de una carga de prueba.
- Fuera de alcance por ahora: `/editar`, `/importar`, `/invitar`.

**Qué NO rehacer**
- No ofrecer cargas de otra persona ni de otro día. Las cargas hechas antes de la 0017 no se pueden deshacer (no tienen registro).

## 16/12/2026 - La escena de Hoy con el clima del día elegido (PR feat/clima-del-dia)
- Pedido del dueño: «la pantalla principal debe reflejar el clima del día seleccionado o al menos en tiempo real».
- Hecho: `lib/escenario.ts` (clima → 10 escenarios: soleado, nublado, lluvia, tormenta, viento/zonda, niebla, nieve,
  helada, noche, sin dato), `hooks/use-clima-dia.ts` (hoy = MET en tiempo real; adelante = pronóstico MET juntado por día,
  hasta 8 días; atrás = NASA POWER, decisión 7.8), escena con polvo, bandera, copos, escarcha, charco y cartel de la
  fuente; el selector de Hoy deja ir 8 días adelante; la escena usa el ancho real (en compu ya no se corta).
  Coordenadas por defecto: Luján de Cuyo. Spec `docs/specs/clima-del-dia-en-la-escena.md`, plan `docs/planes/2026-12-16-clima-del-dia.md`.
- Recorrido para el dueño (página privada): https://claude.ai/artifact/CJCoyKLGv4azVQV1Tgqpj8
- Visto bueno del dueño el 16/12 («las capturas se ven bien»). Choques con `main` resueltos (PR 27 en `hoy.tsx` y la continuidad).
- De paso: `esquema.tsx` sin los 2 errores de `expo lint` (el arrastre ya no lee refs durante el dibujo; probado en el navegador).
- Capturas: `escenarios.py` (Playwright con MET y NASA simulados y reloj fijo) quedó en el scratchpad de la sesión.

## 16/12 — Barra de pestañas del celular que se desplaza (PR 40)
- Con 10 pestañas, en celular los rótulos se cortaban. `app/src/components/barra-pestanas.tsx` (barra con scroll horizontal, 84 px por pestaña, la activa se centra sola con `desplazamientoPestana` de `app/src/lib/pestanas.ts`); en compu no cambia (barra lateral). 4 tests, CI verde, 3/8 archivos. Capturas enviadas.
- Salió en un PR aparte del 39 porque juntos pasaban el tope de 8 archivos. Pedido por el dueño, relayado por la sesión de Ripiera Hormiserv.
- Ojo: esta versión de expo-router da `navigateToTab` (no `navigation`); `npx tsc --noEmit -p app` ve errores que `npm run tipos` no ve: probar con los dos.


## 16/12 — Horas reales por equipo (spec `docs/specs/horas-reales.md`)

**Qué se hizo**
- PR 30: cuentas puras en `core/rendimiento.ts` (jornada neta sin desayuno ni almuerzo, tramos partidos por pausas, invariantes, rendimiento por hora, horómetro estimado).
- PR 33: migración 0016 `tramos` (equipo o planta, sin tramos que se pisen), el lector arma tramos del horario y de «Horas trabajadas», la carga no duplica. 0016 aplicada en producción con OK del dueño; tramos del 15/12 cargados y verificados (jornada neta 11,25 h).
- PR 39: pestaña «Rendimiento» en la app (jornada bruta → neta, horas por estado, tn/h, viajes/h, paladas/h estimadas, horómetro). Capturas enviadas.

**Qué falta**
- HECHO el 16/12: PR 39 y PR 40 mergeados con el visto bueno del dueño; plan en «Estado: hecho». Falta solo mirar el 15/12 real en la app publicada (pide la clave del dueño: la mira él o se hace con su sesión iniciada).
- Estado de la base (16/12, confirmado por la sesión de /deshacer): las migraciones 0015, 0016 (tramos) y 0017 ya están aplicadas en la base real y el bot ya está redesplegado; nada espera OK de migración.
- Confirmar supuestos: pausas iguales para todos los equipos, revisión del arranque = mantenimiento, paladas repartidas por horas.
- Intervalos de service por equipo (no están en la base).

**Qué NO rehacer**
- No volver a cargar el 15/12 con `partes-cargar` completo: los tramos ya están, y la parada de la trituradora no va como parada de planta en PA07.
- Con 10 pestañas, en el celular los rótulos de abajo se cortan (ya pasaba con 9): arreglo aparte si el dueño lo pide.

## 17/12 — El lector entiende el export del iPhone
- El export nuevo del chat (`[11/17/26, 8:17:09 PM] Autor: texto`, MES primero, entre corchetes, AM/PM) daba 0 filas. `tools/importar-chat.ts` ahora lo lee (tres formatos: Android dia primero, 24 h y iPhone); 2 tests nuevos (12/1 es 1 de diciembre; 12 AM/PM).
- La simulacion con el export del 17/12 (hasta el 16/12 21:32) propone 677 filas; NO se cargo nada. Carga (`partes-cargar`) solo con OK directo del dueño y revisando duplicados.
## 17/12/2026 - Gestionar productos (agregar, editar, quitar) — spec `docs/specs/productos.md`
- Pedido del dueño: «que se cargue un nuevo producto: agregar, editar, quitar». Se hace en el bot: `/editar` → «Productos» (alta con confirmación, editar nombre y conversión, quitar = dar de baja, reactivar). Sin cambios visibles en la app.
- Migración **0018** (`materiales.activo`, `tn_por_m3`, `m3_por_palada`, índice único por nombre normalizado, `tn_de` de 4 parámetros y `resumen_diario` usando esa). **NO aplicada en producción: espera el OK del dueño** (`configurar base`), y después `configurar bot`.
- Vacío = conversión de siempre (2 m3 por palada, 1,55 tn/m3): los productos actuales no cambian.
- Pendiente (siguiente paso, aparte): que el lector del chat (`tools/partes.ts`, alias fijos en el código) reconozca un producto nuevo por nombre.

## 17/12 — Hoy abre en el ultimo dia con datos y se cargo el chat nuevo
- PR 42: Hoy y Rendimiento abren en el ultimo dia con jornada (`ultimoDia`, hook `useDiaInicial`) y no en un hoy vacio. PR 43: el lector entiende el export del iPhone.
- Con OK directo del dueño (17/12): `partes-cargar` del export `datos-reales/Producción Planta/chat.txt` en las dos Dibacco: 598 filas nuevas (jornadas 12, stock 30, produccion 52, despachos 30, paradas 22, consumos 12, movimientos 20, tramos 420); lo que ya estaba no se toco. Hoy 14/12 = 885 tn, 15/12 = 927 tn, 16/12 = 587 tn por planta. 16 mensajes sin entender quedan como consultas a los autores (no cargados).
- Con OK directo del dueño (17/12): `npm run configurar base` aplico la **0018** (productos: `activo`, `tn_por_m3`, `m3_por_palada`; las tn de Hoy no cambiaron) y se redesplego el bot (`configurar bot` y `telegram`). Falta que el dueño pruebe «Productos» en `/editar`.
- Ojo: `partes-cargar` GUARDA; el que simula es `partes <ruta> <plantas>`.

## 17/12/2026 - El 6/38 es acopio, no producción (PR 46)
**Qué se hizo**
- El dueño aclaró que el ripio 6/38 existe como acopio (y quizás movimiento interno de rechazo), no se produce.
- Base: el material `6.38` quedó dado de baja (`activo = false`, anotado en `cambios_admin`); sus despachos se conservan.
- Lector (`tools/partes.ts`): 6/38 en Producción o en paladas sueltas no se carga; queda como consulta. Despacho y stock siguen.
- Bot (`core/checklist.ts`, `SOLO_ACOPIO`): /jornada no ofrece 6.38 en Producción; sí en Despacho y Stock.

**Qué falta**
- Redesplegar el bot para que el cambio de /jornada se vea en Telegram (el lector ya aplica en la próxima carga del chat).

**Qué NO rehacer**
- No volver a crear el 6.38 como producto de producción ni borrarlo (tiene despachos).

| Qué | Cómo | Resultado |
|---|---|---|
| Tests nuevos en rojo | `npx vitest run core/checklist.test.ts tools/partes.test.ts` | 3 fallas antes del arreglo |
| Tests en verde | mismos archivos | 78 pasan |
| Baja en la base | consulta a `materiales` | `6.38` activo = false, despachos intactos |

## 17/12/2026 - Pedidos del dueño en espera del límite
**Qué se hizo:** los pedidos del 17/12 (clima, tarjetas de Hoy, Equipos/Flota/Infraestructura, Pesadas, Revisar, Esquema) quedaron en `docs/planes/2026-12-17-pedidos-del-dueno.md`, en 6 bloques con su brief.
**Qué falta:** arrancar cada bloque en su sesión cuando se renueve el límite de 5 h (17/12 13:00); bloque 1 antes que el 2.
**Qué NO rehacer:** conjuntos TR+BA ya empezados en PR 24 + 0014 (sin aplicar).

## 17/12/2026 - Bloque 1: clima del día que no falte (PR 48)
**Hecho:** spec sección 9 de `docs/specs/clima-del-dia-en-la-escena.md`; migración `0019_clima.sql` (`clima_horas`, `clima_diario`, `resumir_clima_dia`, lectura para la app en `politicas.sql`); función `supabase/functions/clima-diario` (MET Norway, solo lat/long de la Ripiera, una vez por hora) y `supabase/cron-clima.sql`; app: día pasado = base → NASA → «sin dato», botón «📍 clima donde estoy» (`navigator.geolocation`, sin librerías), detalle por hora al tocar la escena. Tests en verde (única falla: el test de CRLF de Windows que ya fallaba).
**Aplicado en producción el 17/12 (con OK del dueño):** migración 0019 (`npm run configurar base`), función `clima-diario` desplegada (`--no-verify-jwt`) y cron `clima-diario` (`5 * * * *`) creado con `supabase/cron-clima.sql`; prueba manual de la función: 200 y hora guardada. MET no tiene historia, así que el 16/12 y las horas del 17/12 previas al cron se cargaron una sola vez con Open-Meteo (sin clave, solo lat/long; `fuente` = «Open-Meteo (carga unica)» en el 16/12). Desde ahora cada hora se guarda sola.
**Falta:** que el dueño mire el 16/12 y el 17/12 en la app publicada tras el merge.
**Deshacer:** `drop table clima_diario, clima_horas cascade; drop function resumir_clima_dia(date);` + `select cron.unschedule('clima-diario');` + borrar la función.

## 17/12/2026 (tarde) - Clima: carga del pasado y avisos de ubicación (PR 49)
**Hecho:** el dueño vio «No pude saber dónde estás» en «clima donde estoy»: es el aviso del aparato (ubicación apagada o sin GPS en la compu), no un fallo de la app. El PR 49 separa «tiempo agotado» (20 s) y explica cómo encender la ubicación en Windows y celular. Además se cargó una sola vez, con Open-Meteo (sin clave, solo lat/long), el clima hora por hora del 10/11 al 17/12 en `clima_horas` y `clima_diario` (`fuente` = «Open-Meteo (carga unica)» hasta el 16/12); el 14/12 para atrás ya tiene detalle por hora.
**Falta:** que el dueño mire la vista previa del PR 49 y diga si se mergea; antes del 10/11 solo hay NASA.
**No rehacer:** la carga del pasado (ya está; el cron sigue guardando cada hora con MET Norway).

| Plan | `npm run plan -- revisar docs/planes/2026-12-16-equipos-conjuntos.md` | OK |
| Tests en rojo antes del código | `npx vitest run core/conjuntos.test.ts tests/db/conjuntos.test.ts tests/db/politicas.test.ts` | 3 archivos fallan (commit `test:` aparte). El test de `filtrarEquipos` se escribió después del código (no se vio en rojo) |
| Todos los tests | `npx vitest run` | 694 pasan; 1 falla conocida de fines de línea (`preparar-despliegue`, Windows) |
| Tipos y app | `npm run tipos`; `cd app && npx tsc --noEmit`; `npx @expo/agent-cli lint` | sin errores (salvo los 2 de `.css` que ya estaban en main) |
| Topes | `npm run plan -- medir` | 8/8 archivos, 296/300 líneas |
| Migración contra la base real | `privado/probar-0014.ts`, transacción deshecha | tabla creada, cambiar → repetir «sin cambios» → cambiar cierra con `hasta`; equipo inexistente da error; la base no cambió |
| Carga simulada | `privado/cargar-conjuntos.ts --con-migracion` | 4 conjuntos; 2 no se cargan porque faltan equipos en la base; 2 dominios no coinciden (ver `privado/continuidad.md`) |
| Capturas DEMO | Playwright, celular 390x844 y compu 1366x768 | `privado/capturas-equipos-conjuntos/`, sin errores de consola |
| CI | `gh pr checks 24 --watch` | verificar pass (2m37s) |
| App con datos reales | — | **sin verificar**: falta aplicar la 0014 y cargar |

**Qué tiene que hacer el dueño a la mañana** (detalle con nombres en `privado/continuidad.md`)
1. Mirar las capturas en `privado/capturas-equipos-conjuntos/` (empezar por `celular-conjuntos.png` y `compu-conjuntos.png`).
2. Dar el visto bueno al PR 24: https://github.com/luismarceloescudero-debug/gestion-ripiera/pull/24
3. Confirmar lo dudoso (lista en la continuidad privada).
4. Dar el OK para aplicar la migración y cargar. La 0014 se aplica desde la carpeta del PR (`../gr-conjuntos`, que se deja a propósito hasta el merge): `npx tsx --env-file=../gestion-ripiera/.env tools/configurar-cli.ts base`; después, desde la carpeta principal, `npx tsx --env-file=.env privado/cargar-conjuntos.ts` (simula) y `... --cargar` (guarda). Recién ahí se mergea el PR 24 (`gh pr merge 24 --rebase`) y se borra el worktree.

## 17/12/2026 - Bloque 3 parte A: Equipos en una sola lista (retoma el PR 24)
**Hecho:** pantalla Equipos = una lista con chips Todos · San Juan · Mendoza · Conjuntos · Operativos (+ Con problemas), agrupada TR+BA, TR+ST, TR+TO, TR, BA, ST, TO, CF, EX, GE, VL, MX, TP, CH, CM, Agua, Otros. «interno + dominio» (MX-63 OXZ911; sin dominio solo el interno). Combustible por equipo (última carga y litros de 30 días, de `registros_equipo`) y checklist del día (6 puntos, guardado en el aparato como el esquema, sin migración). Spec `docs/specs/equipos-una-lista.md`, plan `docs/planes/2026-12-17-equipos-una-lista.md`, lógica en `core/grupos.ts`.
**Supuestos a confirmar con el dueño:** MX-63 y MX-89 son «Agua (regadores)» (tabla `FUNCION_ACTUAL` en `core/grupos.ts`); las tolvas TO ahora entran a los conjuntos (TR+TO).
**Falta:** la migración **0014** (conjuntos) sigue sin aplicar: espera «OK aplicar 0014» textual; sin ella la app no ve `ejes`, `baja_en` ni `conjuntos`. Este PR incluye el trabajo del PR 24 (quedó en conflicto con main: se resolvió acá); al mergear este, cerrar el PR 24.
**No rehacer:** los conjuntos (PR 24 + 0014). La parte B (Infraestructura, ex Flota) va en otro PR.

## 17/12/2026 - Bloque 3 parte B: Flota pasa a «Infraestructura»
**Hecho:** la pestaña Flota ahora es «Infraestructura» (`app/src/screens/infraestructura.tsx`, datos en `core/infraestructura.ts`): Dibacco PA04/PA07, tolvas, cintas y bandas, zarandas, trituradora, tornillos de lavado y motores, con **valores de referencia ya cargados** (marcados «referencia»; lo del esquema del dueño dice «del esquema»: modelos DB600/DB900, mallas 6 y 25, tornillos 110/110/180 m3 por turno). El dueño los corrige en la app (queda «editado»; «Volver a la referencia»). Se guarda **en el aparato**, sin migración (clave `ripiera.infraestructura.v1`). Km, horas y service de la vieja Flota pasaron a la tarjeta de cada equipo en Equipos. Spec `docs/specs/infraestructura.md`.
**Importante:** los valores de referencia son típicos del rubro, **no están medidos en la Ripiera**.
**Falta:** el visto bueno del dueño con capturas; si quiere ver lo mismo en celular y compu, tabla nueva con RLS (migración con su OK). Este PR va apilado sobre el de Equipos (parte A).

## 17/12/2026 - Equipos: tres filtros que se combinan (pedido del dueño)
**Hecho:** Equipos arranca en Todos y tiene tres filas de chips combinables: Lugar (Mendoza, San Juan), Tipo (Conjuntos o familia: Tractores, Bateas, Cargadoras frontales, Volcadores, Regadores…) y Estado (Operativos, En taller, Fuera de servicio, De baja). Se sacó «Con problemas» (lo cubren En taller / Fuera de servicio / De baja). Se corrigió el rótulo de CF: son **cargadoras frontales**, no camionetas. Lógica en `core/grupos.ts` (`armarLista`, `familiasDe`, `Filtros`); plan `docs/planes/2026-12-17-equipos-filtros.md`.
**Por qué «Operativos» parecía no hacer nada:** solo oculta lo que no está operativo; si casi todo está operativo en los datos reales, la lista no cambia. Ahora hay un filtro por cada estado para ver lo contrario.
**Falta:** visto bueno del dueño. Este PR va apilado sobre el de Infraestructura (parte B), que va sobre el de Equipos (parte A).

## 17/12/2026 - Migración 0014 aplicada en producción (con el OK textual del dueño)
**Hecho:** `base` aplicó `0014_conjuntos.sql` y recargó `politicas.sql`. Verificado solo lectura: tabla `conjuntos` creada (0 filas), `equipos.ejes` y `equipos.baja_en` existen, 1 política en `conjuntos`. Las demás migraciones ya estaban.
**Falta:** los conjuntos están vacíos: cargarlos con `privado/cargar-conjuntos.ts` (simula) y `--cargar` (guarda), con el OK del dueño; 2 conjuntos esperan equipos que faltan en la base. Mergear en orden los PR 51, 52 y 53 (retargetear cada uno a `main`) y cerrar el 24. No hay que redesplegar el bot por esto.

## 17/12/2026 - Vistas previas con datos reales
**Hecho:** `pages.yml` arma cada vista previa de PR con la URL y la clave publica de Supabase (variables del repo, las mismas de la raiz) en vez de `EXPO_PUBLIC_DEMO=1`. Pide usuario y clave; la sesion se comparte con la raiz (mismo sitio). Solo PR de este repo, no de forks.
**Riesgo aceptado por el dueño:** un PR malicioso del propio repo podria leer la sesion (mismo origen).
**Deshacer:** volver a poner `EXPO_PUBLIC_DEMO: "1"` en el paso de las vistas previas.

## 17/12/2026 - Bloque 2: tarjetas de Hoy claras y con detalle
**Hecho:** spec `docs/specs/tarjetas-con-detalle.md`. `armarVistaDia` trae `viajes_ruta` (camión × origen × destino), `gasoil_por_equipo` y `agua_por_equipo`; `consultas-supabase` lee el equipo de cada consumo. `Tarjeta` acepta `detalle` y se abre con zoom (`DetalleTarjeta`, `detalle-contenido.tsx`); respeta «reducir movimiento». Textos puros en `app/src/lib/tarjetas.ts` (con tests). Recorrido enlazado (pedido del dueño): en el detalle, equipo/planta/destino/hora/material son enlaces que abren un nivel más con zoom (botón ⌂ Inicio y camino de migas; equipo: viajes, consumos, cargas de Flota, paradas y horas; producto: patio ← producción ← camiones ← inicio; consultas nuevas `registrosDelDia` y `produccionDelDia`; `useIr` en `detalle-tarjeta.tsx`, vistas en `detalle-contenido.tsx`).
**Falta:** visto bueno del dueño con capturas; que el bot guarde el equipo al cargar gasoil (si no, la app dice «Equipo sin informar»).
**Qué NO rehacer:** no usar `useTono` fuera de una `Tarjeta`; los detalles buscan los horarios con `consultas.rendimiento` solo al abrirse.


## 17/12/2026 (noche) - Bloque 2: mapa orbital (PR 50, 2.ª versión)
**Hecho:** tras ver 4 alternativas (artefacto «Zoom hiperbólico») el dueño eligió la A, más limpia y «hacia adentro». Spec §4 de `tarjetas-con-detalle.md`. `app/src/lib/mapa.ts` (`satelites`, puro y con tests) arma una sola corona de hasta 8 íconos por nivel; `orbita.tsx` la dibuja; `Nodo` en `detalle-contenido.tsx` = órbita + el texto de antes. Recorrido: Producción → plantas, zarandas, trituradora → ⛽ combustible / ⚠️ paradas / 🔧 mantenimiento / 🚛 viajes → equipo → destino → hora… Sin dato no hay ícono.
**Vistas previas con datos reales:** PR 54 y 55 (workflow + test guardia). El PR 54 se mergeó con la CI pendiente y rompió un test; lo arregló el PR 55. Las vistas piden usuario y clave: para capturas sin clave armar local con `EXPO_PUBLIC_DEMO=1 npx expo export --platform web`.
**Falta:** visto bueno del dueño con datos reales; check list de equipos (no existe en la base); el bot debería guardar el equipo al cargar gasoil.

## 17/12/2026 (noche) - Merge de 51, 52 y 53 y carga de conjuntos reales
**Hecho (sesión del bloque 2, a pedido del dueño):** PR 51, 52 y 53 mergeados por **squash** (el 51 trae un commit de merge y `--rebase` no podía; desvío avisado al dueño); PR 24 cerrado («incluido en #51»); ramas y worktrees viejos limpiados (respaldo en `archivo/respaldo/...`). Con el OK del dueño se cargaron los **conjuntos reales** con `privado/cargar-conjuntos.ts --cargar` (6 conjuntos TR+BA vigentes desde 15/12, TR-23 fuera de servicio, BA-21 de baja; anotado en `cambios_admin`).
**Datos reales de producción:** ya estaban en la base hasta el 16/12 (44 jornadas, 178 de producción, 470 tramos, 77 equipos); no hay chat nuevo posterior. `registros_equipo` está en 0: la Flota real (combustible, service, lecturas) todavía no tiene fuente.

## 17/12/2026 (cierre) - Bloque 2 mergeado (PR 50)
**Hecho:** el dueño vio el mapa orbital con datos reales y dio el OK («el zoom parece estar bien»). PR 50 mergeado por **squash** (`--rebase` no podía: la rama traía un commit de merge de `main`).
**Falta (tarea programada 19/12 09:00, `revision-diseno-app-antes-de-prueba-real`):** revisar el diseño de toda la app antes del despliegue de prueba real y afinar el zoom a más detalle (hasta el último dato, check list y combustible cuando existan datos). Informe primero, cambios visibles con visto bueno del dueño.
**Pendientes:** check list de equipos (no existe en la base); el bot debe guardar el equipo al cargar gasoil; texto «datos de ejemplo» del comentario del bot de vistas previas (`tools/vista-previa.ts:67` y su test).

## 18/12/2026 - Bloque 4: plan de Pesadas (solo documentación)
**Hecho:** `docs/planes/2026-12-17-pesadas.md`: 4 opciones (red local, exportar a mano, informe periódico, API) con costo, riesgo y quién hace qué; datos y cruce con viajes/despachos; 10 preguntas al dueño. **Recomendación:** seguir con la exportación a mano (el importador `tools/importar-pesadas.ts` ya existe), preguntar por envío programado o API del proveedor, y dejar la conexión por red local para el final (necesita un puente en una PC de la Ripiera).
**Falta:** respuestas del dueño; primer paso: que exporte un reporte de ticketControl de varias semanas para simular el cruce. Sin código ni claves.

## 18/12/2026 - Pesadas: la balanza tiene API GraphQL (probada solo lectura)
**Hecho:** se leyó el manual de la API (en `privado/`, fuera de git) y se probó la consulta de tickets: funciona en vivo y trae patente, producto, pesos y hora; **no trae origen/destino** (sale de los viajes). Detalle en `docs/planes/2026-12-17-pesadas.md` §7.
**Importante:** la clave nunca va a git; solo consultas, ninguna `mutation` (hay operaciones que deshabilitan vehículos). Filtrar solo áridos.
**Falta:** script de lectura que compare el último mes con `pesadas` y viajes; spec y visto bueno del dueño; preguntas de la §5 sin responder.

## 18/12/2026 - Pesadas: script de comparación balanza ↔ base (solo lectura)
**Hecho:** `tools/epsilon.ts` + `tools/comparar-epsilon.ts` (10 tests de `epsilon.test.ts`): baja los tickets de Epsilon por GraphQL (solo `query`), deja los áridos y los compara con `pesadas` y con las guías. Resultado en `docs/planes/2026-12-17-pesadas.md` §8: 460 pesadas de áridos en un mes, solo 22 cargadas; 96 % con peso manual; **la tabla `guias` está vacía**, y el cruce con viajes no corresponde (los viajes son de volcadores internos).
**Falta (con OK del dueño):** cargar las 438 pesadas faltantes; cargar las guías de minería; después, probar el cruce por patente y día. La clave de Epsilon nunca va a git (`EPSILON_TOKEN` o `privado/epsilon.env`).
**Conexión con el bot de guías (pedido 18/12):** el bot (`guias-minero-bot`) ya avisa cada guía emitida por `POST /api/guia` con clave compartida (`bot/aviso_app.py`), con origen, destino y patentes. Falta una función de Supabase que lo reciba y ampliar `guias`; plan en `docs/planes/2026-12-17-pesadas.md` §9. Necesita el OK del dueño y que él cargue `APP_URL` y `APP_CLAVE` en el repo del bot.

## 18/12/2026 - Guías de Minería: lectura directa de la API + vigía (PR pendiente de merge)
**Hecho:** `tools/minero.ts`, `tools/cargar-guias-minero.ts`, migración `0020_guias_minero.sql`, workflow `.github/workflows/guias-minero.yml` (vigía diario 08:00, carga los lunes) y `tools/cargar-secretos-minero.ps1`. Decisión del dueño: usuario existente, historial ahora y después semanal; bot y app vieja sin tocar. Detalle en `docs/planes/2026-12-17-pesadas.md` §10.
**Falta:** el dueño corre el `.ps1` (usuario y clave); aplicar `0020` en producción con su OK; primera carga (`--simular` y después real); cruce con la balanza. Hasta que cargue los secretos, el workflow falla a propósito cada mañana (y manda mail).
**No probado contra Minería:** no hay clave en la sesión; los tests usan respuestas simuladas.

## 18/12/2026 - Migración 0020 aplicada en producción (con el OK textual del dueño)
**Hecho:** `npm run configurar base` aplicó `0020_guias_minero.sql` y recargó `politicas.sql`. Verificado solo lectura: `guias` tiene las columnas nuevas (`guia_id`, `batea`, `mineral`, `origen`, `destino`, `depto`, `provincia_destino`, `hora`, `bruto_tn`, `tara_tn`, `actualizada_en`), el índice único `guias_guia_id_key` y su política; 0 filas.
**Falta:** que el dueño corra `tools/cargar-secretos-minero.ps1 -ConBase`; después `npx tsx --env-file=.env tools/cargar-guias-minero.ts --simular` y la carga real.

## 18/12/2026 - Guías de Minería: primera lectura real y formato viejo
**Hecho:** con la clave del dueño (en `privado/guias.env`) se leyeron **2724 guías** (04/02 al 18/12). Hasta mediados de junio las guías vienen en **formato viejo**: sin `pesoNeto` ni `tara`, y `peso` es la carga (ej. 27 tn); desde fines de junio traen `pesoNeto`, `peso` (bruto) y `tara`. `guiaAFila` toma `peso` como neto en el formato viejo (bruto y tara quedan en null: así se distinguen). 28 guías con año imposible (0005, 0026) se rechazan. El vigía ahora mira solo las 50 guías más recientes (`masRecientes`): antes frenaba por las viejas.
**Supuesto a confirmar con el dueño:** que en el formato viejo `peso` sea el neto.

## 18/12/2026 - Guías dudosas: se cargan todas y se ignoran las malas (decisión del dueño)
**Decisión:** «traer todo y las guías que están mal se ignoran». Hay guías de prueba o mal hechas al principio (agosto es el mes raro: 19 guías, 42 % de menos de 10 tn; febrero a mayo con 4-8 % de patentes inválidas). Migración `0021_guias_duda.sql`: columna `guias.duda` (null = buena). Reglas en `motivoDeDuda`: neto < 10 tn, `limiteCarga` verdadero, patente con formato inválido. **Todos los cruces usan `where duda is null`** (ya lo hace `comparar-epsilon.ts`).
**Ojo:** el peso de la guía es el **declarado** (el bot copia pesos fijos por ejes: 80-90 % «repetidas» son normales), no el real; el real lo da la balanza.

## 18/12/2026 - Guías de Minería: carga real hecha (con el OK del dueño)
**Hecho:** migraciones `0020` y `0021` aplicadas; `cargar-guias-minero.ts` guardó **2495 guías** (04/02 al 18/12), 0 duplicadas. **2475 buenas** (65.723 tn declaradas) y **20 con duda**: 16 «supera el tope de carga» (valores absurdos, hasta 30000 «tn» por error de carga) y 4 con patente inválida. Las 13 guías de más de 60 tn están todas marcadas. Rechazadas 28 por año imposible.
**No se guardaron 202 guías de camiones de 2, 3 y 4 ejes** (38, 9 y 155): `configuraciones_eje` solo tiene 5 ejes (tope 42 tn) y 6 ejes (45 tn) y `guias.ejes` tiene clave foránea. No se inventó el tope: hace falta que el dueño diga cuánto cargan; después se cargan las filas en `configuraciones_eje` y se vuelve a correr (no duplica).
**Falta:** (1) topes de 2, 3 y 4 ejes; (2) el dueño corre `tools/cargar-secretos-minero.ps1 -ConBase` para que GitHub haga el vigía y la carga semanal solos (hoy solo existe `privado/guias.env` en su PC); (3) cruce balanza ↔ guía con `tools/comparar-epsilon.ts` (usa solo `duda is null`); (4) cargar las 438 pesadas de áridos de la balanza que faltan en `pesadas`. Supuesto abierto: que en el formato viejo (hasta junio) `peso` sea el neto.


## 18/12/2026 - T0: evaluación de WhatsApp sin API oficial
Informe en `docs/planes/2026-12-18-whatsapp-sin-api.md` (solo lectura, nada instalado). Conclusión: va contra los términos de WhatsApp y el número se puede bloquear; recomendado **Telegram ya** para los avisos del check list. Si el dueño quiere WhatsApp: WAHA/OpenWA con whatsapp-web.js, chip aparte, solo mandar. Falta que el dueño confirme cuál repo vio.
## 18/12/2026 - Check list T1: migración 0022 (sin aplicar)
**Hecho:** `supabase/migrations/0022_checklist.sql`: tablas `checklist_puntos` (carga inicial del plan, editable, baja = `activo=false`), `checklist_hechos` (id del celular), `checklist_respuestas` (falla pide nota o foto; grave solo si falla), `checklist_enlaces` (código personal, secreto) y vista `checklist_del_dia`. RLS en `politicas.sql`: la app solo lee puntos, hechos, respuestas y la vista; los enlaces no se leen; nadie escribe directo. Tests: `tests/db/checklist.test.ts`.
**Falta:** aplicar a la base real solo con el OK textual del dueño (lo maneja la sesión 15). Supuesto simple: `turno` es texto libre como en `jornadas`; `tarde` lo calcula la función.

## 18/12/2026 - Check list T2: logica pura en core/checklist-equipo.ts
Tipos, tipoDeEquipo, plantillaPara, nuevoHecho, validar, consecuencias, esTarde, cola sin senal (encolar, quitarEnviado, leerCola) y leerTexto (plan B). Sin base ni red; 29 tests. No toca core/checklist.ts (recorrido del bot /jornada). Lo usan T3 (funcion), T4 (pagina) y T5 (app).

## 18/12/2026 - Check list de equipos: orquestacion (sesion 15)
**Hecho:** plan aprobado con las decisiones del dueño (`docs/planes/2026-12-18-checklist-equipos.md`, PR 66). T0 informe WhatsApp (PR 68), T2 logica (PR 69), T1 migracion 0022 (PR 70). Al juntar T1 y T2 se encontro que la base guarda los puntos por codigo (TR, BA, CF...) y la logica buscaba por familia (camion, maquina): un TR salia sin puntos. Arreglo: `plantillaDeEquipo(interno, puntos)` con test en rojo primero (PR 71). **Usar `plantillaDeEquipo`, no `plantillaPara(tipoDeEquipo(...))`.**
**En curso:** T3 funcion `checklist` (sesion 19), T4 pagina del chofer en `checklist/` (sesion 20, espera visto bueno), T5 la app lee el check list (sesion 21, espera visto bueno).
**Falta:** T6 bot (enlace personal y recordatorio) y T7 edicion total desde la app (puntos, productos, equipos); aplicar 0022 (y 0023 si T3 la crea) y desplegar la funcion solo con el OK textual del dueño; confirmar con el dueño cual repo de WhatsApp vio (candidato: OpenWA). Worktrees de las sesiones 16, 17 y 18 a la Papelera al archivarlas (Windows los tiene tomados).

## 18/12/2026 - Check list T3: función `checklist` (sin desplegar)
`supabase/functions/checklist/` (handler, avisador, index) y migración `0023_checklist_fotos.sql` (depósito privado, sin aplicar). Contrato `inicio`/`guardar`/`foto` fijo; 23 tests con base en memoria (idempotencia, una sola novedad y un solo aviso, aviso caído no rompe lo guardado, 401). **Falta:** aplicar 0022 y 0023, desplegar con `--no-verify-jwt` y probar en Deno (`index.ts` sin probar), con OK del dueño. Cómo: `docs/despliegue.md` §D.

## 18/12/2026 - Check list de equipos, T5: la app lo muestra (PR abierto, espera visto bueno del dueño)
**Qué se hizo** (plan `docs/planes/2026-12-18-checklist-equipos.md`): la app solo LEE el check list (vista `checklist_del_dia` y `checklist_respuestas`).
- `app/src/lib/checklist-vista.ts` (textos, íconos, fallas para «Hay que atender», arranque por check list) + consulta `checklistDelDia` en `consultas-supabase.ts` y demo.
- Mapa de zoom: mantenimiento dice «Check list 06:12 · Juan · 14 bien, 1 falla (Frenos: nota, con foto)» o «Sin check list hoy»; el equipo suma ✅ o ⚠️ (sin dato, sin ícono; máximo 8). «Hay que atender» lista las fallas (grave/leve). Sin tramo cargado, el arranque es «check list 06:12».
- Pantalla Equipos: se sacó el checklist del aparato (`ITEMS_CHECKLIST`, `AsyncStorage` `ripiera.checklist.v1`); ahora «Check list de hoy: 06:12 ✓ / ⚠️ 1 falla / sin check list».
- Si la 0022 todavía no está aplicada, la consulta devuelve vacío y se ve «sin check list» (no se rompe). Otros errores (red) sí se avisan.
**Qué falta:** visto bueno del dueño sobre las capturas; aplicar la 0022 (OK textual del dueño). **No rehacer:** no volver a guardar el check list en el aparato.

## 18/12/2026 - Check list T4: pagina del chofer en checklist/
**Hecho:** pagina liviana (HTML + TypeScript, sin React ni Expo, ~18 KB, un solo `index.html`) que importa `core/checklist-equipo.ts`. Pantallas: equipos (el ultimo primero, fuera de servicio aparte, «no esta mi equipo») → km/horometro (pide confirmar si es menor) → puntos (todo «Bien», un boton «Todo bien → Enviar») → falla (¿se puede trabajar igual?, nota o foto achicada a ~200 KB) → enviado. Cola en `localStorage` desde el primer toque, reintento solo (al volver la senal y cada 20 s), mismo id = no duplica. Enlace invalido: «Pedile al encargado tu enlace».
- Codigo: `checklist/src/` (`flujo.ts` maquina de estados pura, `vista.ts`, `cola.ts`, `api.ts`, `demo.ts`, `app.ts` pegamento, `foto.ts`), `checklist/build.ts` (esbuild, que ya viene con vitest/tsx).
- Configuracion al armar: `CHECKLIST_FUNCION_URL` (variable del repo; si falta usa `EXPO_PUBLIC_SUPABASE_URL`) y `CHECKLIST_ANON_KEY` (clave publica, opcional). Prueba sin funcion: `?demo=1` (`&sinsenal=1` simula sin senal).
- Publicacion: `pages.yml` arma `checklist/` en `/checklist/` del mismo sitio (solo desde main; los PR no tienen vista previa de esta pagina).
- Decisiones: acoplados no piden km; si el equipo es tractor (TR) se ofrece «check list del acoplado» y se elige de la lista de BA/ST/TO (el contrato no dice cual es su acoplado). «No esta mi equipo» solo muestra el cartel «avisale al encargado»: el contrato no tiene accion de aviso.
- Falta: visto bueno del dueño (visible), T3 desplegada y probar con un enlace real.
## 18/12/2026 - Tarjeta: el boton "?" ya no va adentro del boton de la tarjeta
En `app/src/components/tarjeta.tsx` el "?" pasó a ser hermano del Pressable de la tarjeta (absoluto, centrado con onLayout; un hueco de 40 px en la cabecera). Arregla el aviso de React "<button> cannot contain a nested <button>". Prueba: `app/src/components/tarjeta.test.ts` (react-native-web + react-dom/server; para eso `vitest.config.ts` ahora tiene el alias `@`). Capturas celular y compu idénticas pixel a pixel; los 6 "?" en la misma posición. Ojo: `tools/preparar-despliegue.test.ts` falla en Windows por saltos CRLF (no tiene que ver; en CI pasa).

## 18/12/2026 - Check list: T3, T4 y T5 en main; CI de main arreglada (sesion 15)
**Hecho:** funcion `checklist` (PR 74), pagina del chofer en `checklist/` (PR 73) y la app lo muestra (PR 75), con visto bueno del dueño a las capturas. CI: al mergear, el evento `closed` del PR usa `refs/heads/main` y caia en el mismo grupo de concurrencia que el push a main, que se cancelaba sin correr; ahora el grupo lleva el evento (PR 77) y main da verde.
**Falta:** con el OK textual del dueño: aplicar 0022 y 0023, cargar el secreto `CHECKLIST_AVISOS_CHAT_ID` (que grupo), desplegar `checklist` con `--no-verify-jwt` (`docs/despliegue.md` §D), cargar la variable del repo `CHECKLIST_FUNCION_URL` y probar con un chofer. Despues: T6 (bot: enlace personal y recordatorio) y T7 (edicion total desde la app). Mejoras pedidas en el visto bueno: distinguir el ⚠️ del check list del de paradas y marcar cual se eligio entre Si/No en la falla.
## 18/12/2026 - Pesadas de áridos cargadas desde la balanza y cruce con las guías
**Hecho:** `tools/cargar-pesadas-epsilon.ts` (simula por defecto; `--aplicar` carga) con tests. Se cargaron **23 069 pesadas de áridos** (22/02/2022 al 17/12/2026; 45 ya estaban) con el OK del dueño («carga todo»); `pesadas` tiene 23 114 filas. Chofer solo por nombre (nunca el documento). Informe del cruce con las guías en `docs/planes/2026-12-17-pesadas.md` §11: hay muchos más viajes pesados que guías, agosto casi sin guías, y camiones sin guía (OJV377 y otros).
**Pendiente:** marcar el peso MANUAL (99 %, sin columna: migración con OK del dueño); repetir el cruce cuando termine la carga de las 202 guías de ejes; carga periódica (`--desde=<mes>`, ~1 min por mes; rango largo = muy lento, ya parte por meses).

## 18/12/2026 - Guías: los ejes y el tope salen del vehículo, no de la guía
**Hecho (código, PR):** `tools/minero.ts` suma `ejesDelConjunto` y `conEjesDelVehiculo`: la patente de la guía se busca en `equipos.dominio`; tractor `TR-` = `equipos.ejes` + 3 (cualquier batea), volcador `VL-` = sus ejes. Si la guía dice otra cosa, se guarda con los ejes del vehículo y `duda` «ejes de la guia (N) no coinciden con el conjunto (M)». Patente fuera de la flota o equipo sin `ejes`: se saltea y se lista aparte (no se inventa tope). `core/tn.ts` acepta 2 ejes = 15 tn (tipo `Ejes = 2 | 5 | 6`); la pantalla Pesadas ya no se rompe con una guía de 2 ejes. Migración `0024_ejes_volcador.sql` (2 ejes = 15 tn, **sin aplicar**). La tabla `conjuntos` no hace falta: el dueño dijo «cualquier batea» y `equipos.ejes` ya tiene los 9 vehículos de su lista (TR-14/18/20/35 = 2, TR-21/23/32/34 = 3, VL-11 = 2).
**Simulación real (solo lectura, 18/12):** 2725 guías en Minería; se guardarían 2175 (las 38 de VL-11 recién cuando se aplique la 0024); 105 con duda, 56 de ellas por ejes distintos al conjunto (sobre todo TR-23 con «5» y TR-21 con «5»). **484 guías de 22 patentes que no son de la flota** (SEM0996 100, AH459KG 89, GYN223 82, AD792JV 36, LDF204 33, KQF998 32, DSI305 30, SEM996 29, ...; varias parecen la misma patente mal escrita: SEM0996/SEM996/SE0996, SES683/SES5683, GYN223/GYM223, KQF998/KQF988, AH459KG/AH459KH/AH459G) + AF778UP (MX-102, sin ejes).
**Ojo:** unas 320 de esas 484 ya estaban en `guias` desde la carga de la mañana (con los ejes que decía la guía). La carga nueva no las toca ni las borra.
**Falta (con OK del dueño):** (1) aplicar la 0024 (`npm run configurar base`) y correr la carga real (`npx tsx --env-file=.env tools/cargar-guias-minero.ts`, ~5 min, no duplica); (2) que el dueño diga de quién son las 22 patentes (¿fleteros? ¿errores de tipeo?) y si las guías viejas de esas patentes se marcan con duda; (3) VL-11: 34 de sus 38 guías salen con duda (sin revisar el motivo; seguramente «neto menor a 10 tn», regla pensada para bateas): ¿bajar el mínimo para un volcador?

## 19/12/2026 - Revision de diseno antes de la prueba real (tarea programada)
**Hecho:** informe con 26 hallazgos en `docs/planes/2026-12-19-revision-diseno.md` (capturas demo celular y compu, zoom recorrido). Lo mas importante: cifras del zoom que no coinciden (PA04 300 tn vs 640 tn), barra de pestañas del celular corta 5 secciones, check list sin resultado ni nivel propio, titulos partidos. **Nada visible cambiado.**
**Falta:** visto bueno del dueño al informe; despues 3 PR en el orden del informe, con tests y capturas.
Ademas: `docs/planes/2026-12-19-pendientes-y-decisiones.md` (lo pendiente del plan inicial: la prueba de 2 semanas en grupo de prueba; 8 decisiones que esperan al dueño; plan para investigar WhatsApp con un modelo de IA que propone y la persona confirma). Al 19/12 no hay PR abiertos de otras sesiones; se borraron 8 ramas locales ya mergeadas.
