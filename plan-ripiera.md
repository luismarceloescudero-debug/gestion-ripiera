# Gestión de Ripiera — Plan de construcción (etapas 0 a 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un bot de Telegram con checklist y texto libre que llena una base Supabase, más una app Expo de lectura con el resumen de cada jornada.

**Architecture:** Lógica pura en `core/` (TypeScript sin dependencias de runtime) usada por scripts de importación (Node), por la función del bot (Supabase Edge Function, Deno) y por la app Expo. Postgres guarda todo; el resumen diario se calcula con una función SQL. El intérprete de texto libre llama a un cliente de LLM inyectable, así los tests no usan red.

**Tech Stack:** Supabase (Postgres, Edge Functions, pgTAP), TypeScript, vitest, Expo (React Native + web) con `@supabase/supabase-js`, API de Claude (`claude-haiku-5-5`) para interpretar texto, SheetJS (`xlsx`) para leer los Excel.

**Spec:** `diseno-ripiera.md` (aprobado por el dueño el 2026-11-18; secciones 5 y 10).

## Global Constraints

- Idioma de textos al usuario (bot y app): español rioplatense. Código e identificadores: nombres en español como en la spec (`equipos`, `paradas`, `pesadas`).
- Tope de guía de minería: **6 ejes (3+3) = 45 tn; 5 ejes (2+3) = 42 tn** (confirmado por el dueño).
- Motivos de parada permitidos: `clima`, `rotura`, `mantenimiento`, `cambio_mallas`, `falta_personal`, `otro`.
- Materiales iniciales: arena lavada, arena común, ripio 6/25, 6.38, estabilizado, barro, rechazo.
- El texto original de cada reporte se guarda siempre (`mensajes_originales`); el bot nunca guarda un dato interpretado sin que la persona confirme.
- Nombres, teléfonos, claves (`.env`, token de Telegram, clave de Claude, clave de Supabase) y los archivos reales (chat, Excel, PDF) **no se commitean**. Los fixtures de tests usan datos inventados.
- El bot arranca en un **grupo de prueba**, no en el grupo real.
- Zona horaria de toda la lógica de fechas: `America/Argentina/Mendoza`.

## Review Focus

1. **Cantidad ambigua en un mismo mensaje** ("Ripio 17 bateas, quedaron 5"): despachado y stock restante no se mezclan. Test en Task 5.
2. **Parada que cruza la medianoche** (23:30 a 00:30): duración 1 h, no negativa. Test en Task 2.
3. **Telegram reenvía el mismo update** o la persona edita el mensaje: no se guarda doble. Test en Task 7.
4. **Pesada inválida** (neto 0, tara mayor que bruto, ticket sin producto): se rechaza y queda en "a revisar". Test en Task 4.
5. **Persona no vinculada** escribe al bot: se le pide `/start` y no se guarda nada. Test en Task 7.
6. **Paladas sin factor de conversión**: la cantidad en tn queda vacía (`null`), no se inventa. Test en Task 2.

---

### Task 1: Repo y esquema de base de datos

**Files:**
- Create: `ripiera/supabase/migrations/0001_esquema.sql`, `ripiera/supabase/seed.sql`, `ripiera/supabase/tests/esquema_test.sql`, `ripiera/.gitignore`, `ripiera/README.md`

**Interfaces:**
- Produces: tablas `plantas`, `equipos(id, interno, tipo, marca, modelo, dominio, anio, ubicacion)`, `materiales(id, nombre, unidad_base)`, `personas(id, nombre, rol, telefono, telegram_id)`, `jornadas(id, planta_id, fecha, turno, informo_persona_id)`, `produccion(jornada_id, material_id, cantidad, unidad, tn)`, `despachos`, `paradas(jornada_id, desde, hasta, motivo, equipo_id, nota)`, `novedades_equipo(equipo_id, tipo, estado, abierta_en, cerrada_en, nota)`, `stock_diario`, `consumos`, `gastos`, `movimientos`, `previsto(planta_id, material_id, tn_dia)`, `configuraciones_eje(ejes, distribucion, tope_tn)`, `guias`, `pesadas`, `mensajes_originales(id, telegram_update_id, persona_id, texto, interpretado jsonb, confianza, estado)`. `mensajes_originales.telegram_update_id` es único.

