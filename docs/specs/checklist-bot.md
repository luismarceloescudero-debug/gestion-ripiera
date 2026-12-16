# Checklist del bot de Telegram: preguntas que evitan confusiones

Fecha: 2026-12-15 · Pedido del dueño: «sugerencias de un checklist o preguntas de bot por si mudamos a Telegram, para
tener mejor información y que no haya confusiones». Aprobada en el chat del 15/12 con tres agregados del dueño
(equipos que no estaban considerados, combustible en un checklist aparte y altas, bajas y traslados de equipos entre
plantas).

**Solo describe qué tiene que pasar.** Cada parte se construye con su propio plan (skill `ciclo`), tests en rojo antes
del código y, si cambia algo visible en la app, capturas y visto bueno del dueño.

## Por qué

Al revisar el chat de WhatsApp viejo (16/02 al 17/11/2026) quedaron 445 avisos que no se pudieron cargar solos. Los
motivos más comunes salen de dejar escribir libre:

| Confusión en el chat | Cuántas | Qué la evita en el bot |
|---|---|---|
| Paladas o bateas sin material ni planta | ~280 | Planta y material con botones; unidad fija por pregunta |
| Renglones del parte horario sin hora | 28 (eran 128 antes del PR 19) | Hora con botones; «¿cuánto duró?» si no la sabe |
| Total que no coincide con el detalle | 15 | El total lo calcula el bot |
| Viajes sin decir qué camión | 14 | Interno con botones |
| Día de la semana que no coincide con la fecha | 9 | El bot pone la fecha y solo pide confirmarla |
| Falta «fin del turno» | 5 | El bot pregunta la hora de fin |
| «12 bateas ripio» informado como producción | ~89 | Las bateas son despacho/stock, nunca producción |

## Medidas (decididas por el dueño el 15/12/2026)

| Unidad | Equivale a | Se usa para |
|---|---|---|
| Palada | 2 m3 = 3,1 tn | Producción (lo que entra a la tolva) |
| Batea | 20 m3 (la planilla del esquema usa 18; manda 20) | Stock y despacho. **No es producción** ni parte del circuito de la planta |
| m3 → tn | × 1,55 | Totales (`tn_de` en la base) |

## Reglas para todos los checklists

1. **El bot pone quién, qué día y a qué hora.** Al empezar solo confirma: «¿Es el parte de hoy, lunes 15/12?»
   [Sí] [No, de ayer] [Otro día].
2. **Una unidad fija por pregunta:** producción en paladas, despacho en bateas, stock en m3 o bateas, combustible en
   litros. La persona nunca escribe la unidad.
3. **Botones para todo lo que es una lista** (planta, equipo, motivo, material, destino, camión) y siempre un botón
   **[Otro / agregar]** (ver «Infraestructura que crece»).
4. **Los totales los calcula el bot** y los muestra en el resumen final; nadie escribe un «Total».
5. **Resumen final con [SÍ] / [CORREGIR]**: CORREGIR deja cambiar **una línea**, no descarta todo (diferencia 2 de
   `docs/specs/comportamiento-app.md`).
6. **Texto libre, foto o audio** fuera de un checklist: se guarda en «A revisar» y el bot contesta «Lo dejé para
   revisar. Si es un parte, usá /jornada».
7. **Si algo no se entiende, el bot pregunta en el momento a quien lo escribió** (no se descarta nada).
8. **Recordatorio** a las 19:15 al que no mandó su parte del día.

## Checklists por persona

