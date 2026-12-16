# Ver los cambios en vivo antes de aceptarlos

Cada cambio de la app llega como un **PR** (una propuesta de cambio que se revisa antes de entrar a la app de verdad).
Cada PR abierto tiene su propia copia de la app en internet, con **datos de ejemplo**, para que la mires en el celular o
en la compu antes de decir que sí.

Es como una maqueta de la casa: la mirás, pedís que muevan una pared, y recién cuando te gusta se construye.

## Dónde está cada cosa

| Qué | Enlace |
|---|---|
| La app de verdad (lo que ya está aceptado) | https://luismarceloescudero-debug.github.io/gestion-ripiera/ |
| La maqueta del PR número N | `https://luismarceloescudero-debug.github.io/gestion-ripiera/pr-N/` |
| Lista de PRs abiertos | https://github.com/luismarceloescudero-debug/gestion-ripiera/pulls |

## Paso a paso

1. **Abrí la lista de PRs**: https://github.com/luismarceloescudero-debug/gestion-ripiera/pulls
   Ves un renglón por cada cambio en curso, con su título.
2. **Tocá el PR que te avisó la sesión.** Abajo de la descripción hay un comentario de `github-actions` que dice
   **«Vista previa en vivo»** con un enlace que termina en `/pr-N/`.
   - Si todavía no está, esperá unos 5 minutos: se está armando. Recargá la página.
3. **Tocá el enlace.** Se abre la app con ese cambio. Navegala como siempre. Los números son de ejemplo: no tocan la base real.
4. **Decidí**, escribiendo en la sesión de Claude (o como comentario abajo de todo en el PR):
   - **Confirmar**: «OK». La sesión lo mete en la app de verdad (merge) y la maqueta se borra sola.
   - **Pedir cambios**: decí qué querés distinto. Cuando la sesión sube el arreglo, **el mismo enlace se actualiza solo**
     en unos 5 minutos (el comentario muestra el código corto del último cambio, por ejemplo `a1b2c3d`).
   - **Volver atrás / descartar**: «no va». La sesión cierra el PR, la maqueta se borra y la app de verdad no cambia.

## Si algo no anda

- **El comentario dice «no se pudo armar»**: el cambio tiene un error. Avisale a la sesión; el enlace del comentario
  muestra el detalle.
- **El enlace muestra la app de verdad en vez del cambio**: ese PR ya se cerró o todavía no terminó de armarse.
- **Recargué y volví al inicio de la maqueta**: es normal; recargar en una pantalla de adentro te lleva al inicio de ese PR.

## En la PC (puerto 3000)

Cuando una sesión trabaja en tu PC, puede mostrarte el cambio al instante (sin esperar los 5 minutos):

1. Abrí PowerShell en la carpeta de la sesión (la sesión te dice cuál).
2. Pegá: `powershell -ExecutionPolicy Bypass -File tools\vista-local.ps1`
   La primera vez instala lo que necesita (unos minutos). Después dice `abrí http://localhost:3000`.
3. Abrí http://localhost:3000 en el navegador. Cada vez que la sesión guarda un cambio, la página se actualiza sola.
4. Para apagarla: **Ctrl+C** en la ventana de PowerShell. No queda nada prendido gastando memoria.

Opciones: `-Real` usa la base real (pide tu usuario y clave; necesita `app\.env`), `-Puerto 3001` si el 3000 está ocupado.

## Cómo funciona (para las sesiones)

- `.github/workflows/pages.yml` arma `main` en la raíz y cada PR abierto en `/pr-N/` (`EXPO_PUBLIC_DEMO=1`), en una sola
  publicación. Corre con cada push a `main` y cada vez que termina la CI de un PR (`workflow_run`); la CI corre también
  al cerrar un PR, sin verificar nada, para que la vista se borre. No se usa `pull_request_target`: GitHub lo bloquea por
  defecto en repos públicos (lo vimos el 16/12) y no hace falta aflojar esa protección.
- El código del PR se arma en un trabajo que **solo puede leer** y sin llaves; publicar y comentar van aparte. Los PR
  de forks no se arman. La lógica (filtro, 404, comentario) está en `tools/vista-previa.ts` con sus tests.
- Cambios al propio `pages.yml` solo cuentan después del merge: `workflow_run` siempre usa la versión de `main`.
- Si el armado de un PR falla, su carpeta muestra una página que lo explica y el comentario lo dice; los demás siguen.