- [ ] **Step 1:** `git init` en `ripiera/`, crear `.gitignore` con `.env*`, `datos-reales/`, `node_modules/`. El repo remoto en GitHub se crea **privado** solo con la aprobación del dueño.
- [ ] **Step 2: Test.** En `esquema_test.sql` (pgTAP): `has_table` para cada tabla de Interfaces; `col_is_unique('mensajes_originales','telegram_update_id')`; que insertar una parada con `motivo='lluvia'` falle (`throws_ok`) y con `'clima'` pase.
- [ ] **Step 3:** Ejecutar `supabase test db`. Esperado: FALLA (no existen las tablas).
- [ ] **Step 4:** Escribir la migración. `motivo` es un `enum` con los 6 valores de Global Constraints. `seed.sql` inserta `configuraciones_eje` (6, '3+3', 45), (5, '2+3', 42), los 7 materiales y las plantas Tecmaq, Dibaco y Lavado.
- [ ] **Step 5:** `supabase db reset && supabase test db`. Esperado: todos los tests en PASS.
- [ ] **Step 6: Commit** `feat: esquema de base de datos de la ripiera`.

### Task 2: Lógica pura de toneladas, ejes y horas

**Files:**
- Create: `ripiera/core/tn.ts`, `ripiera/core/horas.ts`, `ripiera/core/tn.test.ts`, `ripiera/core/horas.test.ts`, `ripiera/package.json`, `ripiera/vitest.config.ts`

**Interfaces:**
- Produces:
  - `type Unidad = 'bateas'|'paladas'|'m3'|'tn'`
  - `aTn(cantidad: number, unidad: Unidad, material: string, factores: Record<string, Partial<Record<Unidad, number>>>): number | null`
  - `factoresPorViaje(pesadas: {material: string; netoKg: number}[]): Record<string, number>` (promedio de tn por viaje de batea, por material)
  - `topeGuiaTn(ejes: 5 | 6): 42 | 45` (lanza error para otro valor)
  - `estadoCarga(netoKg: number, ejes: 5 | 6): 'por_debajo' | 'ok' | 'excedido'`
  - `duracionHoras(desde: string, hasta: string): number` (formato `'HH:MM'`)

- [ ] **Step 1: Tests (vitest)**
  - `aTn(10,'bateas','ripio 6/25',{ 'ripio 6/25': { bateas: 29 } })` → `290`.
  - `aTn(50,'paladas','arena lavada',{})` → `null`.
  - `factoresPorViaje([{material:'ripio',netoKg:30780},{material:'ripio',netoKg:25500}])` → `{ripio: 28.14}`.
  - `topeGuiaTn(6)` → `45`; `topeGuiaTn(5)` → `42`; `topeGuiaTn(4 as any)` lanza error.
  - `estadoCarga(30780,5)` → `'por_debajo'`; `estadoCarga(42000,5)` → `'ok'`; `estadoCarga(42001,5)` → `'excedido'`; `estadoCarga(45000,6)` → `'ok'`.
  - `duracionHoras('23:30','00:30')` → `1`; `duracionHoras('13:00','14:30')` → `1.5`.
