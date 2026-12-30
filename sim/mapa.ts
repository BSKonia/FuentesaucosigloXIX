/** Mapa: altura del suelo, muros, calles y barro. x al este, y al norte, en metros. No sabe nada de la pantalla. */
export interface Rejilla { archivo: string; x: number; y: number; paso: number; nx: number; ny: number; escala: number }
export interface DatosRelieve { base: number; zona: Rejilla; fino: Rejilla; lejos: Rejilla }
export type P2 = [number, number];
export interface Calle { id: string; nombre: string; clase: 'DOC' | 'VER' | 'INV'; puntos: P2[]; ancho?: number; ancho_medio: number; libre?: boolean }
export interface Torre { punto: P2; lado: number; alto: number; tipo?: string }
export interface Volumen { de: string; que: string; base?: number; alero: number; cumbre: number; cuatro?: boolean; p: P2[] }
export interface DatosVilla {
  casas: { p: P2[]; h: number; id?: string }[]; tapias: P2[][]; calles: Calle[];
  singulares: { id: string; nombre: string; punto: P2; alto: number; torre?: Torre }[];
  soportales?: [P2, P2][]; fuentes?: P2[]; pozos?: P2[]; iglesias?: Volumen[];
  barro: { punto: P2; radio: P2; giro: number; hondo: number }[];
}
export type Suelo = 'camino' | 'calle' | 'campo';
export interface Contacto { nx: number; ny: number; hondo: number }
export interface CercaCalle { calle: number; s: number; d: number; tx: number; ty: number; x: number; y: number }

const bilineal = (a: Int16Array, r: Rejilla, base: number, x: number, y: number): number => {
  const u = Math.min(Math.max((x - r.x) / r.paso, 0), r.nx - 1.001), v = Math.min(Math.max((y - r.y) / r.paso, 0), r.ny - 1.001);
  const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * r.nx + i;
  return base + ((a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + r.nx] * (1 - f) + a[k + r.nx + 1] * f) * g) / r.escala;
};
const CEL = 6;
const clave = (i: number, j: number): number => (i + 4096) * 8192 + (j + 4096);

/** Casillas por las que pasa un muro. */
function casillas(a: P2, b: P2): number[] { const i0 = Math.floor(Math.min(a[0], b[0]) / CEL - .1), i1 = Math.floor(Math.max(a[0], b[0]) / CEL + .1), j0 = Math.floor(Math.min(a[1], b[1]) / CEL - .1), j1 = Math.floor(Math.max(a[1], b[1]) / CEL + .1), o: number[] = []; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) o.push(clave(i, j)); return o; }
/** Contorno de San Juan a ras de suelo, con la fachada recta: en el Catastro lleva una muesca bajo la espadaña. */
const JUAN: P2[] = [[571.6, 393.6], [606.61, 395.57], [605.38, 418.92], [570.1, 416.8]];
export class Mapa {
  readonly muros = new Map<number, number[]>();
  readonly seg: number[] = [];
  private readonly muestras = new Map<number, number[]>();
  private readonly pts: CercaCalle[] = [];
  readonly largos: number[] = [];
  readonly rel: DatosRelieve; readonly villa: DatosVilla;
  private readonly zona: Int16Array; private readonly fino: Int16Array; private readonly lejano: Int16Array;

