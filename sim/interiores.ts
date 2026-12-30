/** Casas en las que se entra: hueco en el muro, suelo propio, tabiques, muebles y quien está dentro. El mesón se corrige en datos/interiores.json; las demás salen de sim/plantillas.ts. */
import { azar } from './campo.ts';
import type { Hogar } from './censo.ts';
import type { Mapa, P2 } from './mapa.ts';
import { enPoligono, hueco } from './hueco.ts';
import type { Multitud, Persona } from './multitud.ts';
import { TALLER, traza, type Hueco } from './plantillas.ts';
import { fachadas, puertaCerca, type Puerta } from './puertas.ts';
import type { Figura, Gesto, Tipo, Vida } from './vida.ts';
type R4 = [number, number, number, number];
export interface Mueble { que: string; en: R4; /** Del revés: pegado a la pared de la izquierda según se mira desde dentro. */ esp?: boolean; con?: string; /** Qué lleva en guerra, si es otra cosa. */ guerra?: string }
export interface Sitial { en: P2; mira: P2; gesto: Gesto; para: 'fiel' | 'cura' | 'guisa' | 'asiento' | 'mesa' | 'labor' | 'pie' | 'crio' | 'oficio' | 'cliente' }
export interface DInterior {
  id: string; clase: string; nombre: string; /** Qué es, si no lo dice el nombre: posada... */ que?: string; fuente: string; puerta: P2; dentro: R4; alto: number; tabique: P2; suelos?: string[]; muros: R4[]; puertas: [number, number, number, string][]; ventanas: [number, number, string][];
  muebles: Mueble[]; luces: [number, number, number, number, string][]; senda: P2[]; sitios?: Sitial[];
  puesto?: { en: P2; mira: P2; gesto: Gesto; lugar: string }; /** Una iglesia: bóvedas, ventanas altas y gente en misa. */ templo?: boolean; /** Cuándo está abierta. */ horas?: P2; /** Medio ancho a cada lado hasta la distancia dada; después vale `dentro`. */ banda?: [number, number, number]; cupula?: R4; /** u, v, z, medio ancho, medio alto y eje de la pared. */ vidrieras?: [number, number, number, number, number, string][]; /** Escalones: u0, u1, desde qué v, altura. */ gradas?: R4[]; soga?: P2; torre?: { puerta: P2; centro: P2; z: number; medio: number }; gente: { t: string; gesto: Gesto; en: P2; mira: P2; horas: P2[]; /** Solo en estas épocas. */ momentos?: string[]; dice?: string; cuerpo?: string; nacion?: string; ropa?: string; hace?: Figura['hace']; capa?: number }[];
}
export class Interior {
  /** Punto de la fachada de cada ventana, y su alféizar. */ readonly afuera: [number, number, number][] = []; readonly d: DInterior; readonly p: Puerta; readonly z: number; readonly gente: { f: Figura; horas: P2[] }[] = []; readonly hogar: Hogar | null; private readonly m: Mapa; private hoja: number[] = [];
  constructor(m: Mapa, d: DInterior, n: number, hogar: Hogar | null = null) {
    this.m = m; this.d = d; this.hogar = hogar; this.p = puertaCerca(m, d.puerta); this.z = this.p.z; const w = this.p.an / 2;
    m.partir([this.p.x, this.p.y], this.p.an); const c = (r: R4): P2[] => [[r[0] - r[2], r[1] - r[3]], [r[0] + r[2], r[1] - r[3]], [r[0] + r[2], r[1] + r[3]], [r[0] - r[2], r[1] + r[3]]].map(([u, v]) => this.xy(u, v));
    for (const [a, b, e, f] of d.muros) { const l = Math.hypot(e - a, f - b), x = (e - a) / l * .09, y = (f - b) / l * .09; m.cerrar([[a - y, b + x], [e - y, f + x], [e + y, f - x], [a + y, b - x]].map(([u, v]) => this.xy(u, v))); }
    for (const s of [-1, 1]) { const a = this.xy(s * w, 0), b = this.xy(s * w, d.dentro[2]); m.cerrar([a, b, a]); }
    for (const q of d.muebles) if (q.en[2] > 0) m.cerrar(c(q.en));
    { const [a, b, e, f] = d.dentro; m.piso([[a, 0], [b, 0], [b, f], [a, f], [-w, e], [w, -.6]].map(([u, v]) => this.xy(u, v)), (x, y) => this.dentro(x, y) ? this.z + this.grada(x, y) : null); } this.cierra(true);
    d.gente.forEach((g, i) => { const [x, y] = this.xy(...g.en); this.gente.push({ f: { t: g.t as Tipo, gesto: g.gesto, hito: 'gente', x, y, z: this.z, a: this.rumbo(g.en, g.mira), v: 0, fase: i * .31, reloj: i, n: 9100 + (n * 40 + i * 7) % 5000, mirada: 0, cantaro: false, x0: x, y0: y, a0: 0, vive: true, fuera: true, guiado: true, llamado: 0, aparte: 0, descansa: g.t === 'burro' || ['sentado', 'comer', 'beber', 'naipes'].includes(g.gesto), mesa: 50 + n, dice: g.dice, hace: g.hace, capa: g.capa, descubierto: !!g.nacion && ['sentado', 'comer', 'beber', 'naipes'].includes(g.gesto), cuerpo: g.cuerpo as Figura['cuerpo'], nacion: g.nacion, ropa: g.ropa ? parseInt(g.ropa.slice(1), 16) : undefined }, horas: g.horas }); });
  }
  /** Echa o quita la hoja de la puerta. */
  /** Atrancada por dentro: no se abre. */ atrancada = false;
  cierra(si: boolean): void { si ||= this.atrancada; if (si === this.hoja.length > 0) return; if (si) { const w = this.p.an / 2; this.hoja = this.m.cerrar([this.xy(-w, 0), this.xy(w, 0)]); } else this.m.abrir(this.hoja.splice(0)); }
  xy(u: number, v: number): P2 { const { x, y, nx, ny } = this.p; return [x - ny * u - nx * v, y + nx * u - ny * v]; }
  uv(x: number, y: number): P2 { const { x: a, y: b, nx, ny } = this.p; return [-(x - a) * ny + (y - b) * nx, -(x - a) * nx - (y - b) * ny]; }
  rumbo(a: P2, b: P2): number { const [x, y] = this.xy(...a), [u, v] = this.xy(...b); return Math.atan2(v - y, u - x); }
  grada(x: number, y: number): number { let h = 0; if (this.d.gradas) { const [u, v] = this.uv(x, y); for (const [a, b, c, z] of this.d.gradas) if (u > a && u < b && v > c) h = z; } return h; }
  /** Dentro, o a menos de un paso de la puerta: ahí no se le cierra a nadie en las narices. */
  pasa(x: number, y: number): boolean { const [u, v] = this.uv(x, y); return this.dentro(x, y) || Math.abs(u) < this.p.an / 2 + .5 && v > -1.3 && v < .5; }
  /** Dentro de la casa o bajo el dintel. */
  dentro(x: number, y: number): boolean { const [u, v] = this.uv(x, y), [a, b, c, e] = this.d.dentro; const k = this.d.banda; return u > a && u < b && v > c && v < e && (!k || v > k[2] || u > k[0] && u < k[1]) || Math.abs(u) < this.p.an / 2 && v > -.05 && v <= c; }
  /** Cada cual, a sus horas. */
  /** Sin parroquianos: en 1800, la noche de la fonda. */ vacio = false;
  paso(dt: number, hora: number): void { for (const { f, horas } of this.gente) { f.fuera = this.vacio && f.t !== 'burro' || !horas.some(([a, b]) => { const h = hora % 24; return h >= a && h < b; }); f.reloj += dt; if (f.gesto === 'hilar') f.fase += dt * .4; } }
}
/** Lo mismo en San Juan, más ancha: ellas, en las esteras de la nave de en medio; ellos, detrás y en las naves de los lados. */
function bancasJuan(d: DInterior): Sitial[] {
  const o: Sitial[] = [], libre = (u: number, v: number): boolean => !d.muebles.some(({ en: [a, b, c, e] }) => Math.abs(u - a) < c + .3 && Math.abs(v - b) < e + .3), pon = (u: number, v: number, gesto: Gesto, para: Sitial['para']): void => { o.push({ en: [u, v], mira: [u * .4, 33], gesto, para }); };
  pon(0, 32, 'quieto', 'cura'); pon(-1.5, 31.2, 'quieto', 'cura'); pon(1.5, 31.2, 'quieto', 'cura'); for (const s of [-1, 1]) for (const v of [19, 20.1, 22.7, 23.8]) pon(s * 4.05, v, 'sentado', 'fiel');
  for (let r = 0; r < 9; r++) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const n = r * 8 + k + (s > 0 ? 4 : 0), u = s * (.95 + k * .72 + azar(n, 31) * .2), v = 15.4 - r * .98 + azar(n, 32) * .3; if (libre(u, v)) pon(u, v, 'suelo', 'fiel'); }
  for (let k = 0; k < 60; k++) { const u = (k % 2 ? 1 : -1) * (6 + azar(k, 33) * 2.6), v = 4.5 + azar(k, 34) * 11.5; if (libre(u, v) && !o.some((q) => Math.hypot(q.en[0] - u, q.en[1] - v) < .62)) pon(u, v, 'quieto', 'fiel'); } return o;
}
/** Sitios de la iglesia: celebrante, bancos de la justicia, esteras y el fondo. */
function bancas(d: DInterior): Sitial[] {
  const o: Sitial[] = [], libre = (u: number, v: number): boolean => !d.muebles.some(({ en: [a, b, c, e] }) => Math.abs(u - a) < c + .3 && Math.abs(v - b) < e + .3), pon = (u: number, v: number, gesto: Gesto, para: Sitial['para']): void => { o.push({ en: [u, v], mira: [u * .55, 30], gesto, para }); };
  pon(0, 28.5, 'quieto', 'cura'); pon(-1.5, 27.8, 'quieto', 'cura'); pon(1.5, 27.8, 'quieto', 'cura'); for (const s of [-1, 1]) for (const v of [19.7, 20.5, 22.1, 22.9]) pon(s * 5.05, v, 'sentado', 'fiel');
  for (let r = 0; r < 9; r++) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const n = r * 8 + k + (s > 0 ? 4 : 0), u = s * (.95 + k * .72 + azar(n, 31) * .2), v = 16.7 - r * .98 + azar(n, 32) * .3; if (libre(u, v)) pon(u, v, 'suelo', 'fiel'); }
  for (let k = 0; k < 60; k++) { const lado = k % 3, u = lado === 2 ? (azar(k, 33) - .5) * 9.5 : (lado ? 1 : -1) * (4.6 + azar(k, 33) * 1.1), v = lado === 2 ? 5.9 + azar(k, 34) * 1.6 : 7 + azar(k, 34) * 10; if (libre(u, v) && !o.some((q) => Math.hypot(q.en[0] - u, q.en[1] - v) < .62)) pon(u, v, 'quieto', 'fiel'); } return o;
}
/** Las casas de la villa que se abren. Solo una a la vez: la de la puerta más cercana. La gente de dentro es la del censo, la que a esa hora está en su casa. */
export class CasasAbiertas {
  readonly fijas: Interior[]; activa: Interior | null = null; private readonly m: Mapa; private readonly mu: Multitud; private readonly vida: Vida; private readonly hechas = new Map<number, Interior | null>(); private readonly H: Hogar[]; private readonly oficio = new Map<number, string>(); private dentroDe: { f: Figura; p: Persona }[] = []; private cuenta = 0;
  constructor(m: Mapa, fijas: DInterior[], mu: Multitud, vida: Vida, /** Casas con modelo propio, que no se abren. */ salvo: number[], momento = '1808-mayo') {
    this.m = m; this.mu = mu; this.vida = vida; this.fijas = fijas.map((d, i) => new Interior(m, { ...d, muebles: momento === '1808-mayo' ? d.muebles : d.muebles.map((q) => q.guerra === undefined ? q : { ...q, con: q.guerra }), gente: d.gente.filter((g) => !g.momentos || g.momentos.includes(momento)) }, i)); const ocupadas = new Set(this.fijas.map((i) => m.villa.casas.findIndex((c) => enPoligono(c.p, i.xy(0, 1))))), H = new Set<Hogar>(); for (const i of this.fijas) { const k = this.casaDe(i); if (!i.d.templo && k >= 0 && i.d.tabique && i.d.ventanas.length) i.afuera.push(...this.abre2(i.d, k)); } for (const p of mu.gente) { if (salvo.includes(p.hogar.id) || ocupadas.has(p.hogar.id)) continue; H.add(p.hogar); const o = this.oficio.get(p.hogar.id); if (!o || p.oficio !== 'casa' && p.oficio !== 'crío' && p.oficio !== 'anciano' && (o === 'casa' || o === 'labrador' || o === 'anciano' || o === 'crío')) this.oficio.set(p.hogar.id, p.oficio); } this.H = [...H];
  }
  private casaDe(i: Interior): number { return this.m.villa.casas.findIndex((c) => enPoligono(c.p, i.xy(0, 1))); }
  /** Punto de una pared de fuera, a la vista, frente a (x, y) y mirando a (nx, ny); null si detrás hay otra cosa. */
  private fuera(casa: number, x: number, y: number, z: number, nx: number, ny: number): P2 | null {
    const K = this.m.villa.casas[casa], P = K.p, F = fachadas(this.m).f[casa]; if (!F?.length || z + .82 > P.reduce((s, q) => s + this.m.altura(q[0], q[1]), 0) / P.length + K.h - .34) return null; let g = .95, o: P2 | null = null;
    P.forEach((a, j) => { const b = P[(j + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l; if (F[j].tapada || ty * nx - tx * ny < .93) return; const t = (x - a[0]) * tx + (y - a[1]) * ty, d = (x - a[0]) * ty - (y - a[1]) * tx, v = F[j].vano; if (t < .75 || t > l - .75 || d > .25 || -d > g || v && Math.abs(v.s - t) < v.an / 2 + .75) return; g = -d; o = [a[0] + tx * t, a[1] + ty * t]; });
    return o;
  }
  /** Las ventanas, donde de verdad hay calle o corral detrás. Si la prevista da a un tabique, se busca otro sitio en el mismo cuarto; si no lo hay, el cuarto se queda sin ella, con un candil. */
  private abre2(d: DInterior, casa: number): [number, number, number][] {
    const p = puertaCerca(this.m, d.puerta), xy = (u: number, v: number): P2 => [p.x - p.ny * u - p.nx * v, p.y + p.nx * u - p.ny * v], [u0, u1, v0, v1] = d.dentro, tv = d.tabique[1], V: DInterior['ventanas'] = [], o: [number, number, number][] = [];
    const alto = new Set(['vasar', 'estante', 'alacena', 'telar', 'hogar', 'horno', 'fragua', 'canales', 'colgado', 'cantarera', 'tablones', 'aperos', 'estampa']);
    const prueba = (u: number, v: number, e: string): boolean => { if (d.muebles.some((q) => alto.has(q.que) && Math.hypot(Math.max(0, Math.abs(q.en[0] - u) - q.en[2]), Math.max(0, Math.abs(q.en[1] - v) - q.en[3])) < (q.que === 'colgado' ? 1.15 : .5)) || V.some((q) => Math.hypot(q[0] - u, q[1] - v) < 1.1)) return false; const n = e === 'v' ? Math.sign(u - (u0 + u1) / 2) : 0, w = v < v0 + .1 ? 1 : v > v1 - .1 ? -1 : 0, X = e === 'v' ? -p.ny * n : p.nx * w, Y = e === 'v' ? p.nx * n : p.ny * w, q = xy(u, v), f = this.fuera(casa, q[0], q[1], p.z + 1.16, X, Y); if (!f) return false; V.push([u, v, e]); o.push([f[0], f[1], p.z + 1.16]); return true; };
    for (const [u, v, e] of d.ventanas) { if (prueba(u, v, e)) continue; const tras = v > tv + .1, L: [number, number, string][] = [], a = tras ? tv : v0, b = tras || tv >= v1 - .05 ? v1 : tv; for (let t = .7; t < u1 - u0 - .6; t += .45) { if (!tras) L.push([u0 + t, v0, 'u']); if (b === v1) L.push([u0 + t, v1, 'u']); } for (let t = .7; t < b - a - .6; t += .4) L.push([u0, a + t, 'v'], [u1, a + t, 'v']); if (!L.some((q) => prueba(...q)) && tras && d.luces.length < 4) d.luces.push([(u0 + u1) / 2, (tv + v1) / 2, Math.min(1.95, d.alto - .45), .2, 'candil']); }
    d.ventanas = V; return o;
  }
  /** Interior de una familia; null si detrás de su puerta no hay sitio. */
  de(h: Hogar): Interior | null { let i = this.hechas.get(h.id); if (i === undefined) { const s = this.sitio(h); if (s) { const d = traza(`casa-${h.id}`, h.id, this.oficio.get(h.id) ?? 'labrador', s, [h.puerta.x, h.puerta.y]), f = this.abre2(d, h.id); i = new Interior(this.m, d, h.id, h); i.afuera.push(...f); } else i = null; this.hechas.set(h.id, i); } return i; }
  /** El sitio de cada casa se mide una vez; en las grandes tarda demasiado para hacerlo al pasar por delante. */
  private readonly sitios = new Map<number, Hueco | null>(); private sitio(h: Hogar): Hueco | null { let s = this.sitios.get(h.id); if (s === undefined) this.sitios.set(h.id, (s = hueco(this.m, h.id, h.puerta, TALLER.has(this.oficio.get(h.id) ?? '')))); return s; }
  /** Las mide todas. */ mide(): void { for (const h of this.H) this.sitio(h); }
  /** Lo de dentro que se nota fuera, por número de casa: ventanas de la fachada (x, y, alféizar) y dónde está la lumbre. */
  trazas(): Map<number, { ventanas: [number, number, number][]; fuego: P2 | null }> { const o = new Map<number, { ventanas: [number, number, number][]; fuego: P2 | null }>(); for (const [id, i] of [...this.H.map((h) => [h.id, this.de(h)] as const), ...this.fijas.map((f) => [this.casaDe(f), f] as const)]) { if (!i || id < 0 || i.d.templo) continue; const q = i.d.muebles.find((k) => k.que === 'hogar' || k.que === 'horno' || k.que === 'fragua'); o.set(id, { ventanas: i.afuera, fuego: q ? i.xy(q.en[0], q.en[1]) : null }); } return o; }
  hogares(): readonly Hogar[] { return this.H; }
  /** La vivienda de la puerta más cercana a un punto. */ vivienda(p: P2): Interior | null { const L = [...this.H].sort((a, b) => Math.hypot(a.puerta.x - p[0], a.puerta.y - p[1]) - Math.hypot(b.puerta.x - p[0], b.puerta.y - p[1])); for (const h of L.slice(0, 6)) { if (Math.hypot(h.puerta.x - p[0], h.puerta.y - p[1]) > 14) break; const i = this.de(h); if (i) return i; } return null; }
  /** Casa a la que se ha subido desde abajo: está abierta aunque sea de noche, mientras no se salga. */ subida: Interior | null = null;
  /** Quién está ahora en la casa abierta. */ enCasa(): readonly { f: Figura; p: Persona }[] { return this.dentroDe; }
  trabajo(h: Hogar): string { return this.oficio.get(h.id) ?? 'labrador'; }
  /** De noche las casas se cierran; la taberna, más tarde. */
  /** Pasa tropa: nadie abre, salvo la taberna. */ miedo = false;
  private abre(h: Hogar, hora: number): boolean { return (!this.miedo || this.oficio.get(h.id) === 'tabernero') && hora > 6 && hora < (this.oficio.get(h.id) === 'tabernero' ? 23 : 21.8); }
  /** Traza de antemano las casas a las que uno se acerca, una cada pocos cuadros, para no trazar varias de golpe al llegar a sus puertas. */
  private prevé(x: number, y: number): void { let g = 32, k: Hogar | null = null; for (const h of this.H) { const d = Math.hypot(x - h.puerta.x, y - h.puerta.y); if (d < g && !this.hechas.has(h.id)) { g = d; k = h; } } if (k) this.de(k); } private vez = 0;
  paso(dt: number, x: number, y: number, hora: number): void {
    if (++this.vez % 5 === 0) this.prevé(x, y);
    if (this.subida) { if (this.activa !== this.subida) this.cambia(this.subida); if (!this.subida.pasa(x, y)) this.subida = null; }
    const a = this.activa; if (!a || !a.pasa(x, y)) { let g = 1e9, real = 1e9, k: Interior | Hogar | null = null; for (const i of this.fijas) { if (i.d.horas && (hora < i.d.horas[0] || hora > i.d.horas[1])) continue; const d = Math.max(0, Math.hypot(x - i.p.x, y - i.p.y) - 6); if (d < 18 && d < g) { g = d; k = i; real = Math.hypot(x - i.p.x, y - i.p.y); } } for (const h of this.H) { const p = h.puerta, d = Math.hypot(x - p.x, y - p.y); if (d < 9 && (d < g || d < (a?.hogar === h ? 3.4 : 2.6) && d < real) && this.abre(h, hora) && this.hechas.get(h.id) !== null && (this.hechas.has(h.id) || this.de(h))) { g = real = d; k = h; } }
      const n = k instanceof Interior ? k : k ? this.de(k) : null; if (n !== a && (!n || !a || !a.hogar || !n.hogar || g < Math.hypot(x - a.p.x, y - a.p.y) - .8)) this.cambia(n); }
    const q = this.activa; if (!q) return; q.paso(dt, hora); if ((q.hogar || q.d.templo) && (this.cuenta -= dt) <= 0) { this.cuenta = 1.5; if (q.hogar) this.puebla(q, hora); else this.congrega(q); }
    for (const { f, p } of this.dentroDe) { if (!p.va && !p.cita.dentro && p.f) p.f.fuera = true; f.reloj += dt; if (f.gesto === 'hilar') f.fase += dt * .4; }
  }
  private quita(f: Figura): void { const i = this.vida.figuras.indexOf(f); if (i >= 0) this.vida.figuras.splice(i, 1); f.vive = false; }
  private cambia(n: Interior | null): void {
    const a = this.activa; if (a) { a.cierra(true); for (const g of a.gente) { g.f.fuera = true; this.quita(g.f); } for (const { f, p } of this.dentroDe) { this.quita(f); if (p.f) p.f.fuera = false; } this.dentroDe = []; }
    this.activa = n; this.cuenta = 0; if (n) { n.cierra(false); for (const g of n.gente) { g.f.vive = true; this.vida.figuras.push(g.f); } }
  }
  /** Reparte por la casa a quien está dentro, según la hora y la edad. Quien trabaja a la puerta pasa a su taller. */
  /** De quién es una figura que está dentro. */ quien(f: Figura): Persona | null { return this.dentroDe.find((q) => q.f === f)?.p ?? null; }
  /** Cuántos caben dibujados en la iglesia. */ aforo = 84;
  /** En la iglesia: quien a esa hora ha ido a misa o a rezar. Ellas, en las esteras; ellos, de pie detrás y a los lados. INV, con base en la costumbre (VER). */
  private congrega(i: Interior): void {
    if (this.dentroDe.some((q) => q.f.habla)) return; const aqui = this.mu.gente.filter((p) => !p.va && p.cita.dentro && p.cita.en?.puerta === i.p), cura = aqui.filter((p) => p.oficio === 'clerigo'), S = i.d.sitios ??= (i.d.id === 'san-juan' ? bancasJuan : bancas)(i.d), misa = aqui.length > 12;
    const libres = { m: S.filter((s) => s.para === 'fiel' && s.gesto === 'suelo'), h: S.filter((s) => s.para === 'fiel' && s.gesto !== 'suelo'), c: S.filter((s) => s.para === 'cura') }, nuevos: typeof this.dentroDe = [], ya = new Map(this.dentroDe.map((q) => [q.p, q.f]));
    for (const p of [...cura.slice(0, 3), ...aqui.filter((p) => p.oficio !== 'clerigo').sort((a, b) => a.id * 7919 % 1009 - b.id * 7919 % 1009)]) { const s = (p.oficio === 'clerigo' ? libres.c : p.sexo === 'm' || p.edad < 12 ? libres.m : libres.h).shift(); if (!s || nuevos.length >= this.aforo) continue;
      const f = ya.get(p) ?? this.vida.vecino(p.sexo === 'm' ? 'mujer' : 'hombre', 'gente'); if (!ya.has(p)) this.mu.viste(p, f); f.descubierto = true; const [x, y] = i.xy(...s.en); f.x = f.x0 = x; f.y = f.y0 = y; f.z = i.z + i.grada(x, y); f.a = i.rumbo(s.en, misa || p.oficio === 'clerigo' ? s.mira : [0, 30]) + (azar(p.id, 71) - .5) * .25; f.descansa = s.gesto === 'sentado'; f.gesto = s.gesto; f.v = 0; f.fuera = false; nuevos.push({ f, p }); }
    for (const q of this.dentroDe) if (!nuevos.some((n) => n.f === q.f)) { this.quita(q.f); if (q.p.f) q.p.f.fuera = false; } this.dentroDe = nuevos;
  }
  private puebla(i: Interior, hora: number): void { if (this.dentroDe.some((q) => q.f.habla)) return;
    const quien = this.mu.gente.filter((p) => p.hogar === i.hogar && !p.va && (p.cita.dentro && !p.cita.en || !p.cita.en && TALLER.has(p.oficio))), libres = [...(i.d.sitios ?? [])].filter((s) => s.para !== 'cliente'), nuevos: typeof this.dentroDe = [], come = hora > 12.3 && hora < 13.7 || hora > 18.9 && hora < 20.4, toma = (...para: Sitial['para'][]): Sitial | null => { for (const k of para) { const n = libres.findIndex((s) => s.para === k); if (n >= 0) return libres.splice(n, 1)[0]; } return null; };
    const guisa = quien.filter((p) => p.sexo === 'm' && p.edad > 15 && !TALLER.has(p.oficio)).sort((a, b) => b.edad - a.edad).find((p) => p.edad < 62);
    for (const p of quien.sort((a, b) => (b === guisa ? 1 : 0) - (a === guisa ? 1 : 0) || b.edad - a.edad)) {
      const s = TALLER.has(p.oficio) && !come ? toma('oficio', 'labor', 'pie') : p === guisa ? toma('guisa', 'labor') : p.edad < 14 && !come ? toma('crio', 'asiento', 'pie') : come ? toma('mesa', 'asiento', 'pie') : p.sexo === 'm' ? toma('labor', 'asiento', 'mesa', 'pie') : toma('asiento', 'mesa', 'pie', 'crio'); if (!s) continue;
      const ya = this.dentroDe.find((q) => q.p === p), f = ya?.f ?? this.vida.vecino(p.sexo === 'm' ? 'mujer' : 'hombre', 'gente'); if (!ya) this.mu.viste(p, f); [f.x, f.y] = i.xy(...s.en); f.x0 = f.x; f.y0 = f.y; f.z = i.z; f.a = i.rumbo(s.en, s.mira); f.descansa = s.para === 'asiento' || s.para === 'mesa' || s.para === 'cliente' || s.gesto === 'martillar' || s.gesto === 'serrar'; f.gesto = p.edad < 14 && s.gesto !== 'sentado' ? 'jugar' : s.gesto; f.v = 0; f.fuera = false; nuevos.push({ f, p });
    }
    for (const q of this.dentroDe) if (!nuevos.some((n) => n.f === q.f)) { this.quita(q.f); if (q.p.f) q.p.f.fuera = false; } this.dentroDe = nuevos;
  }
}
export { hueco };
