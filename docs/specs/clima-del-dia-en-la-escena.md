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
