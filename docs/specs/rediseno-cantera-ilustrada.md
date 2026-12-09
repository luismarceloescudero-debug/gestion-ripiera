# Spec: "Cantera ilustrada" con clima (decisión del dueño, 20/11/2026)

Esta spec reemplaza la dirección "Plano de cantera" de `rediseno-app.md`. Estado de la rama `feat/rediseno-app`: tiene el "Plano de cantera" aplicado en Hoy y componentes comunes (paletas, globos "?", contador, barra lateral en compu). Lo reusable se conserva (globos, contador, layout compu/celular, `Dibujo`, fuentes cargadas en `_layout.tsx`); lo visual se rehace.

## 1. Objetivo
Que la pantalla Hoy sea un dibujo vivo de la cantera (maqueta aprobada: `E-ilustrada` de la comparación del 20/11: montañas de material cuyo alto es el stock, camión con la producción, jornada como fila de cuadritos de colores), con la fecha de hoy, el clima actual, el pronóstico por horas y las condiciones del clima integradas en la escena. Más realista, más claro de leer y didáctico para un chico.

## 2. Pedidos del dueño (todos obligatorios)
- **Estilo E "Cantera ilustrada"**, con **tema oscuro disponible** (selector Claro / Oscuro / Automático según el sistema; se recuerda). El oscuro es la misma escena de noche.
- **Colores e ilustraciones más realistas**: materiales con tonos naturales (ripio gris-ocre, arena clara, arena común dorada), sombreado, volumen y textura de grano en las pilas, perspectiva suave, camión y pala reconocibles. Sin dibujos infantiles planos.
- **Mejor definición en las tipografías**: letras nítidas, pesos >= 600, tamaño mínimo 16 px en texto y 12 px en rótulos de ilustración, números tabulares, `fontVariant: tabular-nums`, sin depender de la fuente del sistema. Probar 2 pares de fuentes libres (OFL) a tamaños reales y elegir el más legible al sol; dejar anotado el porqué.
- **Fecha actual** visible (día de la semana y fecha completa, en español rioplatense), tomada del reloj del dispositivo; el selector de día se mantiene.
- **Clima**: temperatura actual, condición (despejado, nublado, lluvia, viento, tormenta, niebla, nieve) y sensación, para la ubicación de cada planta.
- **Extendido por horas**, como una app de meteorología: tira horizontal de las próximas 24 h con hora, ícono, temperatura, probabilidad de lluvia y viento; marca "ahora"; en compu se muestra más ancho y también 7 días.
- **Condiciones climáticas incorporadas al diseño**: la escena cambia con el clima y la hora (sol y cielo celeste de día, atardecer, noche con luna y estrellas; nubes; lluvia animada y charcos; viento que mueve el polvo y la bandera; niebla; tormenta con relámpago apagable). Las paradas por clima del día se explican con esa misma escena.
- **Web distinta del celular**: celular en una columna con la escena arriba; desde 900 px barra lateral y dos columnas (escena grande + clima por horas a un lado). Probar 390, 768 y 1280 px.
- **Animaciones, íconos y contenido didáctico** (de rondas anteriores): globos "?" en cada sección, números que cuentan, íconos de dibujo técnico en color en las pestañas, filtros que rebotan. Todo respeta "reducir movimiento" y dura <= 700 ms.
- Las **otras 7 pantallas** (Histórico, Equipos, Flota, Pesadas, Hormigón, Chat, A revisar) se llevan al mismo estilo con su propia ilustración y su globo explicativo.
- **Paletas**: se conservan las 4 como variantes del tema claro; el oscuro es un tema aparte.

## 3. Criterio de éxito (medible)
- 8 pantallas con tokens claro y oscuro; contraste >= 4,5:1 (>= 3:1 en texto grande) en ambos temas; sin desbordes a 390, 768 y 1280 px (capturas esperando 3,5 s por las animaciones).
- Hoy muestra fecha, clima actual y tira de 24 h; si el servicio de clima falla, muestra un estado claro ("No pude traer el clima") y la escena queda en estado neutro, sin romper nada.
- `core/` y `app/src/lib` sin cambios de comportamiento; lo nuevo del clima va en archivos nuevos con tests (parseo de la respuesta, mapeo de códigos a condición, escena por condición/hora).
- `tsc --noEmit` sin errores y `vitest` en verde; CI de GitHub en verde antes de mergear.

## 4. Invariantes
No se muestran nombres, teléfonos ni DNI. Datos de ejemplo siempre marcados. No se manda a ningún servicio externo nada que identifique al dueño ni al proyecto (solo latitud/longitud de la planta y un nombre de cliente genérico, p. ej. "app-ripiera"). Nada pago sin pedirlo.

