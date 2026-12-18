// Mapa orbital del detalle (pedido del dueño 17/12): cada nivel muestra el dato al centro y una corona de íconos con lo que sigue.
// Sin dato no hay ícono: nada inventado. Spec: docs/specs/tarjetas-con-detalle.md §4.
import { iconoChecklist, ultimoDe, type ChecklistDia } from "./checklist-vista";
import { formatearLitros, formatearViajes, numero } from "./formato";
import type { TramoDb } from "./rendimiento";
import type { VistaDia } from "./ripiera";
import { produccionDeMaterial, quienEstabaA, tramosPorEquipo, type ProduccionMaterial, type RegistroDia } from "./tarjetas";

export type Nodo =
  | { k: "produccion" } | { k: "planta"; q: string } | { k: "equipo"; q: string } | { k: "combustible"; q?: string }
  | { k: "viajes"; q?: string } | { k: "destino"; q: string } | { k: "hora"; t: string } | { k: "material"; q: string }
  | { k: "paradas"; q: string } | { k: "mantenimiento"; q: string };
export type Sat = { nodo: Nodo; icono: string; etiqueta: string; dato: string | null };
export type Ctx = { r: VistaDia; tramos: TramoDb[]; regs: RegistroDia[]; prod: ProduccionMaterial[]; checklist?: ChecklistDia };

export const MAX_SATELITES = 8;
export const ICONOS: Record<Nodo["k"], string> = { produccion: "⛏", planta: "🏭", equipo: "🚜", combustible: "⛽", viajes: "🚛", destino: "📍", hora: "🕒", material: "🪨", paradas: "⚠️", mantenimiento: "🔧" };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Mendoza" });

export function tituloDe(n: Nodo): string {
  switch (n.k) {
    case "produccion": return "Producción del día";
    case "combustible": return n.q ? `Combustible de ${n.q}` : "Cargas de combustible";
    case "viajes": return n.q ? `Viajes de ${n.q}` : "Viajes";
    case "destino": return `Hacia ${n.q}`;
    case "hora": return `A las ${hhmm(n.t)}`;
    case "paradas": return `Paradas y roturas de ${n.q}`;
    case "mantenimiento": return `Mantenimiento de ${n.q}`;
    default: return n.q;
  }
}

const equipo = (q: string, dato: string | null = null): Sat => ({ nodo: { k: "equipo", q }, icono: ICONOS.equipo, etiqueta: q, dato });
const planta = (q: string, dato: string | null = null): Sat => ({ nodo: { k: "planta", q }, icono: ICONOS.planta, etiqueta: q, dato });
const destino = (q: string, dato: string | null): Sat => ({ nodo: { k: "destino", q }, icono: ICONOS.destino, etiqueta: q, dato });
const EQUIPO_DE_PLANTA = /ZARANDA|TRITUR|TORNILLO|LAVAD/i;