### `/jornada` — jefe de planta
1. Planta de la Ripiera: [Dibacco PA07] [Dibacco PA04] [Lavado de arena] (Tecmaq sacada el 15/12, migración 0012).
2. Horas de la jornada: [10] [12] [14] o el número.
3. ¿Paró la planta? [Sí] [No]. Si sí:
   - Equipo: los equipos de **esa** planta (zaranda, tolva, tornillos 1-3, cinta, cargadora, generador…; la
     trituradora solo en PA04) + **[Otro / agregar]**.
   - Motivo: [Rotura] [Mantenimiento] [Clima] [Falta de agua] [Cambio de mallas] [Otro].
   - Desde / hasta con botones de hora. Si no la sabe: «¿Cuánto duró?» [15 min] [30 min] [1 h] [Otro] y se guarda
     como **hora aproximada**. Regla del dueño: sin hora informada se toma la de publicación, salvo en el parte de
     cierre del turno (ahí se pregunta).
   - «¿Paró otra vez?» [Sí] [No] (para casos como «4 paradas de 15 min»).
4. Producción: «¿Cuántas paladas entraron a la tolva?» (sin material: sale de la zaranda).
5. Stock al cierre: material con botones y cantidad en m3 o en bateas (× 20 m3).
6. Hora de fin del turno (pregunta obligatoria: nunca falta el «fin del turno»).
7. Resumen con totales → [SÍ] / [CORREGIR].

**Sin combustible:** el gasoil sale de `/jornada` y va a su propio checklist (`/combustible`).

### `/viajes` — chofer de volcador
1. Camión: internos con botones + **[Otro / agregar]**. Nunca «el camión» a secas.
2. **Origen** (de dónde cargó): [Pozo] [Acopio de crudo] [Acopio de arena común] [Lavado] [Piletas (barro)] [Destape].
3. **Destino** (adónde lo llevó), solo los que tienen sentido para ese origen (dueño, 16/12):

   | Origen | Destinos | ¿Producción del día? |
   |---|---|---|
   | Pozo | Zaranda · Acopio de crudo | Zaranda sí (50/50 PA07/PA04) |
   | Acopio de crudo | Zaranda | sí (50/50) |
   | Acopio de arena común (excedente que no se pudo lavar) | Reproceso (banda al triturador) | no (no se cuenta dos veces) |
   | Lavado | Acopio arena lavada (bateas) | no: stock para despacho |
   | Piletas (barro) | Rechazo / escombrera | no |
   | Destape | Rechazo / escombrera | no |

   La grilla es la parrilla de descarga de las Dibacco (filtra por tamaño): descargar en la grilla = Zaranda.
4. Cantidad de viajes → «¿Otro viaje?» [Sí] [No]. El mismo origen y destino dos veces se suma.
5. Resumen con el total y [CORREGIR] (cambia una línea). Se guarda en `movimientos`: `interno` = camión, `origen` y
   `destino` = lugares, unidad `viajes`. El mismo camión, día, origen y destino no se duplica: queda la cantidad nueva.

### `/agua` — regador
1. Camión: [MX-89 (VW)] [MX-63 (Scania)] + [Otro / agregar].
2. Viajes: [1] [2] [3]… y destino: [Piletas] [Caminos] [Otro].

### `/despacho` — bateas que salen
1. Material con botones y cantidad de bateas; el bot calcula m3 (× 20) y lo descuenta del stock.
2. Destino: [Planta de hormigón] [Cliente] [Otro].

### `/combustible` — cargas de combustible (checklist aparte, pedido del dueño)
1. Equipo que carga (generador, cargadora, camión…) con botones + [Otro / agregar].
2. Litros y, si se sabe, horómetro o kilómetros.
3. De dónde sale: [Tanque de la planta] [Estación de servicio] [Otro]; con estación, foto del ticket opcional.
4. Resumen → [SÍ] / [CORREGIR].
Antes de construirlo, revisar si conviene compartirlo con el proyecto local `tablero-combustible-hsv` (no duplicar
registros de combustible).

### `/novedad` — mantenimiento
Equipo (con [Otro / agregar]), qué pasó, estado [Fuera de servicio] [En reparación] [Arreglado].

## Infraestructura que crece (pedido del dueño)

