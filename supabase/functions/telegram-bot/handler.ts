import type { Db } from "../../../tools/db.ts";
import type { Resultado } from "../../../core/interprete.ts";
import { SALIR, SI_CORREGIR, abrirJornada, desdeTextoLibre, diaSiguiente, pasoJornada, type EstadoJornada, type SalidaJornada } from "./jornada-pasos.ts";
import { abrirFlota, pasoFlota, type EstadoFlota } from "./flota-pasos.ts";
import { asignarAdmin, esAdmin } from "./admin.ts";
import { abrirEditar, pasoEditar, type EstadoEditar } from "./editar.ts";
import { textoDeFecha } from "./requerimiento.ts";
import { guardarViajes } from "./guardar.ts";
import { deshacerCarga, ultimaCarga } from "./deshacer.ts";
import { inicialViajes, pasoViajes, preguntaViajes, totalViajes, type SesionViajes } from "../../../core/viajes.ts";
import { parsearPlanilla, MAX_BYTES } from "../../../core/importar.ts";
import { aplicarPlan, armarPlan, textoVistaPrevia, type Plan } from "./importar.ts";
import { libreta, type Libreta } from "./sesiones.ts";
import { MODOS, PERMISOS, buscarComando, portero, type NombreComando } from "./portero.ts";
import { canjearInvitacion, enlaceInvitacion, invitarPersona, partirMensajes } from "./invitar.ts";

export type TelegramUser = { id: number; first_name: string; last_name?: string };
export type Documento = { file_id: string; file_name?: string; file_size?: number };
export type TelegramUpdate = {
  update_id: number;
  message?: { message_id: number; chat: { id: number }; from: TelegramUser; text?: string; caption?: string; document?: Documento; date: number };
  callback_query?: { id: string; from: TelegramUser; data?: string; message?: { message_id?: number; chat: { id: number } } };
};
export type Botones = string[][];
export type Deps = {
  db: Db;
  enviar: (chatId: number, texto: string, botones?: Botones) => Promise<void>;
  /** ID de Telegram del administrador: recibe los pedidos de habilitacion y es el unico que puede aprobarlos. */
  adminChatId?: number;
  /** Interprete de texto libre (en produccion usa Claude). Sin el, el texto libre queda para revisar. */
  interpretar?: (texto: string, fecha: string) => Promise<Resultado>;
  ahora?: () => Date;
  /** Pregunta a Telegram si alguien es administrador del grupo (solo se usa en grupos). Si falla o no esta, se niega. */
  esAdminDelGrupo?: (chatId: number, userId: number) => Promise<boolean>;
  /** ID del grupo de Telegram de la ripiera (TELEGRAM_GROUP_CHAT_ID): solo en ese grupo cuenta ser administrador del grupo. */
  grupoChatId?: number;
  /** Descarga un archivo que mando alguien (getFile + descarga con el token del bot). */
  descargarArchivo?: (fileId: string) => Promise<Uint8Array>;
  /** Usuario del bot en Telegram (sin @), para armar los enlaces de invitacion. */
  botUsername?: () => Promise<string | undefined>;
  /** Contesta el toque de un boton (answerCallbackQuery) para que no quede 'cargando'. */
  responderBoton?: (callbackId: string) => Promise<void>;
};

type Marco = { fecha: string };
type Sesion = EstadoJornada | Marco & (
  | { modo: "flota"; flota: EstadoFlota }
  | { modo: "viajes"; viajes: SesionViajes }
  | { modo: "editar"; editar: EstadoEditar }
  | { modo: "importar"; plan: Plan }
  | { modo: "deshacer"; cargaId: string; resumen: string }
);

export { describir } from "./jornada-pasos.ts";

export function secretoValido(recibido: string | null, esperado: string | undefined): boolean {
  return !!esperado && recibido === esperado;
}

/** Minusculas y sin tildes, para comparar nombres. */
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const nombreDe = (u: TelegramUser) => [u.first_name, u.last_name].filter(Boolean).join(" ");
const fechaHoy = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Mendoza" }).format(d);
const AVISO_GRUPO = "\n⚠ Estás en un grupo: lo que escribas lo ve todo el grupo. Para DNI o teléfonos usá el chat privado con el bot.";


