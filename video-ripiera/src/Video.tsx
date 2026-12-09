import React from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio } from "@remotion/media";
import duraciones from "./duraciones.json";

// Regla del dueño: letra OSCURA sobre fondo CLARO. Lienzo vertical 1080x1920.
const C = {
  fondo: "#f7f3e8",
  tinta: "#1f2a2e",
  piedra: "#3b4a54",
  ocre: "#d9a21b",
  ocreSuave: "#fbecc2",
  azul: "#1d6fb0",
  azulSuave: "#d8eaf8",
  verde: "#2e7d4f",
  verdeSuave: "#d7efdf",
  rojo: "#b3392f",
  rojoSuave: "#f6d9d5",
  blanco: "#ffffff",
};
const FUENTE = '"Segoe UI", Verdana, Arial, sans-serif';
const FUENTE_TIT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';

/* ---------- utilidades de animación ---------- */

const useEntrada = (retraso: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - retraso, fps, config: { damping: 200 } });
  return {
    opacity: p,
    transform: `translateY(${interpolate(p, [0, 1], [40, 0])}px)`,
  } as React.CSSProperties;
};

const Aparece: React.FC<{
  retraso: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ retraso, children, style }) => (
  <div style={{ ...useEntrada(retraso), ...style }}>{children}</div>
);

const Escena: React.FC<{
  n: number;
  titulo?: string;
  etiqueta?: string;
  children: React.ReactNode;
}> = ({ n, titulo, etiqueta, children }) => {
  const frame = useCurrentFrame();
  const entra = interpolate(frame, [0, 10], [0, 1], {
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{
        background: C.fondo,
        color: C.tinta,
        fontFamily: FUENTE,
        padding: "110px 80px 110px",
        opacity: entra,
        display: "flex",
        flexDirection: "column",
        gap: 36,
      }}
    >
      <Audio src={staticFile(`audio/esc${n}.mp3`)} />
      {etiqueta ? (
        <div
          style={{
            fontFamily: FUENTE_TIT,
            fontWeight: 800,
            fontSize: 44,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: C.azul,
          }}
        >
          {etiqueta}
        </div>
      ) : null}
      {titulo ? (
        <h2
          style={{
            fontFamily: FUENTE_TIT,
            fontWeight: 800,
            fontSize: 92,
            lineHeight: 1.05,
            margin: 0,
            color: C.piedra,
          }}
        >
          {titulo}
        </h2>
      ) : null}
      {children}
    </AbsoluteFill>
  );
};

/* ---------- piezas de chat ---------- */

const Burbuja: React.FC<{
  lado: "yo" | "otro";
  retraso: number;
  etiqueta?: string;
  children: React.ReactNode;
}> = ({ lado, retraso, etiqueta, children }) => (
  <Aparece
    retraso={retraso}
    style={{
      alignSelf: lado === "yo" ? "flex-end" : "flex-start",
      maxWidth: 900,
      background: lado === "yo" ? C.azulSuave : C.blanco,
      border: `4px solid ${lado === "yo" ? C.azul : C.piedra}`,
      borderRadius: 36,
      padding: "24px 34px",
      fontSize: 46,
      lineHeight: 1.3,
      fontWeight: 600,
    }}
  >
    {etiqueta ? (
      <div
        style={{
          fontSize: 34,
          fontWeight: 800,
          color: C.azul,
          marginBottom: 8,
        }}
      >
        {etiqueta}
      </div>
    ) : null}
    {children}
  </Aparece>
);

const Boton: React.FC<{ texto: string; marcado?: boolean }> = ({
  texto,
  marcado,
}) => (
  <div
    style={{
      background: marcado ? C.ocre : C.blanco,
      color: C.tinta,
      border: `4px solid ${marcado ? C.tinta : C.azul}`,
      borderRadius: 24,
      padding: "14px 30px",
      fontSize: 44,
      fontWeight: 800,
    }}
  >
    {texto}
  </div>
);

const FilaBotones: React.FC<{
  textos: string[];
  marcado?: string;
  retraso: number;
}> = ({ textos, marcado, retraso }) => (
  <Aparece
    retraso={retraso}
    style={{ display: "flex", flexWrap: "wrap", gap: 18 }}
  >
    {textos.map((t) => (
      <Boton key={t} texto={t} marcado={t === marcado} />
    ))}
  </Aparece>
);

/* ---------- escenas ---------- */

