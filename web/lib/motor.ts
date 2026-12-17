/**
 * El vaso que se mueve (design/v3/README.md → «Movimiento»; prototipo en design/v3/movimiento.html).
 * Dibuja dentro de un <g> fotograma a fotograma, fuera de React: así un toque nunca espera a que
 * acabe lo anterior. Medidas en dp desde la esquina del <svg>.
 */
import { anchoEn, dibujoDe, type DatosVaso } from "./forma";

export interface CapaViva {
  clave: string;
  /** Más de uno si son alternativas de distinto color. */
  colores: string[];
  /** Alto al que tiene que llegar (dp). */
  alto: number;
  opacidad: number;
  /** La espuma lleva borde por dentro, o no se distingue de la leche. */
  borde: boolean;
  /** Hielo y piezas caen en cubos; el resto, en chorro. */
  solido: boolean;
}

export interface EstadoVaso {
  id: string;
  escala: number;
  cx: number;
  /** Altura de la boca. */
  boca: number;
  /** De abajo arriba. */
  capas: CapaViva[];
  /** Insumos sin capa (piezas, sobres, adornos): solo se ven caer. */
  sueltos: { clave: string; color: string }[];
  seleccion: string | null;
  /** Sin vaso elegido: solo la silueta, apagada. */
  tenue: boolean;
  tapa: boolean;
}

export const TIEMPOS = {
  caida: 180, capa: 320, onda: 520, cantidad: 160, vaso: 320, pieza: 260, tapa: 240, rebote: 120, fundido: 120,
  despensa: 240, estante: 160, aFicha: 360,
} as const;
const T = TIEMPOS;
const N = 48;
const sale = (t: number) => 1 - (1 - t) ** 3;
const entra = (t: number) => t * t;
const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;

/** Altura de la que cae lo que se echa en la barra: justo bajo los controles de arriba. */
export const DESDE_POR_DEFECTO = 144;

export const menosMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Forma { alto: number; interior: number; boca: number; cx: number; k: number; ext: number[]; int: number[] }
interface Capa extends CapaViva { h: number; ya: boolean; onda: number; funde: number; sale?: boolean }
interface Tarea { t0: number; ms: number; paso: (t: number) => void; fin?: (ahora: number) => void }

const formaDe = (v: DatosVaso, e: EstadoVaso): Forma => ({
  alto: v.alto * e.escala,
  interior: v.interior.alto * e.escala,
  boca: e.boca,
  cx: e.cx,
  k: e.escala,
  ext: v.perfil.exterior.map((x) => x * e.escala),
  int: v.perfil.interior.map((x) => x * e.escala),
});

const entreFormas = (a: Forma, b: Forma, t: number): Forma => ({
  alto: mezcla(a.alto, b.alto, t),
  interior: mezcla(a.interior, b.interior, t),
  boca: mezcla(a.boca, b.boca, t),
  cx: mezcla(a.cx, b.cx, t),
  k: b.k,
  ext: a.ext.map((x, i) => mezcla(x, b.ext[i], t)),
  int: a.int.map((x, i) => mezcla(x, b.int[i], t)),
});

export class MotorVaso {
  private e: EstadoVaso | null = null;
  private v: DatosVaso | null = null;
  private forma: Forma | null = null;
  private capas: Capa[] = [];
  private tareas = new Set<Tarea>();
  private alturas: Tarea | null = null;
  private paso: Tarea | null = null;
  private efectos: ((ahora: number, superficie: number) => string)[] = [];
  private cuadro = 0;
  private cambiando = false;
  private accesorios = 1;
  private tapa = 0;

  /** `desde`: altura de la que cae lo que se echa, justo bajo los controles de arriba. `uid` distingue los recortes en la página. */
  constructor(private g: SVGGElement, private uid: string, public desde = DESDE_POR_DEFECTO) {}

  destruir() {
    cancelAnimationFrame(this.cuadro);
    this.tareas.clear();
    this.cuadro = 0;
  }

