# WhatsApp sin la API oficial: evaluación (T0 del check list)

Fecha: 18/12/2026. Solo lectura: no se instaló nada, no se corrió código de esos repos y no se vinculó ningún número.

## En una frase

Se puede mandar y leer mensajes de grupos de WhatsApp sin la API oficial, **pero va contra los términos de WhatsApp y el número se puede bloquear en cualquier momento, sin aviso y sin vuelta atrás**. Para los avisos de fallas del check list conviene **Telegram ya**, que el bot ya usa y no tiene ese riesgo.

## El riesgo, sin vueltas

- **Va contra los términos de WhatsApp.** Estos repos se hacen pasar por «WhatsApp Web» o por un celular vinculado. WhatsApp no lo permite. Los propios repos lo dicen en su README (por ejemplo OpenWA: «hay siempre un riesgo distinto de cero de restricción o bloqueo»).
- **Si bloquean el número, lo perdés.** Es como que te saquen la línea: pierde los chats y los grupos de ese número. No hay a quién reclamarle.
- **Nadie sabe cuán probable es.** Los números de «cuántas semanas dura» que circulan vienen de blogs de empresas que venden la API oficial: no sirven como dato. Lo que sí es cierto: manda **pocos** mensajes (un aviso por falla, no cientos) y el riesgo baja; mandar a desconocidos o en ráfagas lo sube mucho.
- **Regla de oro:** si se usa, que sea con **un número aparte** (un chip barato), nunca el de la empresa ni el de ningún chofer ni el del dueño.

## Cuál es el «repo nuevo»

El dueño no dio el nombre. El más nuevo y más comentado que encontré es **OpenWA** (creado en febrero de 2026, hoy ~17.900 estrellas). Ojo: no puedo confirmar que sea el que él vio. Es una «puerta» (gateway) que se instala en un servidor y por dentro usa **whatsapp-web.js** o **Baileys**, o sea que **no es una tecnología nueva: es un envoltorio** sobre los mismos motores de siempre, con un panel y claves de acceso. Su README está patrocinado por Wati (una empresa de la API oficial) y recomienda la oficial: hay que leerlo con eso en mente, aunque sus avisos de riesgo son honestos.

## Tabla comparativa

Datos de GitHub al 18/12/2026 (por la API pública, solo lectura).

