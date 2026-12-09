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
import duraciones from "./duraciones-t1.json";

// Letra OSCURA sobre fondo CLARO. Lienzo vertical 1080x1920. Datos de ejemplo/recuento sin nombres reales.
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
  blanco: "#ffffff",
};
const FUENTE = '"Segoe UI", Verdana, Arial, sans-serif';
const FUENTE_TIT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';

const Aparece: React.FC<{
  retraso: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ retraso, children, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - retraso, fps, config: { damping: 200 } });
  return (
    <div
      style={{
        opacity: p,
        transform: `translateY(${interpolate(p, [0, 1], [40, 0])}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

const Escena: React.FC<{
  n: number;
  etiqueta?: string;
  titulo?: string;
  children: React.ReactNode;
}> = ({ n, etiqueta, titulo, children }) => {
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
        padding: "110px 80px",
        opacity: entra,
        display: "flex",
        flexDirection: "column",
        gap: 36,
      }}
    >
      <Audio src={staticFile(`audio/t1/esc${n}.mp3`)} />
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
            fontSize: 84,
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

const Tarjeta: React.FC<{
  numero: string;
  texto: string;
  retraso: number;
  color?: string;
}> = ({ numero, texto, retraso, color = C.azulSuave }) => (
  <Aparece
    retraso={retraso}
    style={{
      background: color,
      border: `4px solid ${C.piedra}`,
      borderRadius: 36,
      padding: "28px 40px",
      display: "flex",
      alignItems: "center",
      gap: 36,
    }}
  >
    <div style={{ fontFamily: FUENTE_TIT, fontWeight: 800, fontSize: 120 }}>
      {numero}
    </div>
    <div style={{ fontSize: 52, fontWeight: 700, lineHeight: 1.2 }}>
      {texto}
    </div>
  </Aparece>
);

const Barra: React.FC<{
  nombre: string;
  valor: number;
  max: number;
  retraso: number;
}> = ({ nombre, valor, max, retraso }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [retraso, retraso + 25], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
      <div style={{ width: 300, fontSize: 46, fontWeight: 800 }}>{nombre}</div>
      <div
        style={{
          flex: 1,
          height: 64,
          background: C.blanco,
          border: `4px solid ${C.piedra}`,
          borderRadius: 18,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${(valor / max) * 100 * p}%`,
            height: "100%",
            background: C.ocre,
          }}
        />
      </div>
      <div style={{ width: 110, fontSize: 46, fontWeight: 800 }}>
        {Math.round(valor * p)}
      </div>
    </div>
  );
};

const Chip: React.FC<{ texto: string; retraso: number; verde?: boolean }> = ({
  texto,
  retraso,
  verde,
}) => (
  <Aparece
    retraso={retraso}
    style={{
      alignSelf: "flex-start",
      background: verde ? C.verdeSuave : C.ocreSuave,
      border: `4px solid ${verde ? C.verde : C.ocre}`,
      borderRadius: 999,
      padding: "12px 34px",
      fontSize: 44,
      fontWeight: 800,
    }}
  >
    {texto}
  </Aparece>
);

const Ficha: React.FC<{
  titulo: string;
  sub: string;
  retraso: number;
  children: React.ReactNode;
}> = ({ titulo, sub, retraso, children }) => (
  <Aparece
    retraso={retraso}
    style={{
      background: C.blanco,
      border: `4px solid ${C.piedra}`,
      borderRadius: 36,
      padding: "30px 40px",
      display: "flex",
      flexDirection: "column",
      gap: 18,
    }}
  >
    <div style={{ fontFamily: FUENTE_TIT, fontSize: 60, fontWeight: 800 }}>
      {titulo}
    </div>
    <div style={{ fontSize: 40, color: C.piedra, fontWeight: 600 }}>{sub}</div>
    {children}
  </Aparece>
);

/* ---------- escenas ---------- */

const Portada: React.FC = () => (
  <Escena n={1}>
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 40,
      }}
    >
      <Aparece retraso={0}>
        <div
          style={{
            fontFamily: FUENTE_TIT,
            fontSize: 52,
            fontWeight: 800,
            color: C.azul,
            letterSpacing: "0.08em",
          }}
        >
          GESTIÓN DE RIPIERA
        </div>
      </Aparece>
      <Aparece retraso={8}>
        <div
          style={{
            fontFamily: FUENTE_TIT,
            fontSize: 120,
            fontWeight: 800,
            lineHeight: 1.02,
            color: C.piedra,
          }}
        >
          Trabajo 1: base, chat y etiquetas
        </div>
      </Aparece>
      <Aparece retraso={20} style={{ fontSize: 52, fontWeight: 600 }}>
        Qué hay hoy y qué vamos a construir
      </Aparece>
    </div>
  </Escena>
);

