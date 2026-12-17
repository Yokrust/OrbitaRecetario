/** Lado mayor de las fotos que se suben. En la ficha se ven a 280 dp. */
const LADO = 1200;

/** Reduce la foto de la cámara (varios MB) a un JPEG que cabe en el borrador y sube rápido. */
export async function reducirFoto(archivo: Blob): Promise<string> {
  const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const k = Math.min(1, LADO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * k);
  lienzo.height = Math.round(imagen.height * k);
  const ctx = lienzo.getContext("2d")!;
  // Un PNG transparente no debe quedar en negro.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  return lienzo.toDataURL("image/jpeg", 0.82);
}
