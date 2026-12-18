// Achica una foto en el celular (canvas) a unos 200 KB antes de subirla. Solo corre en el navegador.
const OBJETIVO = 200_000, LADO_MAX = 1280;

export async function achicar(archivo: File): Promise<string> {
  const img = await createImageBitmap(archivo);
  const k = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(img.width * k); lienzo.height = Math.round(img.height * k);
  lienzo.getContext("2d")!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  let calidad = 0.8, url = lienzo.toDataURL("image/jpeg", calidad);
  // 4 bytes de base64 = 3 de imagen
  while (url.length * 0.75 > OBJETIVO && calidad > 0.3) { calidad -= 0.1; url = lienzo.toDataURL("image/jpeg", calidad); }
  return url;
}
