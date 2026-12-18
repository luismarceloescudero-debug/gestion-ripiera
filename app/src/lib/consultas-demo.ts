import { armarChecklistDia } from "./checklist-vista";
import { armarConjuntos } from "../../../core/conjuntos";
import { combustiblePorEquipo } from "../../../core/grupos";
import type { TramoDb } from "./rendimiento";
import { aConjunto, armarChat, armarFlota, armarPesadas, armarRequerimientoDia, filtrarEquipos, hoy, type Consultas, type RegistroDb, type EquipoFila, type GuiaDb, type PesadaDb } from "./consultas";

// Datos de EJEMPLO inventados para ver la app sin base de datos. No son datos reales.
const PLANTAS = [
  { id: "demo-pa07", nombre: "Dibacco PA07" },
  { id: "demo-pa04", nombre: "Dibacco PA04" },
  { id: "demo-lavado", nombre: "Lavado de arena" },
];

const EQUIPOS: EquipoFila[] = [
  { id: "1", interno: "CINTA DE LAVADO", tipo: "PLANTA", marca: null, modelo: null, dominio: null, ubicacion: "San Juan", estado: "en_reparacion" },
  { id: "2", interno: "CF-27", tipo: "PALA CARGADORA FRONTAL SOBRE RUEDAS", marca: "CAT", modelo: "950", dominio: null, ubicacion: "San Juan", estado: "fuera_de_servicio" },
  { id: "3", interno: "BA-05", tipo: "BATEA", marca: "GUERRA", modelo: "AG/SR/BSCG", dominio: "AAA111", ubicacion: "Mendoza", estado: "operativo" },
  { id: "4", interno: "BA-14", tipo: "BATEA", marca: "RANDON", modelo: "SR.BA.03", dominio: "BBB222", ubicacion: "Mendoza", estado: "operativo" },
  { id: "5", interno: "GE-03", tipo: "GRUPO ELECTROGENO", marca: null, modelo: null, dominio: null, ubicacion: "San Juan", estado: "operativo" },
  ...[
    ["t1", "TR-71", "AA001TR", 2, "operativo"], ["t2", "TR-72", "AA002TR", 3, "operativo"], ["t3", "TR-73", "AA003TR", 3, "fuera_de_servicio", "2026-10-30", "Reparado, falta el pago"],
    ["t4", "TR-74", "AA004TR", 2, "en_reparacion", "2026-11-14"], ["t5", "TR-75", "AA005TR", 3, "operativo"], ["t6", "TR-76", "AA006TR", 2, "operativo"],
  ].map(([id, interno, dominio, ejes, estado, desde, nota]): EquipoFila => ({
    id: String(id), interno: String(interno), tipo: "TRACTOR", marca: null, modelo: null, dominio: String(dominio), ubicacion: "Mendoza",
    estado: estado as EquipoFila["estado"], ejes: Number(ejes), estadoDesde: desde ? String(desde) : null, nota: nota ? String(nota) : null,
  })),
  ...[["b1", "BA-81", "AB081BA", "operativo"], ["b2", "BA-82", "AB082BA", "en_reparacion", "2026-12-10"], ["b3", "BA-83", "AB083BA", "operativo"],
    ["b4", "BA-84", "AB084BA", "operativo"], ["b5", "BA-85", "AB085BA", "baja", "2026-12-01"], ["s1", "ST-91", "AC091ST", "operativo"]]
    .map(([id, interno, dominio, estado, desde]): EquipoFila => ({
      id, interno, tipo: interno.startsWith("ST") ? "SEMI TANQUE" : "BATEA", marca: null, modelo: null, dominio, ubicacion: "Mendoza",
      estado: estado as EquipoFila["estado"], ejes: interno.startsWith("ST") ? 2 : 3, capacidad: interno.startsWith("ST") ? "30.000 l" : "25 m3",
      estadoDesde: desde ?? null, nota: null,
    })),
];
// Conjuntos inventados: completo, incompleto por taller, tractor fuera de servicio, acoplado de baja y semi tanque de agua.
const CONJUNTOS = [
  ["t1", "b1", "Juan Perez", "2026-11-20"], ["t2", "b2", "Ana Gomez", "2026-11-02"], ["t3", "b3", "Luis Sosa", "2026-10-01"],
  ["t5", "b5", "Paz Ruiz", "2026-09-15"], ["t6", "s1", "Juan Perez", "2026-12-01"],
].map(([tractor_id, acoplado_id, chofer, desde]) => ({ tractor_id, acoplado_id, chofer, desde }));

