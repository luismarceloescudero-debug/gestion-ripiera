# Base, chat de WhatsApp y etiquetas: plan de implementacion

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cargar el chat real de WhatsApp sin IA en la base, poder verlo en un informe de conteos, y tener etiquetas de texto libre para equipos y personas.

**Architecture:** Migracion `0005_etiquetas.sql` (tabla `etiquetas`); dos modulos chicos en `tools/` (`chat-crudo.ts`, `etiquetas.ts`) que reciben un `Db` (PGlite en tests, postgres.js en la base real); un CLI nuevo `tools/chat-cli.ts` que los une con `npm run chat <paso>`.

**Tech Stack:** TypeScript, Postgres (PGlite en tests, Supabase real), vitest, postgres.js, tsx. Ejecutar siempre desde la carpeta del proyecto.

**Spec:** `docs/superpowers/specs/2026-11-19-base-chat-etiquetas-design.md`

## Global Constraints

- No versionar nombres, telefonos ni el chat real; los fixtures de tests usan datos inventados (`Ana Test`, `+54 9 261 000-0000`). Los archivos reales viven en `datos-reales/` (git lo ignora).
- Las claves van solo en `.env`; nunca se imprimen (los scripts filtran `postgres://...` de la salida).
- Los parametros JSON se pasan como `$n::text::jsonb` (postgres.js los codifica dos veces; hay un test que lo vigila).
- Tests de a un archivo (`node node_modules/vitest/vitest.mjs run <archivo>`): la maquina anda corta de memoria y PGlite se cae por "out of memory".
- Commits chicos en espanol sin tildes. Documentar `docs/mapa.md`, `docs/despliegue.md` y `privado/continuidad.md` (no versionado) en el mismo PR.
- Etiquetas = **texto libre** (decision del dueno), sin lista cerrada.
- El chat se carga **sin IA**. Hora del chat = Mendoza (UTC-3), como ya hace `parsearLineas`.

## Review Focus

- Re-correr la carga del chat no duplica mensajes ni personas (idempotente).
- Un autor que es un numero de telefono (`+54 9 ...`) queda como persona con `telefono` cargado.
- Mensaje de varias lineas y mensaje de adjunto se guardan completos; el adjunto no se interpreta.
- Interno nombrado como `TR18`, `tr-18` o `TR 18` se reconoce contra `equipos.interno` (`TR-18`), y `BA1` no se confunde con `BA15`.
- Una etiqueta con equipo y persona a la vez, o con ninguno, o con texto vacio, se rechaza; borrar un equipo borra sus etiquetas.
- Etiquetar un interno que no existe da un error claro, no un `null`.

---

### Task 1: Migracion de etiquetas y politicas

**Files:**
- Create: `supabase/migrations/0005_etiquetas.sql`
- Modify: `supabase/politicas.sql` (agregar `etiquetas` a las dos listas)
- Test: `tests/db/etiquetas.test.ts`

**Interfaces:**
- Produces: tabla `etiquetas(id uuid pk, equipo_id uuid null references equipos(id) on delete cascade, persona_id uuid null references personas(id) on delete cascade, texto text not null, grupo text null, creada_en timestamptz not null default now())` con `check` de exactamente un destino y `check (length(btrim(texto)) > 0)`; indice sobre `equipo_id`, `persona_id` y `grupo`.

- [ ] **Step 1: Escribir `tests/db/etiquetas.test.ts`** (usa `nuevaDb`, `cerrarTodas` en `afterAll`): `acepta etiqueta a un equipo`, `acepta etiqueta a una persona`, `rechaza equipo y persona a la vez`, `rechaza sin destino`, `rechaza texto vacio o solo espacios`, `borrar el equipo borra sus etiquetas`. Ademas en `tests/db/politicas.test.ts` un caso: `authenticated` puede leer `etiquetas`, `anon` no, y nadie escribe desde la app.
- [ ] **Step 2: Correr** `node node_modules/vitest/vitest.mjs run tests/db/etiquetas` → FALLA (tabla inexistente).
- [ ] **Step 3: Escribir la migracion** con la definicion de arriba y agregar `etiquetas` a las listas de `politicas.sql` (RLS y `select` para `authenticated`).
- [ ] **Step 4: Correr** `tests/db/etiquetas` y `tests/db/politicas` (de a uno) → PASAN.
- [ ] **Step 5: Commit** `feat: tabla de etiquetas de texto libre (migracion 0005)`.

