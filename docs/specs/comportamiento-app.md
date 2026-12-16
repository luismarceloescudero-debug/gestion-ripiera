# Cómo debería comportarse la app (según los videos)

Fecha: 2026-12-09 · Plan: [`docs/planes/2026-12-09-comportamiento-app.md`](../planes/2026-12-09-comportamiento-app.md)

Esta spec describe lo que muestran los tres videos de `video-ripiera/out/` (no están en git: viven solo en la carpeta
local) y lo compara con el código de hoy. **Solo describe y compara**: los arreglos van en planes propios.

| Video | Qué es | Duración | Fuente de la narración |
|---|---|---|---|
| `ripiera.mp4` | Recorrido del producto: chofer → bot → base → app | 2:18 | `video-ripiera/scripts/preparar.py` (`GUION`), `src/Video.tsx` |
| `app-real.mp4` | Las 8 pantallas reales de la app con datos de ejemplo (~4 s cada una) | 0:40 | grabación de la app (sin voz) |
| `trabajo1-liviano.mp4` | Trabajo 1: base, chat y etiquetas | 1:42 | `scripts/preparar_t1.py`, `src/Trabajo1.tsx` |

Cómo se miraron: 1 cuadro cada 3 s (`ripiera`), 2 s (`app-real`) y 4 s (`trabajo1`) con `ffmpeg`, más los cortes de
escena (`select='gt(scene,0.05)'`). Los segundos citados salen de esos cuadros.

**Decisiones posteriores que mandan sobre el video** (los videos son del 19-20/11):

- La jornada es de **12 h**, no de 10 h (decisión del dueño, 26/11). El video muestra «Horas de la jornada (10 h)».
- La pala CAT 950 es el interno **CF-27**; «PC-950» no existe. El video muestra «PC-950» y «Cargadora 950».
- Hoy suma **clima con pronóstico por hora, jornada y su detalle por hora** (specs del 25/11,
  `docs/specs/rediseno-cantera-ilustrada.md`). El video no lo muestra; aparece abajo como «extra» para no perderlo.

Cómo se lee cada comportamiento: **ve** (lo que aparece), **toca** (lo que hace la persona), **pasa** (lo que sigue) y
**comprueba** (el test o la captura que lo demuestra). «Captura» = skill `capturas` en celular (390×844) y compu
(1366×768) con datos de ejemplo (sin Supabase, `DEMO`).

---

## 1. Navegación y reglas generales

**N1. Ocho pestañas fijas.** `app-real.mp4 0:04-0:35`
- Ve: barra de abajo con Hoy, Histórico, Equipos, Flota, Pesadas, Hormigón, Chat y A revisar, en ese orden; la pestaña
  activa resaltada.
- Toca: una pestaña. Pasa: se abre esa pantalla.
- Comprueba: test que lea `PANTALLAS` de `app-tabs.tsx` y exija esos 8 nombres en ese orden; captura celular con la barra.

**N2. Aviso de datos de ejemplo en todas las pantallas.** `app-real.mp4 0:04-0:35` (franja «Datos de ejemplo (no son reales)» bajo cada título)
- Ve: sin Supabase configurado, cada pantalla, Hoy incluida, avisa que los datos no son reales.
- Comprueba: captura en modo demo de las 8 pantallas: el aviso se ve en las 8.

**N3. La app solo muestra; todo se carga por el bot.** `app-real.mp4 0:36` («Todo sale del chat. Se carga hablando con el bot de Telegram. La app solo muestra.»)
- Ve: ninguna pantalla tiene campos para cargar datos (salvo el ingreso con mail y clave).
- Comprueba: `git grep -nE "\.(insert|update|upsert|delete)\(" app/src` → sin resultados.

**N4. Todo sale de la base que llena el bot.** `ripiera.mp4 0:27-0:41` (tres partes: Telegram → bot + base → app)
- Comprueba: las pantallas leen solo de `consultas` (`app/src/lib/supabase.ts`); `git grep -n "fetch(" app/src/screens` → sin resultados.

## 2. Hoy

**H1. Elegir planta y día.** `app-real.mp4 0:04`
- Ve: chips Tecmaq, Dibaco y Lavado de arena (la primera activa) y la fecha («Viernes 20/11») entre flechas ‹ ›; la
  flecha › apagada en el día de hoy.
