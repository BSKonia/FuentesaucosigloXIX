/** Bodegas y túneles. Comparte coordenadas con la villa, pero tiene su propio suelo, sus muros y sus choques: quien baja cambia de mapa. */
import type { Mapa, P2 } from './mapa.ts';
import type { Interior } from './interiores.ts';
import { az, fachadas, type Puerta } from './puertas.ts';
export interface DTunel { id: string; nombre: string; clase: string; trazado: string; ancho: number; alto: number; humedo?: number; puntos: P2[] }
export interface DBoca { id: string; nombre: string; tunel: string; clase: string; interior?: string; en?: P2; caseta?: P2; mira?: P2; /** Sube a una vivienda: la de la puerta más cercana a este punto. */ casa?: P2; /** Hasta dónde llega la galería que la busca. */ desde?: P2 }
export interface DBodega { id: string; nombre: string; puerta: P2; largo: number; ancho: number; alto: number; tipo: string; ladrillo?: boolean; galeria?: { lado: number; frente?: boolean; hasta: P2[] }; con?: string; grano?: 'tabique' | 'cuba' | 'paja'; gente?: string; clase: string; /** Cubas grandes tumbadas en el lado del fondo. */ grande?: boolean; /** En la guerra hay alguien metido en una cuba vacía. */ oculto?: boolean; ramales?: DRamal[]; nota?: string }
/** Galería suelta de un laberinto, y en qué acaba. */
export interface DRamal { puntos: P2[]; fin?: 'hundido' | 'cegado' }
export interface DSubsuelo { hondo: number; tuneles: DTunel[]; bocas: DBoca[]; bodegas: DBodega[] }
export type Clase = 'galeria' | 'sala' | 'escalera';
/** Un tramo recto: medio ancho, alto de la bóveda y, en la escalera, de qué altura a qué altura va. */
export interface Forma { que: Clase; id: string; ax: number; ay: number; tx: number; ty: number; l: number; w: number; h: number; ladrillo: boolean; sube: number; /** Hornacina en la pared de una sala. */ nicho?: boolean }
export interface Enser { que: string; u: number; v: number; a: number; b: number; con?: string; giro?: number }
/** Marco de una sala: origen en la portezuela, v hacia dentro. */
export interface Marco { x: number; y: number; nx: number; ny: number; z: number }
export interface Bodega { d: DBodega; m: Marco; v0: number; w: number; puerta: Puerta; enseres: Enser[]; tapon: { u: number; v: number; an: number; abierto: boolean } | null; secreto: { x: number; y: number; visto: boolean } | null }
/** Por dónde se entra: el sitio de arriba y el de abajo, y hacia dónde se mira en cada uno. */
export interface Boca { id: string; nombre: string; que: 'portezuela' | 'trampilla' | 'caseta'; m: Marco; arriba: { x: number; y: number; a: number }; abajo: { x: number; y: number; a: number }; clase: string; casa?: Interior }
/** Hueco excavado junto a una galería, o lo que la corta. */
export interface Cava { m: Marco; que: 'cava' | 'hundido' | 'cegado'; n: number; de: string }
/** Quien se esconde de la tropa: dónde está y hacia dónde mira. */
export interface Oculto { id: string; x: number; y: number; z: number; a: number; cuba: boolean }
export interface Luz { /** Cuánto alumbra, si no es lo corriente. */ k?: number; x: number; y: number; z: number; de: string; nx: number; ny: number }
/** Medio largo de una cuba grande. */ const CUBA_L = 1.45;
const ESC = 6.2, REL = .9, CEL = 12, MURO = .55;
export const xy = (m: Marco, u: number, v: number): P2 => [m.x + m.ny * u - m.nx * v, m.y - m.nx * u - m.ny * v];
/** Lo que hay en cada bodega según de quién sea y en qué año. */
function enseres(d: DBodega, guerra: boolean): Enser[] {
  const o: Enser[] = [], w = d.ancho / 2, L = d.largo, fila = (que: string, s: number, a: number, b: number, paso: number, v0 = .4, v1 = L - .3, con?: string): void => { const n = Math.floor((v1 - v0) / paso); for (let i = 0; i < n; i++) if (az(i + L, s * 3 + w) > .1) o.push({ que, u: s * (w - a - .12), v: v0 + (i + .5) * (v1 - v0) / n, a, b, con }); }, hueco: [number, number] = [L * .5 - .95, L * .5 + .95];
  // El lado 1 lleva el paso a la galería en medio: ahí no se pone nada
  // Al fondo, las cubas grandes: tumbadas, de frente a la escalera y ocupando todo el ancho (B-13). El resto queda por delante
  const F = d.grande ? L - 3.25 : L, llena = guerra && d.grano === 'cuba' ? 'hueca' : ''; if (d.grande) { const n = d.ancho >= 4.8 ? 2 : 1, R = Math.min(1.18, (d.ancho - .24) / 2 / n); for (let i = 0; i < n; i++) o.push({ que: 'cubazo', u: n > 1 ? (i ? 1 : -1) * (R + .02) : 0, v: L - CUBA_L - .12, a: R, b: CUBA_L, con: i ? '' : guerra && d.oculto ? 'abierta' : llena }); }
  // Escaños: uno al pie de la escalera y, si hay sitio, otro junto a las cubas
  const esc = (s: number, v: number, con: string): void => { o.push({ que: 'escaño', u: s * (w - .3), v, a: .24, b: .72, con }); };
  if (d.tipo === 'vino') { esc(1, 1.1, 'sienta'); if (F > 6) esc(-1, F - .8, 'cama'); fila('cubon', -1, .72, .6, 1.5, .3, F > 6 ? F - 1.6 : F); fila('cubon', 1, .62, .5, 1.3, 1.95, hueco[0]); if (F > hueco[1] + 1.6) o.push({ que: 'cuba', u: w - .5, v: hueco[1] + .5, a: .37, b: .37 }, { que: 'embudo', u: w - .45, v: hueco[1] + 1.2, a: .2, b: .2 }); }
  else if (d.tipo === 'tinajas') { esc(1, 1.05, d.grande ? 'cama' : 'arca'); fila('tinaja', -1, .5, .5, 1.15, .4, F - .3); fila('tinaja', 1, .42, .42, 1, 1.85, hueco[0]); if (F > hueco[1] + 1.4) o.push({ que: 'cestos', u: w - .55, v: hueco[1] + .7, a: .35, b: .6 }); }
  else if (d.tipo === 'lagar') { o.push({ que: 'lagar', u: -w + 1.05, v: 3.5, a: .95, b: 3 }, { que: 'cestos', u: w - .55, v: hueco[1] + .75, a: .35, b: .6 }, { que: 'cuba', u: w - .55, v: 3.4, a: .37, b: .37 }); esc(1, 1.6, 'arca'); }
  else if (d.tipo === 'humilde') { fila('cuba', -1, .37, .37, .95, .5, L * .75); o.push({ que: 'cestos', u: w - .5, v: .8, a: .3, b: .55 }, { que: 'tinaja', u: -w + .55, v: L - .6, a: .42, b: .42 }); esc(1, L - .95, 'sienta'); }
  else { fila('cuba', -1, .37, .37, 1.05, .4, Math.min(F, L * .6) - .1); if (!d.grande) { o.push({ que: 'aperos', u: -w + .12, v: L * .7, a: .1, b: .6 }); esc(1, L - 1, 'arca'); } else esc(1, 1.1, 'arca'); o.push({ que: 'leña', u: w - .45, v: d.grande ? 2.4 : hueco[0] - .8, a: .3, b: .5 }); }
  if (guerra && d.grano === 'paja') o.push({ que: 'paja', u: -w + 1.05, v: F - .7, a: .95, b: .6 }); if (guerra && d.grano === 'cuba' && !d.grande) o.push({ que: 'cuba', u: -w + .5, v: L - .5, a: .37, b: .37, con: 'hueca' });
  if (!guerra) { if (d.tipo === 'trastero') o.push({ que: 'sacoabierto', u: w - .5, v: d.grande ? 3.4 : .4, a: .3, b: .3, con: 'garbanzo' }); return o; }
  // Con la guerra falta vino, y su sitio lo ocupa lo que se esconde de las requisas: grano, legumbre, tocino y queso (VER, B-06)
  const q = o.filter((e, i) => !((e.que === 'cubon' || e.que === 'tinaja' || e.que === 'cuba' && !e.con) && !(e.a > 1) && az(i, L) > .4) && e.que !== 'cestos' && e.que !== 'embudo'); let k = Math.floor(L * 7 + w * 3); const COSA: [string, number, number, string?][] = [['pila', .45, .66, 'garbanzo'], ['granero', .5, .72, 'trigo'], ['legumbre', .4, .4, 'garbanzo'], ['pila', .45, .66, 'trigo'], ['sacoabierto', .3, .3, 'garbanzo'], ['quesos', .3, .55], ['pila', .45, .66, 'garbanzo'], ['sacoabierto', .3, .3, 'trigo'], ['tocino', .16, .6]];
  for (const s of w < 1.6 ? [-1] : [-1, 1]) { const mio = q.filter((e) => Math.sign(e.u) === s), libre = (v: number, b: number): boolean => (s < 0 || v + b < hueco[0] || v - b > hueco[1]) && !mio.some((e) => Math.abs(e.v - v) < e.b + b + .06) && !(s > 0 && q.some((e) => e.a > 1 && e.u * s < 0 && w * 2 - e.a * 2 - 1.3 < .95 && Math.abs(e.v - v) < e.b + b)); for (let v = .45; v < F - .4; v += .1) { const [que, a, b, con] = COSA[k % COSA.length]; if (v + b > F - .25 || !libre(v + b, b)) { if (b > .5 && v + .4 < F - .25 && libre(v + .3, .3)) { const e = { que: ['sacoabierto', 'legumbre', 'cuba'][mio.length % 3], u: s * (w - .42), v: v + .3, a: .3, b: .3, con: mio.length % 3 === 2 ? 'hueca' : (k + mio.length) % 2 ? 'trigo' : 'garbanzo' }; q.push(e); mio.push(e); } continue; } const e = { que, u: s * (w - a - .1), v: v + b, a, b, con }; q.push(e); mio.push(e); k++; } }
  return q;
}
export class Subsuelo {
  readonly formas: Forma[] = []; readonly bodegas: Bodega[] = []; readonly bocas: Boca[] = []; readonly luces: Luz[] = []; readonly charcos: { x: number; y: number; r: number }[] = []; readonly cavas: Cava[] = [];
  readonly ocultos: Oculto[] = []; /** Donde sentarse. */ readonly asientos: { x: number; y: number; a: number; sale: number }[] = [];
  /** Portezuelas que no se abren. */ readonly cerradas: Marco[] = [];
  readonly mapa: Mapa; readonly d: DSubsuelo; private readonly celdas = new Map<number, Forma[]>(); private readonly cotas = new Map<number, number>(); private readonly trastos: { x: number; y: number; r: number }[] = []; private readonly topes: Bodega[] = [];
  constructor(mapa: Mapa, d: DSubsuelo, fijas: readonly Interior[], guerra: boolean, vivienda: (p: P2) => Interior | null = () => null) {
    this.mapa = mapa; this.d = d;
    for (const t of d.tuneles) { this.galeria(t.id, t.puntos, t.ancho / 2, t.alto); let s = 0; for (let i = 1; i < t.puntos.length; i++) { const [a, b] = [t.puntos[i - 1], t.puntos[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (i > 1 && i % 3 === 0) { const f = this.pon('galeria', t.id, a[0], a[1], a[0] + (b[0] - a[0]) / l * .9, a[1] + (b[1] - a[1]) / l * .9, t.ancho / 2 + .7, t.alto + .3); f.ladrillo = true; } for (let q = 21 - s % 21; q < l; q += 21) { const k = q / l, e = az(i, q) > .5 ? 1 : -1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l; this.luces.push({ x: a[0] + (b[0] - a[0]) * k - ty * e * (t.ancho / 2 - .1), y: a[1] + (b[1] - a[1]) * k + tx * e * (t.ancho / 2 - .1), z: 1.45, de: t.id, nx: ty * e, ny: -tx * e }); }
      if (t.humedo) for (let q = 1; q < l; q += 1.7) { const k = q / l, x = a[0] + (b[0] - a[0]) * k + (az(q, i) - .5) * .7, y = a[1] + (b[1] - a[1]) * k + (az(i, q) - .5) * .7; if (this.cota(x, y) + d.hondo < t.humedo && az(q * 3, i) > .35) this.charcos.push({ x, y, r: .35 + az(q, i * 5) * .55 }); } s += l; } }
    const lista = fachadas(mapa), usa = new Set<Puerta>(), pone = new Map<string, Marco>();
    for (const b of d.bodegas) { const h = this.portezuela(lista, b.puerta); if (!h) throw new Error(`Bodega ${b.id}: no hay sitio para la portezuela`); usa.add(h.p); pone.set(b.id, h.m); const z = this.cota(...xy(h.m, 0, ESC + b.largo / 2)); h.m.z = z; this.bodegas.push({ d: b, m: h.m, v0: ESC, w: b.ancho / 2, puerta: h.p, enseres: enseres(b, guerra), tapon: null, secreto: null }); }
    // Donde entra el paso de otra bodega no se deja nada
    for (const b of this.bodegas) if (b.d.con) { const o = this.bodegas.find((c) => c.d.id === b.d.con)!, mio = this.haciaDe(o, xy(b.m, 0, ESC + b.d.largo / 2)) * this.ladoDe(o); o.enseres = o.enseres.filter((e) => Math.sign(e.u) !== mio || Math.abs(e.v - o.d.largo / 2) > e.b + .8); }
    for (const b of this.bodegas) {
      const { d: q, m, w } = b, L = q.largo; let [ax, ay] = xy(m, 0, ESC), [bx, by] = xy(m, 0, ESC + L); this.pon('sala', q.id, ax, ay, bx, by, w, q.alto, !!q.ladrillo); this.escalera(q.id, m, z0(this, m));
      const lado = this.ladoDe(b), hasta: P2[] = q.con ? [] : [...(q.galeria?.hasta ?? [])], vm = ESC + L * .5; if (q.con) { const o = this.bodegas.find((c) => c.d.id === q.con)!, ol = this.haciaDe(o, xy(m, 0, vm)); hasta.push(xy(o.m, ol * (o.w + 1.3), ESC + o.d.largo * .5), xy(o.m, ol * (o.w - .7), ESC + o.d.largo * .5)); }
      if (hasta.length) { const P: P2[] = [xy(m, lado * (w - .7), vm), xy(m, lado * (w + 1.2), vm)]; if (q.galeria?.frente) P.push(xy(m, lado * (w + 1.2), .3)); this.galeria(q.id, [...P, ...hasta], .62, 1.95); }
      // Hornacinas en la pared del fondo largo, entre arco y arco
      for (let v = L * .24; v < (q.grande ? L - 3.9 : L - .8) && L > 5.5; v += 3.1) { const [p, r] = xy(m, -lado * (w - .5), ESC + v), [s, t] = xy(m, -lado * (w + .62), ESC + v); this.pon('sala', q.id, p, r, s, t, .62, 1.55).nicho = true; }
      // Los enseres van pensados con el paso en el lado 1: si cae al otro, se dan la vuelta
      if (lado < 0) for (const e of b.enseres) e.u = -e.u; if (q.ramales) b.enseres = b.enseres.filter((e) => { const r = Math.max(e.a, e.b); return !q.ramales!.some((g) => [0, .25, .5, .75, 1].some((k) => { const [a, c] = g.puntos, [x, y] = xy(m, e.u, e.v + ESC); return Math.hypot(a[0] + (c[0] - a[0]) * k - x, a[1] + (c[1] - a[1]) * k - y) < r + .55; })); }); for (const e of b.enseres) { e.v += ESC; const largo = Math.max(e.a, e.b), corto = Math.min(e.a, e.b), n = Math.max(1, Math.ceil(largo / corto - .15)); for (let i = 0; i < n; i++) { const s = n > 1 ? (i / (n - 1) * 2 - 1) * (largo - corto) : 0, [x, y] = xy(m, e.u + (e.a > e.b ? s : 0), e.v + (e.b >= e.a ? s : 0)); this.trastos.push({ x, y, r: corto * .96 }); } }
      for (const [k, r] of (q.ramales ?? []).entries()) this.ramal(q.id, r, k);
      if (q.grano === 'tabique') { [ax, ay] = xy(m, 0, ESC + L - .8); [bx, by] = xy(m, 0, ESC + L + 2.3); this.pon('sala', q.id, ax, ay, bx, by, .85, 1.9); if (guerra) { b.tapon = { u: 0, v: ESC + L + .12, an: 1.9, abierto: false }; this.topes.push(b); } }
      if (guerra && q.grano) { const e = b.enseres.find((c) => c.que === 'paja' || c.con === 'hueca' && c.a > .35), [x, y] = e ? xy(m, e.u, e.que === 'cubazo' ? e.v - e.b - .35 : e.v) : xy(m, 0, ESC + L); b.secreto = { x, y, visto: false }; }
      const mira = Math.atan2(m.ny, m.nx); for (const e of b.enseres) { if (e.que === 'escaño') { const s = Math.sign(e.u); for (const k of e.con === 'cama' ? [-.5] : [-.36, .36]) { const [x, y] = xy(m, e.u - s * .04, e.v + k), [p, r] = xy(m, 0, e.v + k); this.asientos.push({ x, y, a: Math.atan2(r - y, p - x), sale: .68 }); } } else if (e.que === 'cubazo' && e.con === 'abierta') { const [x, y] = xy(m, e.u, e.v - e.b + .95); this.ocultos.push({ id: q.id, x, y, z: m.z + .02, a: mira, cuba: true }); } }
      if (guerra) for (const r of q.ramales ?? []) if (r.fin === 'cegado' && !this.ocultos.some((c) => c.id === q.id)) { const [p, c] = r.puntos.slice(-2), l = Math.hypot(c[0] - p[0], c[1] - p[1]), x = c[0] - (c[0] - p[0]) / l * 1.45, y = c[1] - (c[1] - p[1]) / l * 1.45; this.ocultos.push({ id: q.id, x, y, z: this.cota(x, y), a: Math.atan2(p[1] - c[1], p[0] - c[0]), cuba: false }); }
      for (const [s, v] of (q.grande ? [[-lado, .24], [-lado, .62]] : [[-lado, .28], [lado, .86]]) as [number, number][]) { const [x, y] = xy(m, s * (w - .12), ESC + L * v), [p, r] = xy(m, 0, ESC + L * v), l = Math.hypot(p - x, r - y); this.luces.push({ x, y, z: 1.62, de: q.id, nx: (p - x) / l, ny: (r - y) / l }); }
      // Uno más colgado en las cubas del fondo: se tienen que ver nada más bajar
      if (b.enseres.some((e) => e.que === 'cubazo')) { const [x, y] = xy(m, 0, ESC + L - CUBA_L * 1.9 - .2); this.luces.push({ x, y, z: 1.98, de: q.id, nx: m.nx, ny: m.ny, k: 1.7 }); }
      this.boca(q.id, q.nombre, 'portezuela', m, q.clase);
    }
    for (const b of d.bocas) { let m: Marco; const casa = b.casa ? vivienda(b.casa) : null; if (b.casa && (!casa || !this.suelta(casa, () => b.desde!))) continue; const t = d.tuneles.find((c) => c.id === b.tunel)!, fin = (q: P2): P2 => { if (b.desde) return b.desde; const [a, c] = [t.puntos[0], t.puntos[t.puntos.length - 1]]; return Math.hypot(a[0] - q[0], a[1] - q[1]) < Math.hypot(c[0] - q[0], c[1] - q[1]) ? a : c; };
      if (b.caseta) { const l = Math.hypot(...b.mira!), f = b.mira!; m = { x: b.caseta[0], y: b.caseta[1], nx: f[0] / l, ny: f[1] / l, z: 0 }; } else { const i = casa ?? fijas.find((c) => c.d.id === b.interior)!, p = casa ? this.suelta(casa, fin)! : i.xy(...b.en!), f = fin(p), l = Math.hypot(f[0] - p[0], f[1] - p[1]); m = { x: p[0], y: p[1], nx: (p[0] - f[0]) / l, ny: (p[1] - f[1]) / l, z: 0 }; }
      m.z = this.cota(...xy(m, 0, ESC)); this.escalera(b.id, m, z0(this, m)); const pie = xy(m, 0, ESC + .3); this.galeria(b.id, [pie, fin(pie)], .75, 2.05); { const [x, y] = xy(m, .62, ESC + .5); this.luces.push({ x, y, z: 1.5, de: b.id, nx: -m.ny, ny: m.nx }); } this.boca(b.id, b.nombre, b.caseta ? 'caseta' : 'trampilla', m, b.clase); if (casa) this.bocas[this.bocas.length - 1].casa = casa; }
    // Las cavas, al final: que no se abran donde baja una escalera
    for (const b of this.bodegas) if (b.d.ramales) this.excava(b.d.id);
    // Portezuelas de otras casas: muchas en el centro, alrededor de Santa María, González Longoria y Derecha de Salamanca; pocas en las afueras (prensa de 2014 y 2018)
    const centro = mapa.villa.calles.filter((c) => c.id === 'gonzalez-longoria' || c.id === 'derecha-salamanca').flatMap((c) => c.puntos), cuantas = (x: number, y: number): number => { let q = Math.hypot(x - 803, y - 436) - 30; for (const p of centro) q = Math.min(q, Math.hypot(p[0] - x, p[1] - y)); return q < 32 ? .3 : q < 70 ? .12 : .025; };
    const puestas = this.bodegas.map((b) => b.m); for (const p of lista.p) if (!p.porton && !usa.has(p) && az(p.x * 1.7, p.y * .9) < cuantas(p.x, p.y)) { const h = this.portezuela(lista, [p.x, p.y]); if (h && h.p === p && puestas.every((q) => Math.hypot(q.x - h.m.x, q.y - h.m.y) > 6)) { puestas.push(h.m); this.cerradas.push(h.m); } }
  }
  /** Sitio en el suelo de una vivienda para la trampilla, sin muebles encima y con sitio para salir. */
  private suelta(i: Interior, fin: (q: P2) => P2): P2 | null { const [u0, u1, v0, v1] = i.d.dentro; let o: P2 | null = null, m = 1e9; for (let v = v1 - .7; v > v0 + 1.1; v -= .15) for (let u = u0 + .7; u < u1 - .7; u += .15) { const p = i.xy(u, v), f = fin(p), l = Math.hypot(f[0] - p[0], f[1] - p[1]) || 1, x = p[0] + (p[0] - f[0]) / l * .75, y = p[1] + (p[1] - f[1]) / l * .75; if (l < 7.4 || !i.dentro(x, y) || this.mapa.contacto(p[0], p[1], .5) || this.mapa.contacto(x, y, .33) || i.d.sitios?.some((s) => Math.hypot(s.en[0] - u, s.en[1] - v) < .7)) continue; if (l + v * .2 < m) { m = l + v * .2; o = p; } } return o; }
  /** El paso a la galería sale por el lado que mira hacia donde va. */
  private ladoDe(b: Bodega): number { const q = b.d, o = q.con ? this.bodegas.find((c) => c.d.id === q.con)! : null, a = q.galeria?.hasta[0] ?? (o ? xy(o.m, 0, ESC + o.d.largo / 2) : null); return q.galeria?.lado || (a ? this.haciaDe(b, a) : 1); }
  private haciaDe(b: Bodega, [x, y]: P2): number { return (x - b.m.x) * b.m.ny - (y - b.m.y) * b.m.nx < 0 ? -1 : 1; }
  /** Sitio junto a la puerta de la casa, en la misma fachada y sin pisar otra puerta. */
  private portezuela(l: ReturnType<typeof fachadas>, [x, y]: P2): { p: Puerta; m: Marco } | null {
    for (const p of l.p.filter((q) => Math.hypot(q.x - x, q.y - y) < 14).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))) { const tx = -p.ny, ty = p.nx; for (const e of [1, -1, 1.35, -1.35]) { const s = Math.sign(e) * (p.an / 2 + .85) + (Math.abs(e) > 1 ? Math.sign(e) * .5 : 0), X = p.x + tx * s, Y = p.y + ty * s;
      // Muro recto a los dos lados y calle libre delante
      const muro = (d: number): boolean => !!this.mapa.contacto(X + tx * d + p.nx * .06, Y + ty * d + p.ny * .06, .09), nada = !this.mapa.contacto(X + p.nx * .8, Y + p.ny * .8, .45); if (muro(-.6) && muro(0) && muro(.6) && nada && !l.p.some((q) => q !== p && Math.hypot(q.x - X, q.y - Y) < q.an / 2 + .6) && this.daCalle(X + p.nx * .8, Y + p.ny * .8)) return { p, m: { x: X, y: Y, nx: p.nx, ny: p.ny, z: 0 } }; } }
    return null;
  }
  /** Que se llegue andando desde la calle: un corral cerrado no sirve. */
  private daCalle(x: number, y: number): boolean { const G = .5, c: [number, number][] = [[0, 0]], v = new Set(['0,0']); for (let q = 0; q < c.length && q < 1500; q++) { const [i, j] = c[q], k = this.mapa.cercaCalle(x + i * G, y + j * G, 6); if (k && k.d < 1.2) return true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = `${i + a},${j + b}`; if (!v.has(w)) { v.add(w); if (!this.mapa.contacto(x + (i + a) * G, y + (j + b) * G, .28)) c.push([i + a, j + b]); } } } return false; }
  private boca(id: string, nombre: string, que: Boca['que'], m: Marco, clase: string): void { const [x, y] = que === 'trampilla' ? xy(m, 0, -.75) : xy(m, 0, -.65), [u, v] = xy(m, 0, 1.3); this.bocas.push({ id, nombre, que, m, clase, arriba: { x, y, a: Math.atan2(m.ny, m.nx) }, abajo: { x: u, y: v, a: Math.atan2(-m.ny, -m.nx) } }); }
  private pon(que: Clase, id: string, ax: number, ay: number, bx: number, by: number, w: number, h: number, ladrillo = false, sube = 0): Forma { const l = Math.hypot(bx - ax, by - ay) || 1e-6, f: Forma = { que, id, ax, ay, tx: (bx - ax) / l, ty: (by - ay) / l, l, w, h, ladrillo, sube }; this.formas.push(f); const r = w + 1.2; for (let i = Math.floor((Math.min(ax, bx) - r) / CEL); i <= Math.floor((Math.max(ax, bx) + r) / CEL); i++) for (let j = Math.floor((Math.min(ay, by) - r) / CEL); j <= Math.floor((Math.max(ay, by) + r) / CEL); j++) { const k = i * 65536 + j, c = this.celdas.get(k); if (c) c.push(f); else this.celdas.set(k, [f]); } return f; }
  /** Galería de un laberinto. Si acaba hundida o cegada, lo que la corta va en su último metro. */
  private ramal(id: string, r: DRamal, n: number): void { const P = r.puntos; this.galeria(id, P, .62 + az(n, 5) * .16, 1.9 + az(n, 6) * .2); if (!r.fin) return; const a = P[P.length - 2], b = P[P.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = b[0] - (b[0] - a[0]) / l * .5, y = b[1] - (b[1] - a[1]) / l * .5; this.cavas.push({ m: { x, y, nx: (a[0] - b[0]) / l, ny: (a[1] - b[1]) / l, z: 0 }, que: r.fin, n, de: id }); for (const k of [-.5, 0, .5]) this.trastos.push({ x: x - (b[1] - a[1]) / l * k, y: y + (b[0] - a[0]) / l * k, r: .4 }); }
  /** Cavas a los lados de las galerías, cada ocho o diez metros, donde no se pisen con otra. */
  private excava(id: string): void { let s = 4; const F = this.formas.filter((f) => f.id === id && f.que === 'galeria'); for (const f of F) { for (; s < f.l - 1; s += 7.5) { const n = this.cavas.length, e = az(n, 7) > .5 ? 1 : -1, x = f.ax + f.tx * s, y = f.ay + f.ty * s; for (const k of [e, -e]) { const nx = f.ty * k, ny = -f.tx * k, X = x - nx * (f.w + 1.5), Y = y - ny * (f.w + 1.5); if (this.formas.some((g) => g !== f && Subsuelo.hasta(g, X, Y) > -1.9) || this.cavas.some((c) => Math.hypot(c.m.x - x, c.m.y - y) < 5)) continue; this.pon('sala', id, x - nx * (f.w - .35), y - ny * (f.w - .35), x - nx * (f.w + 2.1), y - ny * (f.w + 2.1), .85, 1.85); this.cavas.push({ m: { x: x - nx * f.w, y: y - ny * f.w, nx, ny, z: 0 }, que: 'cava', n, de: id }); this.trastos.push({ x: X - nx * .05, y: Y - ny * .05, r: .52 }); break; } } s -= f.l; if (s < 1) s = 1; } }
  private galeria(id: string, P: P2[], w: number, h: number): void { for (let i = 1; i < P.length; i++) this.pon('galeria', id, ...P[i - 1], ...P[i], w, h); }
  /** De la portezuela al pie: rellano arriba y peldaños. */
  private escalera(id: string, m: Marco, sube: number): void { this.pon('escalera', id, ...xy(m, 0, ESC + .9), ...xy(m, 0, .3), MURO, 2.05, false, sube); }
  /** Suelo de los túneles: la calle, alisada, menos la hondura. */
  cota(x: number, y: number): number { const G = 3, i = Math.floor(x / G), j = Math.floor(y / G), n = (a: number, b: number): number => { const k = a * 65536 + b; let z = this.cotas.get(k); if (z === undefined) { z = 0; for (let q = 0; q < 12; q++) { const w = q * Math.PI / 6, r = q % 2 ? 5 : 11; z += this.mapa.altura(a * G + Math.cos(w) * r, b * G + Math.sin(w) * r) / 12; } z -= this.d.hondo; this.cotas.set(k, z); } return z; }, u = x / G - i, v = y / G - j; return (n(i, j) * (1 - u) + n(i + 1, j) * u) * (1 - v) + (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) * v; }
  cerca(x: number, y: number): readonly Forma[] { return this.celdas.get(Math.floor(x / CEL) * 65536 + Math.floor(y / CEL)) ?? []; }
  /** Metros hasta la pared de un tramo, por dentro; negativo, fuera. */
  static hasta(f: Forma, x: number, y: number): number { const dx = x - f.ax, dy = y - f.ay, t = dx * f.tx + dy * f.ty, s = Math.abs(dy * f.tx - dx * f.ty); if (f.que === 'galeria') { const q = t < 0 ? -t : t > f.l ? t - f.l : 0; return f.w - Math.hypot(s, q); } return Math.min(f.w - s, t, f.l - t); }
  /** Altura del suelo en un tramo. */
  suelo(f: Forma, x: number, y: number): number { if (f.que === 'escalera') { const t = (x - f.ax) * f.tx + (y - f.ay) * f.ty, k = Math.max(0, Math.min(1, (t - .9) / (ESC - REL - .3))); return this.pisoSala(f.ax + f.tx * .9, f.ay + f.ty * .9) + k * f.sube; } return this.pisoSala(x, y); }
  /** Dentro de una bodega el suelo es llano. */
  private pisoSala(x: number, y: number): number { let z = this.cota(x, y); for (const b of this.bodegas) { const dx = x - b.m.x, dy = y - b.m.y; if (Math.abs(dx) + Math.abs(dy) > 30) continue; const v = -dx * b.m.nx - dy * b.m.ny, u = Math.abs(dx * b.m.ny - dy * b.m.nx), f = Math.max(u - b.w, ESC - v, v - ESC - b.d.largo, 0), k = Math.max(0, 1 - f / 2.5); z += (b.m.z - z) * k * k * (3 - 2 * k); } return z; }
  private fondo(x: number, y: number): number { let e = -9; for (const f of this.cerca(x, y)) e = Math.max(e, Subsuelo.hasta(f, x, y)); return e; }
  // Lo que preguntan quien anda y la cámara, igual que al mapa de la villa
  enEscalera(x: number, y: number): boolean { return this.cerca(x, y).some((f) => f.que === 'escalera' && Subsuelo.hasta(f, x, y) > 0); }
  pie(x: number, y: number): number { let e = -9, z = 0, hay = false; for (const f of this.cerca(x, y)) { const q = Subsuelo.hasta(f, x, y); if (q > e) { e = q; z = this.suelo(f, x, y); hay = true; } } return hay ? z : this.cota(x, y); }
  contacto(x: number, y: number, r: number): { nx: number; ny: number; hondo: number } | null {
    const e = this.fondo(x, y); let o: { nx: number; ny: number; hondo: number } | null = null; if (e < r) { const h = .02; let gx = this.fondo(x + h, y) - this.fondo(x - h, y), gy = this.fondo(x, y + h) - this.fondo(x, y - h); const l = Math.hypot(gx, gy); if (l < 1e-6) { gx = 1; gy = 0; } else { gx /= l; gy /= l; } o = { nx: gx, ny: gy, hondo: Math.min(.3, r - e) }; }
    for (const t of this.trastos) { const dx = x - t.x, dy = y - t.y, d = Math.hypot(dx, dy), q = r + t.r - d; if (q > 0 && q > (o?.hondo ?? 0)) o = { nx: d ? dx / d : 1, ny: d ? dy / d : 0, hondo: q }; }
    for (const b of this.topes) { if (b.tapon!.abierto) continue; const dx = x - b.m.x, dy = y - b.m.y, v = -dx * b.m.nx - dy * b.m.ny - b.tapon!.v, u = dx * b.m.ny - dy * b.m.nx, q = r + .1 - Math.abs(v); if (Math.abs(u) < b.tapon!.an / 2 && q > (o?.hondo ?? 0)) { const s = v < 0 ? 1 : -1; o = { nx: b.m.nx * s, ny: b.m.ny * s, hondo: q }; } }
    return o;
  }
  corta(ax: number, ay: number, bx: number, by: number): boolean { const l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(l / .15)); for (let i = 0; i <= n; i++) if (this.contacto(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, .03)) return true; return false; }
  barro(): number { return 0; } dentroZona(): boolean { return true; }
  moja(x: number, y: number): boolean { return this.charcos.some((c) => Math.hypot(c.x - x, c.y - y) < c.r); }
  /** Nombre de donde se está. */
  nombre(x: number, y: number): string { let e = -9, id = '', sala = false; for (const f of this.cerca(x, y)) { const q = Subsuelo.hasta(f, x, y); if (q > e) { e = q; id = f.id; sala = f.que !== 'galeria'; } } const b = this.bodegas.find((c) => c.d.id === id), t = this.d.tuneles.find((c) => c.id === id) ?? this.d.tuneles.find((c) => c.id === this.d.bocas.find((q) => q.id === id)?.tunel), c = this.bocas.find((q) => q.casa && q.id === id); if (c) return c.nombre; return b ? sala ? b.d.nombre : `Pasadizo. ${b.d.nombre}` : t?.nombre ?? ''; }
  /** La entrada que se tiene delante, arriba o abajo. */
  boquita(x: number, y: number, abajo: boolean): Boca | null { let o: Boca | null = null, m = 9; for (const b of this.bocas) { const p = abajo ? b.abajo : b.arriba, d = Math.hypot(p.x - x, p.y - y); if (d < m && d < (abajo || b.que === 'trampilla' ? 1.15 : 1.7)) { m = d; o = b; } } return o; }
  cerrada(x: number, y: number): Marco | null { return this.cerradas.find((m) => Math.hypot(m.x + m.nx * .6 - x, m.y + m.ny * .6 - y) < .8) ?? null; }
  /** Las entradas que se pueden abrir, de la más cercana a la más lejana. */
  porCerca(x: number, y: number): { b: Boca; d: number }[] { return this.bocas.filter((b) => !b.casa).map((b) => ({ b, d: Math.hypot(b.arriba.x - x, b.arriba.y - y) })).sort((a, b) => a.d - b.d); }
  secreto(x: number, y: number): Bodega | null { return this.bodegas.find((b) => b.secreto && !b.secreto.visto && Math.hypot(b.secreto.x - x, b.secreto.y - y) < 1.5) ?? null; }
}
/** Cuánto sube la escalera: hasta un metro por debajo del umbral. */
const z0 = (s: Subsuelo, m: Marco): number => Math.max(2.6, Math.min(4.3, s.mapa.altura(m.x + m.nx * .5, m.y + m.ny * .5) - .9 - m.z));