const Portada: React.FC = () => {
  const frame = useCurrentFrame();
  const giro = frame * 1.2;
  return (
    <Escena n={1}>
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 48,
        }}
      >
        <Aparece retraso={0} style={{ alignSelf: "center" }}>
          <svg width="360" height="260" viewBox="0 0 360 260">
            <polygon
              points="20,240 180,40 340,240"
              fill={C.ocre}
              stroke={C.tinta}
              strokeWidth="8"
              strokeLinejoin="round"
            />
            <polygon
              points="110,240 200,120 290,240"
              fill={C.ocreSuave}
              stroke={C.tinta}
              strokeWidth="8"
              strokeLinejoin="round"
            />
            <g transform={`rotate(${giro} 300 200)`}>
              <circle
                cx="300"
                cy="200"
                r="34"
                fill={C.blanco}
                stroke={C.tinta}
                strokeWidth="8"
              />
              <line
                x1="300"
                y1="166"
                x2="300"
                y2="234"
                stroke={C.tinta}
                strokeWidth="8"
              />
              <line
                x1="266"
                y1="200"
                x2="334"
                y2="200"
                stroke={C.tinta}
                strokeWidth="8"
              />
            </g>
          </svg>
        </Aparece>
        <Aparece retraso={8}>
          <h1
            style={{
              fontFamily: FUENTE_TIT,
              fontWeight: 800,
              fontSize: 140,
              lineHeight: 1.02,
              margin: 0,
              textAlign: "center",
              color: C.piedra,
            }}
          >
            Gestión de la Ripiera
          </h1>
        </Aparece>
        <Aparece retraso={18}>
          <p
            style={{
              fontSize: 66,
              textAlign: "center",
              margin: 0,
              fontWeight: 600,
            }}
          >
            Cómo va a funcionar
          </p>
        </Aparece>
        <Aparece
          retraso={30}
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          {["Telegram", "Base de datos", "App"].map((t) => (
            <div
              key={t}
              style={{
                background: C.blanco,
                border: `5px solid ${C.piedra}`,
                borderRadius: 999,
                padding: "12px 34px",
                fontSize: 48,
                fontWeight: 800,
                fontFamily: FUENTE_TIT,
              }}
            >
              {t}
            </div>
          ))}
        </Aparece>
      </div>
    </Escena>
  );
};

const Problema: React.FC = () => {
  const { fps } = useVideoConfig();
  return (
    <Escena n={2} etiqueta="Hoy" titulo="Cada uno escribe a su manera">
      <Burbuja
        lado="otro"
        retraso={Math.round(1.5 * fps)}
        etiqueta="Cuenta bateas"
      >
        Ripio. 17 bateas. Quedaron 5
        <br />
        Arena lavada. 10 bateas
      </Burbuja>
      <Burbuja
        lado="otro"
        retraso={Math.round(4 * fps)}
        etiqueta="Cuenta paladas"
      >
        156 PAL. A. LAVADA
        <br />
        191 PAL. RIPIO 6/25
        <br />
        STOCK A. LAVADA 3696 MT3
      </Burbuja>
      <Burbuja
        lado="otro"
        retraso={Math.round(6.5 * fps)}
        etiqueta="Cuenta horarios"
      >
        17.00 se para la producción para cambiar la cinta del triturado
      </Burbuja>
      <Aparece
        retraso={Math.round(10 * fps)}
        style={{
          marginTop: 20,
          background: C.rojoSuave,
          border: `5px solid ${C.rojo}`,
          borderRadius: 32,
          padding: "26px 34px",
          fontSize: 56,
          fontWeight: 800,
          textAlign: "center",
          color: C.tinta,
        }}
      >
        Así no se puede sumar ni comparar
      </Aparece>
    </Escena>
  );
};

const Idea: React.FC = () => {
  const { fps } = useVideoConfig();
  const pasos = [
    {
      n: "1",
      t: "Telegram",
      d: "Los choferes informan como siempre",
      color: C.azulSuave,
    },
    {
      n: "2",
      t: "Bot + base de datos",
      d: "Ordena todo y lo guarda",
      color: C.ocreSuave,
    },
    {
      n: "3",
      t: "App",
      d: "Vos ves el día de un vistazo",
      color: C.verdeSuave,
    },
  ];
  return (
    <Escena n={3} etiqueta="La idea" titulo="Tres partes">
      {pasos.map((p, i) => (
        <React.Fragment key={p.n}>
          <Aparece
            retraso={Math.round((1 + i * 3.6) * fps)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 32,
              background: p.color,
              border: `5px solid ${C.piedra}`,
              borderRadius: 40,
              padding: "34px 40px",
            }}
          >
            <div
              style={{
                flex: "none",
                width: 120,
                height: 120,
                borderRadius: "50%",
                background: C.blanco,
                border: `6px solid ${C.piedra}`,
                display: "grid",
                placeItems: "center",
                fontFamily: FUENTE_TIT,
                fontWeight: 800,
                fontSize: 72,
              }}
            >
              {p.n}
            </div>
            <div>
              <div
                style={{
                  fontFamily: FUENTE_TIT,
                  fontWeight: 800,
                  fontSize: 68,
                  lineHeight: 1.05,
                }}
              >
                {p.t}
              </div>
              <div style={{ fontSize: 48, fontWeight: 600, marginTop: 8 }}>
                {p.d}
              </div>
            </div>
          </Aparece>
          {i < 2 ? (
            <Aparece
              retraso={Math.round((1.8 + i * 3.6) * fps)}
              style={{
                alignSelf: "center",
                fontSize: 80,
                fontWeight: 800,
                color: C.piedra,
                lineHeight: 0.6,
              }}
            >
              ▼
            </Aparece>
          ) : null}
        </React.Fragment>
      ))}
    </Escena>
  );
};

