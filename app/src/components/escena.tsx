/**
 * Escena ilustrada de la cantera: cielo y clima del día elegido (spec clima-del-dia-en-la-escena), pilas de material
 * (stock), camión con la producción y franja de jornada al pie.
 * react-native-svg (ya instalado). ViewBox 390x260, se estira al ancho disponible.
 */
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, {
  Circle, Defs, Ellipse, G, LinearGradient,
  Path, Rect, Stop, Text as SvgText, Polygon,
} from 'react-native-svg';

import type { Escenario } from '@/lib/escenario';

// ── tipos ───────────────────────────────────────────────────────────────────

export type PilaMaterial = {
  nombre: string;
  valor: number;    // m³ o tn
  maximo: number;   // para escalar la altura
};

export type FranjaJornada = {
  color: string;
  proporcion: number;  // 0-1
};

type Props = {
  pilas: PilaMaterial[];
  produccionTn: number;
  franjas: FranjaJornada[];
  escenario: Escenario;
  etiqueta?: string;
  oscuro?: boolean;
};

// ── color de cada material ───────────────────────────────────────────────────

function colorPila(nombre: string): [string, string] {
  const n = nombre.toLowerCase();
  if (n.includes('arena') && n.includes('fina')) return ['#f5dfa3', '#e0c068'];
  if (n.includes('arena')) return ['#d4a843', '#a07828'];
  if (n.includes('ripio')) return ['#8e9eaa', '#5f7280'];
  if (n.includes('granza')) return ['#7a8b78', '#4e5e4c'];
  return ['#b06040', '#7a3c20'];
}

// ── camión (silueta reconocible) ─────────────────────────────────────────────

function Camion({ x, y, escala, color }: { x: number; y: number; escala: number; color: string }) {
  const s = escala;
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      {/* cuerpo cabina */}
      <Rect x={0} y={-28} width={36} height={28} rx={3} fill={color} fillOpacity={0.9} />
      {/* volquete */}
      <Polygon points="36,-28 36,0 90,0 84,-32 42,-32" fill={color} fillOpacity={0.7} />
      {/* parabrisas */}
      <Rect x={4} y={-25} width={18} height={14} rx={2} fill="#a0d4f5" fillOpacity={0.8} />
      {/* ruedas */}
      <Circle cx={16} cy={2} r={9} fill="#2a2a2a" />
      <Circle cx={16} cy={2} r={4} fill="#555" />
      <Circle cx={68} cy={2} r={9} fill="#2a2a2a" />
      <Circle cx={68} cy={2} r={4} fill="#555" />
      <Circle cx={82} cy={2} r={9} fill="#2a2a2a" />
      <Circle cx={82} cy={2} r={4} fill="#555" />
    </G>
  );
}

// ── pila de material (morro con sombra) ──────────────────────────────────────

function Pila({ cx, baseY, h, w, nombre, colorTop, colorBase }: { cx: number; baseY: number; h: number; w: number; nombre: string; colorTop: string; colorBase: string }) {
  const id = `pila_${cx}_${nombre.replace(/\s/g, '')}`;
  return (
    <G>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={colorBase} stopOpacity={1} />
          <Stop offset="0.4" stopColor={colorTop} stopOpacity={1} />
          <Stop offset="1" stopColor={colorBase} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      {/* sombra */}
      <Ellipse cx={cx + 4} cy={baseY + 2} rx={w / 2 - 2} ry={6} fill="rgba(0,0,0,0.25)" />
      {/* morro */}
      <Path
        d={`M ${cx - w / 2},${baseY} Q ${cx - w / 4},${baseY - h * 0.6} ${cx},${baseY - h} Q ${cx + w / 4},${baseY - h * 0.6} ${cx + w / 2},${baseY} Z`}
        fill={`url(#${id})`}
      />
      {/* etiqueta */}
      <SvgText
        x={cx}
        y={baseY - h - 8}
        textAnchor="middle"
        fontSize={11}
        fontWeight="700"
        fill="rgba(255,255,255,0.9)"
        fontFamily="BarlowCondensed_700Bold"
      >
        {nombre.toUpperCase()}
      </SvgText>
    </G>
  );
}

// ── nubes simples ─────────────────────────────────────────────────────────────

