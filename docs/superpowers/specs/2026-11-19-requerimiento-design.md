# Trabajos 3 y 4: requerimiento de las plantas de hormigón y pantallas nuevas de la app (spec)

Brainstorming corto: se usó lo que el dueño ya dijo (brief del 19/11). Las decisiones de abajo las tomó Claude y quedan vigentes en `docs/decisiones.md` (sección 4).

## Qué se construye

**Trabajo 3 (bot + base)**
1. Las plantas de hormigón escriben al final del día en el grupo, en texto libre. El intérprete (`core/interprete.ts`) devuelve un evento nuevo `requerimiento`:
   - `m3Hormigon`: "tengo programado tirar 300 m3 de hormigón" → requerido (objetivo del día siguiente).
   - `material` + `viajes` con `concepto = requerido` ("necesito 10 viajes de ripio 6/30") o `concepto = en_planta` ("tengo 5 viajes de arena lavada").
   - `planta` (nombre de la planta de hormigón; si no lo dice, se usa el nombre de la persona que informa) y `fecha` objetivo (si no lo dice: el día siguiente al del reporte).
2. Un viaje = una batea = **20 m3**. Con `m3Hormigon` se calculan viajes por material usando `recetas_hormigon` (material y m3 de ese material por cada m3 de hormigón). **La receta no se inventa**: la tabla nace vacía y se carga/edita con `/editar` → "Recetas de hormigón". Mientras esté vacía el bot guarda los m3 de hormigón tal cual y avisa que no calculó viajes.
3. Se confirma con SÍ/CORREGIR como el resto. Si todo lo entendido es un requerimiento no pregunta "¿de qué planta es?" (esa pregunta es de las plantas de la ripiera).
4. Tablas nuevas (migración `0008`): `requerimientos` (fecha_objetivo, planta_hormigon, concepto, material, viajes, m3_hormigon, texto_original, persona_id, creada_en) y `recetas_hormigon` (material único sin importar mayúsculas, m3_por_m3 > 0, activo). RLS propia y lectura para la app (`politicas.sql`).
5. Si una planta vuelve a informar lo mismo para la misma fecha, **vale el último informe** (misma planta + material + concepto, o los m3 de hormigón de esa planta).
6. Comparación con la producción: `core/requerimiento.ts` (lógica pura, con tests). Requerido por material = viajes pedidos + (m3 de hormigón × receta ÷ 20), redondeado hacia arriba por material. Producido = bateas del día + m3 ÷ 20 (paladas y toneladas no se convierten y se avisan). Resultado por material: requerido, producido, faltan, cumplido; más lo que hay "en planta" como dato aparte.
7. `/requerimiento`: muestra el de hoy contra lo producido hasta ahora y el de mañana.

**Trabajo 4 (app, solo lectura)**
- Pantalla **Requerimiento**: hoy / mañana, m3 de hormigón por planta, viajes requeridos vs producidos por material, aviso si no hay recetas.
- Pantalla **Chat**: informe del chat de WhatsApp (mensajes por mes, temas, equipos más nombrados, cuántos autores y cómo se reparten) **sin nombres ni textos**: solo conteos.
- La lógica de armado vive en `core/` (informe del chat y requerimiento) para probarla sin Expo.

## Fuera de alcance
Calcular recetas por cuenta propia; cargar requerimientos desde la app; cambiar `resumen_diario` (la comparación se arma aparte, ver decisión 4.6).