const Checklist: React.FC = () => {
  const { fps } = useVideoConfig();
  const t = (s: number) => Math.round(s * fps);
  return (
    <Escena
      n={4}
      etiqueta="Dentro de Telegram"
      titulo="El bot pregunta con botones"
    >
      <Burbuja lado="otro" retraso={t(0.8)}>
        ¿Paró la planta hoy?
      </Burbuja>
      <FilaBotones textos={["SÍ", "NO"]} marcado="SÍ" retraso={t(1.4)} />
      <Burbuja lado="otro" retraso={t(3.2)}>
        ¿Por qué motivo?
      </Burbuja>
      <FilaBotones
        textos={["Clima", "Rotura", "Mantenimiento", "Cambio de mallas"]}
        marcado="Rotura"
        retraso={t(3.8)}
      />
      <Burbuja lado="otro" retraso={t(6)}>
        ¿Qué equipo?
      </Burbuja>
      <FilaBotones
        textos={["Cinta de lavado", "Tolva", "Zaranda", "Cargadora"]}
        marcado="Cinta de lavado"
        retraso={t(6.6)}
      />
      <Burbuja lado="otro" retraso={t(8.6)}>
        ¿Desde qué hora hasta qué hora?
      </Burbuja>
      <FilaBotones
        textos={["10:00", "12:00", "14:00", "16:00"]}
        marcado="14:00"
        retraso={t(9.2)}
      />
    </Escena>
  );
};

const TextoLibre: React.FC = () => {
  const { fps } = useVideoConfig();
  const t = (s: number) => Math.round(s * fps);
  return (
    <Escena
      n={5}
      etiqueta="Si escriben como hoy"
      titulo="El bot interpreta y confirma"
    >
      <Burbuja lado="yo" retraso={t(0.8)}>
        Planta tecmaq sin producción por cambio de mallas. Ripio 9 bateas
      </Burbuja>
      <Burbuja lado="otro" retraso={t(3.4)}>
        <div style={{ fontWeight: 800 }}>Entendí esto:</div>
        <div style={{ marginTop: 10 }}>• Planta: Tecmaq</div>
        <div>• Parada: cambio de mallas</div>
        <div>• Ripio: 9 bateas</div>
        <div style={{ marginTop: 10, fontWeight: 800 }}>¿Está bien?</div>
      </Burbuja>
      <FilaBotones textos={["SÍ", "CORREGIR"]} marcado="SÍ" retraso={t(6)} />
      <Burbuja lado="otro" retraso={t(8)}>
        Me falta un dato: ¿cuántas horas estuvo parada?
      </Burbuja>
      <Aparece
        retraso={t(10)}
        style={{
          background: C.verdeSuave,
          border: `5px solid ${C.verde}`,
          borderRadius: 32,
          padding: "22px 34px",
          fontSize: 50,
          fontWeight: 800,
          textAlign: "center",
        }}
      >
        Lo dudoso nunca se guarda sin avisar
      </Aparece>
    </Escena>
  );
};

