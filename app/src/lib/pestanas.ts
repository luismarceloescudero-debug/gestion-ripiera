/** Cuanto hay que desplazar la barra de pestañas para que la activa quede centrada, sin pasarse de los bordes. */
export function desplazamientoPestana(indice: number, anchoPestana: number, total: number, visible: number): number {
  const maximo = Math.max(0, total * anchoPestana - visible);
  const centrada = indice * anchoPestana + anchoPestana / 2 - visible / 2;
  return Math.min(maximo, Math.max(0, centrada));
}