  pon(e: EstadoVaso, animar: boolean) {
    const v = dibujoDe(e.id);
    if (!v) return;
    const antes = this.e;
    const otroVaso = antes !== null && antes.id !== e.id;
    const mover = animar && antes !== null && !menosMovimiento();
    const habia = new Set([...(antes?.capas ?? []), ...(antes?.sueltos ?? [])].map((c) => c.clave));
    this.e = e;
    this.v = v;
    this.tapa = e.tapa ? 1 : 0;

    const previas = new Map(this.capas.map((c) => [c.clave, c]));
    const ahora = performance.now();
    const nuevas: Capa[] = [];
    const siguientes = e.capas.map((c): Capa => {
      const previa = previas.get(c.clave);
      if (previa) return Object.assign(previa, c, { sale: false });
      const capa: Capa = { ...c, h: 0, ya: !mover, onda: 0, funde: 0 };
      if (antes && animar) nuevas.push(capa);
      return capa;
    });
    // Las que se quitan bajan a cero en su sitio antes de irse.
    if (mover)
      this.capas.forEach((c, i) => {
        if (!e.capas.some((x) => x.clave === c.clave)) siguientes.splice(i, 0, Object.assign(c, { alto: 0, ya: true, sale: true }));
      });
    this.capas = siguientes;

    const meta = formaDe(v, e);
    if (!mover) {
      this.tareas.clear();
      this.efectos = [];
      this.paso = this.alturas = null;
      this.cambiando = false;
      this.accesorios = 1;
      this.forma = meta;
      for (const c of this.capas) Object.assign(c, { h: c.alto, ya: true, onda: 0 });
      // Movimiento reducido: la capa aparece a su altura con un fundido.
      if (nuevas.length) {
        for (const c of nuevas) c.funde = ahora;
        this.corre(T.fundido, () => {});
      }
      this.pinta(ahora);
      return;
    }

    if (otroVaso) {
      const desde = this.forma!;
      if (this.paso) this.tareas.delete(this.paso);
      this.cambiando = true;
      this.accesorios = 0;
      this.paso = this.corre(
        T.vaso,
        (t) => {
          this.forma = entreFormas(desde, meta, sale(t));
          this.accesorios = Math.max(0, (t - 0.5) * 2);
        },
        () => {
          this.forma = meta;
          this.accesorios = 1;
          this.cambiando = false;
          this.paso = null;
        },
      );
    } else if (!this.paso) this.forma = meta;

    this.ajusta(otroVaso ? T.vaso : T.cantidad);
    for (const c of nuevas) {
      // Si ya estaba sin capa (una pieza que ahora se mide), no vuelve a caer.
      if (habia.has(c.clave)) this.llega(c);
      else this.echa(c.colores[0], c.solido, c);
    }
    for (const s of e.sueltos) if (!habia.has(s.clave)) this.echa(s.color, true);
    this.pinta(ahora);
  }

  /** La tapa baja y asienta. Solo en los de para llevar. */
  tapar(): Promise<void> {
    if (!this.v?.tapa) return Promise.resolve();
    if (menosMovimiento()) {
      this.tapa = 1;
      this.pinta(performance.now());
      return Promise.resolve();
    }
    return new Promise((listo) => {
      this.corre(
        T.tapa,
        (t) => (this.tapa = entra(t)),
        () =>
          this.corre(
            T.rebote,
            (t) => (this.tapa = 1 + 0.06 * Math.sin(t * Math.PI)),
            () => {
              this.tapa = 1;
              listo();
            },
          ),
      );
    });
  }

  private corre(ms: number, paso: Tarea["paso"], fin?: Tarea["fin"]): Tarea {
    const t: Tarea = { t0: performance.now(), ms, paso, fin };
    this.tareas.add(t);
    this.cuadro ||= requestAnimationFrame(this.bucle);
    return t;
  }

  private bucle = (ahora: number) => {
    for (const t of [...this.tareas]) {
      if (!this.tareas.has(t)) continue;
      const x = Math.min(1, Math.max(0, (ahora - t.t0) / t.ms));
      t.paso(x);
      if (x >= 1) {
        this.tareas.delete(t);
        t.fin?.(ahora);
      }
    }
    this.pinta(ahora);
    this.cuadro = this.tareas.size || this.capas.some((c) => c.onda) ? requestAnimationFrame(this.bucle) : 0;
  };

