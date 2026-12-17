# Gestión de Ripiera — Diseño y alcance

Fecha: 2026-11-18 · Estado: **borrador v2 para aprobar** (la sección 10 resume los cambios de esta ronda)

## 1. Para qué (el porqué)

Hoy los reportes de la planta de áridos llegan por WhatsApp como texto libre, escritos por unas 5 personas, cada una a su manera. Con eso no se puede responder rápido: ¿cómo fue la jornada?, ¿cuántas horas se produjo y cuántas no, y por qué?, ¿cuánto stock hay?, ¿qué equipo está roto?

Se quiere una **base de datos ordenada** que se alimente con lo que los choferes y jefes de turno ya informan, y una **app para leer el día** de un vistazo. Después, sobre esa base, crece la gestión (consumos, gastos, mantenimiento, movimientos).

## 2. Quién usa qué

| Quién | Qué hace | Por dónde |
|---|---|---|
| Choferes, operarios, jefes de turno (personal de planta y choferes) | Cargan producción, paradas, roturas, stock, combustible | **Telegram** (grupo + botones) |
| El dueño / gestión | Mira la jornada, el histórico, los equipos rotos | **App Expo** (celular y web), solo lectura al inicio |

## 3. Metas, no-metas y anti-metas

**Metas (primera versión)**
- Cargar la jornada desde Telegram con botones (checklist) y también aceptando texto libre.
- Por cada día: horas con producción, horas sin producción y motivo, producción en tn contra lo previsto, stock por material, roturas abiertas.
- Registrar consumos de combustible y gastos simples.
- Registrar movimientos internos y a otras ripieras.
- Importar el historial del chat de WhatsApp (feb–nov 2026) y el listado de equipos.

**No-metas (por ahora)**
- Contabilidad completa, facturación, sueldos.
- Cargar datos desde la app Expo (arranca solo lectura).
- Telemetría automática de las máquinas.
- Gestión de la flota de hormigón (mixers, bombas): se importa el Excel, pero la app se centra en la ripiera.

**Anti-metas (sería un fracaso aunque "funcione")**
- Que los choferes tengan que instalar o aprender algo nuevo y dejen de informar.
- Que el bot invente o corrija números sin avisar. Todo lo interpretado se confirma o queda marcado "a revisar".
- Perder el texto original de un reporte: siempre se guarda.

## 4. Caminos que se evaluaron

1. **Solo bot que lee texto libre.** Fácil de adoptar. Falla en datos que nadie escribe (horas paradas, motivo).
2. **App checklist propia.** Datos limpios, pero hay que instalarla y capacitar. Riesgo alto de que no la usen.
3. **Híbrido en Telegram (ELEGIDO por el dueño).** Checklist con botones dentro de Telegram y, si alguien manda texto libre, el bot lo interpreta y pregunta lo que falte. La app Expo se usa para leer.

## 5. Diseño

### 5.1 Datos que se guardan (tablas principales)

- **plantas**: Planta Tecmaq, Planta Dibaco, Planta de lavado de arena (se confirman con el dueño).
- **equipos**: se importa el Excel (193 filas: interno, tipo, marca, modelo, dominio). Se agregan los equipos de planta que hoy no están (zarandas, trituradores, cintas, tolvas, bombas de agua, grupos electrógenos). Cada uno con su código.
- **materiales**: arena lavada, arena común, ripio 6/25, 6.38, estabilizado, barro, rechazo. El **6.38 (ripio 6/38) es acopio, no producción** (dueño, 17/12): se despacha y tiene stock, pero el lector no lo carga como producción (queda como consulta) y el bot no lo ofrece en Producción; en la base está dado de baja. Cada uno con su **unidad** (bateas, paladas, m³, tn) y su **factor a tn** (a cargar por el dueño).
- **jornadas**: un registro por planta y día/turno, con quién informó.
- **produccion**: material, cantidad, unidad, tn calculadas.
- **despachos**: bateas y viajes, con chofer y destino.
- **paradas**: desde, hasta, motivo (clima, rotura, mantenimiento, cambio de mallas, falta de personal, otro), equipo afectado, nota. Las horas sin producción salen de acá.
- **novedades_equipo**: rotura, fuera de servicio, service, engrase. Con estado (abierta/cerrada) y fechas.
- **stock_diario**: material, m³ y tn al cierre del día.
- **consumos**: combustible (litros, equipo o grupo electrógeno), aceite, etc.
- **gastos**: concepto, monto, fecha (simple al inicio).
- **movimientos**: interno o a otra ripiera: origen, destino, material, cantidad.
- **previsto**: objetivo diario en tn por material.
- **mensajes_originales**: el texto tal cual llegó, quién lo mandó, el resultado interpretado y su nivel de confianza, y si hay que revisarlo.
- **personas**: quién informa y su rol.

