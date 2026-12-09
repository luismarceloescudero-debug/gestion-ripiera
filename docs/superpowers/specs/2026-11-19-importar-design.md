# Trabajo 5: `/importar` con planilla e invitaciones (spec)

Pedido del dueño: "al editar, solo deja uno por uno; debería poder /importar con una planilla que me des ahora, y yo la completo, y quienes no tengan Telegram que les llegue la invitación". Diseño y decisiones: `privado/brief-trabajo-5-importar.md` (pasadas a `docs/decisiones.md`, sección 5). Plantilla: `docs/plantillas/plantilla-importacion.xlsx`.

## Qué hace
1. **`/importar`**: un administrador manda el `.xlsx` al bot **por chat privado** con `/importar` como leyenda. En un grupo se rechaza. Tope: 1 MB y 500 filas por hoja. El archivo no se guarda; el mensaje queda como `[reservado]` en `mensajes_originales`.
2. **Contrato de columnas** (`core/importar.ts`): `Personal` (Nombre, DNI, Teléfono, Cargo, Etiquetas, Invitar), `Equipos` (Interno, Tipo, Marca, Modelo, Dominio, Año, Etiquetas), `Servicios` (Tipo de equipo, Servicio). `Leeme` se ignora. Etiquetas separadas por `;`. Filas que empiezan con `EJEMPLO` y filas vacías se ignoran. Celda vacía no borra nada.
3. **Vista previa**: nuevos / actualizados / sin cambios / con error (con número de fila) y SÍ / CORREGIR. Al confirmar se aplica todo en una transacción y cada fila queda en `cambios_admin`.
4. **Reglas por fila**: personas por DNI y si no por nombre exacto (sin tildes); equipos por interno normalizado (`TR 18` = `TR-18`); servicios por (tipo, nombre) y el tipo debe existir entre los equipos. Etiquetas: se agregan las que faltan. Nada se quita ni se borra. Personas nuevas quedan sin habilitar salvo que se las invite.
5. **Invitaciones**: tabla `invitaciones` (código de un solo uso, vence en 7 días, sin acceso desde la app). Para cada persona con `Invitar = SI` sin Telegram, el bot le da al administrador un enlace `wa.me` con el mensaje listo (si hay teléfono) o el enlace `t.me/<bot>?start=inv_<código>`. `/start inv_<código>` vincula y habilita sin pedir aprobación. Código inexistente, usado, vencido o persona ya vinculada a otro Telegram: mensaje claro y no cambia nada. `/invitar <DNI o nombre>` genera un enlace nuevo e invalida los anteriores.
6. **Privacidad**: el bot avisa que borre la planilla del chat; DNI y teléfonos se muestran enmascarados.

## Fuera de alcance
Enviar mensajes a quien no tiene Telegram (el bot no puede), borrar o quitar por omisión, importar desde la app.
