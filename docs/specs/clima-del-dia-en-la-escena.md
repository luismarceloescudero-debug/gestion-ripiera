# Spec: la escena de Hoy refleja el clima del día elegido (pedido del dueño, 16/12/2026)

Pedido textual: «la app, y su pantalla principal, deben reflejar el clima del día seleccionado o al menos en tiempo
real; por lo que serían varios cambios de escenario según clima y pronóstico; armar un artifacts o video mostrando la
app».

Sigue a `rediseno-cantera-ilustrada.md` (sección «Condiciones climáticas incorporadas al diseño»).

## 1. Qué había antes (16/12)
- La escena (`components/escena.tsx`) cambiaba el cielo con la hora y con el clima **de este momento** (MET Norway),
  aunque se eligiera otro día en el selector.
- Dibujaba sol/luna, nubes, lluvia, relámpago y niebla. **No** dibujaba viento, polvo, nieve ni helada.
- El selector de día no dejaba ir a días futuros, así que no había forma de ver un pronóstico.

## 2. Objetivo
Que la escena muestre el clima **del día elegido**:
- **Hoy**: el clima en tiempo real y la hora real (de noche, escena de noche).
- **Días pasados**: cómo estuvo ese día (dato histórico), dibujado a mediodía.
- **Próximos 8 días**: el pronóstico de ese día, dibujado a mediodía.
- Arriba a la izquierda de la escena, un cartel dice de dónde sale el dato: «Ahora: …», «Pronóstico: …»,
  «Así estuvo: …» o «Sin dato del clima de este día».

## 3. Escenarios (10)
| Escenario | Cuándo | Qué se ve |
|---|---|---|
| soleado | sin lluvia ni viento fuerte | cielo celeste, sol |
| nublado | cielo cubierto | cielo gris, 3 nubes, sin sol |
| lluvia | 2 mm o más en el día, o lluvia ahora | cielo azul oscuro, nubes, gotas, charco |
| tormenta | 15 mm o más, o tormenta ahora | cielo casi negro, nubes oscuras, mucha lluvia, relámpago |
| viento (zonda) | viento máx. 36 km/h o más, sin lluvia | cielo ocre, polvo volando, bandera estirada |
| niebla | niebla ahora | franjas blancas |
| nieve | precipitación con máxima de 2 °C o menos | cielo gris claro, copos, suelo blanco |
| helada | mínima de 0 °C o menos sin lluvia | cielo frío, escarcha blanca en el suelo |
| noche | hoy, antes de las 5 o desde las 21, o tema oscuro | cielo noche, luna, estrellas (más lo que pida el clima) |
| neutro | sin dato del clima | cielo gris suave, sin sol ni lluvia |

Amanecer (5–9 h) y atardecer (18–21 h) solo cambian los colores del cielo de hoy cuando está despejado.

## 4. Fuentes del dato (gratis, sin clave)
- **Hoy y pronóstico**: MET Norway Locationforecast 2.0 (decisión 7.1). Para días futuros se juntan las horas de ese día
  (hora de Mendoza, UTC-3): máxima, mínima, lluvia sumada, viento máximo y si la mayoría de las horas está nublada.
- **Pasado**: NASA POWER Daily API (`power.larc.nasa.gov`, sin clave, CORS abierto, datos del gobierno de EE. UU. con
  cita pedida en su guía de referencias). Parámetros: `T2M_MAX`, `T2M_MIN`, `PRECTOTCORR`, `WS10M_MAX`, `ALLSKY_KT`.
  Llega con 2–3 días de atraso: ayer y anteayer suelen dar «Sin dato» (valor −999).
- Coordenadas: Luján de Cuyo (−33.04, −68.88) por defecto, porque ahí está la Ripiera. Se manda solo latitud y longitud.

## 5. Criterio de éxito (medible)
- `app/src/lib/escenario.test.ts`: la lógica clima → escenario y día → fuente pasa (vista en rojo antes del código).
- `app/src/lib/clima.test.ts`: resumen diario del pronóstico y parseo de NASA POWER (con −999 → sin dato) pasan.
- Tipos sin errores, suite completa sin fallas nuevas, CI en verde.
- Capturas en celular (390×844) y compu (1366×768) de los 10 escenarios, sin errores de consola.
- Si el clima falla (sin internet, servicio caído), la escena queda en «neutro» y nada se rompe.

