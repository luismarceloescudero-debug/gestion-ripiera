# Puesta en marcha: Supabase y Telegram

Estado: el código está probado con datos de ejemplo. Falta conectarlo a un Supabase real y a Telegram. Los pasos con 👤 los hacés vos (cuentas y claves); los que dicen ⚙️ se corren con un solo comando y no muestran ninguna clave.

**Regla de oro:** las claves van **solo** en el archivo `.env` (git lo ignora). Nunca en el chat, en el repo ni en una captura.

## A. Supabase (la base de datos)

1. 👤 Entrá a supabase.com, creá la cuenta y un proyecto nuevo (nombre `ripiera`, región cercana, y **guardá la contraseña de la base**).
2. 👤 Apagá el registro abierto: *Authentication → Sign In / Providers → Email* → desactivá **Allow new users to sign up**. Si queda prendido, cualquiera que consiga la clave pública puede registrarse y leer todo.
3. 👤 Copiá `.env.example` a `.env` y completá:
   - `SUPABASE_PROJECT_REF`: *Project Settings → General → Reference ID*.
   - `DATABASE_URL`: botón *Connect* → *Session pooler* → URI (reemplazá `[YOUR-PASSWORD]` por la contraseña del paso 1).
   - `SUPABASE_ACCESS_TOKEN`: supabase.com/dashboard/account/tokens → *Generate new token*.
4. ⚙️ `npm run configurar base` — crea las tablas, los datos iniciales y las reglas de acceso. Se puede repetir: no vuelve a aplicar lo que ya está.
5. 👤 En *Authentication → Users* creá a mano los usuarios de la app (mail y clave). Sin usuario no se ve ningún dato.

## B. Telegram (el bot)

1. 👤 En Telegram hablale a **@BotFather**: `/newbot` → poné nombre y usuario → guardá el **token** en `.env` (`TELEGRAM_BOT_TOKEN`).
2. 👤 A @BotFather: `/setprivacy` → elegí tu bot → **Disable**. Sin esto, en un grupo el bot no recibe mensajes comunes como "190" y el checklist se traba.
3. 👤 Hablale a **@userinfobot**, te contesta tu ID numérico → guardalo en `.env` como `TELEGRAM_ADMIN_CHAT_ID`. Esa persona aprueba a los demás.
4. 👤 Creá un grupo de prueba de Telegram y agregá al bot.
5. 👤 Elegí quién interpreta los mensajes escritos (alcanza con uno):
   - **Claude** (por defecto): clave en console.anthropic.com → *API keys* → `.env` como `ANTHROPIC_API_KEY` (con `LLM_PROVIDER=claude`).
   - **DeepSeek**: clave en platform.deepseek.com → *API keys* → `.env` como `DEEPSEEK_API_KEY`, y poné `LLM_PROVIDER=deepseek`. Opcional: `LLM_MODEL` con el nombre del modelo (si queda vacío usa `deepseek-chat`). Tené en cuenta que los textos de los reportes viajan a los servidores del proveedor que elijas.
6. ⚙️ `npm run configurar secreto` — genera el secreto del webhook.
7. ⚙️ `npm run configurar revisar` — te dice qué valores faltan, sin mostrarlos.
8. ⚙️ `npm run configurar bot` — despliega el bot en Supabase y le carga sus claves.
9. ⚙️ `npm run configurar telegram` — comprueba el token, conecta Telegram con el bot y carga el **menú de comandos** (lo que aparece al escribir «/»). Cada uno ve lo que puede usar: todos ven `/jornada`, `/flota`, `/requerimiento`, `/cancelar`, `/chatid` y `/start`. Los administradores de un grupo suman `/editar`, `/asignar` y `/quitar`. En el chat privado del dueño aparecen también `/importar` y `/invitar`. Los textos están en `MENU` (`tools/telegram.ts`). Si sumás un comando y no le escribís su texto, no compila. Cambiaste un texto: volvé a correr este paso.

## C. Probar

