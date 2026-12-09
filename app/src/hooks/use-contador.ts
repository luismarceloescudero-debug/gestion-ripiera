import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Un número que "cuenta" desde 0 hasta su valor (700 ms). Si el sistema pide menos movimiento, muestra el valor directo. */
export function useContador(objetivo: number, duracion = 700): number {
  const [valor, setValor] = useState(0);
  useEffect(() => {
    let vivo = true;
    let reloj: ReturnType<typeof setInterval> | undefined;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reducir) => {
        if (!vivo) return;
        if (reducir || objetivo === 0) { setValor(objetivo); return; }
        const inicio = Date.now();
        reloj = setInterval(() => {
          const p = Math.min((Date.now() - inicio) / duracion, 1);
          setValor(objetivo * (1 - Math.pow(1 - p, 3)));
          if (p >= 1 && reloj) clearInterval(reloj);
        }, 32);
      });
    return () => { vivo = false; if (reloj) clearInterval(reloj); };
  }, [objetivo, duracion]);
  return valor;
}