- Toca: un chip o una flecha. Pasa: todo Hoy se recarga para esa planta y ese día.
- Comprueba: captura tocando ‹ (cambia la fecha y los números); test de `SelectorDia`: en hoy, «Día siguiente» deshabilitado.

**H2. Horas de la jornada en una barra produjo / paró.** `app-real.mp4 0:04`, `ripiera.mp4 1:24-1:27`
- Ve: «Horas de la jornada (N h)»; una barra partida «6 h produjo | 4 h paró» (verde y rojo) y debajo cada motivo
  («Clima: 3 h», «Rotura: 1 h»; en `ripiera` «Paradas: 3 h lluvia · 1 h rotura de cinta»).
- Datos: `horas_jornada`, `horas_produccion`, `horas_parada`, `paradas_por_motivo` de `resumen_dia`.
- Invariante: produjo + paró = horas de la jornada. Con la decisión del 26/11, el ejemplo usa **12 h**.
- Comprueba: test de una función pura que arme las partes de la barra (suma = jornada); captura con «N h produjo» y «M h paró».

**H3. Producción contra lo previsto.** `app-real.mp4 0:04`, `ripiera.mp4 1:30`
- Ve: «1.850 tn de 2.200 tn previstas» y una barra al 84 %.
- Datos: `tn_producidas`, `tn_previstas` (tabla `previsto`). Porcentaje redondeado: `porcentaje(1850, 2200)` = 84.
- Comprueba: test de `porcentaje` con 1850/2200 → 84; captura con la cifra y la barra.

**H4. Stock por material.** `app-real.mp4 0:04`, `ripiera.mp4 1:33`
- Ve: una línea por material en m³ (arena lavada 850 m³, ripio 6/25 3.700 m³, arena común 2.200 m³).
- Comprueba: captura; sin stock cargado se ve «Nadie informó el stock hoy».

**H5. Equipos con problemas.** `ripiera.mp4 1:36`
- Ve: tarjeta roja «Equipos con problemas» con cada equipo y su estado («Cinta de lavado: en reparación»; la cargadora,
  que es el interno CF-27: fuera de servicio).
- Comprueba: captura; sin roturas abiertas la tarjeta no aparece.

**H6. Sin datos.** (no está en el video; necesario para que H2-H5 se puedan probar)
- Ve: un día sin parte muestra «Sin datos este día» y que nadie cargó la jornada por Telegram.

## 3. Histórico

**HI1. Producción por día con rango elegible.** `app-real.mp4 0:08-0:11`
- Ve: chips 7 días / 14 días / 30 días (14 activo) y una barra por día: «Sábado 07/11 · 1.200 tn».
- Toca: otro chip. Pasa: la lista cambia al rango.
- Comprueba: captura con 14 días (14 barras) y con 7 días (7 barras).

**HI2. Paradas por día** (narración: «Producción y paradas por día para comparar semanas», `app-real.mp4 0:08`).
- Ve: además de la producción, cuántas horas se paró y por qué.
- Comprueba: captura con una tarjeta de paradas del período.

## 4. Equipos

**E1. Lista con filtros.** `app-real.mp4 0:12-0:15`
- Ve: chips Todos / Con problemas / San Juan / Mendoza; una tarjeta por equipo con interno, tipo, marca y modelo,
  estado (Operativo verde, En reparación amarillo, Fuera de servicio rojo) y ubicación.
- Toca: «Con problemas». Pasa: quedan solo los que no están operativos.
- Comprueba: test de `consultas.equipos({ soloConProblemas: true })` sin operativos; captura de cada filtro.
- Datos: internos reales de la planilla (`app/src/datos/internos-planilla.ts` cuando exista); nunca «PC-950».

## 5. Flota

**F1. Quién cargó hoy, equipo por equipo.** `app-real.mp4 0:16-0:19`
- Ve: «Hoy hubo carga en 1 de 5 equipos.», chips Todos / Sin carga hoy / Con carga hoy, equipos agrupados por tipo
  (BATEA, GRUPO ELECTRÓGENO, PALA CARGADORA…), cada uno con «Sin carga hoy» o «Con carga hoy» y su último km, horas y
  service, o «Sin lecturas ni service cargados».
- Comprueba: test de `consultas.flota` (ya existe: `app/src/lib/consultas.test.ts:48`); captura con los tres filtros.

## 6. Pesadas

