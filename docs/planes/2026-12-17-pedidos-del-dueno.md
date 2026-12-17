# Pedidos del dueño del 17/12/2026: listos para arrancar cuando se renueve el límite

Cada bloque es **una sesión** con su worktree y su PR. Modelo: **Sonnet** (Opus solo para el diseño del bloque 3).
Reglas de siempre: spec primero, tests en rojo antes del código, capturas en celular (390×844) y compu (1366×768)
antes del merge y visto bueno del dueño, `gh pr merge N --rebase` solo con checks en verde. Migraciones y
redespliegues solo con el OK del dueño. Saldo de uso extra autorizado por el dueño si se corta el límite: **USD 17,76**
(no pasarse; si se acaba, cortar y dejar la continuidad al día).

Orden sugerido: 1 y 2 tocan `hoy.tsx` → 1 primero, 2 después (o 2 solo en componentes de tarjetas). 3, 4, 5 y 6 son
independientes entre sí.

## 1. Clima del día que no falte (pantalla Hoy) — Sonnet
**Problema:** NASA POWER publica con 2–3 días de atraso (comprobado el 17/12: hay datos hasta el 14/12; 15, 16 y 17 dan
`-999`). Desde el PR 42 la app abre en el último día con datos, así que siempre muestra «Sin dato del clima».
**Hacer:** tabla `clima_diario` (fecha, máx, mín, lluvia mm, viento máx, nublado, fuente) + tarea nocturna (Supabase
cron → función) que guarda el resumen del día de MET Norway (mismo servicio que usa la app para hoy). La app, para un día
pasado, usa primero `clima_diario`, después NASA, después «sin dato».
**Archivos:** `supabase/migrations/0019_*`, función nueva, `app/src/lib/clima.ts`, tests. Spec base:
`docs/specs/clima-del-dia-en-la-escena.md`.
**Terminado:** tests en verde; el 16/12 y el 17/12 muestran clima en la app publicada; migración con OK del dueño.

## 2. Tarjetas de Hoy más claras y con detalle al tocar — Sonnet
**Problema (ejemplo del dueño, 16/12):** «Viajes y consumos» lista «A destape: 75 viajes · A arena lavada: 21 · A
rechazo: 4 · Por camión: VL-09 60 · VL-10 75 · Agua 5 · Gasoil: 200 litros» y **no queda claro a qué equipo se cargaron
los 200 L** ni qué camión hizo qué destino.
**Hacer:** cada dato con su equipo (gasoil → equipo; agua → MX-63; viajes → camión × destino). Al tocar una tarjeta,
se abre con **zoom** (transición de acercamiento) y muestra el detalle: por equipo, por hora, origen → destino.
**Archivos:** `app/src/screens/hoy.tsx` (pocas líneas) y componentes de tarjetas.
**Terminado:** capturas antes/después y visto bueno.

## 3. Equipos y Flota sin repetir — diseño con Opus, código con Sonnet
**Problema:** Equipos y Flota muestran casi lo mismo.
**Equipos (vehículos y máquinas):**
- Mostrar **«interno + dominio»** cuando hay dominio (ej. «MX-63 OXZ911»); sin dominio, solo el interno (ej. CF-27).
- Sumar **carga de combustible** por equipo y un **checklist** del equipo.
- **Agrupar:** TR+BA, TR+TO, TR solo, BA sola, TO sola, CF, EX, GE, VL, MX (salvo los que cambiaron de función: MX-63,
  MX-89…), TP, CH, CM, etc.
- **Conjuntos frecuentes TR+BA y TR+TO** según las guías de minería emitidas, dejando tractores, bateas o tolvas sueltas.
  Ojo: esto ya está empezado en el **PR 24 + migración 0014** (sin aplicar; esperan «OK aplicar 0014» y «OK PR 24»).
  Retomarlo desde ahí, no rehacer.
**Flota → «Infraestructura»** (la del esquema): plantas Dibacco PA04 y PA07, tolvas, cintas transportadoras y bandas
(tipo, medidas), zarandas, trituradora, tornillos de lavado y **motores** asociados (características). Los datos técnicos
(medidas, potencias) **los tiene que pasar el dueño**: armar la pantalla con campos vacíos editables y una planilla para
completar.
**Terminado:** spec aprobada por el dueño antes del código; capturas y visto bueno.

## 4. Pesadas: plan de conexión — Sonnet (solo plan, sin código)
**Hacer:** plan para traer las pesadas del sistema de balanza (`datos-reales/reporte-ticketControl.xlsx` es un ejemplo):
a) entrar al servicio con usuario y clave cuando la compu está en la misma red; b) informe semanal/mensual exportado.
Comparar opciones (costo, qué hace el dueño, riesgos) y recomendar una. Las claves las escribe el dueño, nunca Claude.
**Terminado:** `docs/planes/…-pesadas.md` con la recomendación, revisado por el dueño.

## 5. Revisar, Hormigón y Chat — Sonnet
- **A revisar:** mostrar un **chat de ejemplo** (mensaje original + qué se dedujo + la duda), aunque ya esté aclarado,
  para que se entienda cómo funciona.
- **Requerimiento de hormigón** y **Chat de WhatsApp** hoy no se alimentan: decirlo en la pantalla («todavía sin datos:
  se llena cuando…») en vez de verse vacías o rotas.
**Terminado:** capturas y visto bueno.

## 6. Esquema: más edición — Sonnet
- Cambiar el **orden del listado de flechas** (subir/bajar).
- **Seleccionar y eliminar** una flecha, y elegir el **sentido** (A→B, B→A o ambos).
- Sumar el clima del día a la vista del esquema (mismo dato que Hoy) si no complica.
**Archivos:** `app/src/screens/esquema.tsx` y su lógica (PR 28 de referencia; guarda en el aparato).
**Terminado:** capturas y visto bueno.
