import { armarConjuntos } from "../../../core/conjuntos";
import { aConjunto, armarChat, armarFlota, armarPesadas, armarRequerimientoDia, filtrarEquipos, hoy, type Consultas, type RegistroDb, type EquipoFila, type GuiaDb, type PesadaDb } from "./consultas";

// Datos de EJEMPLO inventados para ver la app sin base de datos. No son datos reales.
const PLANTAS = [
  { id: "demo-tecmaq", nombre: "Tecmaq" },
  { id: "demo-dibaco", nombre: "Dibaco" },
  { id: "demo-lavado", nombre: "Lavado de arena" },
];

const EQUIPOS: EquipoFila[] = [
  { id: "1", interno: "CINTA DE LAVADO", tipo: "PLANTA", marca: null, modelo: null, dominio: null, ubicacion: "San Juan", estado: "en_reparacion" },
  { id: "2", interno: "PC-950", tipo: "PALA CARGADORA FRONTAL SOBRE RUEDAS", marca: "CAT", modelo: "950", dominio: null, ubicacion: "San Juan", estado: "fuera_de_servicio" },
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
  { tractor_id: "t1", acoplado_id: "b1", chofer: "Juan Perez", desde: "2026-11-20" },
  { tractor_id: "t2", acoplado_id: "b2", chofer: "Ana Gomez", desde: "2026-11-02" },
  { tractor_id: "t3", acoplado_id: "b3", chofer: "Luis Sosa", desde: "2026-10-01" },
  { tractor_id: "t5", acoplado_id: "b5", chofer: "Paz Ruiz", desde: "2026-09-15" },
  { tractor_id: "t6", acoplado_id: "s1", chofer: "Juan Perez", desde: "2026-12-01" },
];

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
  async plantas() { return PLANTAS; },
  async resumenDia() {
    return {
      horas_jornada: 10, horas_produccion: 6, horas_parada: 4,
      paradas_por_motivo: { clima: 3, rotura: 1 },
      tn_producidas: 1850, tn_previstas: 2200,
      stock: [{ material: "arena lavada", m3: 850, tn: null }, { material: "ripio 6/25", m3: 3700, tn: null }, { material: "arena comun", m3: 2200, tn: null }],
      roturas_abiertas: [{ equipo: "CINTA DE LAVADO", estado: "en_reparacion", desde: "2026-11-17T16:00:00-03:00" }, { equipo: "PC-950", estado: "fuera_de_servicio", desde: "2026-11-16T08:00:00-03:00" }],
    };
  },
  async produccionPorDia(_p, desde, hasta) {
    return dias(desde, hasta).map((fecha, i) => ({ fecha, tn: 1200 + ((i * 337) % 1100) }));
  },
  async paradasPorMotivo() {
    return [{ motivo: "clima", horas: 18 }, { motivo: "rotura", horas: 9.5 }, { motivo: "cambio_mallas", horas: 6 }, { motivo: "mantenimiento", horas: 4 }];
  },
  async equipos(filtro) {
    return filtrarEquipos(EQUIPOS, filtro);
  },
  async conjuntos() { return armarConjuntos(EQUIPOS.map(aConjunto), CONJUNTOS); },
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
      { id: "r1", texto: "Planta tecmaq sin produccion por cambio de mallas", recibido_en: "2026-11-17T18:00:00-03:00", confianza: 0.5 },
      { id: "r2", texto: "Cat 950 fuera de servicio desde el comienzo del turno (filtros)", recibido_en: "2026-11-16T10:47:00-03:00", confianza: 0.6 },
    ];
  },
};
