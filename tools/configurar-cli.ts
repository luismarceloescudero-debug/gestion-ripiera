// Comando unico para dejar todo en marcha. Uso: npm run configurar <paso>
// Lee las claves de .env (que git ignora) y NUNCA las imprime.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import postgres from "postgres";
import { aplicarSql } from "./aplicar-sql";
import { prepararDespliegue } from "./preparar-despliegue";
import { configurarMenu, configurarWebhook, verificarBot } from "./telegram";

const RAIZ = join(import.meta.dirname, "..");
const PASOS: Record<string, string> = {
  revisar: "Comprueba que .env tiene los valores necesarios (sin mostrarlos)",
  secreto: "Genera el secreto del webhook y lo guarda en .env",
  base: "Aplica las migraciones, el seed y las politicas a tu base de Supabase",
  bot: "Despliega la funcion del bot y carga sus secretos en Supabase",
  telegram: "Verifica el token del bot, conecta el webhook y carga el menu de comandos",
};

const falta = (...claves: string[]) => claves.filter((c) => !process.env[c]?.trim());
const exigir = (...claves: string[]) => {
  const f = falta(...claves);
  if (f.length) { console.error(`Faltan estos valores en .env: ${f.join(", ")}`); process.exit(1); }
};
/** Segun LLM_PROVIDER: la clave que hace falta (Claude por defecto, o DeepSeek). */
const claveLlm = () => ((process.env.LLM_PROVIDER ?? "claude").trim().toLowerCase() === "deepseek" ? "DEEPSEEK_API_KEY" : "ANTHROPIC_API_KEY");
const urlBot = () => `https://${process.env.SUPABASE_PROJECT_REF}.supabase.co/functions/v1/telegram-bot`;

function correr(args: string[], extra: Record<string, string> = {}) {
  // Con shell:true los argumentos no se protegen solos: las rutas con espacios ("NO TOCAR") hay que entrecomillarlas.
  const entre = (a: string) => (/\s/.test(a) ? `"${a}"` : a);
  // La CLI exige --yes para cambiar un proyecto alojado cuando no puede preguntar. Solo se usa en los pasos que el dueño pidio correr.
  const r = spawnSync("npx", ["--yes", "supabase@latest", ...args, "--yes"].map(entre), { cwd: RAIZ, stdio: "inherit", shell: true, env: { ...process.env, ...extra } });
  if (r.status !== 0) { console.error("El comando de Supabase falló (arriba está el motivo)."); process.exit(r.status ?? 1); }
}

