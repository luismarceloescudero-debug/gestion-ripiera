# Lo pendiente del plan, decisiones que esperan al dueño y plan WhatsApp + IA (19/12/2026)

Armado a pedido del dueño el 19/12 a partir de `plan-ripiera.md`, `docs/planes/2026-12-17-pedidos-del-dueno.md`, la continuidad y los PR. **Al 19/12 no hay PR abiertos de otras sesiones**: todo lo de las sesiones 12 a 21 ya esta en `main`. Lo que falta no es codigo sin mergear, sino **pasos que necesitan el OK o un dato del dueño**.

## 1. Plan inicial (`plan-ripiera.md`, tareas 1 a 12)

| Tarea | Estado |
|---|---|
| 1-11 (base, logica, importadores, interprete, bot, resumen, app) | Hechas y en `main` |
| 12. Despliegue y prueba en grupo de prueba | **A medias**: bot desplegado y app publicada; falta la **prueba de 2 semanas en un grupo de prueba** midiendo cuantos reportes entran por botones y cuantos por texto libre, y recien despues pasar al grupo real |

Bloques de los pedidos del 17/12: 1 clima (hecho), 2 tarjetas con detalle y zoom (hecho), 3 equipos e infraestructura (hecho, PR 51 y 52), 4 plan de pesadas (hecho, PR 57, y carga de 23 069 pesadas), 5 Revisar/Hormigon/Chat y 6 Esquema: **revisar en la prueba real** (el informe de diseño del 19/12 tiene los detalles visibles que faltan).

## 2. Decisiones y pasos que esperan al dueño (ordenados por urgencia)

1. **Visto bueno al informe de diseño** (`2026-12-19-revision-diseno.md`): 3 PR propuestos antes de la prueba real.
2. **Check list de equipos en marcha** (sesion 15): OK textual para aplicar las migraciones **0022 y 0023**, decir **a que grupo** van los avisos (`CHECKLIST_AVISOS_CHAT_ID`), desplegar la funcion `checklist` y cargar `CHECKLIST_FUNCION_URL`. Despues probar con un chofer.
3. **Guias de mineria** (PR 80): OK para aplicar la **0024** y correr la carga real (~5 min); decir **de quien son las 22 patentes ajenas** (¿fleteros o errores de tipeo como SEM0996/SEM996?); ¿bajar el minimo de 10 tn para el volcador VL-11?
4. **Pesadas**: OK para la migracion que marca el peso MANUAL (99 % de las pesadas); pasar la API de la balanza Epsilon (o elegir el informe exportado) para la carga periodica.
5. **Probar en el bot** lo desplegado el 16/12 y no probado: `/deshacer`, CORREGIR por linea, `/viajes` con origen y destino.
6. **Mejoras ya pedidas** en el visto bueno del check list: distinguir el ⚠️ del check list del de paradas y marcar que se eligio entre Si/No en la falla (entran en el PR 1 del informe de diseño).
7. **Prueba real** (tarea 12): elegir el grupo de prueba y las 2 o 3 personas; fecha de inicio.
8. **WhatsApp**: decidir si se investiga la opcion con IA (seccion 3). Hasta decidir, los avisos siguen por Telegram (recomendacion del 18/12).

## 3. Plan: investigar WhatsApp con un modelo de IA (en vez de un bot de comandos)

**La idea en simple:** hoy el bot de Telegram entiende reglas fijas (botones, `/jornada`, palabras clave). Un modelo de IA puede **leer los mensajes como los escribe la gente** («la 27 se quedo sin frenos, cargue 120 de gasoil») y proponer el dato ya armado, que una persona confirma. Seria como pasar de un formulario a un empleado que lee el chat y anota.

**Lo que hay que averiguar (solo investigacion, nada instalado ni pagado):**

1. **Via oficial de WhatsApp (Meta, WhatsApp Business Platform / Cloud API).** Que permite hoy: mensajes 1 a 1, plantillas, grupos (el 18/12 se encontro un limite de 8 personas y trámite de empresa verificada: confirmarlo en la documentacion de Meta), costo por conversacion en Argentina, numero aparte obligatorio, tiempos de aprobacion. Fuente: documentacion de Meta para desarrolladores.
2. **Via no oficial** (OpenWA/WAHA con whatsapp-web.js): ya evaluada el 18/12 (`2026-12-18-whatsapp-sin-api.md`). Riesgo de bloqueo del numero; solo con chip aparte. No repetir la evaluacion: solo actualizarla si cambio algo.
3. **Modelo de IA que lee y arma el dato.** Comparar: (a) un modelo por API (por ejemplo Claude Haiku, el mas barato de Anthropic; ver precio vigente con la skill `claude-api` al momento de investigar), (b) un modelo gratis que corra en la PC (probablemente no alcanza: la PC tiene poca memoria, ver decisiones del 15/12). Medir con **los mensajes reales ya cargados** del chat viejo (sin subirlos a git): ¿cuantos entiende bien comparado con el lector actual (`core/`)? Criterio: igual o mejor en al menos el 90 % de los casos y **costo mensual estimado con tope** antes de seguir.
4. **Como se conectaria sin romper lo que anda:** el modelo **propone**, la persona **confirma** (como hoy la confirmacion del texto libre); nunca escribe directo en la base. El lector actual queda de respaldo si la IA falla o se corta.
5. **Privacidad:** los mensajes tienen nombres y telefonos; si van a un servicio externo, decidir que se manda (solo el texto, sin numero) y anotarlo en `decisiones.md`.

**Entregable:** `docs/planes/AAAA-MM-DD-whatsapp-ia.md` con una tabla (oficial / no oficial × con IA / sin IA): costo por mes, riesgo, que tiene que hacer el dueño, y **una sola recomendacion**, con la ficha `decision-del-dueno` (costo maximo, prueba de 1 dia, criterio de salida, como deshacerlo).
**Quien:** una sesion nueva con Sonnet (investigacion) cuando el limite semanal se renueve (al 19/12 iba en 88 %). Nada de modelos pagos sin el OK del dueño.
