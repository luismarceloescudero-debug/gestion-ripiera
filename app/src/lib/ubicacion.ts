/** Ubicación del aparato (botón «clima donde estoy»). Sin librerías: usa navigator.geolocation. No se guarda ni se manda a la base. */
export type GeoNavegador = {
  getCurrentPosition: (
    ok: (p: { coords: { latitude: number; longitude: number } }) => void,
    error: (e: { code: number }) => void,
    opciones?: { timeout?: number; maximumAge?: number },
  ) => void;
};
export type Ubicacion = { lat: number; lon: number } | { error: 'permiso' | 'no-disponible' | 'tiempo' | 'sin-soporte' };

/** Pide la ubicación. Nunca lanza: sin permiso, sin soporte o con error devuelve el motivo. */
export function pedirUbicacion(geo: GeoNavegador | undefined = (globalThis as { navigator?: { geolocation?: GeoNavegador } }).navigator?.geolocation): Promise<Ubicacion> {
  return new Promise((resolver) => {
    if (!geo) return resolver({ error: 'sin-soporte' });
    try {
      geo.getCurrentPosition(
        (p) => resolver({ lat: p.coords.latitude, lon: p.coords.longitude }),
        (e) => resolver({ error: e.code === 1 ? 'permiso' : e.code === 3 ? 'tiempo' : 'no-disponible' }),
        { timeout: 20_000, maximumAge: 300_000 },
      );
    } catch {
      resolver({ error: 'no-disponible' });
    }
  });
}
