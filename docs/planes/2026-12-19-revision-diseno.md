# Revision de diseno antes de la prueba real (19/12/2026)

Tarea programada `revision-diseno-app-antes-de-prueba-real`. App armada en modo demo (`EXPO_PUBLIC_DEMO=1`, commit `2510cdd`), 10 pantallas en celular (390x844) y compu (1366x768), con «reducir movimiento» activado, mas un recorrido del zoom (Produccion → PA04; Viajes y consumos → Combustible → CF-27). Sin errores de consola. **Nada visible se cambio: esto espera el visto bueno del dueño.**

## A. Lo que conviene arreglar antes de la prueba real (alto)

1. **Cifras que no coinciden dentro del zoom.** En Produccion, la bolita de PA04 dice «300 tn» y PA07 «250 tn + 90 m3», pero el texto de abajo dice «640 tn» para cada una. Al entrar a PA04: «arena lavada 300 tn» y «Que hizo: 640 tn». Para el que mira, son dos numeros distintos para lo mismo. Propuesta: la bolita de la planta muestra el total (640 tn) y adentro una bolita por material que sume ese total; si falta un material, «sin material informado: N tn».
2. **La barra de pestañas del celular corta secciones.** Son 10 secciones y entran 5; «INFRA» queda cortada y Pesadas, Hormigon, Chat, Revisar y Esquema no se ven sin deslizar (nada avisa que se puede). Propuesta: 4 fijas (Hoy, Equipos, Rendimiento, Historia) + «Mas» con el resto.
3. **En la compu, Hoy abre con un dibujo que ocupa toda la pantalla.** La produccion aparece recien al bajar. Ademas «1850 tn» se pisa con «ARENA LAVADA» y el camion. Propuesta: escena mas baja (~40 % de alto) y la cifra sin pisarse.
4. **Filtros de Equipos cortados en el celular** («TRACTORE», «EN TALLEI»): no se nota que se deslizan. Propuesta: que bajen de renglon, como en Infraestructura.
5. **Titulos partidos a mitad de palabra**: «REQUERIMIENT / O DE HORMIGON», «INFRAES- / TRUCTURA». Propuesta: titulo mas corto igual a la pestaña («Hormigon», «Infraestructura» en tamaño que entre).

## B. Zoom (mapa orbital): como llevarlo mas a detalle

6. **Check list con su resultado, no solo la hora.** Hoy la bolita dice «Check list 06:40»; deberia decir «1 falla» o «todo bien», y al tocarla abrir un nivel mas: cada punto revisado (Frenos: leve, nota, foto). Hoy no se puede entrar.
7. **Dos ⚠️ iguales** (check list y paradas). Ya lo pidio el dueño: check list con ✅/📋 y paradas con ⚠️.
8. **Combustible un nivel mas**: tocar ⛽ del equipo deberia mostrar cada carga (hora, litros, quien cargo, km/horometro) cuando haya datos de Flota; hoy solo dice el total.
9. **«Mantenimiento 1»** no se entiende. Mejor «1 aviso» o el nombre («Frenos»).
10. **Mantenimiento de la planta no aparece como 🔧**: PA04 tiene 1,33 h de mantenimiento en «hora por hora» y no tiene bolita. Sumarlo (la regla «sin dato no hay icono» se cumple: el dato existe).
11. **Iconos repetidos**: 🚜 se usa para zarandas, trituradora, pala y camiones. Propuesta: 🚛 camion, 🚜 maquina, ⚙️ zaranda/trituradora, 🏭 planta.
12. **Saltos entre equipo, planta y producto**: desde un equipo se puede ir a sus destinos, pero no a la planta a la que llevo material ni al material del patio; desde una planta no se llega a los camiones que la alimentaron (dice «Viajes que entraron a la zaranda (Ripiera): zaranda» sin cifra). Propuesta: en planta, bolita 🚛 «69 viajes» → camiones; en camion, destino → planta → material.
13. **⌂ Inicio**: aparece desde el 2.º nivel (bien). En el 1.º solo esta «‹», que hace lo mismo. Sin cambio.
14. **Amontonado**: con 4-5 bolitas se ve bien; con 8 las etiquetas de 96 px se tocan en 390 px de ancho. Propuesta: con mas de 6, etiqueta de 2 renglones cortos y radio un poco mayor (test con 8).
15. **Decimales con punto** en el zoom («64.54 tn/h»); en el resto de la app es coma («64,54»). Unificar con coma.

## C. Consistencia entre pantallas (medio)

16. **Nombres distintos para lo mismo**: pestaña «Historia» / titulo «Historico»; «Infra» / «Infraestructura»; «Hormigon» / «Requerimiento de hormigon»; «Revisar» / «A revisar». Usar el mismo nombre.
17. **El selector de tema (☀ A ◑) y los 4 colores se repiten arriba en cada pantalla** (menos en Hoy). Ocupan lugar y los botones son chicos (~28 px). Propuesta: llevarlos a un solo lugar (un engranaje en Hoy o al pie del menu).
18. **Fechas en dos formatos**: «Sabado, 19 De Diciembre» (con «De» en mayuscula) y «SABADO 19/12» en la misma pantalla; A revisar usa «2026-11-17 18:00». Unificar a «sab 19/12 18:00» y quitar la fecha repetida de Hoy.
19. **Clima tres veces en Hoy** («Ahora: soleado 23°», la tarjeta «Clima en la Ripiera» y el «23°» grande). Dejar uno.
20. **Textos repetidos en cada tarjeta de Rendimiento**: «0,75 H DESAYUNO Y ALMUERZO» y «Horometro estimado (sin lectura cargada: cuenta desde el primer parte)». Decirlo una vez arriba y en la tarjeta solo el numero.
21. **Infraestructura**: la etiqueta «REFERENCIA» abajo de cada campo hace la pantalla muy larga; mejor un punto de color al lado del valor y una sola explicacion arriba. Texto cortado en «Goma 3 lonas, cubierta 4+2 r…».

## D. Accesibilidad

22. **Tamaño de toque**: los «?» de Hoy miden 40x40 y «Volver a la referencia» 35 px de alto (minimo recomendado 44). Subir a 44.
23. **Esquema en el celular**: las letras de las cajas quedan en ~8 px, no se leen. Propuesta: abrir con zoom al cuadro tocado o lista en el celular.
24. **Contraste a medir**: texto gris («suave») sobre las tarjetas naranja y roja (p. ej. «Gasoil: 134 litros», «Check list · CF-27…»). Medir y oscurecer si da menos de 4,5:1. El boton «LISTO» desactivado del Esquema casi no se ve.
25. **«Reducir movimiento»**: con la opcion activada no hubo animaciones que molesten; ok.

## E. Datos de ejemplo (no es diseño, pero confunde en la prueba)

26. Hoy dice 1.850 tn el 19/12 y Historico dice 4.562 tn el mismo dia; CF-27 figura «fuera de servicio» y a la vez cargo 134 litros y tiene check list. Con datos reales esto no pasa, pero el que pruebe en demo se va a confundir. Propuesta: alinear la demo.

## Orden propuesto (con el OK del dueño)

1. PR 1 (cifras y zoom): 1, 6, 7, 9, 10, 11, 12, 15 — con tests en `app/src/lib/mapa.ts` primero.
2. PR 2 (navegacion y titulos): 2, 5, 16, 17, 18, 19.
3. PR 3 (pulido): 3, 4, 14, 20, 21, 22, 23, 24, 26.
Cada uno con capturas de celular y compu antes del merge.