### 5.2 Bot de Telegram

- Vive en el grupo actual de producción. No hay que instalar nada.
- Comando `/jornada` abre el checklist con botones, por ejemplo:
  1. ¿Se produjo hoy? SÍ / NO
  2. ¿Paró en algún momento? SÍ / NO → desde, hasta → motivo → equipo afectado
  3. Producción por material: elegir material → cantidad → unidad
  4. Despachos (bateas / viajes)
  5. Stock al cierre
  6. Combustible cargado
  7. ¿Alguna rotura o equipo fuera de servicio?
- Si alguien manda texto libre, el bot lo interpreta con IA, responde **"Entendí esto: … ¿Está bien? SÍ / CORREGIR"** y pregunta solo lo que falte.
- Lo que no entiende no se descarta: queda guardado como "a revisar".

### 5.3 App Expo (lectura)

Pantallas de la primera versión:
- **Hoy / un día**: horas con producción vs sin producción (con motivo), tn producidas contra previsto, stock por material, roturas abiertas, combustible.
- **Histórico**: semana y mes, gráfico de producción y de paradas por motivo.
- **Equipos**: lista con estado (operativo / fuera de servicio) e historial de roturas y mantenimiento.
- **A revisar**: mensajes que el bot no pudo interpretar.

### 5.4 Importación inicial

- Chat de WhatsApp (unas 3.400 líneas, feb–nov 2026): se procesa una vez con el mismo intérprete, con revisión de lo dudoso. Hay 23 imágenes y 3 audios: las imágenes se guardan como adjuntos; los audios quedan fuera de la primera versión.
- Excel de equipos HSV SJ-MZA 2026.

## 6. Mis decisiones técnicas (corregilas si no te cierran)

- **Base de datos**: Supabase (Postgres) con acceso por usuario. Es simple, barato y sirve a la app y al bot.
- **Bot**: función en Supabase conectada por webhook a Telegram.
- **Intérprete de texto libre**: Claude (modelo Haiku 5.5, barato y rápido), con salida estructurada y guardado del texto original.
- **App**: Expo (React Native), celular y web con el mismo código. Al empezar a construir se instalan las skills de Expo, verificando fuente oficial.
- **Privacidad**: el chat tiene nombres y teléfonos. La base es privada y esos datos **no se suben a ningún repo público**.

## 7. Fases

0. Base de datos + importar equipos + importar historial del chat.
1. Bot de Telegram con checklist y texto libre (producción, paradas, roturas, stock).
2. App Expo de lectura (Hoy, Histórico, Equipos, A revisar).
3. Consumos, gastos y movimientos.
4. Mantenimiento programado y alertas.

Cada fase termina con algo que se puede usar. La **primera versión útil es las fases 0 a 2**.

## 8. Lo que falta definir (lo cargás vos o lo propongo yo)

- ~~Factor de conversión a tn por material~~ → ahora se **calcula con las pesadas reales** de la báscula (sección 10).
- Previsto diario en tn.
- Lista de equipos de la planta con su código.
- Quién carga gastos y de dónde salen los montos.
- Si el bot va al grupo actual o a un grupo nuevo de prueba (**mi decisión: grupo de prueba primero**).

## 9. Riesgos

- Los reportes son muy variados y la interpretación va a fallar a veces: por eso se confirma y se guarda el original.
- Las paladas no se pesan en báscula: su factor a tn va a ser una estimación hasta tener más pesadas.
- Que la gente no use los botones: se mide la adopción en las primeras dos semanas.

## 10. Cambios de la segunda ronda (2026-11-18)

Archivos nuevos que trajo el dueño: `BASE DE DATOS-EQUIPOS.xlsx`, `reporte-ticketControl.xlsx` (49 pesadas, 17 y 18/11) y 5 tickets de báscula en PDF.