const Hoy: React.FC = () => (
  <Escena n={2} etiqueta="Ya cargado" titulo="Lo que hay en la base real">
    <Tarjeta numero="69" texto="equipos de la flota" retraso={10} />
    <Tarjeta numero="45" texto="pesadas de balanza" retraso={30} />
    <Tarjeta
      numero="515"
      texto="mensajes del chat · 8 personas · 192 días"
      retraso={50}
      color={C.ocreSuave}
    />
  </Escena>
);

const Chat: React.FC = () => (
  <Escena
    n={3}
    etiqueta="Chat sin IA"
    titulo="De qué se habla (mensajes que lo nombran)"
  >
    <Barra nombre="Bateas" valor={196} max={200} retraso={10} />
    <Barra nombre="Hormigón" valor={51} max={200} retraso={40} />
    <Barra nombre="Paros" valor={48} max={200} retraso={70} />
    <Barra nombre="Combustible" valor={45} max={200} retraso={100} />
    <Barra nombre="Stock" valor={45} max={200} retraso={130} />
    <Barra nombre="Roturas" valor={17} max={200} retraso={160} />
    <Barra nombre="Service" valor={12} max={200} retraso={190} />
    <Aparece
      retraso={260}
      style={{
        marginTop: 20,
        fontSize: 44,
        fontWeight: 700,
        background: C.azulSuave,
        border: `4px solid ${C.azul}`,
        borderRadius: 28,
        padding: "22px 32px",
      }}
    >
      Casi nunca se nombra el interno del equipo (3 distintos): ahí va a
      ayudar la IA.
    </Aparece>
  </Escena>
);

const Etiquetas: React.FC = () => (
  <Escena n={4} etiqueta="Etiquetas" titulo="Texto libre: las escribimos como se nos ocurra">
    <Ficha titulo="Camión TR-18" sub="equipo" retraso={10}>
      <Chip texto="CONJUNTO HABITUAL 5 EJES 2+3" retraso={40} />
      <Chip texto="grupo: TR18 + BA15" retraso={55} verde />
    </Ficha>
    <Ficha titulo="Batea BA-15" sub="equipo" retraso={70}>
      <Chip texto="CONJUNTO HABITUAL 5 EJES 2+3" retraso={100} />
      <Chip texto="grupo: TR18 + BA15" retraso={115} verde />
    </Ficha>
    <Ficha titulo="Persona (ejemplo)" sub="persona" retraso={140}>
      <Chip texto="CHOFER" retraso={170} />
      <Chip texto="OPERARIO LNC E1" retraso={185} />
    </Ficha>
  </Escena>
);

const Sigue: React.FC = () => (
  <Escena n={5} etiqueta="Cómo sigue" titulo="Qué hago si lo aprobás">
    {[
      ["1", "Cargar el chat crudo + informe de conteos", true],
      ["2", "Tabla de etiquetas de texto libre (migración 0005)", true],
      ["3", "/flota por eventos (después)", false],
      ["4", "Pedidos de plantas de hormigón (después)", false],
      ["5", "App Expo con todo (después)", false],
    ].map(([n, t, ahora], i) => (
      <Tarjeta
        key={String(n)}
        numero={String(n)}
        texto={String(t)}
        retraso={10 + i * 25}
        color={ahora ? C.verdeSuave : C.blanco}
      />
    ))}
  </Escena>
);

export const FRAMES_ESCENAS_T1 = duraciones.segundos.map((s) =>
  Math.round(s * duraciones.fps),
);
export const FRAMES_TOTAL_T1 = FRAMES_ESCENAS_T1.reduce((a, b) => a + b, 0);

export const Trabajo1: React.FC = () => {
  const escenas = [Portada, Hoy, Chat, Etiquetas, Sigue];
  let desde = 0;
  return (
    <AbsoluteFill style={{ background: C.fondo }}>
      {escenas.map((E, i) => {
        const d = FRAMES_ESCENAS_T1[i];
        const el = (
          <Sequence key={i} from={desde} durationInFrames={d}>
            <E />
          </Sequence>
        );
        desde += d;
        return el;
      })}
    </AbsoluteFill>
  );
};
