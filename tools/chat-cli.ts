// Comando para el chat y las etiquetas. Uso: npm run chat <cargar|informe|etiquetar|etiquetas>
// Lee DATABASE_URL de .env (que git ignora) y NUNCA la imprime.
import postgres from "postgres";
import { parsearEtiquetar } from "./chat-args";
import { cargarChatCrudo } from "./chat-crudo";
import type { Db } from "./db";
import { etiquetar, listarEtiquetas } from "./etiquetas";
import { formatearInforme, informarChat } from "./informe-chat";
import { parsearLineas } from "./importar-chat";
import { formatear, proponer, type Propuesta } from "./partes";
import { cargarPartes, formatearCarga } from "./partes-carga";
import { consultasHtml } from "./consultas";
import { readFileSync, writeFileSync } from "node:fs";

const USO = `Uso: npm run chat <paso>
  cargar [ruta]                              carga el chat sin IA (por defecto datos-reales/chat-whatsapp.txt)
  simular [ruta]                             muestra que cargaria, sin escribir nada en la base
  partes <ruta> [planta...]                  reconoce los partes diarios y muestra las filas que propone, sin tocar la base
                                             (con la planta, cuenta tambien cuales ya estan en la base)
  partes-cargar <ruta> <planta> [planta...]  carga esos partes sin duplicar; con varias plantas reparte la produccion y los
                                             despachos en partes iguales (ej.: "Dibacco PA07" "Dibacco PA04")
  consultas <ruta> <salida.html>             arma la pagina de consultas por autor (lo que no se entiende), sin tocar la base
  informe                                    cuenta lo que hay en el chat
  etiquetar equipo|persona "<destino>" "<texto>" ["<grupo>"]
  etiquetas                                  lista las etiquetas`;

async function main(args: string[]) {
  const [paso, ...resto] = args;
  if (!paso || !["cargar", "simular", "partes", "partes-cargar", "consultas", "informe", "etiquetar", "etiquetas"].includes(paso)) { console.log(USO); process.exit(paso ? 1 : 0); }
  let propuesta: Propuesta | undefined;
  if (paso === "consultas") {
    if (!resto[0] || !resto[1]) throw new Error("Uso: consultas <ruta del chat> <salida.html>");
    const p = proponer(parsearLineas(readFileSync(resto[0], "utf8")));
    writeFileSync(resto[1], consultasHtml(p.consultas, "Consultas del chat por autor"));
    console.log(`Consultas: ${p.consultas.length}, en ${resto[1]}. La base no cambió.`);
    return;
  }
  if (paso === "partes" || paso === "partes-cargar") {
    if (!resto[0]) throw new Error("Falta la ruta del chat.");
    if (paso === "partes-cargar" && !resto[1]) throw new Error("Falta la planta: \"Lavado de arena\" o las dos Dibacco: \"Dibacco PA07\" \"Dibacco PA04\".");
    propuesta = proponer(parsearLineas(readFileSync(resto[0], "utf8")));
    console.log(formatear(propuesta));
    if (!resto[1]) { console.log("Prueba sin guardar: la base no cambió."); return; }
  }
  if (!process.env.DATABASE_URL?.trim()) { console.error("Falta DATABASE_URL en .env"); process.exit(1); }
  const sql = postgres(process.env.DATABASE_URL, { max: 1 });
  const db: Db = {
    query: async (t, p) => ({ rows: (await sql.unsafe(t, (p ?? []) as never[])) as never[] }),
    // Todo o nada: si una fila falla, no queda nada a medias.
    transaccion: (fn) => sql.begin((tx) => fn({ query: async (t, p) => ({ rows: (await tx.unsafe(t, (p ?? []) as never[])) as never[] }) })) as never,
  };
  try {
    if (paso === "partes" || paso === "partes-cargar") {
      const simular = paso === "partes";
      console.log("");
      console.log(formatearCarga(await cargarPartes(db, propuesta!, resto.slice(1), { simular }), simular));
      if (simular) console.log("Prueba sin guardar: la base no cambió.");
    } else if (paso === "cargar" || paso === "simular") {
      const r = await cargarChatCrudo(resto[0] ?? "datos-reales/chat-whatsapp.txt", db, { simular: paso === "simular" });
      if (paso === "simular") console.log("Prueba sin guardar: la base no cambió.");
      console.log(`Mensajes leídos: ${r.mensajes}. Nuevos: ${r.nuevos}. Personas distintas: ${r.personas.length}. Personas nuevas: ${r.personasNuevas.length}${r.personasNuevas.length ? ` (${r.personasNuevas.join(", ")})` : ""}.`);
    } else if (paso === "informe") {
      console.log(formatearInforme(await informarChat(db)));
    } else if (paso === "etiquetas") {
      for (const e of await listarEtiquetas(db)) console.log(`${e.tipo} ${e.destino}: ${e.texto}${e.grupo ? ` [${e.grupo}]` : ""}`);
    } else {
      const e = parsearEtiquetar(resto);
      await etiquetar(db, e.tipo === "equipo" ? { equipo: e.destino } : { persona: e.destino }, e.texto, e.grupo);
      console.log("Etiqueta guardada.");
    }
  } finally { await sql.end(); }
}

main(process.argv.slice(2)).catch((e: unknown) => {
  console.error((e instanceof Error ? e.message : "Error inesperado.").replace(/postgres(ql)?:\/\/\S+/g, "<url>"));
  process.exit(1);
});