const BaseDatos: React.FC = () => {
  const { fps } = useVideoConfig();
  const tablas = [
    { t: "Producción", d: "material y cantidad", c: C.verdeSuave },
    { t: "Paradas", d: "horas y motivo", c: C.rojoSuave },
    { t: "Roturas", d: "equipo y estado", c: C.rojoSuave },
    { t: "Stock", d: "por material", c: C.ocreSuave },
    { t: "Combustible", d: "litros cargados", c: C.azulSuave },
    { t: "Movimientos", d: "internos y a otras ripieras", c: C.azulSuave },
    { t: "Gastos", d: "concepto y monto", c: C.ocreSuave },
    { t: "Texto original", d: "siempre se guarda", c: C.blanco },
  ];
  return (
    <Escena n={6} etiqueta="La base de datos" titulo="Todo en su lugar">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 26 }}>
        {tablas.map((x, i) => (
          <Aparece
            key={x.t}
            retraso={Math.round((1 + i * 1.3) * fps)}
            style={{
              background: x.c,
              border: `5px solid ${C.piedra}`,
              borderRadius: 32,
              padding: "26px 28px",
              minHeight: 190,
            }}
          >
            <div
              style={{
                fontFamily: FUENTE_TIT,
                fontWeight: 800,
                fontSize: 56,
                lineHeight: 1.05,
              }}
            >
              {x.t}
            </div>
            <div style={{ fontSize: 42, fontWeight: 600, marginTop: 10 }}>
              {x.d}
            </div>
          </Aparece>
        ))}
      </div>
    </Escena>
  );
};

const Barra: React.FC<{
  partes: { v: number; c: string; t: string }[];
  retraso: number;
}> = ({ partes, retraso }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({
    frame: frame - retraso,
    fps,
    config: { damping: 200 },
    durationInFrames: 45,
  });
  const total = partes.reduce((s, x) => s + x.v, 0);
  return (
    <div
      style={{
        display: "flex",
        height: 84,
        borderRadius: 24,
        overflow: "hidden",
        border: `5px solid ${C.piedra}`,
      }}
    >
      {partes.map((x) => (
        <div
          key={x.t}
          style={{
            width: `${(x.v / total) * 100 * p}%`,
            background: x.c,
            display: "grid",
            placeItems: "center",
            fontSize: 44,
            fontWeight: 800,
            overflow: "hidden",
            whiteSpace: "nowrap",
          }}
        >
          {p > 0.9 ? x.t : ""}
        </div>
      ))}
    </div>
  );
};

const Tablero: React.FC = () => {
  const { fps } = useVideoConfig();
  const t = (s: number) => Math.round(s * fps);
  const caja: React.CSSProperties = {
    background: C.blanco,
    border: `5px solid ${C.piedra}`,
    borderRadius: 32,
    padding: "26px 32px",
    display: "flex",
    flexDirection: "column",
    gap: 14,
  };
  const rotulo: React.CSSProperties = {
    fontFamily: FUENTE_TIT,
    fontWeight: 800,
    fontSize: 46,
    color: C.azul,
  };
  return (
    <Escena
      n={7}
      etiqueta="La app · Ejemplo"
      titulo="Martes 17/11, de un vistazo"
    >
      <Aparece retraso={t(1)} style={caja}>
        <div style={rotulo}>Horas de la jornada (10 h)</div>
        <Barra
          retraso={t(1.5)}
          partes={[
            { v: 6, c: C.verdeSuave, t: "6 h produjo" },
            { v: 4, c: C.rojoSuave, t: "4 h paró" },
          ]}
        />
        <div style={{ fontSize: 42, fontWeight: 600 }}>
          Paradas: 3 h lluvia · 1 h rotura de cinta
        </div>
      </Aparece>
      <Aparece retraso={t(5)} style={caja}>
        <div style={rotulo}>Producción</div>
        <div style={{ fontSize: 60, fontWeight: 800 }}>
          1.850 tn de 2.200 previstas
        </div>
        <Barra
          retraso={t(5.5)}
          partes={[
            { v: 84, c: C.ocre, t: "84 %" },
            { v: 16, c: C.fondo, t: "" },
          ]}
        />
      </Aparece>
      <Aparece retraso={t(8)} style={caja}>
        <div style={rotulo}>Stock</div>
        <div style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.4 }}>
          Arena lavada: 850 m³
          <br />
          Ripio 6/25: 3.700 m³
          <br />
          Arena común: 2.200 m³
        </div>
      </Aparece>
      <Aparece
        retraso={t(11)}
        style={{ ...caja, background: C.rojoSuave, borderColor: C.rojo }}
      >
        <div style={{ ...rotulo, color: C.rojo }}>Equipos con problemas</div>
        <div style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.4 }}>
          Cinta de lavado: en reparación
          <br />
          Cargadora 950: fuera de servicio
        </div>
      </Aparece>
    </Escena>
  );
};