- [ ] **Step 2:** `npx vitest run core`. Esperado: FALLA (módulos inexistentes).
- [ ] **Step 3:** Implementar. **Mi decisión (a confirmar con el dueño):** `por_debajo` es menos del 90 % del tope; `ok` va del 90 % al 100 %; `excedido` es más del 100 %.
- [ ] **Step 4:** `npx vitest run core`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: conversion a tn, topes por ejes y duracion de paradas`.

### Task 3: Importador de equipos

**Files:**
- Create: `ripiera/tools/importar-equipos.ts`, `ripiera/tools/importar-equipos.test.ts`, `ripiera/tools/fixtures/equipos-ejemplo.xlsx` (datos inventados)

**Interfaces:**
- Consumes: tabla `equipos` (Task 1).
- Produces: `parsearEquipos(hoja: unknown[][]): EquipoFila[]` y `importarEquipos(rutaXlsx: string, db: Db): Promise<{insertados: number; omitidos: number}>`. `EquipoFila = {interno: string; tipo: string; marca: string; modelo: string; dominio: string | null; anio: number | null; ubicacion: 'San Juan' | 'Mendoza' | null}`. Es idempotente: si el `interno` ya existe, actualiza.

- [ ] **Step 1: Test.** Con el fixture (3 filas inventadas, una con dominio vacío): `parsearEquipos` devuelve 3 filas; la de dominio vacío tiene `dominio: null`; ejecutar `importarEquipos` dos veces deja la misma cantidad de filas.
- [ ] **Step 2:** `npx vitest run tools/importar-equipos`. Esperado: FALLA.
- [ ] **Step 3:** Implementar leyendo la primera hoja con SheetJS. Columnas por nombre de encabezado (`TIPO`, `MARCA`, `MODELO`, `INTERNO`, `DOMINIO`, `AÑO`); tolerar tildes rotas en el encabezado. `ubicacion` sale de la columna de radicación cuando exista, si no queda `null`.
- [ ] **Step 4:** `npx vitest run tools/importar-equipos`. Esperado: PASS.
- [ ] **Step 5:** Correr contra `BASE DE DATOS-EQUIPOS.xlsx` real en la base local. Esperado: 69 equipos, 0 omitidos o los omitidos listados en pantalla.
- [ ] **Step 6: Commit** `feat: importador de equipos desde Excel`.

### Task 4: Importador de pesadas de báscula

**Files:**
- Create: `ripiera/tools/importar-pesadas.ts`, `ripiera/tools/importar-pesadas.test.ts`, `ripiera/tools/fixtures/ticketControl-ejemplo.xlsx` (inventado)

**Interfaces:**
- Consumes: tabla `pesadas` (Task 1, con `numero` único), `estadoCarga` (Task 2).
- Produces: `parsearPesadas(hoja: unknown[][]): {validas: Pesada[]; rechazadas: {fila: number; motivo: string}[]}` y `importarPesadas(rutaXlsx, db)`. `Pesada = {numero: number; movimiento: 'IN'|'OUT'; producto: string; patente: string; chofer: string; apertura: Date; cierre: Date; brutoKg: number; taraKg: number; netoKg: number}`; `netoKg = |pesoApertura - pesoCierre|`.

- [ ] **Step 1: Test.** Fixture con 5 filas: una buena (apertura 49180, cierre 18400 → `netoKg` 30780), una con neto 0, una con producto vacío, una con fecha ilegible, una repetida. Esperado: 1 válida, 3 rechazadas con su motivo, la repetida no duplica al importar dos veces. La patente se separa del interno (`'TR35 AH380RB'` → patente `AH380RB`).
- [ ] **Step 2:** `npx vitest run tools/importar-pesadas`. Esperado: FALLA.
- [ ] **Step 3:** Implementar. Las fechas vienen como texto (`Tue Nov 17 2026 07:36:38 GMT-0300 …`): parsear con `Date` y guardar en UTC. Las rechazadas van a `mensajes_originales` con `estado='a_revisar'`.
- [ ] **Step 4:** `npx vitest run tools/importar-pesadas`. Esperado: PASS.
- [ ] **Step 5:** Correr contra `reporte-ticketControl.xlsx` real. Esperado: 49 filas leídas; las válidas más las rechazadas suman 49.
- [ ] **Step 6: Commit** `feat: importador de pesadas de bascula`.

### Task 5: Intérprete de texto libre

**Files:**
- Create: `ripiera/core/interprete.ts`, `ripiera/core/interprete.test.ts`, `ripiera/core/fixtures/reportes-anonimos.json`

**Interfaces:**
- Consumes: `duracionHoras` (Task 2).
- Produces:
  - `type Motivo = 'clima'|'rotura'|'mantenimiento'|'cambio_mallas'|'falta_personal'|'otro'`
  - `type Evento = {tipo:'produccion'; material:string; cantidad:number; unidad:Unidad} | {tipo:'despacho'; material:string; cantidad:number} | {tipo:'stock'; material:string; cantidad:number} | {tipo:'parada'; desde?:string; hasta?:string; motivo:Motivo; equipo?:string} | {tipo:'rotura'; equipo:string; estado:'fuera_de_servicio'|'en_reparacion'|'operativo'} | {tipo:'combustible'; litros:number; equipo?:string}`
  - `type Resultado = {eventos: Evento[]; faltan: string[]; confianza: number}`
  - `interface Llm { completarJson(sistema: string, usuario: string): Promise<unknown> }`
  - `interpretar(texto: string, fecha: string, llm: Llm): Promise<Resultado>`
  - `llmClaude(apiKey: string): Llm` (modelo `claude-haiku-5-5`, salida JSON validada)

- [ ] **Step 1: Tests con un `Llm` falso** que devuelve respuestas fijas y con fixtures anónimos basados en los reportes reales:
  - `'Ripio 17 bateas. Quedaron 5'` → un evento `despacho` de 17 y un evento `stock` de 5; no un solo evento de 22 (Review Focus 1).
  - Una respuesta del LLM con `motivo: 'lluvia'` → se normaliza a `'clima'`.
  - Una respuesta con parada sin `hasta` → `faltan` contiene `'hasta'`.
  - Una respuesta que no es JSON válido → `{eventos: [], faltan: [], confianza: 0}` y no lanza error.
- [ ] **Step 2:** `npx vitest run core/interprete`. Esperado: FALLA.
- [ ] **Step 3:** Implementar. El prompt de sistema fija los motivos, los materiales y la regla "si no estás seguro, poné `faltan` en vez de adivinar". Validar la salida con un esquema (zod) antes de devolverla.
- [ ] **Step 4:** `npx vitest run core/interprete`. Esperado: PASS.
- [ ] **Step 5:** Probar con 20 líneas reales del chat y revisar a mano que no haya invenciones (resultado a la vista del dueño; no se commitea el texto real).
- [ ] **Step 6: Commit** `feat: interprete de reportes en texto libre`.

### Task 6: Importador del historial de WhatsApp

**Files:**
- Create: `ripiera/tools/importar-chat.ts`, `ripiera/tools/importar-chat.test.ts`, `ripiera/tools/fixtures/chat-ejemplo.txt` (inventado)

**Interfaces:**
- Consumes: `interpretar` (Task 5), tablas `mensajes_originales`, `personas`.
- Produces: `parsearLineas(txt: string): {fecha: Date; autor: string; texto: string}[]` (une las líneas de continuación al mensaje anterior) y `importarChat(rutaTxt, db, llm): Promise<{mensajes: number; aRevisar: number; personas: string[]}>`.

- [ ] **Step 1: Test.** Fixture con 4 mensajes (uno de varias líneas, uno de sistema "Los mensajes están cifrados…", uno de adjunto). Esperado: 3 mensajes de personas, el de sistema se ignora, el multilínea queda en un solo texto, y `personas` devuelve los autores sin repetir.
- [ ] **Step 2:** `npx vitest run tools/importar-chat`. Esperado: FALLA.
- [ ] **Step 3:** Implementar. El formato de fecha es `d/m/aaaa, h:mm a. m. -`. Cada mensaje se guarda en `mensajes_originales` con lo interpretado; confianza menor a 0,7 o con `faltan` va a `estado='a_revisar'`. Los autores se crean en `personas` sin teléfono. Los audios se omiten; las imágenes quedan registradas como adjunto.
- [ ] **Step 4:** `npx vitest run tools/importar-chat`. Esperado: PASS.
- [ ] **Step 5:** Correr contra el chat real (unas 3.400 líneas). Esperado: se informa cantidad de mensajes, cuántos quedan a revisar y las 8 personas conocidas.
- [ ] **Step 6: Commit** `feat: importador del historial de WhatsApp`.

### Task 7: Bot de Telegram — webhook y vinculación de personas

**Files:**
- Create: `ripiera/supabase/functions/telegram-bot/index.ts`, `ripiera/supabase/functions/telegram-bot/handler.ts`, `ripiera/supabase/functions/telegram-bot/handler.test.ts`

**Interfaces:**
- Consumes: tablas `personas`, `mensajes_originales`.
- Produces: `handleUpdate(update: TelegramUpdate, deps: {db: Db; enviar: (chatId: number, texto: string, botones?: string[][]) => Promise<void>}): Promise<void>`. `index.ts` valida el secreto del webhook y llama a `handleUpdate`.

- [ ] **Step 1: Tests con `db` y `enviar` falsos.**
  - Update con `update_id` repetido → la segunda llamada no guarda ni responde (Review Focus 3).
  - Mensaje de alguien sin vincular → responde pidiendo `/start` y no escribe en `mensajes_originales` (Review Focus 5).
  - `/start` de un usuario cuyo nombre coincide con una persona importada → se guarda su `telegram_id` en esa persona; si no coincide, queda "pendiente de vincular" y se avisa al administrador.
- [ ] **Step 2:** `deno test supabase/functions/telegram-bot`. Esperado: FALLA.
- [ ] **Step 3:** Implementar `handleUpdate` (idempotencia por `telegram_update_id` único) e `index.ts` (rechaza pedidos sin el secreto correcto del webhook).
- [ ] **Step 4:** `deno test supabase/functions/telegram-bot`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: bot de telegram, webhook y vinculacion`.