**P1. Viajes pesados del día contra el tope de la guía.** `app-real.mp4 0:20-0:23`
- Ve: selector de día; «Resumen del día: 4 viajes · 154,48 tn · Por debajo del tope: 1 · Pasados: 1»; una tarjeta por
  pesada con patente, kilos netos en tn, producto, chofer A, ticket, la etiqueta «Por debajo del tope» / «Dentro del
  tope» / «Se pasó del tope» y «Tope de la guía: 42 tn (5 ejes)».
- Comprueba: tests del tope (ya existen: `app/src/lib/consultas.test.ts:10-30`); captura.

## 7. Hormigón (requerimiento)

**R1. Lo que piden las plantas de hormigón, hoy y mañana.** `app-real.mp4 0:24-0:27`
- Ve: chips Hoy / Mañana (Mañana activo al entrar), «Sábado 21/11. Un viaje = una batea de 20 m³.», tarjeta «Plantas de
  hormigón» con los m³ de cada una y una tarjeta por material con «Pedido: N viajes» y «En planta: N viajes».
- Comprueba: tests de `core/requerimiento.ts`; captura en Hoy y en Mañana.

## 8. Chat

**C1. Resumen del chat en números, sin nombres.** `app-real.mp4 0:28-0:31`, `trabajo1-liviano.mp4 0:24-0:50`
- Ve: «En total: N mensajes en N días · Escribieron N personas distintas», «Por mes», «De qué hablan» (bateas,
  combustible, hormigón, paros, roturas, stock, service).
- Invariante: nunca un nombre ni un texto de mensaje.
- Comprueba: test de `core/informe-chat.ts` (versión anónima); captura.

## 9. A revisar

**A1. Lo que el bot no entendió, con el texto original.** `app-real.mp4 0:32-0:35`
- Ve: «Mensajes que el bot no pudo entender del todo. Se muestra el texto original.» y una tarjeta amarilla por mensaje
  con el texto y la fecha y hora.
- Comprueba: test de flujo «si no entiende nada deja el mensaje a revisar» (ya existe); captura.

## 10. Bot de Telegram

**B1. Checklist con botones: ¿paró?, motivo, equipo, horario.** `ripiera.mp4 0:42-0:54`
- Ve: «¿Paró la planta hoy?» [SÍ][NO] → «¿Por qué motivo?» [Clima][Rotura][Mantenimiento][Cambio de mallas] →
  «¿Qué equipo?» [Cinta de lavado][Tolva][Zaranda][Cargadora] → «¿Desde qué hora hasta qué hora?» [10:00][12:00][14:00][16:00].
- Narración: «Se contesta tocando, sin escribir nada.»
- Comprueba: test de `core/checklist.ts` que recorra el paso de horario solo con botones (sin texto escrito).

**B2. Texto libre: interpreta y confirma.** `ripiera.mp4 0:57-1:00`
- Toca: la persona escribe «Planta tecmaq sin producción por cambio de mallas. Ripio 9 bateas».
- Pasa: el bot contesta «Entendí esto: • Planta: Tecmaq • Parada: cambio de mallas • Ripio: 9 bateas. ¿Está bien?» con
  [SÍ][CORREGIR]. La planta sale del texto: no se vuelve a preguntar.
- Comprueba: test de flujo con ese texto (intérprete simulado): el primer mensaje del bot es el resumen, no «¿De qué planta es?».

**B3. Si falta un dato, lo pide.** `ripiera.mp4 1:03`
- Pasa: «Me falta un dato: ¿cuántas horas estuvo parada?».
- Comprueba: test de flujo «si falta un dato lo pregunta antes de confirmar».

**B4. Lo dudoso nunca se guarda sin avisar.** `ripiera.mp4 1:06`
- Invariante: nada llega a las tablas de datos sin un SÍ; lo que no se entiende queda en A revisar.
- Comprueba: tests de flujo «guarda solo con SI», «CORREGIR descarta todo» y «deja el mensaje a revisar».

**B5. CORREGIR deja corregir.** `ripiera.mp4 1:00` (botón «CORREGIR» junto a «SÍ»)
- Pasa: según la palabra, tocar CORREGIR debería permitir arreglar un dato sin empezar de cero.
- Comprueba: test de flujo: después de CORREGIR, el bot pregunta qué dato cambiar.

## 11. Base de datos