### 10.1 Equipos: el Excel nuevo es la base
- `BASE DE DATOS-EQUIPOS.xlsx` (69 equipos) reemplaza al listado anterior de 193 como fuente principal: 19 camiones, 14 palas cargadoras, 13 bateas, 8 volcadores, 5 grupos electrógenos, 2 hidrogrúas, 2 excavadoras, un topador, un camión regador, etc. Sigue con la misma columna `INTERNO` (BA-05, etc.) y `DOMINIO`.
- Muchos equipos están en **San Juan** y otros en Mendoza: la tabla `equipos` lleva una columna `ubicacion` (San Juan / Mendoza) para filtrar.
- Siguen faltando los equipos de la planta (zarandas, trituradores, cintas, tolvas): se agregan a mano.

### 10.2 Personas y Telegram
- Del chat salen estas personas, por cantidad de mensajes: Walter Testsson (211), un número sin nombre guardado (103, sería el de la planta de lavado), Persona B (58), Persona C (57), Persona D (55, creó el grupo), Persona E (14), Persona F (10) y Persona G (7). También se nombran choferes como otras personas.
- **Los teléfonos casi no están en el chat**: WhatsApp muestra el nombre cuando el contacto está guardado, y solo aparece un número completo. Los demás teléfonos los carga el dueño.
- **Telegram no necesita el teléfono para el bot.** Cada persona entra al grupo con un link y toca `/start`; ahí el bot la reconoce por su ID de Telegram y se vincula con su nombre y rol. Los teléfonos quedan en la tabla `personas` solo como dato de contacto, privado.
- Los nombres y teléfonos **no se suben a ningún repo**.

### 10.3 Pesadas de báscula (tickets)
- Cada ticket trae: número, fecha y hora de apertura y cierre, empresa, producto, patente, chofer, peso bruto, tara y **neto en kg**. Ejemplo: ticket 86143, Ripio 06/20, bruto 49.180 kg, tara 18.400 kg, **neto 30.780 kg**.
- Se agrega la tabla **`pesadas`** (con el reporte `ticketControl`, que se importa como planilla, y los PDF para auditoría).
- **Esto cambia el cálculo de las toneladas**: las tn reales por viaje salen de la báscula, así que el factor "batea → tn" se calcula con promedios reales en vez de pedírselo al dueño. En las 49 pesadas del reporte, el ripio 06/20 suma unas 523 tn en 18 viajes (promedio cercano a 29 tn por viaje).
- La báscula está en la planta de Mendoza (Primitivo de la Reta 540, Godoy Cruz). **Pendiente de confirmar** qué significa `IN` y `OUT` del reporte: mi lectura es que `IN` es material que **ingresa** a esa planta y `OUT` el que sale (por ejemplo, escombro).
- Idea que se abre: **cruzar lo despachado en la ripiera con lo recibido en la báscula** y mostrar la diferencia.

### 10.4 Guías de minería: tope por configuración de ejes
- La guía de minería se emite por **45 tn para 6 ejes** y por **42 tn para 5 ejes**.
- Se agrega la tabla **`configuraciones_eje`** (ejes, distribución, tope en tn) y la tabla **`guias`** (patente, ejes, tn de la guía, fecha).
- Regla de la app: comparar el neto de cada pesada con el tope de su configuración y marcar los viajes que van **por debajo** (se pierde capacidad) o **por encima** (riesgo). Los dos tickets de ejemplo de hoy pesan 30,8 tn y 25,5 tn netos, lejos de 42 o 45 tn; antes de sacar conclusiones hay que saber cuántos ejes tiene cada camión.
- **Confirmado por el dueño (2026-11-18):** 6 ejes (3+3) = 45 tn y 5 ejes (2+3) = 42 tn.

### 10.5 Efecto en el alcance
- Fase 0 suma: importar `BASE DE DATOS-EQUIPOS.xlsx`, `reporte-ticketControl.xlsx` y cargar las personas.
- Fase 2 (app) suma: pantalla **Pesadas** con tn por viaje contra el tope de la guía, y comparación despachado vs. recibido.
- Pasa de "pedir al dueño" a "calculado": el factor de bateas a tn. Sigue pendiente el previsto diario en tn y los equipos de la planta.
