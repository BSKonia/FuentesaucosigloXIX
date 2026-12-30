/** Junio de 1800: quién lleva arma, cómo tira, se cubre, huye, se rinde o cae. No sabe nada de la pantalla.
 * A los vecinos no se les puede herir, y con niños cerca no dispara nadie. */
import type { Caminos } from './caminos.ts';
import type { Mapa, P2 } from './mapa.ts';
import type { Figura, Vida } from './vida.ts';
export type Bando = 'miñon' | 'banda' | 'milicia';
export type Arma = 'fusil' | 'trabuco' | 'escopeta' | 'pistola';
/** `alcance`, metros a los que aún se acierta; `recarga`, segundos: de verdad se tardaba el triple; `ancho`, cuánto abren los perdigones, en metros por metro. INV. */
export const ARMAS: Record<Arma, { nombre: string; alcance: number; recarga: number; ancho: number; error: number; filo: string }> = {
  fusil: { nombre: 'Fusil', alcance: 75, recarga: 6, ancho: 0, error: .006, filo: 'bayoneta' }, trabuco: { nombre: 'Trabuco', alcance: 18, recarga: 5.5, ancho: .05, error: .02, filo: 'navaja' },
  escopeta: { nombre: 'Escopeta', alcance: 32, recarga: 5, ancho: .025, error: .012, filo: 'hoz' }, pistola: { nombre: 'Pistola', alcance: 20, recarga: 4, ancho: 0, error: .02, filo: 'navaja' },
};
export type Hace = 'espera' | 'apunta' | 'recarga' | 'busca' | 'huye' | 'rendido' | 'caido';
export interface Peleador { f: Figura; bando: Bando; arma: Arma; hace: Hace; /** Segundos en lo que hace. */ t: number; /** Lo que falta para tener el arma cargada. */ carga: number; /** No se mueve de su puesto. */ quedo: boolean; /** No puede caer: si le dan, huye. */ escapa: boolean; /** Todavía no tira ni busca. */ manso: boolean; /** Camino que sigue, y por dónde va. */ ruta: P2[] | null; i: number; piensa: number; blanco: Blanco | null; sale: P2 | null; ido: boolean; /** Metros por segundo mientras está manso. */ prisa?: number }
interface Blanco { x: number; y: number; p: Peleador | null }
export interface Suceso { t: 'tiro' | 'sangre' | 'cae' | 'rinde' | 'huye' | 'herida' | 'golpe'; x: number; y: number; z: number; a: number; p?: Peleador; /** Lo ha hecho quien juega. */ mio?: boolean }
export interface Tiro { ok: boolean; por?: 'niño' | 'gente' | 'amigo' | 'rendido' | 'vacia'; da?: Peleador; /** Vecino al que se ha asustado. */ susto?: Figura }
type V3 = readonly [number, number, number];
const dif = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), CORRE = 3.1, ANDA = 1.35;
export const enemigos = (a: Bando, b: Bando): boolean => (a === 'miñon') !== (b === 'miñon');
const persona = (f: Figura): boolean => (f.t === 'hombre' || f.t === 'mujer') && !f.fuera && f.vive, crio = (f: Figura): boolean => (f.talla ?? 1) < .84;
export class Combate {
  readonly gente: Peleador[] = []; readonly sucesos: Suceso[] = []; private readonly m: Mapa; private readonly vida: Vida; private readonly red: Caminos; private readonly az: () => number;
  /** Quien juega. `bando` null: no lucha. */ readonly yo = { x: 0, y: 0, z: 0, v: 0, bando: null as Bando | null, arma: 'fusil' as Arma, carga: 0, salud: 1, herido: 0, corre: false, /** Nadie lo ha visto como enemigo todavía. */ oculto: false };
  /** Ventanas por las que se puede tirar, con su dirección hacia fuera. */ huecos: { x: number; y: number; nx: number; ny: number }[] = []; /** Cuánto aciertan a quien juega: 1, lo normal. */ tino = 1; /** A un vecino no se le da, pero se puede tirar al aire delante de él. */ aire = false; private cupo = 0;
  constructor(m: Mapa, vida: Vida, red: Caminos, az: () => number = Math.random) { this.m = m; this.vida = vida; this.red = red; this.az = az; }
  pon(f: Figura, bando: Bando, arma: Arma, mas: Partial<Peleador> = {}): Peleador { f.arma = arma; f.bando = bando; f.mosquete = 'terciado'; f.guiado = true; const p: Peleador = { f, bando, arma, hace: 'espera', t: 0, carga: 0, quedo: false, escapa: false, manso: false, ruta: null, i: 0, piensa: this.az() * .4, blanco: null, sale: null, ido: false, ...mas }; this.gente.push(p); return p; }
  quita(p: Peleador): void { const i = this.gente.indexOf(p); if (i >= 0) this.gente.splice(i, 1); const k = this.vida.figuras.indexOf(p.f); if (k >= 0) this.vida.figuras.splice(k, 1); p.f.vive = false; p.ido = true; }
  vacia(): void { for (const p of [...this.gente]) this.quita(p); this.sucesos.length = 0; this.huecos = []; }
  /** Sigue en la pelea. */ enPie(p: Peleador): boolean { return !p.ido && p.hace !== 'caido' && p.hace !== 'rendido' && p.hace !== 'huye'; }
  quedan(b: Bando): number { return this.gente.filter((p) => p.bando === b && this.enPie(p)).length; }
  /** ¿Se ve de un punto a otro? También a través de una ventana. */
  ve(ax: number, ay: number, bx: number, by: number): boolean {
    if (!this.m.corta(ax, ay, bx, by)) return true; const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    for (const h of this.huecos) { const u = ((h.x - ax) * dx + (h.y - ay) * dy) / L2; if (u <= 0 || u >= 1 || Math.hypot(ax + dx * u - h.x, ay + dy * u - h.y) > .5) continue; const s = (ax - h.x) * h.nx + (ay - h.y) * h.ny > 0 ? .5 : -.5, px = h.x + h.nx * s, py = h.y + h.ny * s, qx = h.x - h.nx * s, qy = h.y - h.ny * s; if (!this.m.corta(ax, ay, px, py) && !this.m.corta(qx, qy, bx, by)) return true; } return false;
  }
  /** Un niño junto a quien tira o cerca de la línea. */
  private niños(ax: number, ay: number, bx: number, by: number): boolean { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1; return this.vida.figuras.some((f) => persona(f) && crio(f) && !f.bando && (Math.hypot(f.x - ax, f.y - ay) < 9 || ((): boolean => { const u = Math.max(0, Math.min(1.15, ((f.x - ax) * dx + (f.y - ay) * dy) / L2)); return Math.hypot(ax + dx * u - f.x, ay + dy * u - f.y) < 4; })())); }
  private estorba(ax: number, ay: number, bx: number, by: number, salvo: Figura | null): Figura | null { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1; for (const f of this.vida.figuras) { if (f === salvo || !persona(f) || f.gesto === 'caido') continue; const u = ((f.x - ax) * dx + (f.y - ay) * dy) / L2; if (u <= .02 || u >= .98) continue; if (Math.hypot(ax + dx * u - f.x, ay + dy * u - f.y) < .55) return f; } return null; }
  // ---- Quien juega
  /** A quién se apunta: la primera persona que toca la mirada, sin muro por medio. */
  mira(ojo: V3, d: V3, holgura = .34): { f: Figura; p: Peleador | null; d: number } | null {
    const h2 = d[0] * d[0] + d[1] * d[1]; if (h2 < 1e-4) return null; let r: { f: Figura; p: Peleador | null; d: number } | null = null; const { x, y } = this.yo;
    for (const f of this.vida.figuras) { if (!persona(f) || f.gesto === 'caido') continue; const s = ((f.x - ojo[0]) * d[0] + (f.y - ojo[1]) * d[1]) / h2, D = Math.hypot(f.x - x, f.y - y); if (s <= 0 || D > 110 || r && D > r.d || Math.hypot(ojo[0] + d[0] * s - f.x, ojo[1] + d[1] * s - f.y) > holgura || (f.x - x) * d[0] + (f.y - y) * d[1] < 0) continue; const z = ojo[2] + d[2] * s - f.z; if (z < -.15 || z > 1.95 * (f.talla ?? 1) || !this.ve(x, y, f.x, f.y)) continue; r = { f, p: this.gente.find((q) => q.f === f) ?? null, d: D }; }
    return r;
  }
  dispara(ojo: V3, d: V3, holgura = .34): Tiro {
    const Y = this.yo, A = ARMAS[Y.arma]; if (Y.carga > 0) return { ok: false, por: 'vacia' }; const n = Math.hypot(d[0], d[1]) || 1, b = this.mira(ojo, d, holgura + .12), lejos = b?.d ?? 12; if (this.niños(Y.x, Y.y, Y.x + d[0] / n * lejos, Y.y + d[1] / n * lejos)) return { ok: false, por: 'niño' };
    const susto = b && !b.p ? b.f : undefined; if (susto && !this.aire) return { ok: false, por: 'gente' }; if (b?.p && !enemigos(Y.bando ?? 'miñon', b.p.bando) && b.p.hace !== 'rendido') return { ok: false, por: 'amigo' }; if (b?.p?.hace === 'rendido') return { ok: false, por: 'rendido' };
    Y.carga = A.recarga; Y.oculto = false; const a = Math.atan2(d[1], d[0]); this.sucesos.push({ t: 'tiro', x: Y.x, y: Y.y, z: Y.z + 1.4, a, mio: true }); this.vida.ruidos.push({ t: 'tiro', x: Y.x, y: Y.y, z: Y.z }); this.alarma(Y.x, Y.y); if (susto) return { ok: true, susto };
    const c = b?.p ? b : A.ancho ? this.mira(ojo, d, holgura + A.ancho * 12) : null; if (!c?.p || !enemigos(Y.bando ?? 'miñon', c.p.bando) || c.p.hace === 'rendido') return { ok: true }; if (c.d > A.alcance * 1.6 || this.az() < Math.max(0, (c.d - A.alcance) / A.alcance) + A.error * c.d * (Y.v > .6 ? 2.2 : 1) * .5) return { ok: true }; this.hiere(c.p, a, true); return { ok: true, da: c.p };
  }
  /** Con la bayoneta, la navaja o la hoz: a dos pasos, el otro se rinde. */
  golpea(a: number): Peleador | null { const Y = this.yo; let g = 1.95, r: Peleador | null = null; for (const p of this.gente) { if (!Y.bando || !enemigos(Y.bando, p.bando) || p.hace === 'caido' || p.hace === 'rendido') continue; const d = Math.hypot(p.f.x - Y.x, p.f.y - Y.y); if (d < g && Math.abs(dif(Math.atan2(p.f.y - Y.y, p.f.x - Y.x) - a)) < 1 && this.ve(Y.x, Y.y, p.f.x, p.f.y)) { g = d; r = p; } } if (!r) return null; this.sucesos.push({ t: 'golpe', x: r.f.x, y: r.f.y, z: r.f.z + 1.2, a, mio: true }); if (r.escapa) this.huye(r); else this.rinde(r); return r; }
  private alarma(x: number, y: number): void { for (const p of this.gente) if (p.hace === 'espera' && !p.manso && Math.hypot(p.f.x - x, p.f.y - y) < 60) p.piensa = Math.min(p.piensa, .3 + this.az() * .5); }
  // ---- Lo que les pasa
  hiere(p: Peleador, a: number, mio = false): void {
    if (p.hace === 'caido' || p.ido) return; const f = p.f; this.sucesos.push({ t: 'sangre', x: f.x, y: f.y, z: f.z, a, p, mio }); if (p.escapa) { /* Gochicoa aguanta: siguió al mando */ if (p.bando === 'miñon') { p.carga = Math.max(p.carga, 2); return; } this.huye(p); return; }
    p.hace = 'caido'; p.t = 0; p.ruta = null; f.gesto = 'caido'; f.cae = .001; f.v = 0; f.mosquete = undefined; f.a0 = Math.abs(dif(a - f.a)) < 1.57 ? -1 : 1; this.sucesos.push({ t: 'cae', x: f.x, y: f.y, z: f.z, a, p, mio }); this.vida.ruidos.push({ t: 'sordo', x: f.x, y: f.y, z: f.z });
  }
  rinde(p: Peleador): void { p.hace = 'rendido'; p.t = 0; p.ruta = null; p.f.gesto = 'rendido'; p.f.v = 0; p.f.mosquete = undefined; this.sucesos.push({ t: 'rinde', x: p.f.x, y: p.f.y, z: p.f.z, a: p.f.a, p }); }
  huye(p: Peleador): void { if (p.hace === 'huye') return; p.hace = 'huye'; p.t = 0; p.piensa = 0; p.ruta = null; p.f.gesto = 'andar'; p.f.mosquete = 'terciado'; this.sucesos.push({ t: 'huye', x: p.f.x, y: p.f.y, z: p.f.z, a: p.f.a, p }); }
  /** Dan a quien juega. */
  private meDan(a: number): void { const Y = this.yo; Y.salud -= .34; Y.herido = 0; this.sucesos.push({ t: 'herida', x: Y.x, y: Y.y, z: Y.z, a }); }
  // ---- Cada cuadro
  paso(dt: number): void {
    const Y = this.yo; if (!Y.corre) Y.carga = Math.max(0, Y.carga - dt); Y.herido += dt; if (Y.salud > 0 && Y.herido > 7) Y.salud = Math.min(1, Y.salud + dt * .06); this.cupo = 1;
    for (const p of [...this.gente]) {
      const f = p.f; p.t += dt; f.reloj += dt; if (p.hace === 'caido') { f.cae = Math.min(1, (f.cae ?? 0) + dt * 1.5); if (p.t > 60 && Math.hypot(f.x - Y.x, f.y - Y.y) > 80) this.quita(p); continue; } if (p.hace === 'rendido') continue; if (p.carga > 0 && p.hace !== 'huye') p.carga = Math.max(0, p.carga - dt);
      if (p.hace === 'huye') { p.piensa -= dt; if (!p.ruta && p.piensa <= 0 && this.cupo-- > 0) this.fuga(p); this.anda(p, dt, CORRE * (p.escapa ? 1.35 : 1.1)); if ((!p.ruta && p.t > 2 || p.t > 45) && Math.hypot(f.x - Y.x, f.y - Y.y) > 25 || Math.hypot(f.x - Y.x, f.y - Y.y) > 110) this.quita(p); continue; }
      if (p.manso) { this.anda(p, dt, p.prisa ?? ANDA); continue; }
      if ((p.piensa -= dt) <= 0) { p.piensa = .22 + this.az() * .16; this.decide(p); }
      if (p.hace === 'apunta') { const b = p.blanco; if (b) f.a += dif(Math.atan2(b.y - f.y, b.x - f.x) - f.a) * Math.min(1, dt * 7); f.v = 0; f.gesto = 'quieto'; f.mosquete = 'apunta'; if (b && p.t > 1.1 + (f.n % 7) * .12) this.tira(p, b); }
      else this.anda(p, dt, p.hace === 'busca' || p.hace === 'recarga' ? CORRE * .8 : ANDA);
    }
  }
  /** El enemigo más cercano a la vista, y si no, el más cercano. */
  private busca(p: Peleador): { b: Blanco; ve: boolean; d: number } | null {
    let r: { b: Blanco; ve: boolean; d: number } | null = null; const f = p.f, mete = (x: number, y: number, q: Peleador | null): void => { const d = Math.hypot(x - f.x, y - f.y), k = r ? r.d + (r.ve ? 0 : 40) : 1e9; if (d >= k) return; const ve = d < 90 && this.ve(f.x, f.y, x, y); if (d + (ve ? 0 : 40) < k) r = { b: { x, y, p: q }, ve, d }; };
    for (const q of this.gente) if (enemigos(p.bando, q.bando) && this.enPie(q) && !(q.manso && q.quedo)) mete(q.f.x, q.f.y, q); const Y = this.yo; if (Y.bando && !Y.oculto && Y.salud > 0 && enemigos(p.bando, Y.bando)) mete(Y.x, Y.y, null); return r;
  }
  private decide(p: Peleador): void {
    const f = p.f, A = ARMAS[p.arma], e = this.busca(p); if (!e) { p.blanco = null; if (p.hace !== 'espera') { p.hace = 'espera'; p.t = 0; p.ruta = null; } f.mosquete = 'terciado'; return; }
    // Quedan pocos de los suyos y muchos enfrente: unos se rinden y otros echan a correr
    const mios = this.quedan(p.bando), otros = this.gente.filter((q) => enemigos(p.bando, q.bando) && this.enPie(q)).length + (this.yo.bando && enemigos(p.bando, this.yo.bando) ? 1 : 0); if (!p.quedo && mios * 2.4 < otros && p.t > 1) { if (e.d < 9 && p.carga > 0 && !p.escapa) this.rinde(p); else this.huye(p); return; }
    if (e.d < 4 && p.carga > 1.5 && !p.escapa && !e.b.p && this.az() < .25) { this.rinde(p); return; }
    if (p.carga > 0) { if (p.hace !== 'recarga') { p.hace = 'recarga'; p.t = 0; p.ruta = null; if (!p.quedo && e.ve) { const c = this.cobijo(p, e.b); if (c) { p.ruta = [[f.x, f.y], c]; p.i = 1; } } } return; }
    if (e.ve && e.d < A.alcance * .8) { if (p.hace !== 'apunta') { p.hace = 'apunta'; p.t = 0; p.ruta = null; } p.blanco = e.b; return; }
    if (p.quedo) { p.hace = 'espera'; f.mosquete = 'terciado'; return; } if (p.hace !== 'busca' || !p.ruta || p.t > 5) { if (this.cupo-- <= 0) return; p.hace = 'busca'; p.t = 0; p.ruta = this.red.ruta([f.x, f.y], [e.b.x, e.b.y]) ?? (this.red.libre([f.x, f.y], [e.b.x, e.b.y], .3) ? [[f.x, f.y], [e.b.x, e.b.y]] : null); p.i = 1; if (!p.ruta) p.piensa = 1.5; } f.mosquete = 'terciado';
  }
  /** Un sitio cerca desde el que no se vea al otro. */
  private cobijo(p: Peleador, b: Blanco): P2 | null { const f = p.f; let g = 1e9, r: P2 | null = null; for (let k = 0; k < 18; k++) { const a = k * 2.4 + f.n, d = 2 + k * .38, x = f.x + Math.cos(a) * d, y = f.y + Math.sin(a) * d; if (d >= g || this.m.contacto(x, y, .38) || !this.m.corta(x, y, b.x, b.y) || !this.red.libre([f.x, f.y], [x, y], .3)) continue; g = d; r = [x, y]; } return r; }
  private fuga(p: Peleador): void { const f = p.f; if (p.sale) { p.ruta = this.red.ruta([f.x, f.y], p.sale); p.i = 1; if (p.ruta) return; } const Y = this.yo, a = Math.atan2(f.y - Y.y, f.x - Y.x); for (let k = 0; k < 7 && !p.ruta; k++) { const q = a + (k % 2 ? 1 : -1) * k * .4, n = this.red.nudo([f.x + Math.cos(q) * 70, f.y + Math.sin(q) * 70], 45); if (n >= 0) { p.ruta = this.red.ruta([f.x, f.y], this.red.n[n]); p.i = 1; } } /* En pleno campo no hay red: en línea recta, por donde se pueda */ for (let k = 0; k < 9 && !p.ruta; k++) { const q = a + (k % 2 ? 1 : -1) * k * .35, b: P2 = [f.x + Math.cos(q) * 55, f.y + Math.sin(q) * 55]; if (this.red.libre([f.x, f.y], b, .3)) { p.ruta = [[f.x, f.y], b]; p.i = 1; } } if (!p.ruta) p.piensa = 1.5; else p.sale ??= p.ruta.at(-1)!; }
  manda(p: Peleador, a: P2): boolean { p.ruta = this.red.ruta([p.f.x, p.f.y], a); p.i = 1; return !!p.ruta; }
  private anda(p: Peleador, dt: number, v: number): void {
    const f = p.f, R = p.ruta; if (!R) { f.v = 0; if (f.gesto === 'andar') f.gesto = 'quieto'; return; } const q = R[p.i]; if (!q) { p.ruta = null; return; } const dx = q[0] - f.x, dy = q[1] - f.y, d = Math.hypot(dx, dy); if (d < .35) { if (++p.i >= R.length) p.ruta = null; return; }
    const s = Math.min(d, v * dt); f.x += dx / d * s; f.y += dy / d * s; for (let i = 0; i < 2; i++) { const t = this.m.contacto(f.x, f.y, .26); if (!t) break; f.x += t.nx * (t.hondo + .001); f.y += t.ny * (t.hondo + .001); } f.a += dif(Math.atan2(dy, dx) - f.a) * Math.min(1, dt * 8); f.v = v; f.gesto = 'andar'; f.z = this.m.pie(f.x, f.y); if (f.mosquete === 'apunta') f.mosquete = 'terciado';
  }
  private tira(p: Peleador, b: Blanco): void {
    const f = p.f, A = ARMAS[p.arma], X = b.p ? b.p.f.x : this.yo.x, Yy = b.p ? b.p.f.y : this.yo.y, d = Math.hypot(X - f.x, Yy - f.y); if (!this.ve(f.x, f.y, X, Yy)) { p.hace = 'busca'; p.t = 9; return; } if (this.niños(f.x, f.y, X, Yy)) { p.t = .4; return; }
    // Si hay alguien delante: a un contrario se le tira; por un vecino o un amigo, se da un paso a un lado
    const e = this.estorba(f.x, f.y, X, Yy, b.p?.f ?? null); if (e) { const o = this.gente.find((q) => q.f === e); if (o && enemigos(p.bando, o.bando) && this.enPie(o)) { b.p = o; b.x = e.x; b.y = e.y; p.t = .8; return; } p.t = .5; if (!p.quedo) for (let k = 0; k < 10; k++) { const a = this.az() * 6.283, d = 1.2 + this.az() * 2.4, x = f.x + Math.cos(a) * d, y = f.y + Math.sin(a) * d; if (this.m.contacto(x, y, .35) || !this.red.libre([f.x, f.y], [x, y], .28) || !this.ve(x, y, X, Yy) || this.estorba(x, y, X, Yy, b.p?.f ?? null)) continue; p.hace = 'busca'; p.t = 0; p.piensa = d / 2; p.ruta = [[f.x, f.y], [x, y]]; p.i = 1; break; } return; }
    p.carga = A.recarga * (1.1 + this.az() * .5); p.hace = 'espera'; p.t = 0; const a = Math.atan2(Yy - f.y, X - f.x); this.sucesos.push({ t: 'tiro', x: f.x, y: f.y, z: f.z + 1.4, a, p }); this.vida.ruidos.push({ t: 'tiro', x: f.x, y: f.y, z: f.z });
    const tapado = this.m.corta(f.x, f.y, X, Yy), q = Math.max(.05, .5 - d / A.alcance * .4) * (tapado ? .5 : 1); if (b.p) { if (this.az() < q * .5) this.hiere(b.p, a); } else if (this.az() < q * (this.yo.v > 2 ? .45 : this.yo.v > .5 ? .7 : 1) * .62 * this.tino) this.meDan(a);
  }
}