1. En el grupo de prueba cada persona toca `/start`. El bot la vincula por nombre **pero no la habilita**: el administrador recibe un mensaje con los botones **Habilitar** y **Rechazar**.
2. Ya habilitada: `/jornada` (checklist con botones), un texto libre como "ripio 17 bateas quedaron 5", y `/cancelar`.
3. Datos de arranque: equipos y pesadas con `tools/importar-equipos.ts` y `importar-pesadas.ts` (los Excel van en `datos-reales/`, que git ignora). El chat de WhatsApp se carga **sin IA** con `npm run chat cargar [ruta]` (por defecto `datos-reales/chat-whatsapp.txt`; se puede repetir sin duplicar) y se mira con `npm run chat informe`. **Antes de cargar un chat nuevo**, `npm run chat simular [ruta]` muestra cuántos mensajes y personas nuevas entrarían, sin escribir nada en la base. Entiende las dos formas de fecha que exporta WhatsApp (`17/11/2026, 8:17 p. m.` y `17/11/26 20:17`), saltea los mensajes eliminados y vacíos, y reconoce a la misma persona aunque en otro teléfono figure con «HSV» o «Hormiserv» al final, con o sin tildes. Cada chat exportado va descomprimido en su propia carpeta dentro de `datos-reales/`. Para interpretarlo con IA después, `tools/importar-chat.ts` necesita la clave del proveedor.
   - Etiquetas de texto libre: `npm run chat etiquetar equipo "TR-18" "CONJUNTO HABITUAL 5 EJES 2+3" "TR18+BA15"` (el grupo es el cuarto argumento, opcional; npm no deja pasar `--grupo`), `npm run chat etiquetar persona "<nombre>" "CHOFER"` y `npm run chat etiquetas` para listarlas.
   - Partes diarios del chat de producción (stock, paladas, bateas, horario, gasoil, viajes, agua): `npm run chat partes <ruta>` muestra qué filas propone sin tocar la base; `npm run chat partes <ruta> <planta>` cuenta además cuáles ya están en la base; `npm run chat partes-cargar <ruta> <planta>` las escribe todo o nada y sin duplicar (repetirla da 0 filas nuevas). La planta es `"Lavado de arena"` o las dos Dibacco juntas: `"Dibacco PA07" "Dibacco PA04"` (con varias plantas, producción y despachos se reparten en partes iguales, salvo que el mensaje nombre PA07/DB900 o PA04/DB600; jornada, paradas y stock van a las dos; gasoil y agua, una vez en la primera). Lo dudoso sale como aviso y no se carga. La producción queda en paladas y las tn se calculan al sumar (`tn_de`: palada = 2 m3 × 1,55 tn/m3).
   - `npm run configurar base` vuelve a aplicar `politicas.sql` cada vez: así toda tabla nueva queda protegida.
4. App: copiá `app/.env.example` a `app/.env` con la URL y la clave *anon* de Supabase (*Project Settings → API*) y corré `cd app && npx expo start --web`. Sin esos valores muestra datos de ejemplo.
   - **Versión web publicada (GitHub Pages):** el flujo `.github/workflows/pages.yml` arma la app y la publica en `https://<usuario>.github.io/gestion-ripiera/` cada vez que cambia `app/` o `core/` en `main` (o a mano desde *Actions → Publicar app web → Run workflow*). Está **apagado** hasta que en el repo existan: *Settings → Pages → Source: GitHub Actions*, y en *Settings → Secrets and variables → Actions → Variables* `PAGES_ACTIVO=1`, `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`. La clave *anon* es pública por diseño: sin usuario y clave no se ve ningún dato (RLS), siempre que el registro abierto siga apagado (paso A.2). Sin las dos variables de Supabase se publica con datos de ejemplo.
   - **Vista previa por PR** (desde el 16/12): el mismo flujo arma cada PR abierto en `.../gestion-ripiera/pr-N/` con datos de ejemplo y deja el enlace en un comentario del PR; al cerrar el PR se borra. Guía paso a paso: `docs/vista-previa.md`. En la PC: `tools/vista-local.ps1` (puerto 3000).
   - Para armarla a mano en una subcarpeta: `EXPO_BASE_URL=/gestion-ripiera npx expo export --platform web` (lo lee `app/app.config.js`; sin la variable, nada cambia).