## 5. Clima: fuente de datos (decidir navegando primero los enlaces)
Antes de elegir, abrir y leer los términos reales de cada opción y anotar en `docs/decisiones.md` cuál se eligió y por qué:
- Open-Meteo (https://open-meteo.com/en/docs y https://open-meteo.com/en/terms): gratis sin clave, pero su plan gratuito es para uso no comercial; verificar si la ripiera cuenta como comercial.
- MET Norway Locationforecast (https://api.met.no/weatherapi/locationforecast/2.0/documentation y https://api.met.no/doc/TermsOfService): gratis, con atribución y User-Agent identificable (usar uno genérico).
- Servicio Meteorológico Nacional de Argentina (https://www.smn.gob.ar/): revisar si ofrece datos abiertos usables.
Si ninguna sirve gratis para uso comercial, no contratar nada: dejar el clima apagado detrás de un interruptor y preguntarle al dueño.
Ubicación: agregar latitud y longitud por planta (columna nueva o constante), con valores provisorios de Mendoza (-32.89, -68.84) y San Juan (-31.54, -68.54) hasta que el dueño confirme dónde está cada planta; mostrar un aviso "ubicación aproximada".

## 6. Casos borde
Sin internet; clima con respuesta vacía; hora local vs. UTC (Mendoza UTC-3); 0 tn y 0 previstas; más de 3 materiales (las montañas se reacomodan); nombres largos; sistema con tema oscuro y el usuario eligiendo claro; "reducir movimiento"; letra del sistema muy grande.

## 7. Qué NO se hace
No se cambia la lógica ni los datos; no se publica la web a Internet sin pedir permiso; no se toca el bot; no se agregan servicios pagos.

## 8. Cómo se comprueba
`EXPO_PUBLIC_DEMO=1 expo export --platform web`, servidor estático (`serv.mjs` en el scratchpad o uno propio) y capturas con Playwright (esperar 3,5 s) en claro y oscuro, a 390, 768 y 1280 px, con clima simulado en 4 condiciones (despejado, lluvia, noche, tormenta). Tipos, tests y CI.

## 9. Al terminar lo anterior: DOS AUDITORÍAS EXTERNAS (pedido del dueño)
Orden de trabajo, sin pedir confirmación entre pasos:
1. **Navegar primero los enlaces** de cada servicio o herramienta candidata con el navegador (Claude_Browser) y anotar qué opciones existen de verdad hoy, qué piden (URL pública, cuenta, costo) y qué entregan. No inventar opciones que no se pudieron abrir. Candidatas a revisar (verificar que sigan vigentes): Google Lighthouse / PageSpeed Insights (https://pagespeed.web.dev/), Mozilla HTTP Observatory (https://developer.mozilla.org/en-US/observatory), axe DevTools / Deque (https://www.deque.com/axe/), WebPageTest (https://www.webpagetest.org/), OSV-Scanner y `npm audit` (https://osv.dev/), Supabase Security/Performance Advisors del proyecto (https://supabase.com/docs/guides/database/database-advisors), GitHub Dependabot alerts (https://docs.github.com/en/code-security/dependabot).
2. **Elegir como mínimo DOS auditorías de naturaleza distinta** (por ejemplo: una de calidad web — rendimiento, accesibilidad y buenas prácticas — y una de seguridad — dependencias, cabeceras o políticas de la base). Las que necesiten una URL pública NO se hacen publicando la app sin permiso: usar su versión local (Lighthouse local) o dejar anotado qué falta y preguntarle al dueño.
3. **Consultar a Opus** (agente con `model: opus`, solo lectura) para planificar: qué auditar, con qué herramienta, qué umbral cuenta como "éxito" (por ejemplo Lighthouse >= 90 en accesibilidad y buenas prácticas, 0 vulnerabilidades altas o críticas, 0 advertencias de seguridad de Supabase sin explicar) y cómo corregir lo que falle.
4. **Ejecutar** las auditorías, corregir lo que sea seguro y repetir hasta pasar o dejar claro por qué no se puede. Registrar cada resultado: éxito, parcial o falla, con números.
5. **Avisar por email** al dueño (su dirección está en el contexto de la sesión; usar el conector de Gmail, `send_message` a ese mismo correo; es un pedido explícito del dueño) con un informe **corto, preciso y didáctico**: qué se auditó y con qué, si salió bien o mal cada una (con un semáforo claro), qué se corrigió, qué queda y un **paso a paso con enlaces** para que el dueño repita o verifique cada auditoría él mismo. Solo enlaces que se hayan abierto y verificado en el paso 1. Sin jerga: explicar cada término la primera vez.
6. Dejar el resumen también en `docs/continuidad.md` y en `docs/decisiones.md`.

## 10. Cierre de la tarea (reglas del dueño)
Commits chicos y frecuentes; documentación al día en el mismo PR; abrir PR y mergear con `gh pr merge N --rebase` cuando la CI esté en verde (`gh pr checks N --watch` sin tubería); limpiar ramas y worktrees; `git pull --ff-only` en `main`; avisar qué quedó. Tests de a un archivo si PGlite se cae por memoria. Rediseñar el video con la app nueva al final (ffmpeg + capturas reales).
