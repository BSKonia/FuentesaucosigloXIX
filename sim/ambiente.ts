/** Idas y venidas que se repiten: reses al matadero, la carne a la carnicería, mozas que sirven las mesas y viajeros que llegan a la posada con su burro. Solo se mueven si hay alguien cerca para verlo. */
import { azar } from './campo.ts';
import { enSenda, senda, type Senda } from './caminos.ts';
import type { Mapa, P2 } from './mapa.ts';
import type { Local, Mesa } from './mesas.ts';
import type { Multitud } from './multitud.ts';
import { puertaCerca, type Puerta } from './puertas.ts';
import type { Figura, Tipo, Vida } from './vida.ts';
type Acto = Generator<void, void, void>;
/** Testimonio local: el matadero, en Matadero con Arrastrabueyes. Por dónde entran las reses y por dónde sale la carne, INV. */
export const MATADERO = { viene: [886, 572.3] as P2, corral: [909.7, 552] as P2, reses: [928.8, 533.7] as P2, carne: [928.2, 526.8] as P2 };
const VE = 130, dif = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export class Ambiente {
  readonly puertas = new Set<Puerta>(); /** Para las pruebas: cuántas veces ha pasado cada cosa. */ readonly hechos: Record<string, number> = {};
  private readonly m: Mapa; private readonly vida: Vida; private readonly mu: Multitud; private readonly actos: { en: P2; g: Acto; /** Quién sale en la escena. */ fs: Figura[] }[] = []; private reparto: Figura[] = []; private dt = 0; private hora = 12; private x = 0; private y = 0; private readonly fijos: Figura[] = [];
  constructor(m: Mapa, vida: Vida, mu: Multitud, L: Local[], guerra: boolean, matadero = true) {
    this.m = m; this.vida = vida; this.mu = mu; const pon = (en: P2, g: Acto): void => { this.actos.push({ en, g, fs: [] }); };
    if (matadero && !guerra) { pon(MATADERO.corral, this.res()); pon(MATADERO.carne, this.carne()); }
    const casas = [...L, ...mu.ramos.map((p, i) => ({ id: `taberna-${i}`, puerta: [p.x, p.y] as P2 }))];
    for (const [i, l] of casas.entries()) { const M = mu.mesas.filter((q) => q.de === l.id && !q.tropa && q.sirve), p = puertaCerca(m, l.puerta); if (M.length) pon([p.x, p.y], this.moza(p, M, i)); }
    for (const [i, l] of L.entries()) { const p = puertaCerca(m, l.puerta), q = this.atadero(p); if (q && !guerra) pon([p.x, p.y], this.viajero(p, q, i)); }
    for (const q of mu.mesas) if (q.tropa) q.asientos.forEach((s, k) => { if (azar(q.id * 7 + k, 611) > .8) return; const f = vida.vecino('hombre', 'gente'); Object.assign(f, { x: s.x, y: s.y, x0: s.x, y0: s.y, z: s.z, a: s.a, gesto: q.id % 2 && k < 4 ? 'naipes' : k % 2 ? 'comer' : 'beber', descansa: true, mesa: q.id, cuerpo: 'infante', descubierto: true, nacion: 'francia', ropa: 0x3d4a66 }); this.fijos.push(f); });
  }
  /** Sitio junto a la fachada donde atar un animal, lejos de las mesas. */
  private atadero(p: Puerta): { x: number; y: number; a: number } | null { for (let k = 0; k < 40; k++) { const w = (k % 2 ? 1 : -1) * (p.an / 2 + 1.4 + (k >> 1) * .35), x = p.x - p.ny * w + p.nx * .75, y = p.y + p.nx * w + p.ny * .75, a = Math.atan2(p.nx, -p.ny), libre = [-.7, 0, .7].every((e) => !this.m.contacto(x + Math.cos(a) * e, y + Math.sin(a) * e, .34)); if (libre && this.m.contacto(x, y, 1.1) && !this.mu.mesas.some((q) => Math.hypot(q.x - x, q.y - y) < 2.6) && !this.m.corta(p.x + p.nx, p.y + p.ny, x, y)) return { x, y, a }; } return null; }
  private d(p: P2): number { return Math.hypot(p[0] - this.x, p[1] - this.y); }
  private cuenta(k: string): void { this.hechos[k] = (this.hechos[k] ?? 0) + 1; }
  private crea(t: Tipo, en: P2, mas: Partial<Figura> = {}): Figura { const f = this.vida.vecino(t, 'gente'); f.x = en[0]; f.y = en[1]; f.z = this.m.altura(...en); f.guiado = true; Object.assign(f, mas); this.reparto.push(f); return f; }
  private quita(...l: Figura[]): void { for (const f of l) { const i = this.vida.figuras.indexOf(f); if (i >= 0) this.vida.figuras.splice(i, 1); f.vive = false; const k = this.reparto.indexOf(f); if (k >= 0) this.reparto.splice(k, 1); } }
  private suena(t: 'porton' | 'sordo', p: Puerta): void { this.vida.ruidos.push({ t, x: p.x - p.nx, y: p.y - p.ny, z: p.z }); }
  private *espera(s: number): Acto { for (let t = 0; t < s; t += this.dt) yield; }
  private *hasta(si: () => boolean): Acto { while (!si()) yield; }
  /** Alguien le corta el paso. */
  private estorba(f: Figura, x: number, y: number): boolean { return Math.hypot(this.x - x, this.y - y) < 1.5 || this.vida.carros.some((c) => !c.fuera && Math.hypot(c.x - x, c.y - y) < 2.4) || f.habla === true; }
  /** Va por una senda; si lleva un animal, lo sigue a dos metros por el mismo camino. */
  private *anda(f: Figura, p: P2[], v: number, trae?: Figura, puerta?: Puerta, terco = false, /** Metros de senda que ya son de puertas adentro: ahí dejan de verse. */ dentro = 0): Acto {
    const q: Senda = senda(p), pasos: [Figura, number][] = trae ? [[f, 0], [trae, trae.t === 'burro' ? 1.75 : trae.buey ? 2.75 : 2.05]] : [[f, 0]], off = new Map(pasos.map(([g]) => [g, [0, 0, g.x, g.y]])); let s = 0, tt = 0, plantado = false; f.gesto = 'andar'; const s0 = new Map(pasos.map(([g]) => [g, [g.x, g.y] as P2]));
    while (s < q.largo) {
      const ade = enSenda(q, Math.min(q.largo, s + 1.1)), para = this.estorba(f, ade.x, ade.y), k: number = terco && trae ? this.planta(para ? tt : tt += this.dt, f, trae, plantado) : 0, w = para ? 0 : terco ? v * (k > .5 ? .22 * Math.max(0, Math.sin(tt * 2.6)) ** 3 : 1 - k) : v; plantado = k > .5; s += w * this.dt; if (puerta && (q.largo - dentro - s < 3.2 || s < 2.6)) this.puertas.add(puerta);
      for (const [g, atras] of pasos) { const o = off.get(g)!, u = s - atras, e = enSenda(q, Math.max(0, u)), [ax, ay] = s0.get(g)!; let x = e.x, y = e.y, a = e.a; if (u < 0 && atras) { const k = Math.max(0, Math.min(1, s / atras)); x = ax + (q.p[0][0] - ax) * k; y = ay + (q.p[0][1] - ay) * k; a = Math.hypot(q.p[0][0] - ax, q.p[0][1] - ay) > .3 ? Math.atan2(q.p[0][1] - ay, q.p[0][0] - ax) : g.a; }
        if (Math.hypot(g.x - o[2], g.y - o[3]) < 1.2) { o[0] += g.x - o[2]; o[1] += g.y - o[3]; } if (!g.toca && g.aparte <= 0) { const k = Math.max(0, 1 - this.dt * 1.6); o[0] *= k; o[1] *= k; } g.x = o[2] = x + o[0]; g.y = o[3] = y + o[1]; g.v = w; g.fase += w * this.dt / (g.t === 'vaca' ? 1.3 : 1.4); const mira = g === f && trae && k > .2 ? Math.atan2(trae.y - f.y, trae.x - f.x) : a; g.a += dif(mira - g.a) * Math.min(1, this.dt * (g === f ? 6 : 2.4)); if (dentro && u > q.largo - dentro + 1.3) g.fuera = true; g.z = this.m.altura(g.x, g.y); }
      yield; }
    for (const [g] of pasos) { g.v = 0; g.forceja = 0; } f.gesto = 'quieto';
  }
  /** El buey no quiere: cada pocos pasos se planta unos segundos y el hombre se vuelve, clava los talones y tira. Devuelve cuánto se resiste. */
  private planta(t: number, f: Figura, b: Figura, antes: boolean): number {
    const u = (t + 2.2) % 8.4, k = Math.max(0, Math.min(1, (u - 4) / .5, (8.4 - u) / .5)); f.forceja = b.forceja = k; if (k > .5 && !antes) { this.vida.ruidos.push({ t: 'mugido', x: b.x, y: b.y, z: b.z }, { t: 'hombre', x: f.x, y: f.y, z: f.z }); this.cuenta('tirón'); } return k;
  }
  private trabaja(): boolean { return this.hora > 6.5 && this.hora < 18.6; }
  /** Baja un buey a tirones del ronzal, espera en el corral y entra. La puerta se cierra: lo demás solo se oye. */
  private *res(): Acto {
    const { viene, corral, reses } = MATADERO, p = puertaCerca(this.m, reses), R = this.mu.red, ante: P2 = [p.x + p.nx * 1.1, p.y + p.ny * 1.1], a = R.ruta(viene, corral), b = R.ruta(corral, ante); if (!a || !b) return; b.push([p.x - p.nx * 5.6, p.y - p.ny * 5.6]);
    for (;;) { yield* this.hasta(() => this.trabaja() && this.d(viene) > 14); const h = this.crea('hombre', viene, { cuerpo: 'jornalero' }), v = this.crea('vaca', [viene[0] - 1.9, viene[1] + 1.9], { suelto: true, a: -.8, buey: true }); h.tira = v;
      yield* this.anda(h, a, .85, v, undefined, true); yield* this.espera(16); yield* this.anda(h, b, .8, v, p, false, 5.6); h.fuera = v.fuera = true; yield* this.espera(.6); this.quita(h, v); this.suena('porton', p); this.cuenta('res'); yield* this.espera(9); this.suena('sordo', p); yield* this.espera(55); }
  }
  /** La carne sale en carretilla hacia la carnicería, y el hombre vuelve de vacío. */
  private *carne(): Acto {
    const p = puertaCerca(this.m, MATADERO.carne), c = this.mu.gente.filter((q) => q.oficio === 'carnicero').map((q) => q.hogar.puerta).sort((q, r) => Math.hypot(q.x - p.x, q.y - p.y) - Math.hypot(r.x - p.x, r.y - p.y))[0]; if (!c) return;
    const r = this.mu.red.ruta([p.x + p.nx * 1.2, p.y + p.ny * 1.2], [c.x + c.nx * 1.2, c.y + c.ny * 1.2]); if (!r) return; r.unshift([p.x - p.nx * .6, p.y - p.ny * .6]); r.push([c.x - c.nx * .6, c.y - c.ny * .6]); const v = [...r].reverse();
    for (;;) { yield* this.espera(24); yield* this.hasta(() => this.trabaja() && this.d(r[0]) > 2.5); const h = this.crea('hombre', r[0], { cuerpo: 'jornalero', lleva: 'carretilla', cantaro: false, mercancia: 1 }); yield* this.anda(h, r, 1.05, undefined, p); h.fuera = true; this.cuenta('carne'); yield* this.espera(25); yield* this.hasta(() => this.d(v[0]) > 2.5); h.fuera = false; h.mercancia = 0; yield* this.anda(h, v, 1.1, undefined, p); this.quita(h); }
  }
  /** Sale con la jarra, sirve en cada mesa y vuelve a entrar. */
  private *moza(p: Puerta, M: Mesa[], n: number): Acto {
    const den: P2 = [p.x - p.nx * .7, p.y - p.ny * .7], fue: P2 = [p.x + p.nx * 1.1, p.y + p.ny * 1.1], R = this.mu.red, via: P2[][] = []; let de = fue; for (const q of M) { const r = R.ruta(de, q.sirve!); if (!r) continue; via.push(r); de = q.sirve!; } const vuelta = R.ruta(de, fue); if (!via.length || !vuelta) return; via[0].unshift(den); vuelta.push(den);
    for (;;) { yield* this.espera(4 + azar(n, 621) * 9); yield* this.hasta(() => this.hora > 8.7 && this.hora < 20.6 && this.d(den) > 1.8); const f = this.crea('mujer', den, { cuerpo: 'moza', lleva: 'jarra' });
      for (const [i, r] of via.entries()) { yield* this.anda(f, r, 1.05, undefined, i ? undefined : p); const q = M.find((k) => k.sirve![0] === r[r.length - 1][0] && k.sirve![1] === r[r.length - 1][1])!; f.gesto = 'servir'; for (let t = 0; t < 7; t += this.dt) { f.a += dif(Math.atan2(q.y - f.y, q.x - f.x) - f.a) * Math.min(1, this.dt * 5); f.z = this.m.altura(f.x, f.y); yield; } }
      yield* this.anda(f, vuelta, 1.05, undefined, p); this.quita(f); this.cuenta('moza'); }
  }
  /** Llega con el burro del ronzal, lo ata, entra a tomar algo y sigue viaje. */
  private *viajero(p: Puerta, en: { x: number; y: number; a: number }, n: number): Acto {
    const R = this.mu.red, ata: P2 = [en.x + Math.cos(en.a) * 1.25, en.y + Math.sin(en.a) * 1.25], atar: P2 = this.m.contacto(ata[0], ata[1], .3) ? [en.x + p.nx * .9, en.y + p.ny * .9] : ata, fue: P2 = [p.x + p.nx * 1.1, p.y + p.ny * 1.1], den: P2 = [p.x - p.nx * .7, p.y - p.ny * .7], entra = R.ruta(atar, fue); if (!entra) return; entra.push(den); const sale = [...entra].reverse();
    for (let k = 0; ; k++) {
      let lejos: P2[] | null = null; for (let j = 0; j < 40 && !lejos; j++) { const q = R.n[Math.floor(azar(n * 97 + k * 13 + j, 631) * R.n.length)], D = Math.hypot(q[0] - p.x, q[1] - p.y); if (D > 65 && D < 120) { lejos = R.ruta(q, atar); if (lejos && senda(lejos).largo > 210) lejos = null; } yield; } if (!lejos) return;
      yield* this.espera(8); yield* this.hasta(() => this.hora > 8.5 && this.hora < 19.5 && this.d(lejos[0]) > 25); const h = this.crea('hombre', lejos[0]), b = this.crea('burro', [lejos[0][0] - .3, lejos[0][1] - .3]); h.tira = b;
      yield* this.anda(h, lejos, 1, b); h.tira = undefined; for (let t = 0; t < 2.4; t += this.dt) { const u = Math.min(1, this.dt * 1.8); b.x += (en.x - b.x) * u; b.y += (en.y - b.y) * u; b.a += dif(en.a - b.a) * u; b.v = .4; b.fase += .4 * this.dt / 1.4; b.z = this.m.altura(b.x, b.y); yield; } b.v = 0;
      yield* this.anda(h, entra, 1, undefined, p); h.fuera = true; this.cuenta('viajero'); yield* this.espera(70 + azar(k + n, 641) * 60); yield* this.hasta(() => this.d(den) > 1.8); h.fuera = false; yield* this.anda(h, sale, 1, undefined, p); h.tira = b; yield* this.anda(h, [...lejos].reverse(), 1, b); this.quita(h, b); }
  }
  /** De vez en cuando alguien toca en la mesa más cercana. En 1812 no hay ganas. */
  private toca = 0; private musica(dt: number): void { const T = (this.toca += dt); if (this.mu.mesas.some((q) => q.tropa) || T % 95 > 27 || Math.floor(T / 1.32) === Math.floor((T - dt) / 1.32) || this.hora < 9.5 || this.hora > 20.5) return; const q = this.mu.mesas.filter((k) => k.doble && k.id % 2 === 0).sort((a, b) => this.d([a.x, a.y]) - this.d([b.x, b.y]))[0]; if (q && this.d([q.x, q.y]) < 45) this.vida.ruidos.push({ t: 'guitarra', x: q.x, y: q.y, z: q.z }); }
  /** Hace correr el tiempo sin nadie delante, para que al llegar ya esté todo en marcha. */
  adelanta(s: number, hora: number): void { for (const a of this.actos) for (let t = 0; t < s; t += .25) { this.dt = .25; this.hora = hora; this.x = this.y = -1e4; this.reparto = a.fs; a.g.next(); } this.vida.ruidos.length = 0; this.puertas.clear(); }
  paso(dt: number, hora: number, x: number, y: number): void {
    this.puertas.clear(); this.dt = dt; this.hora = hora; this.x = x; this.y = y; this.musica(dt); for (const f of this.fijos) f.fuera = hora < 8.5 || hora > 20.9; for (const a of this.actos) if (this.d(a.en) < VE || a.fs.some((f) => this.d([f.x, f.y]) < VE)) { this.reparto = a.fs; a.g.next(); }
  }
}