| Opción | Licencia | Estrellas | Último cambio | Qué hay que correr y dónde | ¿Manda a un grupo? | ¿Lee un grupo? | Costo | Riesgo de bloqueo |
|---|---|---|---|---|---|---|---|---|
| **OpenWA** ([repo](https://github.com/rmyndharis/OpenWA)) | MIT | ~17.900 | 18/12/2026 | Servidor con Docker prendido todo el día; un celular vinculado (su WhatsApp queda «conectado como dispositivo») | Sí | Sí (con whatsapp-web.js tiene historial en vivo) | Gratis + el servidor | Real. Con whatsapp-web.js «más bajo»; con Baileys «más alto» (según sus propios autores) |
| **WAHA** ([repo](https://github.com/devlikeapro/waha)) | Apache-2.0 | ~8.100 | 16/12/2026 | Docker en un servidor prendido todo el día + celular vinculado | Sí | Sí | Gratis (la versión «Plus» ahora es parte del núcleo) + servidor | Real (usa el protocolo no oficial) |
| **Evolution API** ([repo](https://github.com/evolution-foundation/evolution-api)) | «NOASSERTION» (licencia propia, a revisar antes de usar) | ~10.400 | 18/12/2026 | Servidor con base de datos, prendido siempre | Sí | Sí | Gratis + servidor | Real: va sobre Baileys |
| **Baileys** ([repo](https://github.com/WhiskeySockets/Baileys)) | No la detecta GitHub (los resúmenes dicen MIT; revisar) | ~12.000 | 17/12/2026 (v7.2.4) | Una librería de programación: hay que escribir y mantener código propio, prendido siempre | Sí | Sí | Gratis | El más alto de los motores (más fácil de detectar) |
| **whatsapp-web.js** ([repo](https://github.com/wwebjs/whatsapp-web.js)) | Apache-2.0 | ~23.100 | 13/12/2026 | Librería que maneja un navegador Chromium escondido (mucha memoria) | Sí | Sí | Gratis | Real, algo menor que Baileys según varias fuentes |
| **wacli** ([repo](https://github.com/openclaw/wacli)) | MIT | ~3.000 | 12/12/2026 | Programa de consola que se vincula como dispositivo y guarda todo en una base local; sirve para guardar/buscar historial y mandar mensajes | Sí | Sí (archiva) | Gratis | Real (usa whatsmeow) |
| **WhatsApp Cloud API oficial de Meta** ([precios](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing), [grupos](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups)) | Servicio de Meta | — | — | Nada propio prendido salvo recibir respuestas; necesita una cuenta de empresa verificada y un número que **no** esté en la app común de WhatsApp | **Sí, pero con límites**: grupos «solo por invitación», **máximo 8 personas**, hay que ser «Cuenta Oficial de Empresa», solo textos y archivos, y plantillas aprobadas | **No** como lector libre del grupo de choferes (ese grupo existente no se puede conectar) | Se cobra **por mensaje enviado** (tarifa por país y tipo; los grupos pagan por mensaje como los chats 1 a 1). No pude confirmar la tarifa exacta para Argentina | **Ninguno**: es lo permitido |
| **Telegram (bot oficial)** | — | — | — | Lo que ya corre (Supabase + bot) | **Sí**, sin límites que nos importen | **Sí**, el bot lee el grupo si es administrador o tiene la privacidad apagada | Gratis | **Ninguno**: es la API oficial para bots |

Notas:
- «Lee un grupo» con los repos no oficiales sirve para el grupo de choferes que **ya existe**, sin mudar a nadie. Es la única cosa que Telegram no resuelve hoy: obliga a que los choferes se muden.
- Los datos de pago de Meta cambiaron varias veces en 2026 (pasos en agosto y octubre). Antes de decidir por la oficial hay que mirar la tarifa vigente en su página.
- No encontré ninguna declaración oficial de WhatsApp sobre cuántos números bloquea de estos proyectos; lo que hay son comentarios de terceros, muchos con interés comercial.

## Las dos cosas que el dueño quiere

1. **Mandar avisos de fallas a un grupo.** Son pocos mensajes, siempre al mismo grupo, de un número propio. Es el uso de **menor riesgo** con herramientas no oficiales, pero sigue habiendo riesgo. Con la API oficial **sí se puede**, pero con límite de 8 personas y trámite de empresa verificada: demasiado para un aviso.
2. **Leer los mensajes del grupo de choferes.** Es lo más riesgoso: el número tiene que estar **adentro del grupo, conectado todo el día**, y es el uso que más parece automatización. Con la API oficial **no se puede**. Si el número es el de un chofer o del dueño, un bloqueo les saca su WhatsApp real.

## Ficha `decision-del-dueno` (para el mejor candidato: OpenWA con el motor whatsapp-web.js)

- **Para qué sirve:** mandar el aviso de falla del check list a un grupo de WhatsApp y, más adelante, quizás leer el grupo de choferes.
- **Costo máximo:** US$ 0 por el programa. El servidor prendido todo el día: la PC de siempre (gratis, pero depende de que esté prendida) o un servidor chico pago (unos US$ 5 por mes aprox.; decidir el tope con el dueño). El chip aparte: el costo de una línea prepaga.
- **Prueba de 1 día:** con un chip nuevo **que no sea de nadie**, vincular a OpenWA y mandar 3 avisos de prueba a un grupo de prueba de 2 o 3 personas. Nada de leer el grupo de choferes en la prueba. Mirar a la noche si el número sigue conectado.
- **Criterio de salida (se apaga todo si pasa algo de esto):** WhatsApp avisa de «actividad inusual» o pide verificar; el número se desconecta solo más de una vez en la semana; hay que tocar el servidor más de 1 vez por mes; o a los 30 días el grupo de Telegram ya alcanzaba.
- **Cómo deshacerlo:** en el celular, WhatsApp > Dispositivos vinculados > cerrar la sesión; parar y borrar el contenedor y su carpeta de datos; cambiar el «avisador» del check list de vuelta a Telegram (es una sola pieza); tirar el chip. No toca nada de los datos reales.
- **Antes de instalar:** esta evaluación no instala nada. Al instalar hay que seguir las reglas del dueño: copia fija de una versión (no «la última»), sin `curl | sh`, leer los archivos, buscar red/borrado/`eval`/hooks, anotar en `decisiones.md`, y no activar lo sospechoso. OpenWA es de una sola persona (proyecto chico, con patrocinador comercial): tiene más peso la comunidad de los motores que usa por dentro. Evolution API tiene licencia propia que hay que leer antes.

## Recomendación (una sola)

**Telegram ya para los avisos del check list.** Es lo que el bot ya hace, es gratis, está permitido por Telegram, y no arriesga ningún número. El «avisador» queda como una sola pieza para cambiar después.

Si el dueño igual quiere WhatsApp: usar **WAHA u OpenWA con el motor whatsapp-web.js, con un chip aparte (nunca el de la empresa ni el de un chofer), solo para mandar avisos**, y dejar para después (o no hacer) lo de leer el grupo de choferes. Eso es una decisión suya: costo, riesgo y que va contra los términos de WhatsApp.

## Fuentes

- [OpenWA](https://github.com/rmyndharis/OpenWA) (README y sección de riesgos)
- [WAHA](https://github.com/devlikeapro/waha), [Evolution API](https://github.com/evolution-foundation/evolution-api), [Baileys](https://github.com/WhiskeySockets/Baileys), [whatsapp-web.js](https://github.com/wwebjs/whatsapp-web.js), [wacli](https://github.com/openclaw/wacli)
- Meta: [precios](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing), [Groups API](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups)
- Comentarios de terceros (con interés comercial, tomarlos con cuidado): [Best open-source WhatsApp libraries 2026](https://whatsapp.checkleaked.cc/blog/best-open-source-whatsapp-libraries), [WhatsApp Ban for Automation](https://kraya-blog-platform.vercel.app/whatsapp-automation-ban-risk)
