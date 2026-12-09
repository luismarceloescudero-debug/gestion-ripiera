---
name: ciclo
description: Ciclo medible con topes para la app de gestion-ripiera. Usar al planificar un cambio (pantallas, bot, base, importadores) o al empezar algo desde cero (pantalla, módulo o la app entera), antes del primer test.
---

# Ciclo

Todo trabajo en este repo arranca con **un plan** en `docs/planes/AAAA-MM-DD-<nombre>.md` hecho con
[`plantilla-plan.md`](plantilla-plan.md). El plan dice **qué** y **hasta dónde**, nunca el cómo: el cómo lo decide quien
ejecuta, que suele encontrar un camino mejor que una receta escrita de antemano.

- **Tarea**: una línea, en palabras del dueño.
- **Carriles**: lo que no se toca y los topes.
- **Criterio de término**: cada línea con su `comando` y la salida esperada. Es como el trabajo **se verifica solo**: no
  se termina hasta que todas muestran su salida, pegada.

`npm run plan -- revisar <plan>` tiene que decir `OK` antes del primer test; `npm run plan -- medir` antes del PR. Si la
realidad cambia, se cambia el plan primero y se vuelve a revisar.

## Ambición

- **Sin techo en la tarea**: se apunta a lo mejor que se pueda conseguir, aunque parezca demasiado difícil. Los topes
  parten el trabajo en PRs chicos; nunca achican la meta. `revisar` avisa si la tarea dice «intentar», «básico» o «mínimo».
- **Otro lenguaje vale**: si otro lenguaje o plataforma da un resultado mejor, se reescribe (modo desde-cero). La versión
  vieja queda como referencia: el criterio de término compara las dos lado a lado hasta igualarla o superarla.
- **Código abierto**: lenguajes, librerías y servicios con licencia libre (MIT, Apache-2.0, BSD, GPL), sin atarse a un
  proveedor. El código se escribe como si fuera a publicarse: claro, documentado y sin secretos. `privado/` y
  `datos-reales/` nunca salen del repo. Una librería nueva necesita la ficha de `decision-del-dueno`.
- **No se para hasta terminar**: se sigue de hito en hito sin pedir permiso, hasta que cada línea del criterio de término
  muestre su salida. Un freno no termina el trabajo: lo bloqueado se anota y se sigue por otro camino.

## Modos

- **cambio**: el código existe y se modifica. Hitos opcionales, solo si el trabajo no entra en un PR.
- **desde-cero**: pantalla, módulo o app nueva o rehecha. Antes del plan, `grilling` con el dueño (y `prototype` si hay
  pantalla). Lleva **Primera versión** y una fase por PR en **Hitos**; cada fase repite el ciclo.

## Topes

Fuente única: `TOPES` en `tools/revisar-plan.ts` (un test comprueba que esta tabla diga lo mismo). Un plan puede bajarlos,
nunca subirlos. «Código» excluye tests, `.md` y `package-lock.json`: los tests nunca se recortan para entrar.

| Tope | Máximo | Si se supera |
|---|---|---|
| Archivos de código por PR | 8 | Partir en dos PR |
| Líneas de código por PR | 300 | Partir en dos PR |
| Intentos por hito | 3 | Freno |
| Rondas de revisión | 3 | Freno |
| Hitos en modo cambio | 5 | Es una receta: dejar tarea y criterio |
| Fases en modo desde-cero | 6 | Partir el plan |
| Funciones de la primera versión | 3 | Lo demás, para después |
| Caracteres de la tarea | 200 | Es más de una tarea |

## Frenos

Un **intento** es cambiar código y correr el criterio. Se frena con lo primero que pase: 3.er intento fallido, el mismo
error por 2.ª vez, 3 vueltas sin avance (ningún test nuevo en verde ni archivo cambiado), o una decisión del dueño (plata,
cuentas, normativa, producción, borrado). Al frenar: «BLOQUEADO: <motivo>» y «¿es el diseño?» en `docs/continuidad.md`;
se vuelve al plan y se busca otro camino para lo que no depende del bloqueo.

## Reglas del dueño que el plan no puede omitir

- Lógica nueva o bug: el test se ve **rojo** antes del código.
- Toca `app/`: capturas en celular y compu (skill `capturas`) y su «visto bueno» antes de mergear.
- Toca producción (`npm run configurar`, deploy): el OK del dueño antes de ese paso.
- Revisión de a un agente con el objetivo escrito: primero «¿cumple el plan?», después «¿está bien hecho?».
- Cierre: `Estado: hecho` en el plan, continuidad y mapa al día, y la regla global de cierre (CI verde, `--rebase`,
  limpiar, `cierre-con-evidencia`).

## Ablación

Revisión de esta skill: **2027-06-09**. Ese día se hace un trabajo chico sin la skill y otro con ella; se devuelve solo la
línea que cambió el resultado. Lo que el modelo ya hace solo, se borra.