## 6. Invariantes
- Sin nombres, teléfonos ni DNI; a los servicios de clima solo va latitud y longitud.
- Nada pago ni con clave. Sin librerías nuevas.
- El cálculo de producción, stock y jornada no cambia.

## 7. Casos borde
Día futuro más allá de 8 días → «Sin dato»; dato −999 → «Sin dato»; un solo valor faltante (p. ej. `ALLSKY_KT`) no
anula el resto; cambio de día en UTC vs. Mendoza (las 22 h de Mendoza ya son el día siguiente en UTC); tema oscuro con
día pasado → noche con el clima de ese día; «reducir movimiento» (la escena es estática).

## 8. Qué NO se hace
No se toca la base, el bot, ni Historia/Esquema (otras sesiones). No se publica la app nueva hasta el visto bueno.

## 9. Ampliación del 17/12/2026 (bloque 1 de `docs/planes/2026-12-17-pedidos-del-dueno.md`): que el clima no falte
**Problema comprobado:** NASA POWER solo tiene datos hasta el 14/12; 15, 16 y 17 dan −999. Desde el PR 42 la app abre en el
último día con datos, así que la escena decía siempre «Sin dato del clima de este día todavía».

**Qué se agrega**
1. **Base propia** (migración `0019_clima.sql`): `clima_horas` (una fila por hora: temperatura, lluvia, viento, símbolo) y
   `clima_diario` (fecha, máx, mín, lluvia mm, viento máx, nublado, horas con dato, fuente). La función SQL
   `resumir_clima_dia(fecha)` arma el resumen del día desde las horas (mínimo 6 horas; si no, no guarda nada). La app solo lee.
2. **Tarea cada hora** (función `clima-diario` + cron de Supabase): pide a MET Norway (solo latitud y longitud de la Ripiera,
   −33.04, −68.88) y guarda la hora en curso; después actualiza el resumen del día. MET no da historia, por eso se guarda hora por hora.
3. **Día pasado, en este orden:** `clima_diario` → NASA POWER → «sin dato».
4. **Botón «📍 clima donde estoy»**: pide la ubicación del celular (`navigator.geolocation`, sin librerías nuevas) y muestra
   un momento el clima de ahí en una tarjeta aparte; la escena sigue con la ubicación fija de la planta. Sin permiso, sin
   ubicación (web sin GPS) o con error: aviso corto y no se rompe nada. La ubicación no se guarda ni se manda a la base.
5. **Tocar la escena** abre el detalle **por hora** del día elegido (temperatura, lluvia, viento): horas guardadas + pronóstico de MET.

**Criterio de éxito (medible)**
- `tests/db/clima.test.ts`: resumen correcto (máx, mín, suma de lluvia, viento máx, nublado), sin resumen con menos de 6 horas,
  re-resumir actualiza sin duplicar, la app (rol authenticated) lee y no puede escribir.
- `supabase/functions/clima-diario/met.test.ts`: la hora en curso sale de la respuesta de MET; respuesta rota → sin fila.
- `app/src/lib/clima.test.ts` y `ubicacion.test.ts`: orden guardado → NASA → sin dato; unión de horas guardadas y pronóstico
  sin repetir; ubicación sin permiso o sin soporte → `undefined`.
- Tipos sin errores, suite completa en verde, CI en verde, capturas (390×844 y 1366×768) sin errores de consola.

**Invariantes:** nada pago ni con clave; a MET solo van latitud y longitud de la planta (la ubicación del celular se usa
solo para pedir el clima de ese punto, sin guardarla); el cálculo de producción y jornada no cambia; sin dato → escena neutra.
**Casos borde:** la hora 21–23 de Mendoza ya es el día siguiente en UTC; hora guardada dos veces → una sola fila; día de
hoy con pocas horas guardadas → la app usa el clima en vivo, no el resumen; día pasado sin ninguna fuente → «sin dato».
**Despliegue (solo con OK del dueño):** migración 0019, función y cron. Se deshace con `drop table clima_diario, clima_horas cascade;`,
`select cron.unschedule('clima-diario');` y borrando la función.
