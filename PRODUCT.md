# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users
El dueño de la ripiera y los jefes de turno. Miran la app varias veces por día, a veces al sol o desde un camión (celular) y a veces en una oficina (compu). Quieren saber de un vistazo cómo viene el día. Las personas que cargan los datos no usan la app: hablan con un bot de Telegram.

## Product Purpose
Mostrar, sin cargar nada a mano, lo que pasó en las plantas de la ripiera (Tecmaq, Dibaco, Lavado de arena): horas trabajadas y paradas, producción contra lo previsto, estado de los equipos y la flota, pesadas de camiones, pedidos de las plantas de hormigón para hoy y mañana, y un resumen del chat del grupo. Éxito = el dueño entiende el día en segundos y sabe qué atender.

## Positioning
Todo el dato sale del chat de Telegram que la gente ya usa (un bot lo interpreta). La app solo muestra: es de lectura, no hay formularios.

## Operating Context
Mendoza, Argentina. Español rioplatense. Turnos de día; paradas por clima, rotura u otros motivos; materiales como ripio, arena y granza medidos en bateas, m3 o toneladas. Equipos con internos tipo TR-01, BA-05, GE-03.

## Capabilities and Constraints
- Ocho pantallas ya funcionales: Hoy, Histórico, Equipos, Flota, Pesadas, Hormigón (requerimiento), Chat, A revisar.
- App Expo (SDK 58, Expo Router) con salida web; la lógica vive en `core/` y `app/src/lib` y no se toca en un rediseño.
- Los nombres de personas, teléfonos y DNI no se muestran. El chat solo se ve como conteos.
- Hoy corre con datos de ejemplo en modo demo; los datos reales todavía son pocos.

## Brand Commitments
Pedido explícito del dueño (20/11/2026): tema **oscuro y profesional**, con números grandes y legibles. Le pareció que el diseño anterior era "todo igual y aburrido". La regla anterior de "letra oscura sobre fondo claro" queda reemplazada por esta.

## Evidence on Hand
Capturas del diseño anterior en `video-ripiera/out/app-real.mp4`. No hay logo ni identidad de marca definidos.

## Product Principles
- El número del día primero: lo importante se lee sin leer.
- Si algo requiere atención (rotura, parada larga, mensaje a revisar) se ve antes que lo normal.
- Funciona igual de bien con una mano en el celular y en una pantalla de oficina.
- Datos de ejemplo siempre marcados como tales.

## Accessibility & Inclusion
Se usa al aire libre: contraste alto y tamaños grandes. Respetar el tamaño de letra del sistema.
