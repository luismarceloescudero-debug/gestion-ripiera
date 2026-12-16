# Spec: horas reales de la jornada y de cada equipo

Pedido del dueño (16/12/2026): «verificar horas de la jornada sin los horarios de desayuno o almuerzo; buscamos con la
jornada calcular la producción real de cada equipo asociado, ajustar lo más que se pueda los horarios exactos de
funcionamiento de los mismos, y que nos permita analizar rendimientos reales de X equipo, maquinaria, servicio, vida útil».

## Objetivo

Saber, para cada día y cada equipo, **cuántas horas trabajó de verdad** (sin desayuno, almuerzo ni paradas) y **cuánto
produjo en esas horas**. Con eso: rendimiento real (tn/h, viajes/h, paladas/h), horas acumuladas para programar services
y estimar la vida útil.

## Qué se guarda: tramos horarios

Un **tramo** es un pedazo del día con un solo estado. Es como el renglón de una planilla de horario: «de 7:00 a 12:20,
VL-09 trabajando en desacopio de arena lavada».

| Campo | Qué es |
|---|---|
| fecha | día de la jornada (hora de Mendoza) |
| equipo **o** planta | el equipo (EX-01, VL-09, TRIT-PA04…) o la planta (Dibacco PA04/PA07, Lavado); uno solo de los dos |
| desde, hasta | instantes; `hasta` después de `desde` (si pasa la medianoche, cae en el día siguiente) |
| estado | `trabajando`, `descanso`, `rotura`, `mantenimiento` o `parado` (clima, falta de personal, otros) |
| lugar | dónde o en qué (pozo, plantas, desacopio arena lavada, buscar agua) |
| nota | el texto del parte, para encontrarlo |

- **Desayuno y almuerzo** son tramos `descanso` de la planta (salen del parte de horario: «10.00 desayuno», «10.15 se
  sigue…»). Se descuentan a **todos** los equipos que trabajaban a esa hora: el tramo `trabajando` del equipo se parte y
  el pedazo del medio queda `descanso`. Si el equipo estaba roto a esa hora, queda `rotura` (no se descuenta dos veces).
- La **planta** tiene sus tramos del horario: `mantenimiento` para la revisión del arranque, `trabajando` mientras
  produce, `descanso`, y `rotura`/`mantenimiento`/`parado` cuando para la producción.
- La **trituradora** (TRIT-PA04, la usan PA04 y PA07) trabaja mientras el horario dice «con … triturador», y queda
  `rotura` desde que el parte dice que se paró. Que pare la trituradora no para la planta.
- Las **paradas** de siempre (`paradas`) siguen como están: la app de Hoy las usa. Los tramos se suman al lado.

## Cuentas

- **Jornada bruta** = fin del turno − comienzo del turno (`horas_jornada`).
- **Jornada neta** = bruta − desayuno − almuerzo (lo que se pisa se cuenta una vez).
- **Horas netas de un equipo** = suma de sus tramos `trabajando` (ya partidos por las pausas).
- **Horas de producción de una planta** = suma de sus tramos `trabajando`.
- **Producción real por equipo**:
  - volcador: viajes del día (`movimientos`, unidad viajes) ÷ horas netas = **viajes/h**;
  - cargadora: las paladas de la planta se reparten entre las cargadoras que trabajaron en «plantas», en proporción a sus
    horas netas (estimado: el parte no dice cuántas paladas hizo cada una) → **paladas/h**;
  - planta: tn del día ÷ horas de producción = **tn/h**; trituradora: sus horas netas (las tn no se miden aparte);
  - excavadora y regador: horas netas (y viajes de agua/h en el regador).
- **Horómetro estimado** = última lectura de horas cargada en `/flota` + horas netas de los días posteriores. Sin lectura,
  cuenta desde el primer tramo y dice «estimado sin lectura».
- **Horas desde el último service** = horómetro estimado − horas del último service cargado (si tiene horas).

## Ejemplo (parte del 15/12)

Turno 7:00-19:00, desayuno 10:00-10:15, almuerzo 13:00-13:30, producción desde 7:20, trituradora rota desde 15:45,
producción parada para mantenimiento desde 18:00.