/** /start: vincula a la persona con su cuenta de Telegram, pero NO la habilita. La habilita el administrador. */
async function vincular(u: TelegramUser, chatId: number, deps: Deps, existente?: { habilitada: boolean }): Promise<void> {
  const nombre = nombreDe(u);
  if (existente) {
    await deps.enviar(chatId, existente.habilitada
      ? `${nombre}, ya estás vinculado. Con /jornada cargás el parte del día.`
      : `${nombre}, tu cuenta todavía está pendiente de habilitación por el administrador.`);
    return;
  }
  const libres = await deps.db.query<{ id: string; nombre: string }>("select id, nombre from personas where telegram_id is null and activa");
  const hallada = libres.rows.find((p) => norm(p.nombre) === norm(nombre));
  if (hallada) {
    await deps.db.query("update personas set telegram_id = $1, habilitada = false where id = $2", [u.id, hallada.id]);
  } else {
    await deps.db.query(
      "insert into personas(nombre, rol, telegram_id, habilitada) values ($1, 'pendiente_vincular', $2, false) on conflict (telegram_id) do nothing",
      [nombre, u.id],
    );
  }
  if (deps.adminChatId === undefined) {
    await deps.enviar(chatId, "Anoté tu pedido, pero no hay administrador configurado para habilitarte. Avisale a quien administra el bot.");
    return;
  }
  await deps.enviar(chatId, `Listo, ${hallada?.nombre ?? nombre}. Ya pedí que te habiliten; apenas el administrador te habilite podés usar /jornada.`);
  await deps.enviar(deps.adminChatId, `Pedido de habilitación: ${nombre} (Telegram ${u.id})${hallada ? " — coincide con una persona de la lista" : " — NO está en la lista"}.`,
    [[`Habilitar ${nombre.slice(0, 20)} (${u.id})`, `Rechazar ${nombre.slice(0, 20)} (${u.id})`]]);
}

/** Botones Habilitar / Rechazar: solo los procesa el administrador. */
async function decidir(accion: string, telegramId: number, chatId: number, deps: Deps): Promise<void> {
  if (accion === "Habilitar") {
    const r = await deps.db.query<{ nombre: string }>("update personas set habilitada = true where telegram_id = $1 and activa returning nombre", [telegramId]);
    await deps.enviar(chatId, r.rows[0] ? `Habilitado: ${r.rows[0].nombre}. Avisale que ya puede usar /jornada.` : "No encontré a esa persona.");
    return;
  }
  await deps.db.query("delete from personas where telegram_id = $1 and rol = 'pendiente_vincular' and not habilitada", [telegramId]);
  await deps.db.query("update personas set telegram_id = null where telegram_id = $1 and not habilitada", [telegramId]);
  await deps.enviar(chatId, "Rechazado. No tiene acceso.");
}

/** Pregunta (solo cuando hace falta) si esta persona es administradora en este chat. */
const esAdminEn = (deps: Deps, personaId: string, chatId: number) => () =>
  esAdmin(deps.db, { personaId, chatId, adminChatId: deps.adminChatId, grupoChatId: deps.grupoChatId, esAdminDelGrupo: deps.esAdminDelGrupo });