### Task 2: Carga del chat sin IA

**Files:**
- Create: `tools/chat-crudo.ts`
- Modify: `tools/importar-chat.ts` (exportar `personaId`, sin cambiar su comportamiento)
- Test: `tools/chat-crudo.test.ts`

**Interfaces:**
- Consumes: `parsearLineas(txt: string): MensajeChat[]` y `personaId(db: Db, nombre: string): Promise<string>` de `tools/importar-chat.ts`.
- Produces: `cargarChatCrudo(rutaTxt: string, db: Db): Promise<{ mensajes: number; nuevos: number; personas: string[] }>`; guarda en `mensajes_originales` con `estado='importado'`, `interpretado=null`, `confianza=null`, `recibido_en` = fecha del chat; `nuevos` cuenta los que no estaban.

- [ ] **Step 1: Escribir `tools/chat-crudo.test.ts`** con el mismo `CHAT` inventado de `importar-chat.test.ts` (4 mensajes, 3 autores, uno con telefono, uno adjunto, uno multilinea). Tests: `guarda todos sin interpretar` (4 filas, `interpretado` nulo, estado `importado`), `crea una persona por autor y guarda el telefono del autor numerico`, `correrlo dos veces no duplica` (segunda corrida: `nuevos` = 0 y mismas filas), `no llama a ninguna IA` (la funcion no recibe `Llm`).
- [ ] **Step 2: Correr** `tools/chat-crudo` → FALLA.
- [ ] **Step 3: Implementar `cargarChatCrudo`** reusando `parsearLineas` y `personaId`; mismo chequeo de duplicado que `importarChat` (persona + fecha + texto).
- [ ] **Step 4: Correr** `tools/chat-crudo` y `tools/importar-chat` → PASAN.
- [ ] **Step 5: Commit** `feat: cargar el chat de WhatsApp sin IA`.

### Task 3: Informe de conteos del chat

**Files:**
- Create: `tools/informe-chat.ts`
- Test: `tools/informe-chat.test.ts`

**Interfaces:**
- Consumes: `Db` con `mensajes_originales`, `personas`, `equipos` cargados.
- Produces: `normalizarInterno(s: string): string` (mayusculas, sin espacios ni guiones: `"tr-18"` → `"TR18"`); `mencionesDeEquipos(texto: string, internos: string[]): string[]` (internos de `equipos.interno` nombrados en el texto, comparando normalizado y por palabra completa: `BA1` no encuentra `BA15`); `informarChat(db: Db): Promise<InformeChat>` con `InformeChat = { mensajes: number; dias: number; porMes: Record<string, number>; porAutor: { autor: string; mensajes: number }[]; temas: Record<"bateas"|"hormigon"|"paros"|"combustible"|"stock"|"roturas"|"service", number>; internos: { interno: string; menciones: number }[] }`; `formatearInforme(i: InformeChat): string` (texto para consola).

- [ ] **Step 1: Escribir `tools/informe-chat.test.ts`**: `normalizarInterno` (`"tr-18"`, `"TR 18"`, `"TR18"` → `"TR18"`); `mencionesDeEquipos("sale el TR18 con la ba-15", ["TR-18","BA-15","BA-1"])` → `["TR-18","BA-15"]` y no `BA-1`; `informarChat` sobre una base con mensajes inventados cuenta dias, meses, temas (palabras: bateas, hormigon/hormigón, paro/paró/parada, litros/combustible/gasoil, stock, rot*/falla/fuera de servicio, service/engrase/aceite) y menciones de internos.
- [ ] **Step 2: Correr** `tools/informe-chat` → FALLA.
- [ ] **Step 3: Implementar** las tres funciones; los temas se cuentan en JS sobre el texto (sin regex en SQL) para no depender de la collation.
- [ ] **Step 4: Correr** `tools/informe-chat` → PASA.
- [ ] **Step 5: Commit** `feat: informe de conteos del chat`.