### Equipos de planta que no estaban considerados
Toda lista de equipos tiene **[Otro / agregar]** (por ejemplo bandas transportadoras o bombas de las piletas). Al
tocarlo, el bot pregunta, de a una y con [Omitir] donde no es obligatorio:
1. Qué es: [Banda transportadora] [Bomba] [Motor] [Tornillo] [Zaranda] [Otro] (texto).
2. Marca, modelo.
3. Capacidad (con su unidad: m3/h, l/min, HP, kW…).
4. Características principales (texto corto).
5. A qué planta pertenece: [Dibacco PA07] [Dibacco PA04] [Lavado de arena].
El equipo queda en la infraestructura de esa planta como **a confirmar** hasta que un administrador lo apruebe con
`/editar`; mientras tanto ya se puede elegir en los checklists (así no se traba el parte).

### Altas, bajas y traslados de equipos entre plantas
El dueño tiene **cinco plantas: una en San Juan y cuatro en Mendoza**, y los equipos pasan de una a otra. Siempre se
puede:
- **Dar de alta** un equipo nuevo (interno, tipo, marca, modelo, dominio si tiene, planta y fecha).
- **Trasladarlo** de una planta a otra: el bot pregunta [De qué planta] → [A qué planta] y la fecha; cambia la planta
  del equipo (`equipos.planta_id` / `equipos.ubicacion`) y deja el movimiento en `cambios_admin`.
- **Darlo de baja** (vendido o fuera de uso), con fecha y motivo.
Los botones de cada checklist muestran solo los equipos que **hoy** están en esa planta. La historia de un equipo
(partes, paradas, combustible) se sigue viendo aunque se haya trasladado o dado de baja. Falta que el dueño confirme
los nombres de las cinco plantas para cargarlas.

## Criterios de éxito (medibles)

- Un parte de `/jornada` completo se carga sin avisos: test con un parte inventado que recorre todas las preguntas y
  deja 0 avisos y los totales esperados.
- Ninguna pregunta acepta una unidad distinta de la fija (test por pregunta).
- CORREGIR cambia una sola línea y conserva las demás (test).
- Un equipo agregado con [Otro / agregar] aparece en los botones de su planta en el siguiente parte, marcado «a
  confirmar» (test).
- Un equipo trasladado a otra planta desaparece de los botones de la planta de origen, aparece en la de destino y su historia se sigue viendo (test).
- Al volver a simular el chat viejo con las reglas nuevas, los avisos bajan (se mide con
  `npm run chat partes <chat viejo>`; hoy son 445).

## Invariantes (como tests)

- Las bateas nunca suman producción.
- Una carga confirmada no se duplica al repetirla (como `cargarPartes`).
- Los datos personales (DNI, teléfono) no se guardan tal cual en `mensajes_originales` (ya es así en `/editar`).
- La lista de plantas del bot es la de la base.

## Casos borde

- Parte de un día anterior (el jefe lo manda a la mañana siguiente): «¿Es el parte de hoy?» → [No, de ayer].
- Dos jefes mandan el parte de la misma planta y día: se suman (decisión 6.7 del 20/11) y el bot avisa al segundo.
- Equipo que se agrega dos veces con nombres parecidos: el bot muestra los parecidos antes de crear uno nuevo.
- Parada que cruza la medianoche: cuenta entera para el día en que termina (spec de reglas de jornada del 02/12,
  pendiente de portar).

## Orden sugerido

1. CORREGIR que cambia una línea + `/viajes` (las dos causas más grandes de confusión). **Hecho en código el 16/12**
   (plan `docs/planes/2026-12-16-checklist-viajes.md`); falta redesplegar el bot con el OK del dueño. `/viajes` no da de
   alta el camión escrito con [Otro / agregar]: solo lo usa como origen del movimiento (el alta «a confirmar» es el punto 2).
2. [Otro / agregar] y altas, bajas y traslados entre plantas.
3. Paradas con hora aproximada y «¿Paró otra vez?», fecha confirmada y recordatorio.
4. `/agua`, `/despacho`, `/combustible`, `/novedad`.