/** Una sesion abierta recibe la respuesta de la persona. */
async function continuar(s: Sesion, texto: string, personaId: string, chatId: number, deps: Deps, ahora: Date, sesion: Libreta<Sesion>): Promise<void> {
  const { db, enviar } = deps;
  const r = norm(texto);
  // Se revisa en cada paso: alguien pudo dejar de ser administrador en el medio de la conversacion.
  const no = await portero(MODOS[s.modo], { chatId, esAdmin: esAdminEn(deps, personaId, chatId) });
  if (no) {
    await sesion.cerrar();
    await enviar(chatId, no);
    return;
  }
  switch (s.modo) {
    case "checklist":
    case "planta":
    case "completar":
    case "confirmar":
    case "corregir":
    case "corregir_linea":
      return aplicarJornada(await pasoJornada(db, s, texto, { personaId, hoy: fechaHoy(ahora) }), chatId, deps, sesion);
    case "editar": {
      const sal = await pasoEditar(db, s.editar, texto, { personaId, adminChatId: deps.adminChatId });
      if (sal.salir) await sesion.cerrar();
      else await sesion.guardar({ modo: "editar", editar: sal.estado, fecha: s.fecha });
      await enviar(chatId, sal.pregunta.texto, sal.pregunta.botones.length ? sal.pregunta.botones : undefined);
      return;
    }
    case "importar": {
      if (r === "corregir") { await sesion.cerrar(); await enviar(chatId, "Dale, no importé nada."); return; }
      if (r !== "si") { await enviar(chatId, "Tocá SÍ para importar o CORREGIR para descartar.", SI_CORREGIR); return; }
      // Se toma la sesion de un solo golpe: un doble toque en SI no aplica dos veces.
      if (!(await sesion.tomarParaAplicar())) return;
      let hecho: Awaited<ReturnType<typeof aplicarPlan>>;
      try { hecho = await aplicarPlan(db, s.plan, personaId, ahora); } catch {
        await enviar(chatId, "No pude importar (algo cambió en la base mientras tanto, por ejemplo un DNI repetido). No se guardó nada: volvé a mandar la planilla.");
        return;
      }
      const bot = await deps.botUsername?.();
      const lineas = [`Listo: importé la planilla (${s.plan.resumen.nuevos} nuevo(s), ${s.plan.resumen.actualizados} actualizado(s)).`];
      if (hecho.invitar.length && !bot) lineas.push(`Generé ${hecho.invitar.length} invitación(es) pero no sé el usuario del bot: configurá TELEGRAM_BOT_USERNAME, volvé a desplegar y usá /invitar <DNI o nombre> para cada persona.`);
      await enviar(chatId, lineas.join("\n"));
      if (hecho.invitar.length && bot) {
        const links = hecho.invitar.map((i) => `• ${i.nombre}: ${enlaceInvitacion({ nombre: i.nombre, telefono: i.telefono, codigo: i.codigo, bot }).url}`);
        const partes = partirMensajes(["Invitaciones (un toque en cada enlace abre WhatsApp con el mensaje listo; los que no tienen teléfono llevan el enlace de Telegram para mandarlo vos). Cada enlace sirve una sola vez y vence en 7 días:", ...links]);
        for (const parte of partes) await enviar(chatId, parte);
      }
      await enviar(chatId, "Borrá la planilla y estos mensajes de este chat cuando termines: tienen datos personales.");
      return;
    }
    case "viajes": {
      const { estado, pregunta } = pasoViajes(s.viajes, texto);
      if (estado.paso === "fin") {
        if (!estado.camion || estado.viajes.length === 0) { await sesion.cerrar(); await enviar(chatId, "No cargaste ningún viaje, así que no guardé nada."); return; }
        // Primero se guarda: si falla, la sesion sigue abierta y el SÍ se puede repetir.
        const g = await guardarViajes(db, { fecha: s.fecha, camion: estado.camion, viajes: estado.viajes, personaId });
        await sesion.cerrar();
        await enviar(chatId, `Guardado: ${totalViajes(estado)} viajes de ${estado.camion} el ${s.fecha}.${g.reemplazados ? ` (${g.reemplazados} viaje(s) con el mismo origen y destino ya estaban cargados hoy: quedó la cantidad nueva.)` : ""}`);
        return;
      }
      await sesion.guardar({ modo: "viajes", viajes: estado, fecha: s.fecha });
      if (pregunta) await enviar(chatId, (estado === s.viajes ? "No entendí esa respuesta. " : "") + pregunta.texto, pregunta.botones.length ? pregunta.botones : undefined);
      return;
    }
    case "deshacer": {
      if (r === "no") { await sesion.cerrar(); await enviar(chatId, "Dale, no borré nada."); return; }
      if (r !== "si") { await enviar(chatId, "Tocá SÍ para borrarlo o NO para dejarlo.", [["SÍ", "NO"]]); return; }
      if (!(await sesion.tomarParaAplicar())) return;
      const d = await deshacerCarga(db, s.cargaId, personaId);
      await enviar(chatId, d.ok ? `Borrado: ${d.resumen}.\nSi querés borrar otra carga de hoy, tocá /deshacer de nuevo.` : d.texto);
      return;
    }
    case "flota": {
      const sal = await pasoFlota(db, s.flota, texto, { personaId, fecha: fechaHoy(ahora) });
      await sesion.guardar({ modo: "flota", flota: sal.estado, fecha: s.fecha });
      await enviar(chatId, sal.pregunta.texto, sal.pregunta.botones);
      return;
    }
  }
}

/** Lleva a la libreta y al chat lo que decidio el parte del dia. */
async function aplicarJornada(sal: SalidaJornada, chatId: number, deps: Deps, sesion: Libreta<Sesion>): Promise<void> {
  if (sal.cerrar) await sesion.cerrar();
  else if (sal.guardar) await sesion.guardar(sal.guardar);
  for (const m of sal.mensajes) await deps.enviar(chatId, m.texto, m.botones);
}

const MAX_BOTON = 64; // Telegram rechaza callback_data de mas de 64 bytes y el mensaje entero no llega.