export function satelites(n: Nodo, c: Ctx): Sat[] {
  const { r, tramos, regs, prod, checklist } = c;
  const out: Sat[] = [];
  switch (n.k) {
    case "produccion": {
      for (const g of tramosPorEquipo(tramos)) {
        const tipo = tramos.find((t) => t.equipo?.interno === g.quien)?.equipo?.tipo ?? "";
        if (g.esPlanta) {
          const hecho = prod.filter((p) => p.planta === g.quien);
          out.push(planta(g.quien, hecho.length ? hecho.map((p) => `${numero(p.cantidad)} ${p.unidad}`).join(" + ") : null));
        } else if (EQUIPO_DE_PLANTA.test(tipo) || EQUIPO_DE_PLANTA.test(g.quien)) out.push(equipo(g.quien));
      }
      break;
    }
    case "equipo": case "planta": {
      const q = n.q;
      const litros = r.gasoil_por_equipo.filter((g) => g.equipo === q).reduce((s, g) => s + g.litros, 0);
      const cargas = regs.filter((x) => x.interno === q && x.tipo === "combustible");
      if (litros > 0 || cargas.length > 0) out.push({ nodo: { k: "combustible", q }, icono: ICONOS.combustible, etiqueta: "Combustible", dato: litros > 0 ? formatearLitros(litros) : null });
      const viajes = r.viajes_ruta.filter((v) => v.interno === q).reduce((s, v) => s + v.viajes, 0);
      if (viajes > 0) out.push({ nodo: { k: "viajes", q }, icono: ICONOS.viajes, etiqueta: "Viajes", dato: formatearViajes(viajes) });
      const g = tramosPorEquipo(tramos, [q])[0];
      const paró = r.paradas_equipo.some((p) => p.equipo === q) || r.roturas_abiertas.some((x) => x.equipo === q) || !!g?.tramos.some((t) => t.estado !== "trabajando");
      if (paró) out.push({ nodo: { k: "paradas", q }, icono: ICONOS.paradas, etiqueta: "Paradas y roturas", dato: null });
      const mant = regs.filter((x) => x.interno === q && ["service", "aceite", "rotura"].includes(x.tipo));
      if (mant.length > 0) out.push({ nodo: { k: "mantenimiento", q }, icono: ICONOS.mantenimiento, etiqueta: "Mantenimiento", dato: String(mant.length) });
      // Sin check list no hay ícono (nada de «todo bien» sin dato); el ícono abre el mantenimiento, donde está el detalle.
      const chk = checklist ? ultimoDe(checklist, q) : undefined;
      const icono = iconoChecklist(chk);
      if (chk && icono) out.push({ nodo: { k: "mantenimiento", q }, icono, etiqueta: "Check list", dato: hhmm(chk.hora) });
      if (g?.tramos[0]) out.push({ nodo: { k: "hora", t: g.tramos[0].desde }, icono: ICONOS.hora, etiqueta: "Arranque", dato: g.tramos[0].horario.slice(0, 5) });
      if (n.k === "planta") for (const p of prod.filter((x) => x.planta === q)) out.push({ nodo: { k: "material", q: p.material }, icono: ICONOS.material, etiqueta: p.material, dato: `${numero(p.cantidad)} ${p.unidad}` });
      break;
    }
    case "combustible": {
      if (n.q) { out.push(equipo(n.q)); break; }
      const porEquipo = new Map<string, number>();
      for (const g of r.gasoil_por_equipo) if (g.equipo) porEquipo.set(g.equipo, (porEquipo.get(g.equipo) ?? 0) + g.litros);
      for (const x of regs) if (x.tipo === "combustible" && !porEquipo.has(x.interno)) porEquipo.set(x.interno, 0);
      for (const [q, l] of porEquipo) out.push(equipo(q, l > 0 ? formatearLitros(l) : null));
      break;
    }
    case "viajes": {
      if (n.q) {
        const destinos = new Map<string, number>();
        for (const v of r.viajes_ruta.filter((x) => x.interno === n.q)) destinos.set(v.destino, (destinos.get(v.destino) ?? 0) + v.viajes);
        for (const [d, v] of destinos) out.push(destino(d, formatearViajes(v)));
        break;
      }
      const camiones = new Map<string, number>();
      for (const v of r.viajes_ruta) camiones.set(v.interno, (camiones.get(v.interno) ?? 0) + v.viajes);
      for (const [q, v] of camiones) out.push(equipo(q, formatearViajes(v)));
      if (r.gasoil_por_equipo.length > 0) out.push({ nodo: { k: "combustible" }, icono: ICONOS.combustible, etiqueta: "Combustible", dato: formatearLitros(r.gasoil_litros ?? r.gasoil_por_equipo.reduce((s, g) => s + g.litros, 0)) });
      break;
    }
    case "destino":
      for (const f of r.viajes_ruta.filter((v) => v.destino === n.q).sort((a, b) => b.viajes - a.viajes)) out.push(equipo(f.interno, formatearViajes(f.viajes)));
      break;
    case "hora":
      for (const g of quienEstabaA(tramos, n.t).filter((x) => x.estado === "trabajando")) out.push(g.esPlanta ? planta(g.quien) : equipo(g.quien));
      break;
    case "material": {
      for (const f of produccionDeMaterial(prod, n.q).filas) out.push(planta(f.planta, `${numero(f.cantidad)} ${f.unidad}`));
      break;
    }
    case "paradas": case "mantenimiento": out.push(equipo(n.q)); break;
  }
  return out.slice(0, MAX_SATELITES);
}