const Fases: React.FC = () => {
  const { fps } = useVideoConfig();
  const fases = [
    { n: "0", t: "Base de datos", d: "con el historial del chat", util: true },
    { n: "1", t: "Bot de Telegram", d: "checklist y texto libre", util: true },
    { n: "2", t: "App de lectura", d: "Hoy, Histórico, Equipos", util: true },
    { n: "3", t: "Consumos y gastos", d: "y movimientos", util: false },
    { n: "4", t: "Mantenimiento", d: "programado y alertas", util: false },
  ];
  return (
    <Escena n={8} etiqueta="Por etapas" titulo="Se construye de a poco">
      {fases.map((f, i) => (
        <Aparece
          key={f.n}
          retraso={Math.round((1 + i * 2.6) * fps)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 28,
            background: f.util ? C.verdeSuave : C.blanco,
            border: `5px solid ${f.util ? C.verde : C.piedra}`,
            borderRadius: 32,
            padding: "22px 32px",
          }}
        >
          <div
            style={{
              fontFamily: FUENTE_TIT,
              fontWeight: 800,
              fontSize: 80,
              width: 70,
            }}
          >
            {f.n}
          </div>
          <div>
            <div
              style={{
                fontFamily: FUENTE_TIT,
                fontWeight: 800,
                fontSize: 56,
                lineHeight: 1.05,
              }}
            >
              {f.t}
            </div>
            <div style={{ fontSize: 42, fontWeight: 600 }}>{f.d}</div>
          </div>
        </Aparece>
      ))}
      <Aparece
        retraso={Math.round(10.5 * fps)}
        style={{
          background: C.ocreSuave,
          border: `5px solid ${C.ocre}`,
          borderRadius: 32,
          padding: "20px 30px",
          fontSize: 52,
          fontWeight: 800,
          textAlign: "center",
        }}
      >
        Etapas 0, 1 y 2 = primera versión útil
      </Aparece>
    </Escena>
  );
};

const Pedido: React.FC = () => {
  const { fps } = useVideoConfig();
  const pedidos = [
    {
      n: "1",
      t: "Pesos en toneladas",
      d: "de una batea, una palada y un m³ de cada material",
    },
    {
      n: "2",
      t: "Producción prevista",
      d: "cuántas toneladas por día querés producir",
    },
    {
      n: "3",
      t: "Equipos de la planta",
      d: "zarandas, trituradores, cintas y tolvas",
    },
  ];
  return (
    <Escena n={9} etiqueta="Para arrancar" titulo="Necesito tres cosas tuyas">
      {pedidos.map((p, i) => (
        <Aparece
          key={p.n}
          retraso={Math.round((1.2 + i * 4.8) * fps)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 30,
            background: C.blanco,
            border: `5px solid ${C.piedra}`,
            borderRadius: 36,
            padding: "30px 36px",
          }}
        >
          <div
            style={{
              flex: "none",
              width: 110,
              height: 110,
              borderRadius: "50%",
              background: C.ocre,
              border: `6px solid ${C.tinta}`,
              display: "grid",
              placeItems: "center",
              fontFamily: FUENTE_TIT,
              fontWeight: 800,
              fontSize: 64,
            }}
          >
            {p.n}
          </div>
          <div>
            <div
              style={{
                fontFamily: FUENTE_TIT,
                fontWeight: 800,
                fontSize: 60,
                lineHeight: 1.05,
              }}
            >
              {p.t}
            </div>
            <div style={{ fontSize: 44, fontWeight: 600, marginTop: 8 }}>
              {p.d}
            </div>
          </div>
        </Aparece>
      ))}
      <Aparece
        retraso={Math.round(15.5 * fps)}
        style={{
          background: C.verdeSuave,
          border: `5px solid ${C.verde}`,
          borderRadius: 32,
          padding: "26px 30px",
          fontSize: 64,
          fontWeight: 800,
          textAlign: "center",
          fontFamily: FUENTE_TIT,
        }}
      >
        Con eso, empezamos
      </Aparece>
    </Escena>
  );
};

/* ---------- video completo ---------- */

const ESCENAS: React.FC[] = [
  Portada,
  Problema,
  Idea,
  Checklist,
  TextoLibre,
  BaseDatos,
  Tablero,
  Fases,
  Pedido,
];

export const FRAMES_ESCENAS = duraciones.segundos.map((s) =>
  Math.round(s * duraciones.fps),
);
export const FRAMES_TOTAL = FRAMES_ESCENAS.reduce((a, b) => a + b, 0);

export const VideoRipiera: React.FC = () => {
  let desde = 0;
  return (
    <AbsoluteFill style={{ background: C.fondo }}>
      {ESCENAS.map((Comp, i) => {
        const inicio = desde;
        desde += FRAMES_ESCENAS[i];
        return (
          <Sequence
            key={i}
            name={`Escena ${i + 1}`}
            from={inicio}
            durationInFrames={FRAMES_ESCENAS[i]}
          >
            <Comp />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