/** Los botones largos salen del teclado y se ofrecen en el texto para escribirlos (texto y boton se tratan igual). */
export function tecladoSeguro(texto: string, botones?: Botones): { texto: string; botones?: Botones } {
  if (!botones) return { texto };
  const bytes = (t: string) => new TextEncoder().encode(t).length;
  const largos: string[] = [];
  const filas = botones.map((f) => f.filter((b) => (bytes(b) <= MAX_BOTON ? true : (largos.push(b), false)))).filter((f) => f.length > 0);
  const extra = largos.length ? `\n\nSi no ves la opción, escribila:\n${largos.map((l) => `• ${l}`).join("\n")}` : "";
  return { texto: texto + extra, botones: filas.length ? filas : undefined };
}

export async function handleUpdate(update: TelegramUpdate, deps0: Deps): Promise<void> {
  const deps: Deps = { ...deps0, enviar: (chat, texto, botones) => { const s = tecladoSeguro(texto, botones); return deps0.enviar(chat, s.texto, s.botones); } };
  const cb = update.callback_query;
  const msg = update.message;
  const from = cb?.from ?? msg?.from;
  const chatId = cb?.message?.chat.id ?? msg?.chat.id;
  // Una planilla .xlsx mandada sin leyenda en el chat privado se toma como /importar.
  const planillaSola = !cb && !msg?.text && !msg?.caption && msg?.document && msg.chat.id > 0 && /[.]xlsx$/i.test(msg.document.file_name ?? "") ? "/importar" : undefined;
  const crudo = (cb ? cb.data : (msg?.text ?? msg?.caption ?? planillaSola))?.trim();
  if (!from || chatId === undefined || !crudo) return;
  // En un grupo los comandos llegan como /jornada@NombreDelBot.
  const texto = crudo.replace(/^(\/\w+)@\w+/, "$1");
  const ahora = (deps.ahora ?? (() => new Date()))();
  if (cb) void Promise.resolve(deps.responderBoton?.(cb.id)).catch(() => {});

  // Enlace de invitacion: /start inv_<codigo>. La persona todavia no esta vinculada, asi que se resuelve antes de buscarla.
  const inv = !cb ? /^\/start\s+inv_([A-Za-z0-9]{10,64})$/.exec(texto) : null;
  if (inv) {
    const c = await canjearInvitacion(deps.db, inv[1], { id: from.id, nombre: nombreDe(from) }, ahora);
    await deps.enviar(chatId, c.mensaje);
    if (c.ok && deps.adminChatId !== undefined && deps.adminChatId !== chatId) await deps.enviar(deps.adminChatId, `${c.personaNombre} aceptó la invitación y ya está habilitado/a.`);
    return;
  }

  if (cb && deps.adminChatId !== undefined && from.id === deps.adminChatId) {
    const h = /^(Habilitar|Rechazar) .+ \((\d+)\)$/.exec(texto);
    if (h) return decidir(h[1], Number(h[2]), chatId, deps);
  }

  const persona = await deps.db.query<{ id: string; habilitada: boolean }>("select id, habilitada from personas where telegram_id = $1", [from.id]);
  if (texto === "/start") return vincular(from, chatId, deps, persona.rows[0]);
  if (!persona.rows[0]) {
    await deps.enviar(chatId, "Para usar el bot primero tocá /start y te vinculo con tu nombre.");
    return;
  }
  if (!persona.rows[0].habilitada && from.id !== deps.adminChatId) {
    await deps.enviar(chatId, "Tu cuenta todavía no está habilitada por el administrador. Esperá a que te habiliten.");
    return;
  }
  const personaId = persona.rows[0].id;
  const sesion = libreta<Sesion>(deps.db, personaId, ahora);

  // Lo que se escribe dentro de /editar o /asignar puede ser un DNI o un telefono: no se guarda tal cual (la app lee mensajes_originales).
  const reservado = !!msg?.document || /^\/(asignar|quitar|importar|invitar)\b/i.test(texto) || /^[\d.\s+()-]{6,}$/.test(texto) || (await sesion.leer())?.modo === "editar";
  const textoGuardado = reservado ? "[reservado: datos de /editar]" : cb ? `[boton] ${texto}` : texto;

  // Doble toque: el mismo boton del mismo mensaje se procesa una sola vez (una sentencia atomica sobre la sesion abierta).
  const msgBoton = cb?.message?.message_id;
  if (cb && msgBoton !== undefined && !(await sesion.tomarBoton(`${chatId}:${msgBoton}:${texto}`))) return;

  // update_id unico: si Telegram reenvia el mismo update no se guarda ni se responde de nuevo.
  const nuevo = await deps.db.query<{ id: string }>(
    "insert into mensajes_originales(telegram_update_id, persona_id, texto) values ($1,$2,$3) on conflict (telegram_update_id) do nothing returning id",
    [update.update_id, personaId, textoGuardado],
  );
  if (nuevo.rows.length === 0) return;
  const mensajeId = nuevo.rows[0].id;

  // Si algo falla se libera el update_id para que el reintento de Telegram se procese.
  const liberar = () => deps.db.query("delete from mensajes_originales where id = $1", [mensajeId]);
  try {
    if (await procesar(texto, personaId, chatId, mensajeId, deps, ahora, sesion, msg?.document)) await liberar();
  } catch (e) {
    await liberar();
    throw e;
  }
}

