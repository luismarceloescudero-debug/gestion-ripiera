# Spec: Ripiera Hormiserv en la app (Hoy e Histórico)

Fecha: 2026-12-16. Pedido del dueño (16/12/2026), textual: «mostrar "RIPIERA HORMISERV" y adentro si se quiere identificar
DIBACCO PA04 Y PA07, DIVIDIENDO LOS DATOS DE PRODUCCIÓN EN UN 50 % PARA CADA UNA».

## Objetivo

Que la app muestre la Ripiera como un solo lugar (las dos plantas Dibacco juntas), que se pueda abrir cada planta, que una
parada de un equipo suelto (la trituradora) no aparezca como planta parada, y que se vean los viajes y los consumos del día.

## Reglas

1. **Lugares**: arriba hay dos botones: «RIPIERA HORMISERV» (primero, elegido al abrir) y «Lavado de arena» (igual que hoy,
   hasta que el dueño diga si va adentro). Con Ripiera elegida aparece una segunda fila: «Total», «Dibacco PA04»,
   «Dibacco PA07». Una planta cuyo nombre dice «Dibacco» (o «Dibaco») es parte de la Ripiera.
2. **Producción (tn)**: la del chat ya está partida 50/50 en la base (migración 0011). Total = PA04 + PA07, sin volver a partir.
3. **Viajes a la zaranda** (`movimientos`, unidad `viajes`, destino `zaranda`): son producción del día. Total = todos; al abrir
   una planta, la mitad (puede dar ,5). Los demás destinos (acopio, destape, pozo…) son movimiento de stock: se muestran solo
   en el Total, por destino. Por camión (origen = interno del volcador) en el Total.
4. **Jornada y paradas**: van a las dos plantas. Una parada sin equipo o con un equipo de tipo `PLANTA…` para la planta entera.
   Una parada con otro equipo (ej. `TRITURADORA` TRIT-PA04) **no** descuenta horas de «Trabajó»: se lista como «Equipos que
   pararon» con su interno, motivo y horas. En el Total, las paradas iguales de las dos plantas cuentan una sola vez.
5. **Consumos** (`consumos`): agua en viajes y gasoil en litros. Se guardaron una sola vez, en PA07: el Total y PA07 los
   muestran; PA04 no.
6. **Trabajó**: si el día tiene producción, paradas o viajes a la zaranda, Trabajó = jornada − horas de planta parada.
7. **Histórico**: los mismos botones. Producción por día del Total = suma de las dos; cada planta, la suya. Al lado de las tn,
   los viajes a la zaranda del día (mitad por planta). Las horas paradas por motivo no cuentan las paradas de equipos sueltos.

## Criterio de éxito medible (día de ejemplo con los números del 15/12, inventados en el test)

- PA04 con jornada 12 h y parada TRIT-PA04 15:45-19:00 → Trabajó 12 h, 0 h de planta parada, 1 equipo que paró: 3,25 h.
- Total con VL-09 16 y VL-10 53 viajes a zaranda → 69 viajes; PA04 → 34,5; PA07 → 34,5.
- Agua 3 viajes y gasoil 234 L en PA07 → Total y PA07 los muestran; PA04 no.
- Total de tn = tn PA04 + tn PA07 (ej. 100 + 100 = 200).

## Invariantes (tests)

- Total de viajes a zaranda = PA04 + PA07.
- Una parada de equipo suelto nunca baja «Trabajó».
- Los consumos nunca se cuentan dos veces en el Total.

## Casos borde

- Día sin datos: «Sin datos este día», como hoy.
- Destino escrito con mayúsculas («Zaranda»): cuenta igual.
- Una planta con nombre «Dibaco» (base vieja o demo): es parte de la Ripiera.

## Base

La app no tenía permiso de lectura sobre `movimientos`: se agrega a `supabase/politicas.sql` (solo lectura con sesión; la
tabla no tiene nombres ni teléfonos). Aplicarlo en la base real espera el OK del dueño.

## Fuentes

Pedido del dueño 16/12 (arriba); `privado/continuidad.md` (revisión en la app del 16/12); migración 0011 (reparto 50/50).
