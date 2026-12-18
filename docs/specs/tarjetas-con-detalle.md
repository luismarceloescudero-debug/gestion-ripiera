# Tarjetas de Hoy claras y con detalle (bloque 2 del plan 17/12)

**Problema (16/12):** «Gasoil: 200 litros» no dice a qué equipo; «Por camión: VL-09 60 · VL-10 75» no dice a qué destino fue cada uno.

**Criterio medible**
1. Cada consumo sale con su equipo («CF-27: 120 litros»); si la base no lo sabe, «Equipo sin informar: 200 litros». Agua igual (regador).
2. Cada camión sale con sus destinos: «VL-09: 25 a destape · 35 a zaranda (60 viajes)». El detalle muestra origen → destino.
3. Tocar una tarjeta de Hoy (Producción, Jornada, Viajes y consumos, Stock, Hay que atender) abre su detalle con zoom: por equipo, por hora (tramos) y origen → destino.
3b. **Zoom hiperbólico (pedido del dueño):** en el detalle, cada equipo, planta, destino, hora y material es un enlace que acerca un nivel más (con su zoom), hasta el último dato; arriba queda el camino para volver a cualquier nivel. Así se recorre toda la jornada desde un equipo, una planta, un destino o una hora.
4. «Reducir movimiento» del sistema: sin animación (`ReduceMotion.System`).

**Invariantes (tests)**: `viajes_ruta` suma lo mismo que `viajes_camion`; `gasoil_por_equipo` suma `gasoil_litros`; sin dato de equipo → `null`, nunca un equipo inventado; solo en el Total (como `viajes_camion`).

**Datos:** `consumos.equipo_id` ya existe en la base; la app ahora lo lee (`equipo:equipos(interno)`). Los viajes usan `interno` + `origen` (migración 0015). Sin migración nueva.

**Fuera de alcance:** cargar el equipo al registrar gasoil por el bot (si el bot no lo guarda, la app dirá «sin informar»: es un dato a mejorar en el bot).

## 4. Mapa orbital (pedido del dueño, 17/12, tras ver 4 alternativas)

Cada nivel del detalle se ve como una **órbita limpia**: el dato tocado grande al centro y **una sola corona** de íconos alrededor (máximo 8), cada uno con su etiqueta y su cifra. Tocar un ícono acerca un nivel (zoom hacia adentro) hasta que no haya más datos. Debajo de la órbita queda el texto con el detalle y los enlaces subrayados de siempre. ⌂ Inicio y el camino de migas siguen.

**Recorrido pedido:** Producción del día → plantas (PA04, PA07), zarandas y trituradora → su jornada: producción, paradas y roturas, mantenimiento, combustible (y check list cuando exista) → ⛽ cargas de la jornada → equipo → viajes → destino → camiones… hasta el último dato.

**Criterios medibles** (`satelites(nodo, ctx)` en `app/src/lib/mapa.ts`, puro):
1. Producción: una satélite por planta y por zaranda, trituradora o tornillo que figure en los horarios del día; sin horarios → ninguna.
2. Equipo o planta: solo hay satélite si hay dato: ⛽ combustible (gasoil o carga de Flota), 🚛 viajes, ⚠️ paradas y roturas, 🔧 mantenimiento (service, aceite, rotura de Flota), 🕒 hora de arranque; una planta suma los materiales que produjo.
3. ⛽ sin equipo (el surtidor): un equipo por cada uno que cargó; «equipo sin informar» no se navega.
4. 🚛 viajes sin equipo: los camiones; con equipo: sus destinos con la cifra. Destino: los camiones que fueron.
5. Hora: quién estaba trabajando a esa hora.
6. Nunca más de 8 satélites; las demás siguen en el texto de abajo.
7. «Reducir movimiento» sin animación (ya cubierto por `ReduceMotion.System`).

**Invariante:** sin dato no hay ícono: nada inventado.