**D1. Todo en su lugar.** `ripiera.mp4 1:09-1:21`
- Ve: Producción (material y cantidad), Paradas (horas y motivo), Roturas (equipo y estado), Stock (por material),
  Combustible (litros), Movimientos (internos y a otras ripieras), Gastos (concepto y monto), Texto original (siempre se guarda).
- Comprueba: tests de la base (`tests/db/`) que inserten una fila por tabla; test del bot que guarde el texto original
  antes de interpretar.

**D2. Lo ya cargado.** `trabajo1-liviano.mp4 0:09-0:24` (69 equipos, 45 pesadas, 515 mensajes de 8 personas en 192 días)
- Son datos reales de la base: no se comprueban desde el repo público. Se comprueban con una consulta de conteo en la base real.

**D3. Etiquetas de texto libre.** `trabajo1-liviano.mp4 0:50-1:10` (camión y batea: «conjunto habitual 5 ejes 2+3»; persona: «chofer», «operario»)
- Comprueba: tests de `tools/etiquetas.ts` y de `/editar` → Etiquetas.

## 12. Por etapas

**ET1. Orden de construcción.** `ripiera.mp4 1:40-1:58`, `trabajo1-liviano.mp4 1:10`
- 0 base con el historial del chat · 1 bot (checklist y texto libre) · 2 app de lectura (Hoy, Histórico, Equipos) ·
  3 consumos, gastos y movimientos · 4 mantenimiento programado y alertas. «Etapas 0, 1 y 2 = primera versión útil.»
- **ET2. Lo que el dueño tenía que dar** (`ripiera.mp4 2:00-2:15`): peso en tn de una batea, una palada y un m³ de cada
  material; producción prevista por día; equipos de la planta.

---

## Comparación con la app de hoy (09/12/2026)

Ya está = hace lo del video. Distinto = lo hace de otra forma. Falta = no existe.