### Task 8: Bot — checklist con botones y confirmación de texto libre

**Files:**
- Create: `ripiera/core/checklist.ts`, `ripiera/core/checklist.test.ts`
- Modify: `ripiera/supabase/functions/telegram-bot/handler.ts`, `handler.test.ts`

**Interfaces:**
- Consumes: `interpretar` (Task 5), `duracionHoras` (Task 2), `handleUpdate` (Task 7).
- Produces: `type Paso = 'paro'|'motivo'|'equipo'|'horario'|'produccion'|'despacho'|'stock'|'combustible'|'rotura'|'fin'`, `siguientePaso(estado: SesionChecklist, respuesta: string): {estado: SesionChecklist; pregunta?: {texto: string; botones: string[][]}}`, y `aEventos(estado: SesionChecklist): Evento[]`.

- [ ] **Step 1: Tests.**
  - `siguientePaso` con `paro = 'NO'` salta directo a `produccion`; con `'SÍ'` pasa a `motivo` y luego `equipo` y `horario`.
  - `aEventos` de una sesión completa produce un evento `parada` con el motivo y el equipo elegidos.
  - En `handler.test.ts`: un texto libre responde "Entendí esto: … ¿Está bien?" con botones `SÍ` y `CORREGIR`; solo con `SÍ` se escriben los eventos en las tablas; con `CORREGIR` no se escribe nada y se pide reescribir; si `faltan` trae datos, el bot los pregunta antes de confirmar.