| Qué | Bruto | Neto |
|---|---|---|
| Jornada | 12 h | **11,25 h** |
| Planta (producción) | 7:20-18:00 | 9,92 h (9 h 55 min) |
| Trituradora | 7:20-15:45 | 7,67 h; rotura 3,25 h |
| EX-01 (pozo) | 7:00-18:15 = 11,25 h | 10,5 h |
| CF-25 (plantas) | 8:00-18:30 = 10,5 h | 9,75 h |
| CF-37 (plantas) | 7:00-18:30 = 11,5 h | 10,75 h |
| VL-10 (pozo) | 7:00-18:30 = 11,5 h | 10,75 h |
| VL-09 | 7:00-12:20 desacopio; 12:20-14:20 rotura (eléctrico); 14:20-18:30 pozo | 9,25 h (rotura 2 h; el almuerzo cae en la rotura) |
| MX-63 regador (buscar agua) | 7:30-14:45 = 7,25 h | 6,5 h |

CF-27 «fuera de servicio»: no da tramo (ya tiene su novedad abierta); el lector lo avisa.

## Criterio de éxito (medible)

1. `core/rendimiento.test.ts` reproduce la tabla de arriba con datos de prueba: jornada 12 → 11,25 h; VL-09 9,25 h
   trabajando y 2 h rotura; MX-63 6,5 h.
2. El lector (`tools/partes.ts`) convierte el parte de horario y el de «Horas trabajadas» en tramos, con las pausas
   partidas, sin inventar viajes ni paladas (lo de PR 25 sigue en verde).
3. La carga (`tools/partes-carga.ts`) guarda los tramos sin duplicar: correrla dos veces deja las mismas filas.
4. En la base, `tramos` rechaza un tramo que se pisa con otro del mismo equipo (o planta) y uno con `hasta <= desde`.
5. El 15/12 recargado da, con una consulta, las horas netas de la tabla.
6. La app muestra la jornada neta y una vista de rendimiento por equipo (capturas celular y compu con visto bueno).

## Invariantes (tests)

- Un tramo no se pisa con otro del mismo equipo o planta (core y base).
- La suma de tramos de un equipo en un día no supera la jornada en la que están; un tramo fuera de la jornada se avisa.
- Partir por pausas no cambia el total de horas del equipo: solo pasa horas de `trabajando` a `descanso`.
- Jornada neta ≤ jornada bruta; horas netas de un equipo ≤ jornada neta.
- Repartir paladas entre cargadoras conserva el total.
- Sin horas netas no hay rendimiento (no se divide por cero: «sin dato»).

## Casos borde

- Parte de horas sin parte de horario ese día: los tramos se guardan sin partir y se avisa «sin desayuno/almuerzo
  informado».
- Un equipo que el parte nombra y no está en la base: no se carga y se pregunta al autor.
- «fuera de servicio» sin horas: aviso, sin tramo.
- Dos partes de horas del mismo día: queda el último y se pregunta por el otro (como los demás partes únicos).
- Turno que cruza la medianoche: el `hasta` pasa al día siguiente.

## Fuentes

- Parte de horario y de horas trabajadas del 15/12 (en `privado/`, no en git).
- Lector de partes de PR 25 y PR 29 (`tools/partes.ts`), horas unidas de `core/horas.ts`, lecturas de `/flota`
  (`registros_equipo`, migración 0006).

## Supuestos (confirmar con el dueño; no frenan)

- Desayuno y almuerzo son para todos los equipos a la misma hora que la planta.
- La revisión del arranque (7:00-7:20) es `mantenimiento` de la planta, no producción.
- Las paladas de la planta se reparten entre las cargadoras por horas (no hay paladas por cargadora en el parte).

## Fuera de esta versión

- Intervalos de service por equipo (cada cuántas horas): hoy no están en la base; se muestran horas desde el último
  service y se calcula el próximo cuando el dueño pase los intervalos.
- Cargar tramos desde el bot de Telegram con botones (el bot guarda la jornada; los tramos entran por el lector de partes).
