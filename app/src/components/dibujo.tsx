import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

export type NombreDibujo =
  | 'hoy' | 'historico' | 'equipos' | 'flota' | 'pesadas' | 'hormigon' | 'chat' | 'revisar'
  | 'camion' | 'balanza' | 'pala' | 'lluvia' | 'llave' | 'reloj' | 'grafico' | 'alerta';

/**
 * Dibujo técnico en color: trazo fino con cotas (marcas de medida) y una parte rellena con el color de acento.
 * Un solo estilo para toda la app: 48x48, trazo de 2.
 */
export function Dibujo({ nombre, tamano = 40, trazo = '#14181f', acento = '#ffc400' }: { nombre: NombreDibujo; tamano?: number; trazo?: string; acento?: string }) {
  const p = { stroke: trazo, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const relleno = { ...p, fill: acento, fillOpacity: 0.9 };
  const suave = { ...p, fill: acento, fillOpacity: 0.35 };
  const rueda = (cx: number) => (
    <>
      <Circle cx={cx} cy={36} r={4.5} {...p} fill={trazo} fillOpacity={0.15} />
      <Circle cx={cx} cy={36} r={1.2} fill={trazo} />
    </>
  );
  const dibujos: Record<NombreDibujo, React.ReactNode> = {
    camion: (
      <>
        <Path d="M6 15 L28 15 L31 29 L6 29 Z" {...relleno} />
        <Path d="M31 21 L38 21 L43 28 L43 32 L31 32 Z" {...p} />
        <Line x1={4} y1={32} x2={44} y2={32} {...p} />
        <Line x1={6} y1={9} x2={28} y2={9} {...p} strokeWidth={1.2} />
        <Line x1={6} y1={7} x2={6} y2={11} {...p} strokeWidth={1.2} />
        <Line x1={28} y1={7} x2={28} y2={11} {...p} strokeWidth={1.2} />
        {rueda(12)}{rueda(24)}{rueda(38)}
      </>
    ),
    balanza: (
      <>
        <Rect x={6} y={30} width={36} height={6} rx={1} {...relleno} />
        <Line x1={10} y1={36} x2={10} y2={41} {...p} />
        <Line x1={38} y1={36} x2={38} y2={41} {...p} />
        <Line x1={4} y1={41} x2={44} y2={41} {...p} />
        <Circle cx={24} cy={16} r={11} {...suave} />
        <Line x1={24} y1={16} x2={30} y2={10} {...p} />
        <Line x1={24} y1={6} x2={24} y2={8} {...p} strokeWidth={1.2} />
        <Line x1={14} y1={16} x2={16} y2={16} {...p} strokeWidth={1.2} />
        <Line x1={32} y1={16} x2={34} y2={16} {...p} strokeWidth={1.2} />
      </>
    ),
    pala: (
      <>
        <Path d="M10 26 L14 20 L30 20 L30 32 L10 32 Z" {...p} />
        <Rect x={16} y={22} width={8} height={6} {...suave} />
        <Path d="M30 26 L38 16 L42 16" {...p} />
        <Path d="M40 16 L46 16 L45 27 L37 27 Z" {...relleno} />
        {rueda(16)}{rueda(30)}
        <Line x1={4} y1={41} x2={46} y2={41} {...p} strokeWidth={1.2} />
      </>
    ),
    lluvia: (
      <>
        <Path d="M13 27 A7 7 0 0 1 14 13 A10 10 0 0 1 33 15 A6.5 6.5 0 0 1 34 27 Z" {...relleno} />
        <Line x1={15} y1={32} x2={13} y2={40} {...p} />
        <Line x1={24} y1={32} x2={22} y2={40} {...p} />
        <Line x1={33} y1={32} x2={31} y2={40} {...p} />
      </>
    ),
    llave: (
      <>
        <Path d="M30 7 A9 9 0 0 0 21 19 L8 32 A3.6 3.6 0 0 0 14 38 L27 25 A9 9 0 0 0 39 17 L33 22 L26 15 Z" {...relleno} />
        <Circle cx={11} cy={35} r={1.3} fill={trazo} />
      </>
    ),
    reloj: (
      <>
        <Circle cx={24} cy={24} r={16} {...suave} />
        <Line x1={24} y1={8} x2={24} y2={11} {...p} />
        <Line x1={24} y1={37} x2={24} y2={40} {...p} />
        <Line x1={8} y1={24} x2={11} y2={24} {...p} />
        <Line x1={37} y1={24} x2={40} y2={24} {...p} />
        <Line x1={24} y1={24} x2={24} y2={14} {...p} />
        <Line x1={24} y1={24} x2={31} y2={28} {...p} />
      </>
    ),
    grafico: (
      <>
        <Path d="M8 8 V40 H42" {...p} />
        <Rect x={14} y={27} width={6} height={13} {...relleno} />
        <Rect x={24} y={18} width={6} height={22} {...relleno} />
        <Rect x={34} y={11} width={6} height={29} {...relleno} />
      </>
    ),
    hormigon: (
      <>
        <Path d="M8 22 L28 14 L35 31 L11 31 Z" {...relleno} />
        <Path d="M35 25 L42 25 L45 32 L35 32 Z" {...p} />
        <Line x1={4} y1={32} x2={46} y2={32} {...p} />
        <Line x1={14} y1={24} x2={22} y2={30} {...p} strokeWidth={1.2} />
        {rueda(14)}{rueda(28)}{rueda(40)}
      </>
    ),
    chat: (
      <>
        <Path d="M7 9 H41 V30 H23 L14 39 V30 H7 Z" {...suave} />
        <Line x1={14} y1={17} x2={34} y2={17} {...p} />
        <Line x1={14} y1={23} x2={27} y2={23} {...p} />
      </>
    ),
    revisar: (
      <>
        <Circle cx={21} cy={21} r={12} {...suave} />
        <Line x1={30} y1={30} x2={41} y2={41} {...p} strokeWidth={3.2} />
        <Line x1={21} y1={14} x2={21} y2={22} {...p} />
        <Circle cx={21} cy={27} r={1.3} fill={trazo} />
      </>
    ),
    alerta: (
      <>
        <Path d="M24 6 L44 40 L4 40 Z" {...relleno} />
        <Line x1={24} y1={18} x2={24} y2={29} {...p} />
        <Circle cx={24} cy={34} r={1.5} fill={trazo} />
      </>
    ),
    hoy: (
      <>
        <Rect x={7} y={12} width={34} height={28} rx={3} {...p} />
        <Path d="M7 20 H41" {...p} />
        <Line x1={16} y1={7} x2={16} y2={15} {...p} />
        <Line x1={32} y1={7} x2={32} y2={15} {...p} />
        <Circle cx={24} cy={30} r={5.5} {...relleno} />
      </>
    ),
    historico: (
      <>
        <Path d="M8 8 V40 H42" {...p} />
        <Path d="M12 32 L21 22 L28 28 L40 12" {...p} />
        <Circle cx={40} cy={12} r={3} {...relleno} />
      </>
    ),
    equipos: (
      <>
        <Path d="M30 7 A9 9 0 0 0 21 19 L8 32 A3.6 3.6 0 0 0 14 38 L27 25 A9 9 0 0 0 39 17 L33 22 L26 15 Z" {...relleno} />
      </>
    ),
    flota: (
      <>
        <Path d="M6 15 L28 15 L31 29 L6 29 Z" {...relleno} />
        <Path d="M31 21 L38 21 L43 28 L43 32 L31 32 Z" {...p} />
        <Line x1={4} y1={32} x2={44} y2={32} {...p} />
        {rueda(12)}{rueda(24)}{rueda(38)}
      </>
    ),
    pesadas: (
      <>
        <Rect x={6} y={30} width={36} height={6} rx={1} {...relleno} />
        <Line x1={4} y1={41} x2={44} y2={41} {...p} />
        <Circle cx={24} cy={16} r={11} {...suave} />
        <Line x1={24} y1={16} x2={30} y2={10} {...p} />
      </>
    ),
  };
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 48 48">
      {dibujos[nombre]}
    </Svg>
  );
}