5. **/flota** (desde el 19/11): en el grupo de prueba escribí `/flota` → elegís el tipo → el equipo → combustible, aceite, service, km y horas, o rotura → "↩ Volver a flota" para cargar otro. Mismo checklist de siempre con `/jornada`. La app suma la pestaña **Flota** (solo lectura).
6. **/editar** (desde el 19/11, solo administradores): `/editar` → Servicios, Choferes y personal, Equipos o Etiquetas → elegís uno o **➕ Agregar** → cada cambio pide **SÍ / CORREGIR**. `/asignar administrador <DNI o nombre>` y `/quitar administrador <DNI o nombre>` designan o sacan administradores (el dueño y los administradores del grupo de Telegram ya lo son). Los DNI y teléfonos cargalos por el chat privado con el bot, no en el grupo. Cada cambio queda en la tabla `cambios_admin` (antes y después). **Administrador del grupo:** para que quien figure como administrador del grupo de Telegram pueda usar `/editar`, agregá el bot al grupo, escribí `/chatid` en el grupo, copiá ese número a `.env` como `TELEGRAM_GROUP_CHAT_ID` y corré `npm run configurar bot`. Sin eso, solo valen el dueño y los designados con `/asignar`.
7. **Requerimiento de plantas de hormigón** (desde el 19/11): sumá al grupo a las plantas de hormigón (cada una con `/start` y habilitada como siempre). Al final del día escriben, por ejemplo: "Mañana tiro 300 m3 de hormigón. Tengo 5 viajes de granza". El bot lo muestra y pide **SÍ / CORREGIR**; no pregunta "¿de qué planta?" (eso es de las plantas de la ripiera). **Antes**, cargá las recetas: `/editar` → Recetas de hormigón → ➕ Agregar → material y cuántos m3 de ese material lleva cada m3 de hormigón (por ejemplo Arena lavada, 0,5). Sin recetas el bot guarda los m3 pero avisa que no calculó viajes. `/requerimiento` muestra el de hoy contra lo producido y el de mañana. La app suma las pestañas **Hormigón** (requerimiento vs. producción) y **Chat** (resumen del chat de WhatsApp, solo conteos). Para probar la app sin Supabase: `cd app`, `EXPO_PUBLIC_DEMO=1 node node_modules/expo/bin/cli export --platform web --output-dir <carpeta>` y servir esa carpeta (se probó el 19/11: las pantallas nuevas se ven con datos de ejemplo).
8. **/importar e invitaciones** (desde el 19/11, solo administradores y solo por el chat privado con el bot): completá la planilla (`docs/plantillas/plantilla-importacion.xlsx`, o la que armó el proyecto con la base actual) → mandásela al bot con el texto `/importar` como leyenda del archivo → el bot muestra qué va a hacer (nuevos, actualizados, errores con número de fila) → **SÍ** aplica todo o nada. Las personas con `Invitar = SI` y sin Telegram reciben un código: el bot te da un enlace por persona (si cargaste su teléfono, abre WhatsApp con el mensaje listo; si no, el enlace de Telegram para mandárselo vos). Quien toca el enlace y "Iniciar" queda vinculado y habilitado sin que tengas que aprobar. Cada enlace sirve una vez y vence a los 7 días; `/invitar <DNI o nombre>` genera uno nuevo. **Borrá la planilla y los mensajes con enlaces del chat cuando termines** (tienen DNI y teléfonos). Opcional: `TELEGRAM_BOT_USERNAME` en `.env` (si falta, el bot lo averigua solo).
9. Dos semanas de uso en el grupo de prueba, mirando "A revisar", antes de pasar al grupo real.

## D. Check list de equipos: función `checklist` (T3, sin desplegar todavía)

Código en `supabase/functions/checklist/`. Es la única que escribe `checklist_*`; la página del chofer (`checklist/`) la llama con un código personal, sin login.
1. Aplicar las migraciones `0022_checklist.sql` y `0023_checklist_fotos.sql` (crea el depósito privado `checklist-fotos`). Solo con el OK del dueño.
2. Copiar `core/` y `tools/db.ts` junto a la función como se hace con el bot (`.deploy/`) y desplegar **sin verificar JWT**: `supabase functions deploy checklist --no-verify-jwt` (la página no tiene login).
3. Secretos (solo nombres): `SUPABASE_DB_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (los pone Supabase), `TELEGRAM_BOT_TOKEN` (ya existe) y `CHECKLIST_AVISOS_CHAT_ID` (el grupo de avisos; si falta usa `TELEGRAM_GROUP_CHAT_ID`).
4. Códigos personales: una fila en `checklist_enlaces` por persona (`codigo` de 10 o más caracteres, al azar). Solo entran personas `habilitada` y `activa`.
5. Contrato (POST JSON a `/functions/v1/checklist`, CORS abierto): `inicio {codigo}`, `guardar {codigo, hecho}`, `foto {codigo, hechoId, punto}`; código inválido: 401 `{errores:["enlace no válido"]}`.
6. Cambiar de Telegram a WhatsApp = reemplazar `avisador.ts` y la línea `avisar` de `index.ts`.

## Si algo falla

- `npm run configurar revisar` dice qué falta.
- **`status 'INACTIVE'` al desplegar** (o el bot no contesta nada): en el plan gratis Supabase **pausa** el proyecto después de 7 días sin uso. 👤 supabase.com/dashboard → tu proyecto → **Restore project** (gratis, no borra datos; tarda unos 3 minutos) y después `npm run configurar bot`. Pasó el 09/12/2026.
- El bot se despliega desde `.deploy/` (carpeta generada que copia `core/` adentro de la función; no se versiona).
- **Sin probar todavía en Deno** (no está instalado acá): si el despliegue o el primer mensaje fallan, lo más probable es un detalle de `index.ts` o de los imports. Pasame el mensaje de error (sin claves) y lo arreglo.
- Volver atrás: el código con `git revert`; la base con una migración nueva.
- Tests: `npx vitest run` (usa una base en memoria, no necesita Docker ni Supabase).