  constructor(rel: DatosRelieve, zona: Int16Array, fino: Int16Array, lejano: Int16Array, villa: DatosVilla) {
    this.tapias = villa.tapias.map((t) => [...t]); this.rel = rel; this.zona = zona; this.fino = fino; this.lejano = lejano; this.villa = villa;
    for (const c of villa.casas) { const q = c.id === 'san-juan' ? JUAN : c.p; for (let i = 0; i < q.length; i++) this.muro(q[i], q[(i + 1) % q.length]); }
    for (const t of villa.tapias) for (let i = 1; i < t.length; i++) this.muro(t[i - 1], t[i]);
    // Las torres van sobre las iglesias: por debajo se pasa
    for (const [x, y] of this.pilares()) { const l = .2; this.cerrar([[x - l, y - l], [x + l, y - l], [x + l, y + l], [x - l, y + l]]); }
    for (const [x, y] of villa.fuentes ?? []) this.cerrar([[x - 2.6, y - 1.1], [x + 2.6, y - 1.1], [x + 2.6, y + 1.1], [x - 2.6, y + 1.1]]);
    villa.calles.forEach((c, n) => {
      let s = 0;
      for (let i = 1; i < c.puntos.length; i++) {
        const [ax, ay] = c.puntos[i - 1], [bx, by] = c.puntos[i], l = Math.hypot(bx - ax, by - ay), tx = (bx - ax) / l, ty = (by - ay) / l;
        for (let d = 0; d < l; d += 1) {
          const x = ax + tx * d, y = ay + ty * d, k = clave(Math.floor(x / 10), Math.floor(y / 10));
          let v = this.muestras.get(k); if (!v) this.muestras.set(k, (v = []));
          v.push(this.pts.length); this.pts.push({ calle: n, s: s + d, d: 0, tx, ty, x, y });
        }
        s += l;
      }
      this.largos.push(s);
    });
  }
  private muro(a: P2, b: P2): number {
    const n = this.seg.length; this.seg.push(a[0], a[1], b[0], b[1]);
    for (const k of casillas(a, b)) { const v = this.muros.get(k); if (v) v.push(n); else this.muros.set(k, [n]); }
    return n;
  }
  /** Pilares de los soportales: a 3 m de la fachada, cada 3 m más o menos. */
  pilares(): P2[] { const o: P2[] = []; for (const [a, b] of this.villa.soportales ?? []) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 3.1), [nx, ny] = Mapa.normal(a, b); for (let i = 0; i <= n; i++) o.push([a[0] + (b[0] - a[0]) * i / n + nx * 3, a[1] + (b[1] - a[1]) * i / n + ny * 3]); } return o; }
  /** Hacia la plaza: a la derecha de la línea del soportal. */
  static normal(a: P2, b: P2): P2 { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }
  /** Añade un obstáculo cerrado: un pozo, una cruz, un tronco. */
  cerrar(p: P2[]): number[] { return p.map((a, i) => this.muro(a, p[(i + 1) % p.length])); }
  /** Quita muros puestos con cerrar(). */
  abrir(ns: number[]): void { if (!ns.length) return; for (const n of ns) { const s = this.seg; for (const k of casillas([s[n], s[n + 1]], [s[n + 2], s[n + 3]])) { const v = this.muros.get(k), i = v ? v.indexOf(n) : -1; if (i >= 0) v!.splice(i, 1); } } }
  /** Abre un paso de ancho `an` en el muro que pasa por el punto. */
  partir([x, y]: P2, an: number): boolean {
    for (const n of new Set(this.muros.get(clave(Math.floor(x / CEL), Math.floor(y / CEL))) ?? [])) { const [ax, ay, bx, by] = this.seg.slice(n, n + 4), l = Math.hypot(bx - ax, by - ay) || 1, tx = (bx - ax) / l, ty = (by - ay) / l, s = (x - ax) * tx + (y - ay) * ty; if (Math.abs((y - ay) * tx - (x - ax) * ty) > .04 || s < an / 2 || s > l - an / 2) continue; this.abrir([n]); this.muro([ax, ay], [ax + tx * (s - an / 2), ay + ty * (s - an / 2)]); this.muro([ax + tx * (s + an / 2), ay + ty * (s + an / 2)], [bx, by]); return true; } return false;
  }
  /** Abre los huecos de los portillos en las tapias, en los muros y en el dibujo. */
  portillos<T extends { portillo: P2; fuera: P2 }>(l: T[], an: number): { c: T; en: P2; nx: number; ny: number }[] {
    return l.map((c) => {
      const [x, y] = c.portillo; let m = .5, k = -1, j = 0, en: P2 = [x, y], tx = 0, ty = 0;
      this.tapias.forEach((t, n) => { for (let i = 1; i < t.length; i++) { const [ax, ay] = t[i - 1], l = Math.hypot(t[i][0] - ax, t[i][1] - ay) || 1, ux = (t[i][0] - ax) / l, uy = (t[i][1] - ay) / l, s = Math.max(0, Math.min(l, (x - ax) * ux + (y - ay) * uy)), d = Math.hypot(x - ax - ux * s, y - ay - uy * s); if (d < m) { m = d; k = n; j = i; en = [ax + ux * s, ay + uy * s]; tx = ux; ty = uy; } } });
      if (k >= 0) { this.partir(en, an); const t = this.tapias[k], h = an / 2; this.tapias[k] = [...t.slice(0, j), [en[0] - tx * h, en[1] - ty * h]]; this.tapias.push([[en[0] + tx * h, en[1] + ty * h], ...t.slice(j)]); this.origen.set(this.tapias.length - 1, this.origen.get(k) ?? k); }
      const s = Math.sign((c.fuera[0] - en[0]) * -ty + (c.fuera[1] - en[1]) * tx) || 1; return { c, en, nx: -ty * s, ny: tx * s };
    });
  }
  /** Tapias que se dibujan, ya con sus portillos, y de cuál salió cada trozo. */
  readonly tapias: P2[][]; readonly origen = new Map<number, number>();
  /** Suelos de las casas en las que se entra. Fuera de ellas no dicen nada. */
  readonly pisos: ((x: number, y: number) => number | null)[] = [];
  /** Altura donde se pisa: el suelo de la casa si se está dentro, o el terreno. */
  /** Suelos de las casas por casillas de 32 m: con cientos de casas trazadas, mirarlos todos en cada paso frenaba el juego. */
  private readonly pisosEn = new Map<number, ((x: number, y: number) => number | null)[]>();
  piso(P: P2[], f: (x: number, y: number) => number | null): void { const X = P.map((p) => p[0]), Y = P.map((p) => p[1]), G = 32; for (let i = Math.floor((Math.min(...X) - 1) / G); i <= Math.floor((Math.max(...X) + 1) / G); i++) for (let j = Math.floor((Math.min(...Y) - 1) / G); j <= Math.floor((Math.max(...Y) + 1) / G); j++) { const k = i * 4096 + j, l = this.pisosEn.get(k); if (l) l.push(f); else this.pisosEn.set(k, [f]); } }
  pie(x: number, y: number): number { for (const p of this.pisos) { const z = p(x, y); if (z !== null) return z; } const l = this.pisosEn.get(Math.floor(x / 32) * 4096 + Math.floor(y / 32)); if (l) for (const p of l) { const z = p(x, y); if (z !== null) return z; } return this.altura(x, y); }
  dentroZona(x: number, y: number, m = 0): boolean { const z = this.rel.zona; return x > z.x + m && y > z.y + m && x < z.x + (z.nx - 1) * z.paso - m && y < z.y + (z.ny - 1) * z.paso - m; }
  altura(x: number, y: number): number {
    const { zona, fino, base } = this.rel;
    if (!this.dentroZona(x, y)) return this.lejos(x, y);
    const b = Math.min(x - fino.x, y - fino.y, fino.x + fino.nx - 1 - x, fino.y + fino.ny - 1 - y);
    if (b <= 0) return bilineal(this.zona, zona, base, x, y);
    const f = bilineal(this.fino, fino, base, x, y);
    return b >= 25 ? f : f * (b / 25) + bilineal(this.zona, zona, base, x, y) * (1 - b / 25);
  }
  lejos(x: number, y: number): number { return bilineal(this.lejano, this.rel.lejos, this.rel.base, x, y); }

  /** Punto de calle más cercano. Con `calle`, solo mira esa. */
  cercaCalle(x: number, y: number, radio = 8, calle = -1): CercaCalle | null {
    let m = radio * radio, r: CercaCalle | null = null;
    const n = Math.ceil(radio / 10), ci = Math.floor(x / 10), cj = Math.floor(y / 10);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) for (const k of this.muestras.get(clave(i, j)) ?? []) {
      const p = this.pts[k]; if (calle >= 0 && p.calle !== calle) continue;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < m) { m = d; r = p; }
    }
    return r && { ...r, d: Math.sqrt(m) };
  }
  puntoEn(calle: number, s: number): P2 {
    const p = this.villa.calles[calle].puntos; let r = Math.max(0, s);
    for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (r <= l) return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * r / l, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * r / l]; r -= l; }
    return p[p.length - 1];
  }
  /** Profundidad del barro, de 0 a 1. */
  barro(x: number, y: number): number {
    let h = 0;
    for (const b of this.villa.barro) {
      const dx = x - b.punto[0], dy = y - b.punto[1], c = Math.cos(b.giro * Math.PI / 180), s = Math.sin(b.giro * Math.PI / 180);
      const u = (dx * c + dy * s) / b.radio[1], v = (-dx * s + dy * c) / b.radio[0], q = u * u + v * v;
      if (q < 1) h = Math.max(h, b.hondo * (1 - q * q));
    }
    return h;
  }
  suelo(x: number, y: number): Suelo {
    const c = this.cercaCalle(x, y, 12);
    if (c) { const k = this.villa.calles[c.calle]; if (k.libre && k.id !== 'plaza-mayor' && k.id !== 'salida-arrabal') return c.d < (k.ancho ?? 5) / 2 + .4 ? 'camino' : this.enCasco(x, y) ? 'calle' : 'campo'; return 'calle'; }
    return this.enCasco(x, y) ? 'calle' : 'campo';
  }
  private enCasco(x: number, y: number): boolean { return x > 420 && x < 975 && y > 150 && y < 705; }

  /** Cuánto se mete un círculo en el muro más cercano y hacia dónde hay que empujarlo. */
  contacto(x: number, y: number, r: number): Contacto | null {
    let m = r, c: Contacto | null = null;
    for (let i = Math.floor((x - r) / CEL); i <= Math.floor((x + r) / CEL); i++) for (let j = Math.floor((y - r) / CEL); j <= Math.floor((y + r) / CEL); j++)
      for (const n of this.muros.get(clave(i, j)) ?? []) {
        const ax = this.seg[n], ay = this.seg[n + 1], ex = this.seg[n + 2] - ax, ey = this.seg[n + 3] - ay;
        const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
        const dx = x - ax - ex * t, dy = y - ay - ey * t; if (dx * dx + dy * dy > m * m * 1.000001) continue; const d = Math.hypot(dx, dy);
        if (d < m && d > 1e-6) { m = d; c = { nx: dx / d, ny: dy / d, hondo: r - d }; }
      }
    return c;
  }
  /** ¿Hay un muro entre dos puntos? */
  corta(ax: number, ay: number, bx: number, by: number): boolean {
    const l = Math.hypot(bx - ax, by - ay), vistos = new Set<number>();
    for (let d = 0; d <= l + CEL / 2; d += CEL / 2) { const t = Math.min(1, d / (l || 1)); for (const n of this.muros.get(clave(Math.floor((ax + (bx - ax) * t) / CEL), Math.floor((ay + (by - ay) * t) / CEL))) ?? []) vistos.add(n); }
    const lado = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): number => (qx - px) * (ry - py) - (qy - py) * (rx - px);
    for (const n of vistos) { const cx = this.seg[n], cy = this.seg[n + 1], dx = this.seg[n + 2], dy = this.seg[n + 3];
      if (lado(ax, ay, bx, by, cx, cy) * lado(ax, ay, bx, by, dx, dy) < 0 && lado(cx, cy, dx, dy, ax, ay) * lado(cx, cy, dx, dy, bx, by) < 0) return true; }
    return false;
  }
}