async function main(paso: string | undefined) {
  switch (paso) {
    case "revisar": {
      const todas = ["SUPABASE_PROJECT_REF", "SUPABASE_ACCESS_TOKEN", "DATABASE_URL", "TELEGRAM_BOT_TOKEN", "TELEGRAM_ADMIN_CHAT_ID", "TELEGRAM_WEBHOOK_SECRET", claveLlm()];
      for (const c of todas) console.log(`${falta(c).length ? "FALTA " : "listo "} ${c}`);
      return;
    }
    case "secreto": {
      if (!existsSync(join(RAIZ, ".env"))) { console.error("Primero copiá .env.example a .env."); process.exit(1); }
      if (!falta("TELEGRAM_WEBHOOK_SECRET").length) { console.log("El secreto ya existe en .env; no lo cambio."); return; }
      // Completa la linea vacia si existe (sin duplicar la clave); si no existe, la agrega al final.
      const ruta = join(RAIZ, ".env");
      const secreto = randomBytes(32).toString("hex");
      const actual = readFileSync(ruta, "utf8");
      const vacia = /^TELEGRAM_WEBHOOK_SECRET=[ \t]*(\r?)$/m;
      if (vacia.test(actual)) writeFileSync(ruta, actual.replace(vacia, `TELEGRAM_WEBHOOK_SECRET=${secreto}$1`));
      else appendFileSync(ruta, `\nTELEGRAM_WEBHOOK_SECRET=${secreto}\n`);
      console.log("Secreto generado y guardado en .env.");
      return;
    }
    case "base": {
      exigir("DATABASE_URL");
      const sql = postgres(process.env.DATABASE_URL!, { ssl: "require", max: 1, onnotice: () => undefined });
      const db = { query: async (q: string, p?: unknown[]) => ({ rows: (await sql.unsafe(q, p as never[])) as never[] }), exec: async (q: string) => sql.unsafe(q) };
      const mig = join(RAIZ, "supabase", "migrations");
      const archivos = [
        ...readdirSync(mig).filter((f) => f.endsWith(".sql")).sort().map((f) => ({ nombre: `migrations/${f}`, sql: readFileSync(join(mig, f), "utf8") })),
        { nombre: "seed.sql", sql: readFileSync(join(RAIZ, "supabase", "seed.sql"), "utf8") },
        { nombre: "politicas.sql", sql: readFileSync(join(RAIZ, "supabase", "politicas.sql"), "utf8"), siempre: true },
      ];
      try {
        const r = await aplicarSql(db, archivos);
        console.log(`Aplicados: ${r.aplicados.join(", ") || "ninguno"}\nYa estaban: ${r.omitidos.join(", ") || "ninguno"}`);
      } finally { await sql.end(); }
      return;
    }
    case "bot": {
      exigir("SUPABASE_PROJECT_REF", "SUPABASE_ACCESS_TOKEN", "TELEGRAM_BOT_TOKEN", "TELEGRAM_WEBHOOK_SECRET", "TELEGRAM_ADMIN_CHAT_ID", claveLlm());
      const destino = join(RAIZ, ".deploy");
      prepararDespliegue(RAIZ, destino);
      const secretos = join(destino, ".env.funcion");
      mkdirSync(destino, { recursive: true });
      writeFileSync(secretos, ["TELEGRAM_BOT_TOKEN", "TELEGRAM_WEBHOOK_SECRET", "TELEGRAM_ADMIN_CHAT_ID", "TELEGRAM_GROUP_CHAT_ID", "TELEGRAM_BOT_USERNAME", claveLlm(), "LLM_PROVIDER", "LLM_MODEL"].filter((c) => process.env[c]?.trim()).map((c) => `${c}=${process.env[c]}`).join("\n") + "\n");
      const ref = process.env.SUPABASE_PROJECT_REF!;
      correr(["secrets", "set", "--env-file", secretos, "--project-ref", ref]);
      correr(["functions", "deploy", "telegram-bot", "--project-ref", ref, "--use-api", "--no-verify-jwt", "--workdir", destino]);
      console.log(`Bot desplegado en ${urlBot()}`);
      return;
    }
    case "telegram": {
      exigir("TELEGRAM_BOT_TOKEN", "TELEGRAM_WEBHOOK_SECRET", "SUPABASE_PROJECT_REF", "TELEGRAM_ADMIN_CHAT_ID");
      const { usuario } = await verificarBot(process.env.TELEGRAM_BOT_TOKEN!);
      console.log(`Token válido: el bot es @${usuario}`);
      await configurarWebhook({ token: process.env.TELEGRAM_BOT_TOKEN!, url: urlBot(), secreto: process.env.TELEGRAM_WEBHOOK_SECRET! });
      console.log(`Webhook conectado a ${urlBot()}`);
      await configurarMenu({ token: process.env.TELEGRAM_BOT_TOKEN!, chatDueño: Number(process.env.TELEGRAM_ADMIN_CHAT_ID) });
      console.log("Menú de comandos cargado (al escribir / aparece la lista).");
      return;
    }
    default:
      console.log("Uso: npm run configurar <paso>\n" + Object.entries(PASOS).map(([k, v]) => `  ${k.padEnd(9)} ${v}`).join("\n"));
  }
}

main(process.argv[2]).catch((e: unknown) => { console.error(e instanceof Error ? e.message : "Error inesperado."); process.exit(1); });