  /** Una sola animación de alturas a la vez: la nueva sale de donde iba la anterior. */
  private ajusta(ms: number) {
    const capas = this.capas;
    const de = capas.map((c) => c.h);
    const a = capas.map((c) => (c.ya ? c.alto : 0));
    if (this.alturas) this.tareas.delete(this.alturas);
    this.alturas = this.corre(
      ms,
      (t) => capas.forEach((c, i) => (c.h = mezcla(de[i], a[i], sale(t)))),
      () => {
        this.alturas = null;
        this.capas = this.capas.filter((c) => !c.sale);
      },
    );
  }

  private llega(c: Capa) {
    c.ya = true;
    this.ajusta(T.capa);
  }

  private echa(color: string, solido: boolean, capa?: Capa) {
    const t0 = performance.now();
    const { desde } = this;
    const quitar = (efecto: (ahora: number, superficie: number) => string) => (ahora: number) => {
      this.efectos = this.efectos.filter((x) => x !== efecto);
      if (capa) capa.onda = ahora;
    };
    if (solido) {
      const cubos = (ahora: number, superficie: number) =>
        [-34, 6, 40]
          .map((dx, i) => {
            const t = Math.min(1, Math.max(0, (ahora - t0 - i * 50) / T.pieza));
            if (t <= 0 || t >= 1) return "";
            const x = this.forma!.cx + dx;
            return `<rect x="${x - 12}" y="${mezcla(desde + 8, superficie - 18, entra(t))}" width="24" height="24" rx="4" fill="${color}" transform="rotate(${(i - 1) * 18 * (1 - t)} ${x} ${mezcla(desde + 8, superficie, entra(t))})"/>`;
          })
          .join("");
      this.efectos.push(cubos);
      this.corre(T.pieza, () => {}, () => capa && this.llega(capa));
      this.corre(T.pieza + 120, () => {}, quitar(cubos));
      return;
    }
    // El chorro baja, llena y se corta en los últimos 90 ms.
    const total = T.caida + T.capa;
    const chorro = (ahora: number, superficie: number) => {
      const t = ahora - t0;
      const corta = Math.max(0, (t - total + 90) / 90);
      if (corta >= 1) return "";
      const abajo = mezcla(desde, superficie, entra(Math.min(1, t / T.caida)));
      const arriba = mezcla(desde, superficie, corta);
      return `<rect x="${this.forma!.cx - 7}" y="${arriba}" width="14" height="${Math.max(0, abajo - arriba)}" rx="7" fill="${color}"/>`;
    };
    this.efectos.push(chorro);
    this.corre(T.caida, () => {}, () => capa && this.llega(capa));
    this.corre(total, () => {}, quitar(chorro));
  }