### Task 4: Etiquetas desde codigo

**Files:**
- Create: `tools/etiquetas.ts`
- Test: `tools/etiquetas.test.ts`

**Interfaces:**
- Consumes: tablas `etiquetas`, `equipos`, `personas`.
- Produces: `etiquetar(db: Db, destino: { equipo: string } | { persona: string }, texto: string, grupo?: string): Promise<void>` (`equipo` = `interno` exacto o normalizado; `persona` = nombre exacto; lanza `Error("No existe el equipo X")` / `Error("No existe la persona X")`); `listarEtiquetas(db: Db): Promise<{ destino: string; tipo: "equipo"|"persona"; texto: string; grupo: string | null }[]>`.

- [ ] **Step 1: Escribir `tools/etiquetas.test.ts`**: etiqueta por `"tr-18"` encuentra `TR-18`; el mismo `grupo` en camion y batea aparece en `listarEtiquetas`; destino inexistente lanza el error con su nombre; texto vacio lanza error.
- [ ] **Step 2: Correr** `tools/etiquetas` → FALLA.
- [ ] **Step 3: Implementar** ambas funciones (usa `normalizarInterno` de `tools/informe-chat.ts`).
- [ ] **Step 4: Correr** `tools/etiquetas` → PASA.
- [ ] **Step 5: Commit** `feat: etiquetas de texto libre desde codigo`.

### Task 5: CLI, base real y documentacion

**Files:**
- Create: `tools/chat-cli.ts`
- Modify: `package.json` (script `"chat": "tsx --env-file=.env tools/chat-cli.ts"`), `docs/mapa.md`, `docs/despliegue.md`, `privado/continuidad.md` (no versionado)

**Interfaces:**
- Consumes: `cargarChatCrudo`, `informarChat`, `formatearInforme`, `etiquetar`, `listarEtiquetas`.
- Produces: `npm run chat cargar [ruta]` (por defecto `datos-reales/chat-whatsapp.txt`), `npm run chat informe`, `npm run chat etiquetar equipo|persona "<destino>" "<texto>" [--grupo "<g>"]`, `npm run chat etiquetas`. Conecta con `DATABASE_URL` y filtra cualquier `postgres://...` de los errores.

- [ ] **Step 1: Implementar `tools/chat-cli.ts`** con esos cuatro pasos y mensaje de uso si falta el paso. Correr `node node_modules/typescript/bin/tsc --noEmit` desde la raiz → sin errores.
- [ ] **Step 2: Aplicar la migracion** `npm run configurar base` (pide `.env` completo; confirmar que termina OK).
- [ ] **Step 3: Cargar y mirar el chat real** `npm run chat cargar`, `npm run chat informe`. Esperado: 515 mensajes, 8 autores, 192 dias (los 18 mensajes que ya habia no se duplican si coinciden). No pegar el informe en el repo.
- [ ] **Step 4: Probar etiquetas reales** con un caso de ejemplo (`npm run chat etiquetar equipo "TR-18" "CONJUNTO HABITUAL" --grupo "TR18+BA15"` y `npm run chat etiquetas`); decidir con el dueno que etiquetas reales cargar.
- [ ] **Step 5: Documentar** (`mapa.md`: migracion 0005, `chat-crudo`, `informe-chat`, `etiquetas`, `chat-cli`; `despliegue.md`: comandos `npm run chat`; `continuidad.md`: estado) y correr la suite de a un archivo: los tests nuevos y `tests/db/esquema`, `politicas`, `jsonb`.
- [ ] **Step 6: Commit** `docs: mapa y despliegue del trabajo 1` y actualizar el PR 1 (`git push`).
