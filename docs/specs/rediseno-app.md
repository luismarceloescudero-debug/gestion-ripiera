# Spec: rediseño de la app (oscuro, colorido, didáctico)

1. **Objetivo.** Que la app se vea moderna, oscura y profesional, con colores, tipografía con carácter, contrastes, íconos y animaciones, y que se entienda de un vistazo "hasta un chico": cada número explica qué es. Dirección base: "Registro de sondeo" (la producción como capas de terreno: ripio, arena, granza; las paradas como franjas rayadas).
2. **Criterio de éxito.**
   - Las 8 pantallas usan los mismos tokens oscuros y los mismos componentes; ninguna tiene colores sueltos.
   - Contraste de texto >= 4,5:1 (>= 3:1 en texto grande) sobre su fondo.
   - Sin desbordes ni texto cortado a 390 px y a 1280 px de ancho (capturas).
   - Animaciones cortas (<= 600 ms) y apagadas si el sistema pide reducir movimiento.
   - `tsc --noEmit` sin errores y los tests de `app/src/lib` en verde.
3. **Invariantes.** `core/` y `app/src/lib` no cambian (la lógica no se toca). Los datos de ejemplo siguen marcados como tales. No se muestran nombres, teléfonos ni DNI. El texto respeta el tamaño de letra del sistema.
4. **Casos borde.** Sin datos del día; 0 tn producidas o 0 previstas (no dividir por cero); más de 3 materiales; nombres largos de equipos; sin planta elegida; error de carga; paradas de más horas que la jornada.
5. **Fuentes.** No hay datos legales ni de precios. Fuentes tipográficas: solo libres (Google Fonts, licencia OFL).
6. **Cómo se ve.** Vista previa de la pantalla Hoy en celular (390 px) y compu (1280 px) antes de aplicarla a las otras 7; espera el visto bueno del dueño.
7. **Qué NO se hace.** No se cambian datos ni consultas; no hay pantallas nuevas; no se agregan servicios pagos; no se toca el bot.
8. **Cómo se comprueba.** `EXPO_PUBLIC_DEMO=1 expo export --platform web`, servidor estático y capturas con Edge headless a 390 y 1280; `tsc --noEmit`; `vitest` de `app/src/lib`.

## Cambios pedidos por el dueño tras ver la vista previa (20/11/2026)
Lo que dijo: "el diseño no es novedoso", "se parece a todas las apps"; "que sea oscuro no quiere decir que no tenga tarjetas blancas o de otro color"; "la tipografía no tiene que ser siempre blanca"; "mejorar íconos, dibujo técnico pero no necesariamente en blanco y negro".

Dirección nueva, "Plano de cantera" (reemplaza la vista previa gris-oscura):
- **Tablero oscuro, contenido en chapas de color.** Fondo carbón; cada sección es una chapa de color sólido (amarillo seguridad, papel blanco, celeste, verde, naranja) con texto OSCURO sobre las claras y claro/amarillo sobre las oscuras. Nada de "todas las tarjetas iguales".
- **Tipografía:** Barlow Condensed (rotulación de señal vial; fuente libre OFL) en títulos y números enormes, mezclando colores (amarillo, celeste, blanco, tinta); Barlow para el texto corrido.
- **Íconos:** dibujo técnico en color (trazo fino, cotas y marcas de medida, relleno parcial): camión volcador, batea, balanza de pesaje, pala cargadora, planta/cinta, nube con lluvia, llave, reloj, gráfico. Con `react-native-svg` (instalar con `npx @expo/agent-cli install react-native-svg`).
- **Capas del día:** se mantienen (son la firma), ahora sobre una chapa blanca/papel con rotulación de plano.
- Criterios sin cambio: contraste >= 4,5:1 (texto oscuro sobre chapa clara, claro sobre oscura), 390 px y 1280 px sin desbordes, animaciones <= 600 ms y apagables, `core/` y `app/src/lib` intactos, tipos y tests en verde.
- Orden de trabajo: 1) instalar react-native-svg y las fuentes `@expo-google-fonts/barlow-condensed` y `@expo-google-fonts/barlow`; 2) tokens y `Icono` técnico; 3) `Tarjeta` en variantes de color; 4) Hoy; 5) vista previa al dueño (capturas 390 y 1280) ANTES de repasar las otras 7.

## Segunda ronda de cambios (20/11/2026, tras ver "Plano de cantera")
Pedido: "una mezcla de todas las opciones", "ver otras alternativas de combinación de colores", "jugar con los tamaños y la disposición", "la web no puede ser igual a la app del celular", "recordar animaciones, íconos, contenido didáctico"; personalidad elegida: **más divertido y didáctico**.

- **Paletas alternativas:** 4 combinaciones de chapas elegibles en la propia app (Cantera, Río, Atardecer, Señal), con un selector de muestras de color en el encabezado; la elección se recuerda (AsyncStorage). Contraste de texto oscuro sobre chapa >= 4,5:1 en las 4.
- **Web distinta del celular:** desde 900 px de ancho la navegación pasa a una barra lateral y Hoy se arma en dos columnas con números más grandes; en celular, la producción va primero y grande, en una sola columna.
- **Didáctico:** cada sección tiene un botón "?" que despliega un globo con la explicación en palabras de niño; los números cuentan hasta su valor al aparecer; los filtros rebotan al tocarlos. Todo respeta "reducir movimiento".
- Criterios sin cambio: `core/` y `app/src/lib` intactos, tipos y tests en verde, 390 px y 1280 px sin desbordes, animaciones <= 700 ms.