type Pedido = { nombre: NombreComando; args: string; personaId: string; chatId: number; deps: Deps; ahora: Date; fecha: string; sesion: Libreta<Sesion>; doc?: Documento };

/** Que hace cada comando. Quien lo puede usar lo decide el portero (portero.ts) antes de llegar aca. */
const COMANDOS: Record<NombreComando, (p: Pedido) => Promise<void>> = {
  async cancelar({ chatId, deps, sesion }) {
    await sesion.cerrar();
    await deps.enviar(chatId, "Cancelado. No guardé nada.");
  },
  async chatid({ chatId, deps }) {
    await deps.enviar(chatId, `El ID de este chat es ${chatId}. (Para configurar el grupo: TELEGRAM_GROUP_CHAT_ID.)`);
  },
  async editar({ chatId, deps, fecha, sesion }) {
    const ini = await abrirEditar(deps.db);
    await sesion.guardar({ modo: "editar", editar: ini.estado, fecha });
    await deps.enviar(chatId, ini.pregunta.texto + SALIR + (chatId < 0 ? AVISO_GRUPO : ""), ini.pregunta.botones);
  },
  asignar: (p) => cambiarAdmin(p, true),
  quitar: (p) => cambiarAdmin(p, false),
  async invitar({ args, personaId, chatId, deps, ahora }) {
    await deps.enviar(chatId, await invitarPersona(deps.db, args, personaId, await deps.botUsername?.(), ahora));
  },
  async importar({ chatId, deps, fecha, sesion, doc }) {
    if (!doc) { await deps.enviar(chatId, "Mandame la planilla (.xlsx) con /importar como texto del mensaje (como leyenda del archivo). La plantilla en blanco la tiene el administrador del proyecto."); return; }
    if ((doc.file_size ?? 0) > MAX_BYTES) { await deps.enviar(chatId, "El archivo es muy grande (máximo 1 MB)."); return; }
    if (!deps.descargarArchivo) { await deps.enviar(chatId, "No puedo descargar archivos en esta configuración."); return; }
    let plan: Plan;
    try {
      const bytes = await deps.descargarArchivo(doc.file_id);
      if (bytes.length > MAX_BYTES) { await deps.enviar(chatId, "El archivo es muy grande (máximo 1 MB)."); return; }
      plan = await armarPlan(deps.db, parsearPlanilla(bytes));
    } catch {
      await deps.enviar(chatId, "No pude leer la planilla. Probá de nuevo o revisá que sea el .xlsx de la plantilla.");
      return;
    }
    const hay = plan.personas.length + plan.equipos.length + plan.servicios.length;
    if (hay === 0) {
      await deps.enviar(chatId, plan.errores.length ? ["No pude importar nada, hay errores:", ...plan.errores.slice(0, 10).map((e) => `• ${e.hoja ? `${e.hoja}, fila ${e.fila}: ` : ""}${e.motivo}`)].join("\n") : "La planilla no tiene filas para importar (las de EJEMPLO se ignoran).");
      return;
    }
    await sesion.guardar({ modo: "importar", plan, fecha });
    await deps.enviar(chatId, textoVistaPrevia(plan) + SALIR, SI_CORREGIR);
  },
  async requerimiento({ chatId, deps, fecha }) {
    await deps.enviar(chatId, [await textoDeFecha(deps.db, fecha, fecha), await textoDeFecha(deps.db, diaSiguiente(fecha), fecha)].join("\n\n"));
  },
  async flota({ chatId, deps, fecha, sesion }) {
    const ini = await abrirFlota(deps.db, fecha);
    await sesion.guardar({ modo: "flota", flota: ini.estado, fecha });
    await deps.enviar(chatId, ini.pregunta.texto + SALIR, ini.pregunta.botones);
  },
  async viajes({ chatId, deps, fecha, sesion }) {
    const camiones = (await deps.db.query<{ interno: string }>("select interno from equipos where activo and tipo = 'CAMIÓN VOLCADOR' order by interno")).rows.map((x) => x.interno);
    const s = inicialViajes(camiones);
    await sesion.guardar({ modo: "viajes", viajes: s, fecha });
    const p = preguntaViajes(s)!;
    await deps.enviar(chatId, p.texto + SALIR, p.botones);
  },
  async deshacer({ personaId, chatId, deps, fecha, sesion }) {
    const c = await ultimaCarga(deps.db, personaId, fecha);
    if (!c) { await sesion.cerrar(); await deps.enviar(chatId, "No tenés cargas de hoy para deshacer."); return; }
    await sesion.guardar({ modo: "deshacer", cargaId: c.id, resumen: c.resumen, fecha });
    await deps.enviar(chatId, `Lo último que guardaste: ${c.resumen}.\n¿Lo borro?` + SALIR, [["SÍ", "NO"]]);
  },
  async jornada({ personaId, chatId, deps, fecha, sesion }) {
    const nombre = (await deps.db.query<{ nombre: string }>("select nombre from personas where id = $1", [personaId])).rows[0]?.nombre;
    await aplicarJornada(abrirJornada(nombre, fecha), chatId, deps, sesion);
  },
};

