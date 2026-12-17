/** Minúsculas y sin acentos: «Café» y «cafe» encuentran lo mismo. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

const numero = new Intl.NumberFormat("es", { maximumFractionDigits: 1 });

export function formatearNumero(n: number): string {
  return numero.format(n);
}

/** Segundos de extracción: «28 s» o «3:00 min» para los filtrados. */
export function formatearSegundos(s: number): { valor: string; unidad: string } {
  if (s < 100) return { valor: formatearNumero(s), unidad: "s" };
  const min = Math.floor(s / 60);
  const resto = Math.round(s % 60);
  return { valor: `${min}:${String(resto).padStart(2, "0")}`, unidad: "min" };
}

/** Minutos de infusión: «10 min» o «18 h» para el cold brew. */
export function formatearMinutos(m: number): { valor: string; unidad: string } {
  if (m >= 120) return { valor: formatearNumero(m / 60), unidad: "h" };
  return { valor: formatearNumero(m), unidad: "min" };
}

export function horaCorta(fecha: Date): string {
  return fecha.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** «avena, almendra y deslactosada». */
export function listaHumana(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

const lista = new Intl.ListFormat("es", { type: "conjunction" });

/** «8, 12 y 16 oz». */
export function tamanosEnTexto(tamanos: number[]): string {
  return `${lista.format([...tamanos].sort((a, b) => a - b).map(String))}\u00a0oz`;
}

/** Espacio duro entre número y unidad en textos libres: «16 oz» no se parte en dos líneas. */
export function unidadesDuras(texto: string): string {
  return texto
    .replace(/(\d) (?=(?:ml|g|l|oz|cm|°C|s|min|h|%)(?![\p{L}]))/gu, "$1\u00a0")
    .replace(/ \/ /g, "\u00a0/ "); // «8 / 12 / 16»: la barra no empieza línea
}

/** «1½ piezas» en lo que se cuenta; «0,5 g» en lo que se pesa o se mide. */
export function formatearCantidad(n: number, unidad: string): string {
  if (unidad === "g" || unidad === "ml" || n % 1 !== 0.5) return formatearNumero(n);
  return `${Math.floor(n) || ""}½`;
}

const diaYMes = new Intl.DateTimeFormat("es", { day: "numeric", month: "long" });

/** «hoy a las 17:20», «ayer a las 9:05», «el 12 de diciembre a las 17:20». */
export function cuandoFue(fecha: Date, ahora = new Date()): string {
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((dia(ahora) - dia(fecha)) / 86_400_000);
  const cuando = dias === 0 ? "hoy" : dias === 1 ? "ayer" : `el ${diaYMes.format(fecha)}`;
  return `${cuando} a las ${horaCorta(fecha)}`;
}