- [ ] **Step 2:** `npx vitest run core/checklist` y `deno test supabase/functions/telegram-bot`. Esperado: FALLA.
- [ ] **Step 3:** Implementar. El comando `/jornada` abre el checklist; la sesión se guarda en una tabla `sesiones_bot(persona_id, estado jsonb, actualizado_en)`; agregar esa tabla en la migración `0002_sesiones_bot.sql`.
- [ ] **Step 4:** Repetir los dos comandos. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: checklist con botones y confirmacion de texto libre`.

### Task 9: Resumen diario en SQL

**Files:**
- Create: `ripiera/supabase/migrations/0003_resumen_diario.sql`, `ripiera/supabase/tests/resumen_diario_test.sql`

**Interfaces:**
- Consumes: tablas de Task 1.
- Produces: función SQL `resumen_diario(p_planta uuid, p_fecha date) returns jsonb` con las claves `horas_produccion`, `horas_parada`, `paradas_por_motivo` (objeto motivo → horas), `tn_producidas`, `tn_previstas`, `stock` (arreglo material, m3, tn) y `roturas_abiertas` (arreglo equipo, estado, desde).

- [ ] **Step 1: Test pgTAP.** Cargar una jornada de 10 h con una parada de 3 h por `clima` y otra de 1 h por `rotura`, producción de ripio con `tn = 1850` y previsto de 2200. Esperado: `horas_produccion = 6`, `horas_parada = 4`, `paradas_por_motivo = {"clima":3,"rotura":1}`, `tn_producidas = 1850`, `tn_previstas = 2200`. Una novedad abierta de una cinta aparece en `roturas_abiertas`; una cerrada, no. Un día sin datos devuelve ceros, no error.
- [ ] **Step 2:** `supabase test db`. Esperado: FALLA.
- [ ] **Step 3:** Implementar la función. La duración de una parada que cruza la medianoche se calcula sobre timestamps, no sobre horas sueltas.
- [ ] **Step 4:** `supabase test db`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: resumen diario de la jornada`.

### Task 10: App Expo — pantalla Hoy

**Files:**
- Create: `ripiera/app/` (proyecto Expo con TypeScript), `app/lib/supabase.ts`, `app/lib/formato.ts`, `app/lib/formato.test.ts`, `app/app/index.tsx`, `app/components/BarraHoras.tsx`, `app/components/TarjetaDia.tsx`

**Interfaces:**
- Consumes: `resumen_diario` (Task 9).
- Produces: `formatearTn(n: number): string` (separador de miles argentino, `1850` → `"1.850 tn"`), `porcentaje(real: number, previsto: number): number` (redondeado; previsto 0 → 0), y la pantalla `Hoy` con selector de día.

