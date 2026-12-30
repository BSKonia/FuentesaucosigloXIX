/** Choques: personas, animales y carros en marcha tienen cuerpo. Se resuelve después de que cada uno haya andado, y solo cerca del arriero. */
import type { Arriero } from './arriero.ts';
import { dif, type Bestia } from './bestia.ts';
import type { Carro } from './carro.ts';
import type { Cuadra } from './cuadra.ts';
import type { Mapa } from './mapa.ts';
import { MEDIDAS, type Carreta, type Trafico } from './trafico.ts';
import type { Figura, Tipo, Vida } from './vida.ts';
type Disco = readonly [u: number, w: number, r: number];
/** Cuerpo de cada uno, en discos: metros hacia delante, hacia la izquierda y radio. */
const PERSONA: Disco[] = [[0, 0, .25]], CUERPO: Partial<Record<Tipo, Disco[]>> = {
  hombre: PERSONA, mujer: PERSONA, oveja: [[.12, 0, .27], [-.2, 0, .27]], cabra: [[.12, 0, .24], [-.2, 0, .24]], cerdo: [[.22, 0, .3], [-.25, 0, .3]], perro: [[0, 0, .2]], gato: [[0, 0, .1]],
  vaca: [[.75, 0, .38], [.1, 0, .45], [-.6, 0, .45]], burro: [[.55, 0, .28], [0, 0, .33], [-.45, 0, .33]],
}, BESTIA: Disco[] = [[.95, 0, .27], [.35, 0, .34], [-.2, 0, .34], [-.6, 0, .34]], CARRO = MEDIDAS.mula.discos, CAJA = CARRO.slice(0, 4);
/** Metros por segundo a los que se aparta quien ve venir algo, y los que cede quien recibe un empellón suave. */
const APARTA = 2.3, CEDE = 1.1, CERCA = 46, ALCANCE = 1.7;
interface Cosa { x: number; y: number; a: number }
interface Uno { f: Figura; d: Disco[]; fija: boolean }
export interface Queja { f: Figura; id: string }
const sobre = (o: Cosa, [u, w, r]: Disco): [number, number, number] => { const c = Math.cos(o.a), s = Math.sin(o.a); return [o.x + c * u - s * w, o.y + s * u + c * w, r]; };
export class Choques {
  /** Gente de las casas, que no se mueve del sitio. */ fijos: () => readonly Figura[] = () => [];
  /** Lo que dice quien se lleva el golpe. */ readonly quejas: Queja[] = []; empujones = 0;
  private readonly m: Mapa; private readonly vida: Vida; private readonly q: Cuadra; private readonly t: Trafico; private readonly c: Carro; private readonly ar: Arriero;
  private readonly red = new Map<number, Uno[]>(); private readonly aprieto = new Map<Figura, number>(); private pose = { x: 0, y: 0, a: 0, hondo: 0 }; private parado = 0; private libre = 0; private quejaT = 0; private pie: [number, number] = [0, 0]; private readonly topes = new Map<Carreta, number>(); private n = 0;
  constructor(m: Mapa, vida: Vida, q: Cuadra, t: Trafico, c: Carro, ar: Arriero) { this.m = m; this.vida = vida; this.q = q; this.t = t; this.c = c; this.ar = ar; }
  /** Antes de mover el carro: se apunta dónde está. */
  antes(): void { const c = this.c; this.pose.x = c.x; this.pose.y = c.y; this.pose.a = c.a; }
  private static clave(x: number, y: number): number { return (Math.floor(x / 2) + 4096) * 8192 + Math.floor(y / 2) + 4096; }
  private junto(x: number, y: number, r = 1): Uno[] { const o: Uno[] = [], i0 = Math.floor(x / 2), j0 = Math.floor(y / 2); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const l = this.red.get((i0 + i + 4096) * 8192 + j0 + j + 4096); if (l) o.push(...l); } return o; }
  private carretas(): Carreta[] { return this.t.carros.filter((c) => !c.fuera && Math.abs(c.x - this.ar.x) < CERCA && Math.abs(c.y - this.ar.y) < CERCA); }
  /** Mueve a alguien si no hay muro. Si lo hay, resbala a lo largo de él. */
  private lleva(o: { x: number; y: number }, dx: number, dy: number, r: number): boolean { const m = this.m; if (!m.contacto(o.x + dx, o.y + dy, r)) { o.x += dx; o.y += dy; return true; } const k = m.contacto(o.x + dx, o.y + dy, r)!, p = dx * -k.ny + dy * k.nx, X = -k.ny * p, Y = k.nx * p; if (Math.abs(p) > 1e-4 && !m.contacto(o.x + X, o.y + Y, r)) { o.x += X; o.y += Y; } return false; }
  paso(dt: number): void {
    this.n++; this.quejaT -= dt; const { ar, vida } = this, X = ar.x, Y = ar.y; this.red.clear(); const todos: Uno[] = [], mete = (f: Figura, fija: boolean): void => { if (!f.vive || f.fuera || f.sobre || f.gesto === 'monta' || f.gesto === 'caido' || Math.abs(f.x - X) > CERCA || Math.abs(f.y - Y) > CERCA) return; const d = CUERPO[f.t]; if (!d) return; const u: Uno = { f, d, fija }; todos.push(u); const k = Choques.clave(f.x, f.y), l = this.red.get(k); if (l) l.push(u); else this.red.set(k, [u]); };
    for (const f of vida.figuras) mete(f, !!f.habla || !!f.descansa); for (const f of this.fijos()) mete(f, true);
    for (const u of todos) { if (u.f.toca) u.f.toca = Math.max(0, u.f.toca - dt); this.tambalea(u.f, dt); }
    for (const u of todos) this.entre(u, dt);
    const cs = this.carretas(); for (const c of cs) this.carreta(c, dt);
    for (const b of this.q.presentes()) if (Math.abs(b.x - X) < CERCA && Math.abs(b.y - Y) < CERCA && !(b === this.q.mula && this.c.enganchada)) this.bestia(b, dt, cs);
    this.monturas(); this.miCarro(dt, cs); if (!ar.enCarro && !ar.montado) this.aPie(dt, cs);
    for (const [f, t] of this.aprieto) if (t <= dt || !f.vive) this.aprieto.delete(f); else this.aprieto.set(f, t - dt * .5);
  }
  /** El empellón: unos pasos atrás, cada vez más cortos. */
  private tambalea(f: Figura, dt: number): void { if (!f.empujon) return; const k = f.empujon; f.empujon = Math.max(0, k - dt / 1.1); this.lleva(f, f.ex! * k * dt, f.ey! * k * dt, .2); f.fase += Math.hypot(f.ex!, f.ey!) * k * dt / 1.1; if (f.empujon > 0) f.aparte = Math.max(f.aparte, .12); }
  private empuja(f: Figura, dx: number, dy: number, v: number): void {
    if (f.empujon || f.t !== 'hombre' && f.t !== 'mujer') return; const l = Math.hypot(dx, dy) || 1, q = Math.min(2.6, 1 + v * .28); f.ex = dx / l * q; f.ey = dy / l * q; f.empujon = 1; f.aparte = .5; this.empujones++; this.queja(f, 'golpe');
  }
  private queja(f: Figura, que: 'golpe' | 'paso'): void { if (this.quejaT > 0 || f.t !== 'hombre' && f.t !== 'mujer') return; this.quejaT = que === 'golpe' ? 2.6 : 7; const chico = (f.talla ?? 1) < .84, n = this.n % 3 + 1; this.quejas.push({ f, id: f.nacion ? `choque-tropa-${n}` : que === 'paso' ? `choque-paso-${n}` : `choque-${chico ? 'nino' : f.t === 'mujer' ? 'mujer' : 'hombre'}-${n}` }); }
  /** Dos que se cruzan: cada uno cede un poco, por su derecha. */
  private entre(a: Uno, dt: number): void {
    const f = a.f; for (const b of this.junto(f.x, f.y)) { const g = b.f; if (b === a || g.n < f.n || g.n === f.n && g.x <= f.x || f.nacion && f.nacion === g.nacion || a.fija && b.fija || a.d.length > 2 && b.d.length > 2 && f.hito === g.hito && !f.suelto) continue;
      for (const p of a.d) for (const q of b.d) { const [ax, ay, ar] = sobre(f, p), [bx, by, br] = sobre(g, q); let dx = ax - bx, dy = ay - by, d = Math.hypot(dx, dy); const h = ar + br - d; if (h <= 0) continue; if (d < .01) { dx = Math.cos(f.n); dy = Math.sin(f.n); d = 1; }
        dx /= d; dy /= d; const va = f.v > .1, vb = g.v > .1, tope = dt * (1.2 + Math.max(f.v, g.v) * .5), s = Math.min(h, tope); let k = a.fija ? 0 : b.fija ? 1 : f.t === 'perro' && g.t !== 'perro' ? 1 : g.t === 'perro' && f.t !== 'perro' ? 0 : va === vb ? .5 : va ? 1 : 0;
        if (!va) f.toca = .25; if (!vb) g.toca = .25;
        // Un poco de lado, para que no se queden frente a frente
        const lx = va || vb ? dy * .7 : 0, ly = va || vb ? -dx * .7 : 0; if (k > 0 && !this.lleva(f, (dx + lx) * s * k, (dy + ly) * s * k, .18) && !b.fija) k = 0; if (k < 1) this.lleva(g, -(dx + lx) * s * (1 - k), -(dy + ly) * s * (1 - k), .18); } }
  }
  /** Quien está delante de algo que viene deprisa se quita. Devuelve los metros que quedan hasta quien no va a llegar a tiempo. */
  private avisa(o: Cosa, v: number, morro: number, an: number, dt: number): number {
    if (v < .4) return 1e9; const ca = Math.cos(o.a), sa = Math.sin(o.a), del = morro + .6 + v * 1.25; let falta = 1e9; const vistos = new Set<Uno>();
    for (let s = 0; s <= del; s += 2) for (const n of this.junto(o.x + ca * s, o.y + sa * s)) { if (vistos.has(n)) continue; vistos.add(n); const f = n.f, dx = f.x - o.x, dy = f.y - o.y, u = dx * ca + dy * sa, w = -dx * sa + dy * ca, ancho = an + n.d[0][2]; if (u < -.6 || u > del || Math.abs(w) >= ancho) continue; const hueco = Math.max(0, u - morro - n.d[0][2]); if (n.fija || f.t === 'vaca' || f.t === 'burro') { falta = Math.min(falta, hueco); continue; }
      let l = Math.sign(w || 1); const ve = f.t === 'perro' ? 4 : APARTA, p = Math.min(ancho - Math.abs(w) + .02, ve * dt), cabe = (k: number): boolean => !this.m.contacto(f.x - sa * k * .4, f.y + ca * k * .4, .22); let puede = cabe(l); if (!puede && Math.abs(w) < .35 && cabe(-l)) { l = -l; puede = true; }
      if (puede) { f.x -= sa * l * p; f.y += ca * l * p; f.aparte = .4; f.fase += p / 1.4; } if (!puede || hueco / v < (ancho - Math.abs(w)) / ve) falta = Math.min(falta, hueco); }
    return falta;
  }
  private bestia(b: Bestia, dt: number, cs: Carreta[]): void {
    const mia = this.ar.montado === b, v = Math.abs(b.v); if (mia || v > 1.6) { const g = this.avisa(b, b.v, 1.25, .42, dt), max = Math.sqrt(2 * 5 * g) + .9; if (b.v > max) b.v = Math.max(max, b.v - 13 * dt); }
    for (const n of this.junto(b.x, b.y)) for (const p of BESTIA) for (const q of n.d) {
      const [ax, ay, ar] = sobre(b, p), [bx, by, br] = sobre(n.f, q), dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01, h = ar + br - d; if (h <= 0) continue; const nx = dx / d, ny = dy / d, contra = (Math.cos(b.a) * nx + Math.sin(b.a) * ny) * b.v;
      if (contra > 1.3) { this.empuja(n.f, nx, ny, contra); b.v = Math.min(b.v, Math.max(.9, b.v * .45)); } const pesa = n.f.t === 'vaca' || n.f.t === 'burro', k = n.fija ? 0 : pesa ? .5 : v < .05 && !mia ? 0 : 1; if (k && this.lleva(n.f, nx * h * k, ny * h * k, .18)) { if (n.f.t !== 'vaca') n.f.aparte = Math.max(n.f.aparte, .15); if (k === 1) continue; }
      if (v < .05 && !mia && !pesa) { if (!n.fija) this.lleva(n.f, nx * h, ny * h, .15); continue; } this.lleva(b, -nx * h * (k ? .5 : 1), -ny * h * (k ? .5 : 1), .2); if (contra > .3) b.v = Math.min(b.v, .3); }
    for (const c of cs) for (const p of BESTIA) for (const q of c.med.discos) { const [ax, ay, ar] = sobre(b, p), [bx, by, br] = sobre(c, q), dx = ax - bx, dy = ay - by, d = Math.hypot(dx, dy) || .01, h = ar + br - d; if (h <= 0) continue; const nx = dx / d, ny = dy / d; if (!this.lleva(b, nx * h, ny * h, .2) && c.v > 0) c.v = 0; if ((Math.cos(b.a) * nx + Math.sin(b.a) * ny) * b.v < 0) b.v *= Math.max(0, 1 - dt * 12); }
  }
  /** Dos caballerías no ocupan el mismo sitio. Cede la que nadie lleva. */
  private monturas(): void {
    const l = [...this.q.presentes()].filter((b) => Math.abs(b.x - this.ar.x) < 16 && Math.abs(b.y - this.ar.y) < 16), peso = (b: Bestia): number => b === this.q.mula && this.c.enganchada ? 0 : this.ar.montado === b ? .6 : this.q.lleva === b ? .8 : 1;
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (Math.abs(a.x - b.x) > 2.8 || Math.abs(a.y - b.y) > 2.8 || Math.abs(a.v) + Math.abs(b.v) < .05) continue; for (const p of BESTIA) for (const q of BESTIA) { const [ax, ay, ar] = sobre(a, p), [bx, by, br] = sobre(b, q), dx = ax - bx, dy = ay - by, d = Math.hypot(dx, dy) || .01, h = ar + br - d; if (h <= 0) continue; const nx = dx / d, ny = dy / d, wa = peso(a), wb = peso(b), k = wa / (wa + wb || 1); if (wa && !this.lleva(a, nx * h * k, ny * h * k, .2)) this.lleva(b, -nx * h * k, -ny * h * k, .2); if (wb) this.lleva(b, -nx * h * (1 - k), -ny * h * (1 - k), .2); for (const [o, s] of [[a, -1], [b, 1]] as const) if ((Math.cos(o.a) * nx + Math.sin(o.a) * ny) * s * o.v > .2) o.v *= .8; } }
  }
  /** El carro de otro: para ante mis animales o el ganado, y aparta a quien le queda debajo. */
  private carreta(c: Carreta, dt: number): void {
    const ca = Math.cos(c.a), sa = Math.sin(c.a), delante = (x: number, y: number): boolean => { const dx = x - c.x, dy = y - c.y, u = dx * ca + dy * sa, w = -dx * sa + dy * ca; return u > 2 && u < c.med.del + 2.6 && Math.abs(w) < c.med.medio + .2; };
    let hay = false; for (const b of this.q.presentes()) if (!(b === this.q.mula && this.c.enganchada) && [.8, -.5].some((u) => delante(...b.punto(u)))) hay = true; const t = this.topes.get(c) ?? 0;
    for (const n of this.junto(c.x + ca * 2, c.y + sa * 2, 2)) { const f = n.f; if (f === c.hombre) continue; if (f.t === 'vaca' && delante(f.x, f.y)) hay = true; for (const p of c.med.discos) for (const q of n.d) { const [ax, ay, ar] = sobre(c, p), [bx, by, br] = sobre(f, q), dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01, h = ar + br - d; if (h <= 0) continue; if (n.fija || !this.lleva(f, dx / d * h, dy / d * h, .18)) { if (c.v > 0) { c.v = 0; hay = true; } } else if (f.t !== 'vaca') f.aparte = Math.max(f.aparte, .2); } }
    if (hay && c.v > 0 && t < 6) c.v = Math.max(0, c.v - dt * 4.5); this.topes.set(c, hay ? t + dt : Math.max(0, t - dt * 2));
  }
  /** Lo que se mete un carro en otro o en una res grande que no se puede apartar. */
  private hondo(cs: Carreta[], duros: Cosa[]): number { const mio = this.c.enganchada ? CARRO : CAJA; let h = 0; const con = (o: Cosa, d: Disco[]): void => { if (Math.hypot(o.x - this.c.x, o.y - this.c.y) > 9) return; for (const p of mio) for (const q of d) { const [ax, ay, ar] = sobre(this.c, p), [bx, by, br] = sobre(o, q); h = Math.max(h, ar + br - Math.hypot(ax - bx, ay - by)); } }; for (const c of cs) con(c, c.med.discos); for (const o of duros) con(o, BESTIA); return h; }
  private miCarro(dt: number, cs: Carreta[]): void {
    const c = this.c, ca = Math.cos(c.a), sa = Math.sin(c.a); if (this.q.sin.carro) return; const mio = c.enganchada ? CARRO : CAJA, duros: Cosa[] = [];
    // A quien queda pegado a la caja se le aparta; si no puede, el carro se detiene
    for (const n of this.junto(c.x + ca, c.y + sa, 2)) for (const p of mio) for (const q of n.d) { const [ax, ay, ar] = sobre(c, p), [bx, by, br] = sobre(n.f, q), dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01, h = ar + br - d; if (h <= 0) continue; const contra = (ca * dx + sa * dy) / d * c.v; if (contra > .6) this.empuja(n.f, dx / d - sa * .6, dy / d + ca * .6, contra); if (n.fija || !this.lleva(n.f, dx / d * h, dy / d * h, .15)) duros.push(n.f); else if (n.f.t !== 'vaca') n.f.aparte = Math.max(n.f.aparte, .2); }
    for (const b of this.q.presentes()) { if (b === this.q.mula && c.enganchada || b === this.q.caballo && this.q.atado || Math.hypot(b.x - c.x, b.y - c.y) > 7) continue; for (const p of mio) for (const q of BESTIA) { const [ax, ay, ar] = sobre(c, p), [bx, by, br] = sobre(b, q), dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01, h = ar + br - d; if (h > 0 && !this.lleva(b, dx / d * h, dy / d * h, .2) && !duros.includes(b)) duros.push(b); } }
    if (this.libre > 0) { this.libre -= dt; this.pose.hondo = 0; return; }
    const h = this.hondo(cs, duros), mueve = Math.abs(c.v) > .02 || Math.abs(c.a - this.pose.a) > 1e-5;
    if (h > .02 && mueve && h > this.pose.hondo + 1e-4) { const x = c.x, y = c.y, a = c.a; c.x = this.pose.x; c.y = this.pose.y; c.a = this.pose.a; const antes = this.hondo(cs, duros); if (antes >= h) { c.x = x; c.y = y; c.a = a; } else { c.v = 0; c.w = 0; this.pose.hondo = antes; } } else this.pose.hondo = h;
    // Otro carro delante: se llega frenando, no de golpe
    for (const o of cs) { const dx = o.x - c.x, dy = o.y - c.y; if (dx * dx + dy * dy > 180) continue; for (const q of o.med.discos) { const [x, y, r] = sobre(o, q), u = (x - c.x) * ca + (y - c.y) * sa, w = -(x - c.x) * sa + (y - c.y) * ca, m = c.enganchada ? 3.73 : 1.05; if (Math.abs(w) > r + .45) continue; if (c.v > 0 && u > m) c.v = Math.min(c.v, Math.sqrt(2 * 2.2 * Math.max(0, u - m - r - .15))); else if (c.v < 0 && u < -1.4) c.v = Math.max(c.v, -Math.sqrt(2 * 2.2 * Math.max(0, -u - 1.45 - r - .1))); } }
    // Dos carros trabados en una calle estrecha acaban por pasar
    if (h > .02 && c.marcha !== 0 && Math.abs(c.v) < .15) { this.parado += dt; if (this.parado > 6) { this.libre = 4; this.parado = 0; } } else this.parado = Math.max(0, this.parado - dt);
  }
  private aPie(dt: number, cs: Carreta[]): void {
    const { ar, m } = this, R = .27, X0 = ar.x, Y0 = ar.y;
    for (let vuelta = 0; vuelta < 3; vuelta++) { let toca = false; const sale = (bx: number, by: number, r: number): [number, number, number] | null => { const dx = ar.x - bx, dy = ar.y - by, d = Math.hypot(dx, dy) || .01, h = R + r - d; return h > .002 ? [dx / d, dy / d, h] : null; };
      for (const n of this.junto(ar.x, ar.y)) for (const q of n.d) { const [bx, by, br] = sobre(n.f, q), s = sale(bx, by, br); if (!s) continue; toca = true; const [nx, ny, h] = s, f = n.f; let resta = h; const contra = -(ar.vx * nx + ar.vy * ny);
        if (!n.fija) { const t = (this.aprieto.get(f) ?? 0) + (vuelta ? 0 : dt * (contra > .4 ? 1.5 : .5)); this.aprieto.set(f, t); if (contra > 3 && vuelta === 0) this.empuja(f, -nx, -ny, contra); const harto = t > .7, l = Math.sin(dif(Math.atan2(-ny, -nx) - ar.a)) >= 0 ? 1 : -1, lx = -Math.sin(ar.a) * l, ly = Math.cos(ar.a) * l, ve = (f.t === 'perro' ? 3 : f.t === 'vaca' ? .5 : CEDE) * dt; if (harto && contra > .3 && vuelta === 0) { if (t > .9) this.queja(f, 'paso'); if (!this.lleva(f, lx * ve, ly * ve, .2)) this.lleva(f, -lx * ve, -ly * ve, .2); } const y = Math.min(h, ve / 2); if (this.lleva(f, -nx * y, -ny * y, .18)) resta -= y; if (f.t !== 'vaca' && f.t !== 'burro') { f.aparte = Math.max(f.aparte, .15); f.fase += y / 1.4; } }
        if (!this.lleva(ar, nx * resta, ny * resta, .2) && !n.fija) this.lleva(f, -nx * resta, -ny * resta, .12); }
      for (const b of this.q.presentes()) { if (Math.abs(b.x - ar.x) > 2.2 || Math.abs(b.y - ar.y) > 2.2) continue; for (const q of BESTIA) { const [bx, by, br] = sobre(b, q), s = sale(bx, by, br); if (!s) continue; toca = true; if (!this.lleva(ar, s[0] * s[2], s[1] * s[2], .2) && !(b === this.q.mula && this.c.enganchada)) this.lleva(b, -s[0] * s[2], -s[1] * s[2], .2); } }
      for (const c of cs) for (const q of c.med.discos) { const [bx, by, br] = sobre(c, q), s = sale(bx, by, br); if (!s) continue; toca = true; if (!this.lleva(ar, s[0] * s[2], s[1] * s[2], .2) && c.v > 0) c.v = 0; }
      if (!toca) break; }
    if (m.contacto(ar.x, ar.y, .12)) { const cerca = Math.hypot(this.pie[0] - X0, this.pie[1] - Y0) < 1.5; ar.x = cerca ? this.pie[0] : X0; ar.y = cerca ? this.pie[1] : Y0; } this.pie = [ar.x, ar.y];
    const dx = ar.x - X0, dy = ar.y - Y0, l = Math.hypot(dx, dy); if (l > .001) { const k = (ar.vx * dx + ar.vy * dy) / l; if (k < 0) { ar.vx -= dx / l * k; ar.vy -= dy / l * k; } }
  }
  /** Para las pruebas: lo que se meten unos en otros, de más a menos. */
  solapes(): { a: string; b: string; h: number }[] {
    const o: { a: string; b: string; h: number }[] = [], l = this.vida.figuras.filter((f) => f.vive && !f.fuera && f.gesto !== 'monta' && CUERPO[f.t] && Math.hypot(f.x - this.ar.x, f.y - this.ar.y) < 40); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const f = l[i], g = l[j]; if (Math.abs(f.x - g.x) > ALCANCE || Math.abs(f.y - g.y) > ALCANCE || f.nacion && f.nacion === g.nacion) continue; let h = 0; for (const p of CUERPO[f.t]!) for (const q of CUERPO[g.t]!) { const [ax, ay, ar] = sobre(f, p), [bx, by, br] = sobre(g, q); h = Math.max(h, ar + br - Math.hypot(ax - bx, ay - by)); } if (h > .1) o.push({ a: `${f.t}/${f.hito}/${f.gesto}`, b: `${g.t}/${g.hito}/${g.gesto}`, h }); } return o.sort((a, b) => b.h - a.h);
  }
  /** Para las pruebas: cuánto se mete el arriero, o su montura, en el más cercano. */
  dentro(): number { const y = this.ar.montado, mios: [number, number, number][] = y ? BESTIA.map((d) => sobre(y, d)) : [[this.ar.x, this.ar.y, .27]]; let h = 0; const con = (o: Cosa, d: Disco[]): void => { for (const q of d) { const [bx, by, br] = sobre(o, q); for (const [x, z, r] of mios) h = Math.max(h, r + br - Math.hypot(x - bx, z - by)); } }; for (const f of this.vida.figuras) if (f.vive && !f.fuera && CUERPO[f.t]) con(f, CUERPO[f.t]!); for (const c of this.t.carros) if (!c.fuera) con(c, c.med.discos); for (const b of this.q.presentes()) if (b !== y) con(b, BESTIA); return h; }
}
