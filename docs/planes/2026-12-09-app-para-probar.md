# Plan: la app para probar en el celular y la compu

Modo: cambio
Fecha: 2026-12-09
Estado: hecho

## Tarea

«¿Ya tenemos la app para probar?»: que el dueño abra la app con un enlace, en el celular y en la compu, con los datos reales.

## Carriles

- No se toca: `core/`, `supabase/`, el bot ni las pantallas de `app/src` (la app se publica como está en `main`)
- Las claves de `.env` nunca se imprimen ni se suben; la clave pública de Supabase solo viaja en el sitio armado
- Los datos reales se ven solo con usuario y clave (RLS); el registro abierto de Supabase tiene que seguir apagado
- Publicar en un lugar público (GitHub Pages) y cambiar la configuración del repo esperan el OK del dueño
- Toca `app/`: capturas en celular y compu y el visto bueno del dueño antes de mergear

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 4 |
| Líneas de código por PR | 120 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- La versión web se arma sin errores — `npx expo export --platform web` dentro de `app/` → `Exported: dist`
- Se ve en celular y compu, con datos de ejemplo y con la pantalla de ingreso — skill `capturas` → capturas (celular y compu) sin errores de consola, con el visto bueno del dueño
- Todos los tests y tipos en verde — `npm test` y `npm run tipos` → sin fallos
- Entra en sus topes — `npm run plan -- medir` → 4 archivos o menos y 120 líneas o menos
- Con el OK del dueño, el enlace público abre — `curl -sI <enlace de GitHub Pages>` → `HTTP/2 200`

## Vuelta atrás

- Código: `git revert <sha>`.
- Sitio: apagar GitHub Pages en *Settings → Pages* (o `gh api -X DELETE repos/<repo>/pages`); los datos no se ven sin usuario.

## Dudas

ninguna