function Nube({ x, y, escala, opacidad, color = 'white' }: { x: number; y: number; escala: number; opacidad: number; color?: string }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${escala})`} opacity={opacidad}>
      <Ellipse cx={0} cy={0} rx={28} ry={16} fill={color} />
      <Ellipse cx={-18} cy={4} rx={18} ry={12} fill={color} />
      <Ellipse cx={20} cy={5} rx={20} ry={13} fill={color} />
    </G>
  );
}

// ── luna y estrellas ──────────────────────────────────────────────────────────

function Luna({ x, y }: { x: number; y: number }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={16} fill="#fdf4c8" />
      <Circle cx={x + 8} cy={y - 6} r={13} fill="#0b1222" />
    </G>
  );
}

function Estrellas() {
  const pts = [[30, 20], [80, 15], [130, 35], [200, 12], [270, 28], [330, 10], [370, 40]];
  return (
    <G>
      {pts.map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={1.5} fill="white" fillOpacity={0.8} />
      ))}
    </G>
  );
}

function Lluvia({ intensidad }: { intensidad: 0 | 1 | 2 }) {
  if (!intensidad) return null;
  const paso = intensidad === 2 ? 18 : 32;
  const gotas = Array.from({ length: Math.floor(390 / paso) }, (_, i) => ({ x: 12 + i * paso, y: 45 + (i * 23) % 90 }));
  return (
    <G opacity={intensidad === 2 ? 0.75 : 0.6}>
      {gotas.map((g, i) => (
        <Path key={i} d={`M ${g.x},${g.y} L ${g.x - 2},${g.y + 20}`} stroke="#93c5fd" strokeWidth={1.5} />
      ))}
    </G>
  );
}

/** Copos de nieve repartidos por el cielo. */
function Copos() {
  return (
    <G>
      {Array.from({ length: 26 }, (_, i) => (
        <Circle key={i} cx={10 + (i * 37) % 380} cy={30 + (i * 53) % 130} r={i % 3 === 0 ? 2.6 : 1.8} fill="white" fillOpacity={0.95} />
      ))}
    </G>
  );
}

/** Polvo de zonda: velo ocre y rayas que corren con el viento. */
function Polvo() {
  return (
    <G>
      <Rect x={0} y={60} width={390} height={110} fill="rgba(180,120,60,0.28)" />
      {Array.from({ length: 9 }, (_, i) => (
        <Path key={i} d={`M ${(i * 61) % 360},${70 + (i * 29) % 90} q 25,-6 50,0`} stroke="rgba(120,80,40,0.55)" strokeWidth={2} fill="none" />
      ))}
    </G>
  );
}

/** Mástil con bandera: colgando si está calmo, estirada con viento. */
function Bandera({ estirada }: { estirada: boolean }) {
  return (
    <G>
      <Rect x={360} y={100} width={2.5} height={66} fill="#334155" />
      <Path d={estirada ? 'M 362,102 L 388,104 L 386,112 L 362,114 Z' : 'M 362,102 L 370,104 L 368,124 L 362,122 Z'} fill="#38bdf8" />
    </G>
  );
}

// ── relámpago ─────────────────────────────────────────────────────────────────

function Relampago({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <Path
      d="M 200,40 L 185,90 L 200,90 L 182,140 L 215,80 L 200,80 Z"
      fill="#fef08a"
      fillOpacity={0.9}
    />
  );
}

// ── componente principal ─────────────────────────────────────────────────────

export function EscenaCantera({ pilas, produccionTn, franjas, escenario: e, etiqueta, oscuro = false }: Props) {
  // Ancho real del lugar (en compu hay menú al costado), no el de la ventana entera.
  const ventana = useWindowDimensions().width;
  const [ancho, setAncho] = useState(0);
  const W = ancho || ventana;
  const h = Math.round(W * 0.62);  // proporción 390:240
  const [cieloArr, cieloAbajo] = e.cielo;

  const W0 = 390;  // viewBox base
  const H0 = 240;
  const BASE_Y = 165;  // línea de suelo de las pilas
  const FRANJA_Y = H0 - 32;

  // Distribuir pilas en el ancho disponible
  const NUM = Math.min(pilas.length, 4);
  const PASO = NUM > 0 ? Math.round(W0 / (NUM + 1)) : 0;

  const noche = e.momento === 'noche';
  const colorNube = e.nubesOscuras ? '#6b7280' : noche ? '#94a3b8' : 'white';
  const colorCamion = oscuro ? '#94a3b8' : '#475569';

  return (
    <View onLayout={(ev) => setAncho(Math.round(ev.nativeEvent.layout.width))}>
    <Svg
      width={W}
      height={h}
      viewBox={`0 0 ${W0} ${H0}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <Defs>
        <LinearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={cieloArr} />
          <Stop offset="1" stopColor={cieloAbajo} />
        </LinearGradient>
        <LinearGradient id="suelo" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={oscuro ? '#3a2410' : '#7a5230'} />
          <Stop offset="1" stopColor={oscuro ? '#1a0e06' : '#4a2810'} />
        </LinearGradient>
      </Defs>

      {/* cielo */}
      <Rect x={0} y={0} width={W0} height={BASE_Y + 10} fill="url(#cielo)" />

      {/* astros */}
      {noche && e.astro !== 'ninguno' ? <Estrellas /> : null}
      {e.astro === 'luna' ? <Luna x={320} y={35} /> : null}
      {e.astro === 'sol' ? <Circle cx={320} cy={30} r={22} fill="#fef08a" fillOpacity={e.polvo ? 0.6 : 0.9} /> : null}

      {/* nubes */}
      {e.nubes >= 1 && <Nube x={80} y={45} escala={1} opacidad={0.8} color={colorNube} />}
      {e.nubes >= 2 && <Nube x={240} y={35} escala={0.8} opacidad={0.75} color={colorNube} />}
      {e.nubes >= 3 && <Nube x={330} y={60} escala={0.9} opacidad={0.8} color={colorNube} />}

      <Lluvia intensidad={e.lluvia} />
      {e.copos ? <Copos /> : null}
      <Relampago visible={e.relampago} />

      {/* niebla */}
      {e.niebla && (
        <G>
          <Rect x={0} y={80} width={W0} height={30} fill="rgba(230,235,238,0.55)" />
          <Rect x={0} y={125} width={W0} height={35} fill="rgba(230,235,238,0.5)" />
        </G>
      )}

      {/* pilas de material */}
      {pilas.slice(0, 4).map((p, i) => {
        const cx = PASO * (i + 1);
        const hMax = 90;
        const hPila = p.maximo > 0 ? Math.max(18, Math.round((p.valor / p.maximo) * hMax)) : 18;
        const w = Math.round(W0 / (NUM + 1) * 0.75);
        const [colorTop, colorBase] = colorPila(p.nombre);
        return (
          <Pila key={p.nombre} cx={cx} baseY={BASE_Y} h={hPila} w={w} nombre={p.nombre} colorTop={colorTop} colorBase={colorBase} />
        );
      })}

      {/* suelo, con escarcha o nieve y charcos si llovió */}
      <Rect x={0} y={BASE_Y} width={W0} height={H0 - BASE_Y - 32} fill="url(#suelo)" />
      {e.escarcha ? <Rect x={0} y={BASE_Y} width={W0} height={e.copos ? 14 : 6} fill="#f1f5f9" fillOpacity={e.copos ? 0.95 : 0.8} /> : null}
      {e.charco ? <Ellipse cx={250} cy={BASE_Y + 22} rx={46} ry={5} fill="#7fa7c9" fillOpacity={0.7} /> : null}
      {e.polvo ? <Polvo /> : null}
      <Bandera estirada={e.banderaEstirada} />

      {/* camión */}
      <Camion x={20} y={BASE_Y - 2} escala={0.75} color={colorCamion} />

      {/* producción sobre el camión */}
      <SvgText
        x={68}
        y={BASE_Y - 36}
        textAnchor="middle"
        fontSize={22}
        fontWeight="800"
        fontFamily="BarlowCondensed_800ExtraBold"
        fill={oscuro ? '#fef08a' : '#fbbf24'}
      >
        {produccionTn > 0 ? `${Math.round(produccionTn)} tn` : '—'}
      </SvgText>

      {/* franja de jornada */}
      {franjas.length > 0 && (() => {
        let xAcum = 0;
        return franjas.map((f, i) => {
          const ancho = Math.round(f.proporcion * W0);
          const rect = <Rect key={i} x={xAcum} y={FRANJA_Y} width={ancho} height={28} fill={f.color} />;
          xAcum += ancho;
          return rect;
        });
      })()}

      {/* cartel: de dónde sale el clima del día */}
      {etiqueta ? (
        <G>
          <Rect x={8} y={8} width={Math.min(14 + etiqueta.length * 6.6, 300)} height={22} rx={6} fill="rgba(15,23,42,0.72)" />
          <SvgText x={15} y={23.5} fontSize={12} fontWeight="700" fill="white" fontFamily="Barlow_700Bold">{etiqueta}</SvgText>
        </G>
      ) : null}

      {/* borde inferior de la escena */}
      <Rect x={0} y={FRANJA_Y - 1} width={W0} height={1} fill="rgba(255,255,255,0.15)" />
    </Svg>
    </View>
  );
}
