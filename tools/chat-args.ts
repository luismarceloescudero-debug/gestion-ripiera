export type EtiquetarArgs = { tipo: "equipo" | "persona"; destino: string; texto: string; grupo: string | undefined };

/** Argumentos de `npm run chat etiquetar equipo|persona "<destino>" "<texto>" ["<grupo>"]`. El grupo va como cuarto argumento: npm se come los `--opcion`. */
export function parsearEtiquetar(args: string[]): EtiquetarArgs {
  const [tipo, destino, texto, grupo, ...sobran] = args;
  if (tipo !== "equipo" && tipo !== "persona") throw new Error("El primer argumento tiene que ser equipo o persona.");
  if (!destino) throw new Error("Falta el equipo o la persona a etiquetar.");
  if (!texto) throw new Error("Falta el texto de la etiqueta.");
  if (args.some((a) => a.startsWith("--"))) throw new Error('El grupo va como cuarto argumento, sin "--grupo" (npm se come esas opciones).');
  if (sobran.length > 0) throw new Error("Sobran argumentos: son equipo|persona, destino, texto y grupo (opcional).");
  return { tipo, destino, texto, grupo };
}