  private pinta(ahora: number) {
    const { forma: F, v, e } = this;
    if (!F || !v || !e) return;
    const acero = e.tenue ? "var(--color-linea)" : "var(--color-acero)";
    const tr = `translate(${F.cx} ${F.boca}) scale(${F.k})`;
    const linea = (d: string) =>
      `<path d="${d}" fill="none" stroke="${acero}" stroke-width="2" vector-effect="non-scaling-stroke"/>`;

    // Accesorios que van por detrás del líquido.
    let s = `<g transform="${tr}" opacity="${this.accesorios}">${[...(v.asa ?? []), ...(v.funda ?? []), v.plato, v.pie]
      .filter((d): d is string => Boolean(d))
      .map(linea)
      .join("")}</g>`;

    const recorte = `${this.uid}-interior`;
    s += this.cambiando
      ? "<g>"
      : `<clipPath id="${recorte}"><path transform="${tr}" d="${v.interior_d}"/></clipPath><g clip-path="url(#${recorte})">`;
    const sobra = this.cambiando ? 0 : 12; // el recorte da la forma exacta
    let y = F.interior;
    let sinRecorte = "";
    let debajo: Capa | null = null;
    const ultima = this.capas.findLastIndex((c) => c.h > 0.5);
    this.capas.forEach((c, i) => {
      if (c.h <= 0.01) return;
      const arriba = y - c.h;
      const lado = (extra: number, a = arriba, b = y) =>
        Array.from({ length: 25 }, (_, j) => {
          const z = mezcla(a, b, 1 - (1 - j / 24) ** 2.2);
          return [anchoEn(F.int, F.interior, z) + extra, F.boca + z];
        });
      const puntos = lado(sobra);
      const [ancho, yTapa] = puntos[0];
      let tapa = ` L ${F.cx + ancho} ${yTapa}`;
      // Onda: solo en la superficie de la última capa.
      if (c.onda && i === ultima) {
        const t = (ahora - c.onda) / T.onda;
        if (t < 1) {
          const a = 7 * (1 - t) ** 2 * Math.cos(t * Math.PI * 5);
          tapa = ` Q ${F.cx - ancho / 2} ${yTapa - a} ${F.cx} ${yTapa} Q ${F.cx + ancho / 2} ${yTapa + a} ${F.cx + ancho} ${yTapa}`;
        } else c.onda = 0;
      } else if (c.onda) c.onda = 0;
      const funde = c.funde ? Math.min(1, (ahora - c.funde) / T.fundido) : 1;
      if (funde >= 1) c.funde = 0;
      const derecha = puntos.slice(1).map(([x, z]) => `L ${F.cx + x} ${z}`).join(" ");
      const izquierda = puntos.slice(1).reverse().map(([x, z]) => `L ${F.cx - x} ${z}`).join(" ");
      const opacidad = c.opacidad * funde;
      s += `<path fill="${c.colores[0]}" opacity="${opacidad}" d="M ${F.cx - ancho} ${yTapa}${tapa} ${derecha} ${izquierda} Z"/>`;
      // Alternativas de distinto color: la capa se parte en vertical.
      if (c.colores[1])
        s += `<path fill="${c.colores[1]}" opacity="${opacidad}" d="M ${F.cx} ${yTapa} L ${F.cx + ancho} ${yTapa} ${derecha} L ${F.cx} ${F.boca + y} Z"/>`;
      if (debajo && debajo.colores.join() === c.colores.join())
        s += `<path stroke="var(--color-superficie)" stroke-width="2" d="M ${F.cx - ancho} ${F.boca + y} L ${F.cx + ancho} ${F.boca + y}"/>`;
      const borde = (grosor: number, color: string) => {
        const p = lado(-grosor / 2, arriba + grosor / 2, y - grosor / 2);
        return `<path fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linejoin="round" d="M ${p.map(([x, z]) => `${F.cx + x} ${z}`).join(" L ")} L ${[...p].reverse().map(([x, z]) => `${F.cx - x} ${z}`).join(" L ")} Z"/>`;
      };
      if (c.borde) sinRecorte += borde(1, "var(--color-borde-control)");
      if (c.clave === e.seleccion) sinRecorte += borde(2, "var(--color-tostado)");
      y = arriba;
      debajo = c;
    });
    s += `</g>${sinRecorte}`;
    for (const efecto of this.efectos) s += efecto(ahora, F.boca + y);

    if (this.cambiando) {
      const p = F.ext.map((x, i) => [x, F.boca + (F.alto * i) / N]);
      s += `<path fill="none" stroke="${acero}" stroke-width="2" stroke-linejoin="round" d="M ${p.map(([x, z]) => `${F.cx + x} ${z}`).join(" L ")} L ${[...p].reverse().map(([x, z]) => `${F.cx - x} ${z}`).join(" L ")}"/>`;
    } else s += `<g transform="${tr}">${linea(v.contorno)}</g>`;

    if (v.tapa && this.tapa > 0) {
      const baja = (1 - this.tapa) * -90;
      s += `<g transform="translate(0 ${baja}) ${tr}" opacity="${Math.min(1, this.tapa * 2) * this.accesorios}">${v.popote ? linea(v.popote) : ""}<path d="${v.tapa}" fill="var(--color-superficie)" stroke="${acero}" stroke-width="2" vector-effect="non-scaling-stroke"/></g>`;
    }
    // Solo hay números y colores de la app: nada de lo que se escribe en el formulario llega aquí.
    this.g.innerHTML = s;
  }
}