const PESADAS: PesadaDb[] = [
  { numero: 90001, producto: "RIPIO 06/20", patente: "AAA111", chofer: "Juan Perez", neto_kg: 30780, apertura: "2026-11-17T10:41:00-03:00" },
  { numero: 90002, producto: "ARENA LAVADA", patente: "BBB222", chofer: "Ana Gomez", neto_kg: 41900, apertura: "2026-11-17T11:05:00-03:00" },
  { numero: 90003, producto: "RIPIO 06/20", patente: "CCC333", chofer: "Luis Sosa", neto_kg: 45600, apertura: "2026-11-17T12:30:00-03:00" },
  { numero: 90004, producto: "ESTABILIZADO", patente: "DDD444", chofer: "Paz Ruiz", neto_kg: 36200, apertura: "2026-11-17T14:10:00-03:00" },
];
const GUIAS: GuiaDb[] = [
  { patente: "AAA111", ejes: 5, fecha: "2026-11-01" },
  { patente: "BBB222", ejes: 5, fecha: "2026-11-01" },
  { patente: "CCC333", ejes: 6, fecha: "2026-11-01" },
];

const dias = (desde: string, hasta: string): string[] => {
  const out: string[] = [];
  for (let t = Date.parse(`${desde}T12:00:00Z`); t <= Date.parse(`${hasta}T12:00:00Z`); t += 86400000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
};

export const consultasDemo: Consultas = {
  async ultimoDia() { return hoy(); },
  async registrosDelDia() {
    return [
      { interno: "VL-10", tipo: "combustible", cantidad: 120, servicio: null, km: null, horas: null }, { interno: "VL-10", tipo: "lectura", cantidad: null, servicio: null, km: 85000, horas: null },
      { interno: "VL-09", tipo: "rotura", cantidad: null, servicio: null, km: null, horas: null, nota: "pinchadura" }, { interno: "CF-27", tipo: "service", cantidad: null, servicio: "Frenos", km: null, horas: null },
    ];
  },
  async produccionDelDia() {
    return [
      { planta: "Dibacco PA04", material: "arena lavada", cantidad: 300, unidad: "tn", tn: 300 }, { planta: "Dibacco PA07", material: "arena lavada", cantidad: 250, unidad: "tn", tn: 250 },
      { planta: "Dibacco PA07", material: "ripio 6/25", cantidad: 90, unidad: "m3", tn: null },
    ];
  },
  // Check list de ejemplo (inventado): VL-10 todo bien, CF-27 con una falla leve. VL-09 queda sin check list.
  async checklistDelDia() {
    const f = (interno: string, hora: string, fallas: number) => ({ hecho_id: `demo-${interno}`, interno, hora, quien: "Juan", fallas, graves: 0 });
    return armarChecklistDia([f("VL-10", "2026-12-18T09:12:00Z", 0), f("CF-27", "2026-12-18T09:40:00Z", 1)], [
      ...Array.from({ length: 10 }, (_, i) => ({ hecho_id: "demo-VL-10", punto: `Punto ${i + 1}`, estado: "bien", grave: false, nota: null, foto: null })),
      ...Array.from({ length: 8 }, (_, i) => ({ hecho_id: "demo-CF-27", punto: `Punto ${i + 1}`, estado: "bien", grave: false, nota: null, foto: null })),
      { hecho_id: "demo-CF-27", punto: "Frenos", estado: "falla", grave: false, nota: "pierde un poco de aire", foto: "demo.jpg" },
    ]);
  },
  // Datos de ejemplo (la maqueta no toca la base): un dia pasado templado con una tormenta corta a la tarde.
  async climaDiario(fecha) {
    return fecha < hoy() ? { fecha, t_max: 31, t_min: 15, lluvia_mm: 3.2, viento_max_kmh: 24, nublado: true, horas: 24, fuente: "ejemplo" } : null;
  },
  async climaHoras(desde) {
    const t0 = Date.parse(desde);
    return Array.from({ length: 24 }, (_, h) => ({
      hora: new Date(t0 + h * 3_600_000).toISOString(), temperatura: 15 + Math.round(16 * Math.sin(Math.max(0, h - 6) * Math.PI / 16)),
      lluvia_mm: h >= 17 && h <= 19 ? 1.1 : 0, viento_kmh: 8 + (h % 7) * 3, simbolo: h >= 17 && h <= 19 ? "rain" : h > 10 ? "cloudy" : "clearsky_day",
    }));
  },
  async plantas() { return PLANTAS; },
  async resumenDia(plantaId) {
    // Cada Dibacco tiene su mitad de la produccion (como en la base); Lavado, lo suyo.
    const lavado = plantaId === "demo-lavado";
    return {
      horas_jornada: 12, horas_produccion: 9, horas_parada: 3,
      paradas_por_motivo: { clima: 3 },
      tn_producidas: lavado ? 600 : 925, tn_previstas: lavado ? 800 : 1100,
      stock: [{ material: "arena lavada", m3: 850, tn: null }, { material: "ripio 6/25", m3: 3700, tn: null }, { material: "arena comun", m3: 2200, tn: null }],
      roturas_abiertas: [{ equipo: "CINTA DE LAVADO", estado: "en_reparacion", desde: "2026-11-17T16:00:00-03:00" }, { equipo: "CF-27", estado: "fuera_de_servicio", desde: "2026-11-16T08:00:00-03:00" }],
    };
  },
  async produccionPorDia(_p, desde, hasta) {
    return dias(desde, hasta).map((fecha, i) => ({ fecha, tn: 1200 + ((i * 337) % 1100) }));
  },
  async detalleDia(plantaIds, fecha) {
    // Dia inventado con la forma del 15/12: lluvia para las dos plantas, la trituradora de PA04 parada, viajes y consumos en PA07.
    const h = (hh: string) => `${fecha}T${hh}:00-03:00`;
    const dibacco = plantaIds.some((id) => id !== "demo-lavado");
    return {
      paradas: [
        ...(dibacco ? [{ motivo: "clima", desde: h("07:00"), hasta: h("10:00"), equipo: null, plantaId: plantaIds[0] }] : []),
        ...(plantaIds.includes("demo-lavado") ? [{ motivo: "mantenimiento", desde: h("13:00"), hasta: h("14:30"), equipo: null, plantaId: "demo-lavado" }] : []),
        ...(plantaIds.includes("demo-pa04") ? [{ motivo: "rotura", desde: h("15:45"), hasta: h("19:00"), equipo: { interno: "TRIT-PA04", tipo: "TRITURADORA" } }] : []),
      ],
      viajes: [
        { origen: "pozo", interno: "VL-09", destino: "zaranda", cantidad: 16 }, { origen: "pozo", interno: "VL-10", destino: "zaranda", cantidad: 53 },
        { origen: "pozo", interno: "VL-10", destino: "acopio", cantidad: 4 }, { origen: "pozo", interno: "VL-09", destino: "destape", cantidad: 9 },
      ],
      consumos: plantaIds.includes("demo-pa07") ? [
        { tipo: "agua", cantidad: 3, unidad: "viajes", equipo: { interno: "MX-63" } },
        { tipo: "gasoil", cantidad: 134, unidad: "litros", equipo: { interno: "CF-27" } }, { tipo: "gasoil", cantidad: 100, unidad: "litros", equipo: null },
      ] : [],
    };
  },
  async viajesPorDia(desde, hasta) {
    return dias(desde, hasta).map((fecha, i) => ({ fecha, destino: "zaranda", cantidad: 40 + ((i * 13) % 30) }));
  },
  async paradasPorMotivo() {
    return [{ motivo: "clima", horas: 18 }, { motivo: "rotura", horas: 9.5 }, { motivo: "cambio_mallas", horas: 6 }, { motivo: "mantenimiento", horas: 4 }];
  },
  async equipos(filtro) {
    return filtrarEquipos(EQUIPOS, filtro);
  },
  async conjuntos() { return armarConjuntos(EQUIPOS.map(aConjunto), CONJUNTOS); },
  async combustible() {
    const f = hoy();
    return combustiblePorEquipo([{ equipo_id: EQUIPOS[0].id, fecha: f, tipo: "combustible", cantidad: 120 }, { equipo_id: EQUIPOS[1]?.id ?? "x", fecha: f, tipo: "combustible", cantidad: 60 }], f);
  },
  async pesadas() { return armarPesadas(PESADAS, GUIAS); },
  async flota() {
    const hoyFecha = hoy();
    const r = (equipo: string, tipo: string, extra: Partial<RegistroDb> = {}): RegistroDb => ({ equipo_id: equipo, fecha: hoyFecha, tipo, cantidad: null, servicio: null, km: null, horas: null, creada_en: `${hoyFecha}T12:00:00Z`, ...extra });
    return armarFlota(EQUIPOS, [
      r(EQUIPOS[0].id, "combustible", { cantidad: 120 }), r(EQUIPOS[0].id, "lectura", { km: 85000, horas: 3200 }),
      r(EQUIPOS[1]?.id ?? EQUIPOS[0].id, "service", { servicio: "Frenos", fecha: "2026-11-10" }),
    ], hoyFecha);
  },
  async requerimiento(fecha) {
    // Datos inventados (no son las recetas reales): una planta pide 300 m3 de hormigon y otra 80.
    const creada = `${fecha}T00:00:00Z`;
    return armarRequerimientoDia(
      [
        { planta_hormigon: "Hormigonera Norte (ejemplo)", concepto: "requerido", material: null, viajes: null, m3_hormigon: 300, creada_en: creada },
        { planta_hormigon: "Hormigonera Sur (ejemplo)", concepto: "requerido", material: null, viajes: null, m3_hormigon: 80, creada_en: creada },
        { planta_hormigon: "Hormigonera Sur (ejemplo)", concepto: "en_planta", material: "granza", viajes: 4, m3_hormigon: null, creada_en: creada },
      ],
      [{ material: "Arena lavada", m3_por_m3: 0.5 }, { material: "Ripio 6/30", m3_por_m3: 0.7 }, { material: "granza", m3_por_m3: 0.2 }],
      fecha <= hoy() ? [{ material: "arena lavada", cantidad: 9, unidad: "bateas" }, { material: "ripio 6/30", cantidad: 160, unidad: "m3" }] : [],
    );
  },
  async rendimiento(fecha) {
    // Un dia inventado con la forma de un parte real: turno 7-19, desayuno 10:00-10:15, almuerzo 13:00-13:30.
    const iso = (h: string) => new Date(`${fecha}T${h}:00-03:00`).toISOString();
    const t = (q: string, tipo: string | null, d: string, h: string, estado: TramoDb["estado"], lugar: string | null = null): TramoDb =>
      ({ fecha, desde: iso(d), hasta: iso(h), estado, lugar, equipo: tipo ? { interno: q, tipo } : null, planta: tipo ? null : { nombre: q } });
    const dia = (q: string, tipo: string | null, d: string, h: string, lugar: string | null, roto?: [string, string]): TramoDb[] => {
      const cortes: [string, string, TramoDb["estado"]][] = [[d, "10:00", "trabajando"], ["10:00", "10:15", "descanso"], ["10:15", "13:00", "trabajando"], ["13:00", "13:30", "descanso"], ["13:30", h, "trabajando"]];
      if (!roto) return cortes.map(([a, b, e]) => t(q, tipo, a, b, e, lugar));
      return [t(q, tipo, d, "10:00", "trabajando", lugar), t(q, tipo, "10:00", "10:15", "descanso", lugar), t(q, tipo, "10:15", roto[0], "trabajando", lugar), t(q, tipo, roto[0], roto[1], "rotura"), t(q, tipo, roto[1], h, "trabajando", "pozo")];
    };
    const CF = "PALA CARGADORA FRONTAL SOBRE RUEDAS", VL = "CAMIÓN VOLCADOR";
    const tramos: TramoDb[] = [
        ...["Dibacco PA04", "Dibacco PA07"].flatMap((p) => [t(p, null, "07:00", "07:20", "mantenimiento", "revisión"), ...dia(p, null, "07:20", "18:00", null), t(p, null, "18:00", "19:00", "mantenimiento")]),
        ...dia("ZARANDA 1", "ZARANDA", "07:20", "18:00", null), ...dia("ZARANDA 2", "ZARANDA", "07:30", "17:30", null),
        ...dia("TRIT-PA04", "TRITURADORA", "07:20", "15:45", null).slice(0, 5), t("TRIT-PA04", "TRITURADORA", "15:45", "19:00", "rotura"),
        ...dia("EX-01", "EXCAVADORA SOBRE ORUGAS", "07:00", "18:15", "pozo"), ...dia("CF-25", CF, "08:00", "18:30", "plantas"), ...dia("CF-37", CF, "07:00", "18:30", "plantas"),
        ...dia("VL-10", VL, "07:00", "18:30", "pozo"), ...dia("VL-09", VL, "07:00", "18:30", "desacopio arena lavada", ["12:20", "14:20"]),
        ...dia("MX-63", "CAMIÓN REGADOR", "07:30", "14:45", "buscar agua"),
    ];
    // Historia inventada: el mismo dia repetido los 30 dias anteriores.
    const historia = tramos.filter((x) => x.equipo && x.estado === "trabajando").flatMap((x) => Array.from({ length: 31 }, (_, i) =>
      ({ interno: x.equipo!.interno, fecha: new Date(Date.parse(`${fecha}T12:00:00Z`) - i * 864e5).toISOString().slice(0, 10), horas: (Date.parse(x.hasta) - Date.parse(x.desde)) / 3600e3 })));
    return {
      tramos,
      viajes: [{ interno: "VL-10", cantidad: 53 }, { interno: "VL-09", cantidad: 16 }],
      paladas: 420, tn: { "Dibacco PA04": 640, "Dibacco PA07": 640 },
      historia,
      lecturas: [{ interno: "EX-01", fecha: "2026-01-01", horas: 12450 }],
    };
  },

  async chat() {
    // Mensajes inventados, solo para ver la pantalla.
    const m = (texto: string, dia: string, persona: string | null) => ({ texto, recibido_en: `${dia}T13:00:00Z`, persona_id: persona });
    return armarChat([
      m("salen 5 bateas con la BA-05", "2026-10-02", "a"), m("paro por lluvia", "2026-10-02", "b"), m("hormigon para manana", "2026-10-03", "a"),
      m("stock de arena 800", "2026-11-03", "c"), m("se rompio la BA-14", "2026-11-04", "a"), m("cargue 120 litros", "2026-11-04", "b"),
    ], EQUIPOS.map((e) => e.interno));
  },
  async aRevisar() {
    return [
      { id: "r1", texto: "Planta PA04 sin produccion por cambio de mallas", recibido_en: "2026-11-17T18:00:00-03:00", confianza: 0.5 },
      { id: "r2", texto: "Cat 950 fuera de servicio desde el comienzo del turno (filtros)", recibido_en: "2026-11-16T10:47:00-03:00", confianza: 0.6 },
    ];
  },
};