- [ ] **Step 1: Tests (jest) de `formato.ts`:** `formatearTn(1850)` → `"1.850 tn"`; `porcentaje(1850,2200)` → `84`; `porcentaje(5,0)` → `0`.
- [ ] **Step 2:** `npm test` en `app/`. Esperado: FALLA.
- [ ] **Step 3:** Implementar `formato.ts` y la pantalla. Reglas de diseño del dueño: **letra oscura sobre fondo claro**, texto grande, sin blanco sobre oscuro. La app solo lee; usa la clave pública de Supabase con políticas de solo lectura.
- [ ] **Step 4:** `npm test`. Esperado: PASS.
- [ ] **Step 5:** `npx expo start --web`, abrir el resumen de un día con datos de prueba y comprobar a la vista: barra de horas con y sin producción y motivo, tn contra previsto, stock, roturas abiertas.
- [ ] **Step 6: Commit** `feat: app Expo, pantalla Hoy`.

### Task 11: App Expo — Histórico, Equipos, Pesadas y A revisar

**Files:**
- Create: `app/app/historico.tsx`, `app/app/equipos.tsx`, `app/app/pesadas.tsx`, `app/app/a-revisar.tsx`, `app/lib/consultas.ts`

**Interfaces:**
- Consumes: `estadoCarga` (Task 2), tablas `equipos`, `novedades_equipo`, `pesadas`, `guias`, `mensajes_originales`.
- Produces: `consultas.ts` con `produccionPorDia(desde: Date, hasta: Date)`, `paradasPorMotivo(desde: Date, hasta: Date)`, `listarEquipos(filtro?: {ubicacion?: string; estado?: string})`, `listarPesadas(dia: Date)` (cada fila con `estadoCarga` contra el tope de su guía) y `listarARevisar()`.

- [ ] **Step 1: Test** de `listarPesadas` con un cliente falso: una pesada de 30.780 kg con 5 ejes sale marcada `por_debajo`; una de 42.001 kg con 5 ejes sale `excedido`.
- [ ] **Step 2:** `npm test`. Esperado: FALLA.
- [ ] **Step 3:** Implementar las 4 pantallas. Pesadas muestra tn por viaje contra el tope (42 o 45 tn) y la diferencia entre lo despachado en la ripiera y lo recibido en la báscula. "A revisar" lista los mensajes dudosos con el texto original.
- [ ] **Step 4:** `npm test`. Esperado: PASS.
- [ ] **Step 5:** Verificar a la vista en `npx expo start --web` con los datos importados en las Tasks 3, 4 y 6.
- [ ] **Step 6: Commit** `feat: pantallas de historico, equipos, pesadas y a revisar`.

### Task 12: Despliegue y prueba en grupo de prueba

**Files:**
- Create: `ripiera/docs/despliegue.md`, `ripiera/docs/mapa.md`
- Modify: `ripiera/README.md`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: bot funcionando en un grupo de prueba de Telegram y la app apuntando a la base real.

- [ ] **Step 1:** Crear el bot con BotFather y un grupo de prueba (acciones del dueño; el token va en variables de entorno de Supabase, nunca en el repo).
- [ ] **Step 2:** `supabase functions deploy telegram-bot` y registrar el webhook con el secreto.
- [ ] **Step 3:** Prueba de extremo a extremo en el grupo: una persona hace `/start`, completa `/jornada`, manda un texto libre y confirma. Esperado: los datos aparecen en la pantalla Hoy.
- [ ] **Step 4:** Documentar en `despliegue.md` cómo se despliega y se restaura, y en `mapa.md` dónde vive cada pieza.
- [ ] **Step 5: Commit** `docs: despliegue y mapa del proyecto`.
- [ ] **Step 6:** Dos semanas de uso en el grupo de prueba midiendo cuántos reportes entran por botones y cuántos por texto libre. Recién después se decide pasar al grupo real.

---

## Autorrevisión

- **Cobertura de la spec:** base y tablas (Task 1), equipos (3), pesadas y topes de ejes (2, 4, 11), personas y Telegram (6, 7), bot con checklist y texto libre (7, 8), historial del chat (6), resumen diario y app (9, 10, 11), grupo de prueba (12). Quedan **fuera de este plan** las etapas 3 y 4 (consumos y gastos completos, movimientos, mantenimiento programado), tal como dice la spec.
- **Consistencia de tipos:** `Unidad`, `Evento`, `estadoCarga`, `duracionHoras` y `resumen_diario` se definen una vez y se usan con el mismo nombre en las tareas siguientes.
- **Proporción:** el plan es más corto que el código que describe; los cuerpos de las funciones los escribe quien implementa.
- **Mis decisiones, a confirmar:** umbral del 90 % para `por_debajo`; todo en TypeScript; Deno para la función del bot; revisión del bot dos semanas en grupo de prueba.
