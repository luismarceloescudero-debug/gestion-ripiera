# Trabajo 1: base de datos, chat de WhatsApp y etiquetas (diseno corto)

Parte de cuatro trabajos acordados con el dueno, en este orden: **1** base + chat + etiquetas, **2** `/flota` por eventos,
**3** requerimiento de las plantas de hormigon, **4** app Expo. Este documento es solo el 1.

## Para que
Ver con datos reales que puede mostrar la app antes de disenarla, y tener los datos ordenados para el resto.

## Objetivos
- Cargar la mayor cantidad de datos posible en la base privada: equipos (69), pesadas (45), personas, chat.
- Cargar el chat de WhatsApp **crudo, sin IA** (515 mensajes, 192 dias con mensajes, 8 autores, feb-nov 2026) y un informe de conteos.
- Etiquetas generales para equipos y personas: `CONJUNTO HABITUAL` (camion + batea, ejes "2+3"), cargo (CHOFER, OPERARIO LNC E1, D1...).

## No objetivos
- Interpretar el chat con IA (queda para despues de ver el informe; es el paso B de la decision del dueno).
- `/flota` y requerimientos (trabajos 2 y 3). La app Expo (trabajo 4).

## Anti-objetivos
- Subir al repo nombres, telefonos o el chat real. Todo lo real vive en `datos-reales/` (git lo ignora) y en la base.

## Enfoques considerados
- A chat crudo + conteos; B IA sobre cada mensaje; **C (elegido por el dueno): A primero, B despues** con lo que A muestre.
- Etiquetas: columnas fijas (`cargo`, `conjunto`) vs lista cerrada vs **texto libre. Elegido por el dueno: texto libre**, para ver como las identificamos y recien despues ordenarlas.

## Diseno
- Migracion `0005_etiquetas.sql`: una sola tabla `etiquetas(id, equipo_id null, persona_id null, texto not null, grupo text null, creada_en)` con check de un solo destino.
  `texto` es libre (ej. "CONJUNTO HABITUAL 5 EJES 2+3", "CHOFER", "OPERARIO LNC E1"); `grupo` es opcional y une piezas de un mismo conjunto (ej. "TR18+BA15"). Lectura para usuarios con sesion (politicas.sql); escritura solo bot/servicio.
- Importador del chat con modo `--sin-ia`: guarda en `mensajes_originales` con estado `importado` e `interpretado` nulo; idempotente (misma persona+fecha+texto no se repite). Crea las personas por autor.
- `informe-chat`: mensajes por mes/autor, dias con mensajes, menciones de combustible, paros, roturas, service, stock, bateas, hormigon e internos (sin versionar la salida).
- Equipos y pesadas: ya cargados con los importadores existentes (hecho el 19/11: 69 y 45).
- Tests con PGlite, de a un archivo (la maquina anda corta de memoria).

## Lo que queda al implementador
Nombres exactos de columnas del informe, formato de salida, y como mapear internos del chat ("TR18") a la tabla `equipos` (ojo: el excel usa `BA-05` con guion).