/** /asignar o /quitar administrador <DNI o nombre>. */
async function cambiarAdmin({ nombre, args, personaId, chatId, deps }: Pedido, hacerAdmin: boolean): Promise<void> {
  const m = /^administrador(?:a)?\s*(.*)$/i.exec(args);
  if (!m) { await deps.enviar(chatId, `Usá: /${nombre} administrador <DNI o nombre>`); return; }
  await deps.enviar(chatId, await asignarAdmin(deps.db, personaId, m[1], hacerAdmin));
}

/** Devuelve true si hay que liberar el update_id (no se pudo procesar y conviene reintentar). */
async function procesar(texto: string, personaId: string, chatId: number, mensajeId: string, deps: Deps, ahora: Date, sesion: Libreta<Sesion>, doc?: Documento): Promise<boolean> {
  const fecha = fechaHoy(ahora);
  const cmd = buscarComando(texto);
  if (cmd) {
    const no = await portero(PERMISOS[cmd.nombre], { chatId, esAdmin: esAdminEn(deps, personaId, chatId) });
    if (no) { await deps.enviar(chatId, no); return false; }
    await COMANDOS[cmd.nombre]({ nombre: cmd.nombre, args: cmd.args, personaId, chatId, deps, ahora, fecha, sesion, doc });
    return false;
  }
  const abierta = await sesion.leer();
  if (abierta) {
    await continuar(abierta, texto, personaId, chatId, deps, ahora, sesion);
    return false;
  }

  // Texto libre: se interpreta y se confirma antes de guardar nada.
  const r = deps.interpretar ? await deps.interpretar(texto, fecha) : { eventos: [], faltan: [], confianza: 0 };
  if (r.fallo) {
    await deps.enviar(chatId, "No pude procesar el mensaje ahora (el intérprete no respondió). Probá de nuevo en un rato o usá /jornada.");
    return true;
  }
  await deps.db.query("update mensajes_originales set interpretado = $2::text::jsonb, confianza = $3, estado = $4 where id = $1",
    [mensajeId, JSON.stringify(r), r.confianza, r.eventos.length ? "pendiente" : "a_revisar"]);
  if (r.eventos.length === 0) {
    await deps.enviar(chatId, "No pude entenderlo. Lo dejé para revisar. Si querés, usá /jornada para cargarlo con botones.");
    return false;
  }
  // El requerimiento sin fecha propia es para el dia siguiente al de HOY (no a la fecha global que el interprete pudo sacar de "manana").
  const eventos = r.eventos.map((e) => (e.tipo === "requerimiento" && !e.fecha ? { ...e, fecha: diaSiguiente(fecha) } : e));
  // Los informes de plantas de hormigon no son de una planta de la ripiera: no se pregunta cual (lo decide jornada-pasos).
  await aplicarJornada(desdeTextoLibre(eventos, r.faltan, r.fecha ?? fecha, texto.slice(0, 500)), chatId, deps, sesion);
  return false;
}