| # | Comportamiento | Estado | Dónde | Diferencia |
|---|---|---|---|---|
| N1 | 8 pestañas | Ya está | `app/src/components/app-tabs.tsx:10-19` | Dice «Historia» y «Revisar» en vez de «Histórico» y «A revisar» |
| N2 | Aviso de datos de ejemplo | Distinto | `app/src/components/pantalla.tsx:28-30`; `app/src/screens/hoy.tsx:225-228` | Hoy no usa `Pantalla`: es la única pantalla sin el aviso |
| N3 | La app solo muestra | Ya está | `app/src/lib/consultas.ts` (sin escrituras) | — |
| N4 | Todo sale de la base | Ya está | `app/src/lib/supabase.ts`, `consultas-supabase.ts` | — |
| H1 | Planta y día | Ya está | `app/src/screens/hoy.tsx:243-249`; `app/src/components/selector-dia.tsx:11-26` | — |
| H2 | Barra produjo / paró | Distinto | `app/src/screens/hoy.tsx:194-200` | Muestra «La jornada: N h» con capas por motivo, sin la frase «N h produjo · M h paró» |
| H2 | Ejemplo con jornada de 12 h | Distinto | `app/src/lib/consultas-demo.ts:40` | El ejemplo dice 10 h (la decisión es 12 h) |
| H3 | Producción vs previsto | Ya está | `app/src/screens/hoy.tsx:180-192` | Número gigante animado en vez de «de 2.200 tn previstas» en la misma línea |
| H4 | Stock por material | Ya está | `app/src/screens/hoy.tsx:202-212` | Con barra por material (extra) |
| H5 | Equipos con problemas | Ya está | `app/src/screens/hoy.tsx:214-222` | Título «Hay que atender» |
| H5 | Interno real de la cargadora | Distinto | `app/src/lib/consultas-demo.ts:12`, `:44` | El ejemplo usa «PC-950»; tiene que ser CF-27 |
| H6 | Sin datos | Ya está | `app/src/screens/hoy.tsx:273-277` | — |
| extra | Clima y pronóstico por hora | Ya está | `app/src/screens/hoy.tsx:252-267` | — |
| extra | Detalle por hora de la jornada (spec 25/11) | Falta | `app/src/screens/hoy.tsx` (no hay vista por hora) | — |
| HI1 | Producción por día y rango | Ya está | `app/src/screens/historico.tsx:14`, `:30-44` | Siempre la primera planta: no hay chips de planta (el video tampoco los tiene) |
| HI2 | Paradas por período | Distinto | `app/src/screens/historico.tsx:45-52` | Suma por motivo del período, no por día |
| E1 | Equipos con filtros | Ya está | `app/src/screens/equipos.tsx:13-18`, `:42-53` | — |
| F1 | Flota | Ya está | `app/src/screens/flota.tsx:14-18`, `:35-66` | — |
| P1 | Pesadas y tope | Ya está | `app/src/screens/pesadas.tsx:31-57` | — |
| R1 | Hormigón hoy y mañana | Ya está | `app/src/screens/requerimiento.tsx:18-30`, `:48-63` | Extra: en Hoy compara con lo producido |
| C1 | Chat en números | Ya está | `app/src/screens/chat.tsx:31-37` | Extra: equipos más nombrados y reparto por persona sin nombres (`:39-45`) |
| A1 | A revisar | Ya está | `app/src/screens/a-revisar.tsx:15-25` | — |
| B1 | Checklist ¿paró? → motivo → equipo | Ya está | `core/checklist.ts:69-71` | Suma «Falta de personal», «Otro» y «Ninguno»; antes pregunta horas de jornada y planta (`:67-68`) |
| B1 | Horario con botones | Distinto | `core/checklist.ts:72` | Hay que escribir «13:00 a 14:30»; el video lo resuelve tocando |
| B2 | Texto libre → «Entendí esto… ¿Está bien?» | Ya está | `supabase/functions/telegram-bot/jornada-pasos.ts:44-45`; `handler.ts:327-342` | — |
| B2 | La planta sale del texto | Distinto | `supabase/functions/telegram-bot/jornada-pasos.ts:59`; `core/interprete.ts:13` | El intérprete no devuelve la planta: siempre pregunta «¿De qué planta es?» |
| B3 | Pide el dato que falta | Distinto | `supabase/functions/telegram-bot/jornada-pasos.ts:63` | Pide la hora de inicio o fin («14:30»), no «cuántas horas» |
| B4 | Nada sin confirmar | Ya está | `supabase/functions/telegram-bot/jornada-pasos.ts:101-104`; `handler.ts:333-337` | — |
| B5 | CORREGIR deja corregir | Igual (16/12, plan `2026-12-16-checklist-viajes`) | `supabase/functions/telegram-bot/jornada-pasos.ts` | CORREGIR muestra las líneas numeradas, deja cambiar una y vuelve al resumen |
| D1 | Producción, paradas, roturas, stock | Ya está | `supabase/functions/telegram-bot/guardar.ts`; `supabase/migrations/0001_esquema.sql` | — |
| D1 | Combustible | Ya está | `supabase/functions/telegram-bot/guardar.ts:99` | — |
| D1 | Texto original siempre | Ya está | `supabase/functions/telegram-bot/handler.ts:231-234` | Salvo dentro de `/editar` y `/asignar`, que lo protege a propósito (`:222`) |
| D1 | Gastos y movimientos | Falta | `supabase/migrations/0001_esquema.sql:105`, `:113` | Las tablas existen, pero ni el bot las carga ni la app las muestra (etapa 3) |
| D3 | Etiquetas | Ya está | `supabase/migrations/0005_etiquetas.sql`; `tools/etiquetas.ts` | — |
| ET1 | Etapa 4: mantenimiento y alertas | Falta | — | Solo hay service por equipo en Flota |

### Las 3 diferencias más importantes

1. **El bot todavía hace escribir.** El video promete «se contesta tocando, sin escribir nada», pero el horario de la
   parada se escribe a mano (`core/checklist.ts:72`) y en el texto libre el bot vuelve a preguntar la planta aunque ya
   esté escrita (`jornada-pasos.ts:59`). Es lo que más cambia el día a día del chofer.
2. **CORREGIR borra todo.** En el video, CORREGIR deja arreglar un dato; hoy descarta el parte entero y hay que empezar
   de nuevo (`jornada-pasos.ts:102`). **Resuelta el 16/12** (código; falta redesplegar el bot): CORREGIR cambia una
   sola línea y vuelve al resumen.
3. **Hoy no se lee como en el video y usa datos de ejemplo viejos.** No dice «N h produjo · M h paró», no tiene el aviso
   de datos de ejemplo y el ejemplo usa jornada de 10 h y «PC-950» (`consultas-demo.ts:12`, `:40`, `:44`), contra las
   decisiones del dueño (12 h y CF-27). Falta además el detalle por hora de la jornada (spec del 25/11).

Después de esas tres: gastos y movimientos (etapa 3), sin pantalla ni carga.
