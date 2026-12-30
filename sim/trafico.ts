import { fachadas } from './puertas.ts';
/** Carros de otros: van y vienen por las calles anchas, ceden el paso y nunca atropellan. */
import type { Arriero } from './arriero.ts';
import { dif, type Anda } from './bestia.ts';
import type { Momento } from './campo.ts';
import type { Carro } from './carro.ts';
import type { Mapa, P2 } from './mapa.ts';
import type { Figura, Vida } from './vida.ts';
export interface DTrafico { nota: string; rutas: Record<string, [string, 1 | -1][]>; carros: { id: string; ruta: string; sentido: 1 | -1; s: number; tiro?: Tiro; lleva: string; capa: number; v: number; momentos: Momento[] }[]; parados: { id: string; calle: string; s: number; mula: boolean; tiro?: Tiro; lleva: string; capa: number; momentos: Momento[] }[] }
/** Qué lo lleva: una mula, un caballo de tiro (galera o carro de bagaje) o una yunta de bueyes. */
export type Tiro = 'mula' | 'galera' | 'bagaje' | 'bueyes';
type Disco = readonly [u: number, w: number, r: number];
const dos = (u: number, w: number, r: number): Disco[] => [[u, w, r], [u, -w, r]], GRANDE: Disco[] = [...dos(-1.35, .3, .7), ...dos(-.2, .3, .7), ...dos(.95, .3, .7), [2.2, 0, .5], [3, 0, .5], [3.8, 0, .45], [4.4, 0, .35]];
/** Hasta dónde llega por delante y por detrás, media anchura, dónde va quien lo guía, y el cuerpo en discos: metros hacia delante, hacia la izquierda y radio. */
export const MEDIDAS: Record<Tiro, { del: number; tras: number; medio: number; guia: [number, number]; discos: Disco[] }> = {
  mula: { del: 3.8, tras: -1.35, medio: .95, guia: [3.1, 1.02], discos: [...dos(-.75, .3, .7), ...dos(.35, .3, .7), [1.75, 0, .5], [2.6, 0, .45], [3.35, 0, .38]] },
  galera: { del: 4.6, tras: -2, medio: 1.0, guia: [3.7, 1.0], discos: GRANDE }, bagaje: { del: 4.6, tras: -2, medio: 1.0, guia: [3.7, 1.0], discos: GRANDE },
  bueyes: { del: 4.0, tras: -1.6, medio: 1.05, guia: [4.75, .45], discos: [...dos(-.9, .3, .7), ...dos(.5, .3, .7), ...dos(1.75, .52, .42), ...dos(2.6, .52, .42), ...dos(3.4, .52, .38)] },
};
export interface Via { p: P2[]; s: number[]; L: number; /** Metros libres a la derecha y a la izquierda. */ d: number[]; i: number[] }
/** Une calles seguidas en una sola vía, suavizada, con el hueco que queda a cada lado. `sale`: sigue un trecho fuera de la villa. */
export function hacerVia(m: Mapa, r: [string, 1 | -1][], sale = false, estorbos: readonly { x: number; y: number }[] = []): Via {
    const p: P2[] = []; for (const [id, k] of r) { const i = m.villa.calles.findIndex((c) => c.id === id), L = m.largos[i], n = Math.ceil(L / 2.5); for (let j = 0; j <= n; j++) { const q = m.puntoEn(i, L * (k > 0 ? j : n - j) / n); if (!p.length || Math.hypot(q[0] - p[p.length - 1][0], q[1] - p[p.length - 1][1]) > 1) p.push(q); } }
    if (sale) { const a = p[p.length - 9], b = p[p.length - 1], h0 = Math.atan2(b[1] - a[1], b[0] - a[0]); let h = h0; for (let l = 0; l < 260; l += 2.5) { const u = p[p.length - 1]; let ok = false; for (const e of [0, .12, -.12, .3, -.3, .6, -.6]) { const x = u[0] + Math.cos(h + e) * 2.5, y = u[1] + Math.sin(h + e) * 2.5; if (m.contacto(x, y, 1.6)) continue; h += e; h += dif(h0 - h) * .1; p.push([x, y]); ok = true; break; } if (!ok) break; } }
    for (let v = 0; v < 6; v++) for (let i = 1; i < p.length - 1; i++) { const x = (p[i - 1][0] + p[i][0] * 2 + p[i + 1][0]) / 4, y = (p[i - 1][1] + p[i][1] * 2 + p[i + 1][1]) / 4; if (!m.contacto(x, y, 1.1)) p[i] = [x, y]; }
    const s = [0], d: number[] = [], i_: number[] = []; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], h = Math.atan2(b[1] - a[1], b[0] - a[0]), mide = (k: number): number => { let l = 0; while (l < 4 && ![-1.2, -.6, 0, .6, 1.2].some((e) => { const x = q[0] + Math.sin(h) * k * l + Math.cos(h) * e, y = q[1] - Math.cos(h) * k * l + Math.sin(h) * e; return m.contacto(x, y, .1) || estorbos.some((o) => Math.hypot(o.x - x, o.y - y) < .3); })) l += .1; return l; }; d.push(mide(1)); i_.push(mide(-1)); }); return { p, s, L: s[s.length - 1], d, i: i_ };
}
/** Punto de una vía a `s` metros, hacia dónde va y hueco a cada lado. */
export function enVia(V: Via, s: number): { x: number; y: number; a: number; d: number; i: number } { const q = Math.max(0, Math.min(V.L - .01, s)); let a = 0, b = V.s.length - 1; while (b - a > 1) { const k = (a + b) >> 1; if (V.s[k] <= q) a = k; else b = k; } const t = (q - V.s[a]) / (V.s[b] - V.s[a] || 1), [ax, ay] = V.p[a], [bx, by] = V.p[b]; return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, a: Math.atan2(by - ay, bx - ax), d: V.d[a] + (V.d[b] - V.d[a]) * t, i: V.i[a] + (V.i[b] - V.i[a]) * t }; }
/** Lo que se dibuja: los mismos datos que el carro del arriero. */
export class Carreta implements Anda {
  x = 0; y = 0; z = 0; a = 0; v = 0; w = 0; marcha = 0; fase = 0; esfuerzo = .15; mulaGiro = 0; balanceo = 0; cabeceo = 0; ruedaI = 0; ruedaD = 0; enganchada = true;
  /** Metros recorridos y a cuánto va del centro, hacia su derecha. */ s = 0; lado = 1.2; espera = 0; fuera = false; hombre: Figura | null = null; sentido: 1 | -1 = 1;
  readonly id: string; readonly lleva: string; readonly capa: number; readonly via: Via | null; readonly paso0: number; readonly tiro: Tiro; private readonly m: Mapa;
  constructor(m: Mapa, id: string, lleva: string, capa: number, via: Via | null, v: number, tiro: Tiro = 'mula') { this.tiro = tiro; this.m = m; this.id = id; this.lleva = lleva; this.capa = capa; this.via = via; this.paso0 = v; }
  get med(): (typeof MEDIDAS)[Tiro] { return MEDIDAS[this.tiro]; }
  punto(u: number, w: number): [number, number] { const c = Math.cos(this.a), s = Math.sin(this.a); return [this.x + c * u - s * w, this.y + s * u + c * w]; }
  asentar(dt: number): void { const h = (u: number, w: number): number => this.m.altura(...this.punto(u, w)), i = h(0, .72), d = h(0, -.72), f = h(2.6, 0), k = Math.min(1, dt * 8), z = (i + d) / 2; this.z += (z - this.z) * (Math.abs(z - this.z) > 1 ? 1 : k); this.balanceo += (Math.atan2(d - i, 1.44) * -1 - this.balanceo) * k; this.cabeceo += (Math.atan2(f - z, 2.6) - this.cabeceo) * k; }
}
export class Trafico {
  readonly carros: Carreta[] = []; readonly parados: Carreta[] = []; readonly dichos: string[] = []; private readonly m: Mapa; private readonly vida: Vida; private dichoT = 0;
  /** Con tropa en la villa nadie saca el carro. */ parado = false;
  constructor(m: Mapa, vida: Vida, d: DTrafico, momento: Momento, /** Asientos de la calle. */ estorbos: readonly { x: number; y: number }[] = []) {
    this.m = m; this.vida = vida; const vias = new Map(Object.entries(d.rutas).map(([k, r]) => [k, hacerVia(m, r, k === 'salamanca-toro', estorbos)]));
    for (const k of d.carros) if (k.momentos.includes(momento)) { const c = new Carreta(m, k.id, k.lleva, k.capa, vias.get(k.ruta)!, k.v, k.tiro); c.s = Math.min(k.s, c.via!.L - 5); c.sentido = k.sentido; const f = vida.vecino('hombre', 'carretero'); f.cuerpo = k.capa % 2 ? 'hombre' : 'jornalero'; f.n = 7000 + this.carros.length * 13; if (k.tiro === 'bagaje') { f.cuerpo = 'infante'; f.nacion = 'francia'; f.ropa = 0x3d4a66; } c.hombre = f; this.carros.push(c); this.pon(c, 1); }
    for (const k of d.parados) if (k.momentos.includes(momento)) { const c = new Carreta(m, k.id, k.lleva, k.capa, null, 0, k.tiro); c.enganchada = k.mula; if (this.arrima(c, k.calle, k.s)) { this.parados.push(c); { const { del, tras, medio: w } = c.med, D = k.mula ? del : 1.3; m.cerrar([c.punto(tras, -w), c.punto(D, -w), c.punto(D, w), c.punto(tras, w)]); } } }
    vida.carros = this.carros;
  }
  private arrima(c: Carreta, calle: string, s0: number): boolean {
    const m = this.m, i = m.villa.calles.findIndex((k) => k.id === calle); for (let ds = 0; ds < 70; ds += 1) for (const e of [1, -1]) { const s = s0 + ds * e; if (s < 4 || s > m.largos[i] - 5) continue; const [x, y] = m.puntoEn(i, s), [u, v] = m.puntoEn(i, s + 1), a = Math.atan2(v - y, u - x); for (const l of [1, -1]) { let d = 0; while (d < 7 && !m.contacto(x - Math.sin(a) * d * l, y + Math.cos(a) * d * l, 1.05)) d += .1; if (d < 3 || d >= 7) continue; c.x = x - Math.sin(a) * (d - .1) * l; c.y = y + Math.cos(a) * (d - .1) * l; c.a = a; if ([c.med.tras + .35, 0, 1, 2, 3, c.med.del - .1].some((q) => m.contacto(...c.punto(q, 0), .85))) continue; if (fachadas(m).p.some((p) => [c.med.tras + .35, 0, 1, 2, 3, c.med.del - .1].some((q) => { const [X, Y] = c.punto(q, 0); return Math.hypot(p.x + p.nx * 1.1 - X, p.y + p.ny * 1.1 - Y) < 1.75; }))) continue; c.asentar(1e3); return true; } } return false;
  }
  /** Punto de la vía a `s` metros en su sentido, y hueco a su derecha. */
  private en(c: Carreta, s: number): { x: number; y: number; a: number; d: number } { const V = c.via!, q = enVia(V, c.sentido > 0 ? s : V.L - s); return c.sentido > 0 ? q : { ...q, a: q.a + Math.PI, d: q.i }; }
  /** A cuánto del eje puede ir como mucho hacia su derecha, mirando todo su largo: un pozo o una mesa lo echan al centro, y más allá si hace falta. */
  private margen(c: Carreta): number { const V = c.via!; let d = 9, i = 9; for (let k = c.med.tras - 1; k < c.med.del + 2; k += 1.2) { const s = c.s + k, q = enVia(V, c.sentido > 0 ? s : V.L - s); d = Math.min(d, c.sentido > 0 ? q.d : q.i); i = Math.min(i, c.sentido > 0 ? q.i : q.d); } return Math.max(d - c.med.medio - .1, (d - i) / 2); }
  private pon(c: Carreta, dt: number): void { const A = this.en(c, c.s - .9), B = this.en(c, c.s + 1.6), a = Math.atan2(B.y - A.y, B.x - A.x), q = this.en(c, c.s); c.w = dt < .5 ? dif(a - c.a) / Math.max(dt, 1e-3) : 0; c.mulaGiro += (Math.max(-.3, Math.min(.3, c.w * .8)) - c.mulaGiro) * Math.min(1, dt * 3); c.a = a; c.x = q.x + Math.sin(a) * c.lado; c.y = q.y - Math.cos(a) * c.lado; c.asentar(dt); }
  paso(dt: number, yo: Carro, ar: Arriero, hora: number, tenso = false): void {
    this.dichoT -= dt; const ox = ar.enCarro ? yo.x : ar.x, oy = ar.enCarro ? yo.y : ar.y, claro = hora > 5.4 && hora < 20.4;
    for (const c of this.carros) {
      const dia = claro && (c.tiro === 'bagaje' || !this.parado && !tenso); /* el carro francés es de la tropa */ const dJ = Math.hypot(c.x - ox, c.y - oy), f = c.hombre!; if (c.fuera) { if (dia && (c.espera -= dt) <= 0 && Math.hypot(this.en(c, 6).x - ox, this.en(c, 6).y - oy) > 150) { c.fuera = f.fuera = false; c.s = 6; this.pon(c, 1); } continue; }
      if (!dia && dJ > 130) { c.fuera = f.fuera = true; c.espera = 20; c.s = 0; continue; }
      if (c.s > c.via!.L - 8) { c.v = 0; c.marcha = 0; if (dJ > 130) { c.fuera = f.fuera = true; c.sentido = -c.sentido as 1 | -1; c.espera = 25; } this.acompaña(c, dt); continue; }
      // Mi carro, el arriero y los demás carros: delante, para; muy cerca, se arrima; si no cabe, recula
      const ca = Math.cos(c.a), sa = Math.sin(c.a), local = (x: number, y: number): [number, number] => { const dx = x - c.x, dy = y - c.y; return [dx * ca + dy * sa, -dx * sa + dy * ca]; }, [u, w] = local(yo.x, yo.y), op = Math.cos(yo.a - c.a) < 0, E = c.med.del - 3.8, hueco = this.margen(c); let v = c.paso0, lado = Math.min(1.35, hueco);
      const cerca = u > -4 && u < 14 + E && Math.abs(w) < 4; if (cerca) { lado = hueco; const roza = Math.abs(w) < 1.95; if (u > 0 && op) v = roza ? (u < 7.5 + E ? -1.5 : 0) : .5; else if (u > 0) v = Math.min(v, u < 8.5 + E && Math.abs(w) < 2 ? 0 : v); if (roza && u > 0 && u < 9 && this.dichoT <= 0) { this.dichos.push(c.tiro === 'bueyes' ? ['¡Ooo, Moreno! Quietos.', '¡Aida! Deje sitio a la yunta.', 'Despacio, que éstos no corren.'][c.capa % 3] : ['¡Paso, que voy cargado!', 'Pase, pase, que aquí me arrimo.', '¡Quieta, mula! Deja pasar.'][c.capa % 3]); this.dichoT = 25; } }
      if (!ar.enCarro) { const [p, r] = local(ar.x, ar.y); if (p > 1 && p < 7.5 + E && Math.abs(r) < 1.25) { v = Math.min(v, 0); if (this.dichoT <= 0 && c.v > .3) { this.dichos.push('¡Eh, aparta!'); this.dichoT = 9; } } }
      for (const o of this.carros) if (o !== c && !o.fuera) { const [p, r] = local(o.x, o.y); if (p > 0 && p < c.med.del + 3.6 - o.med.tras && Math.abs(r) < 1.9) { if (o.sentido === c.sentido || c.id < o.id) v = Math.min(v, 0); lado = hueco; } }
      c.lado += Math.max(-dt * .7, Math.min(dt * .7, lado - c.lado)); c.v += Math.max(-dt * 2.2, Math.min(dt * .8, v - c.v)); if (Math.abs(c.v) < .02 && !v) c.v = 0; c.s = Math.max(2, c.s + c.v * dt); c.marcha = c.v > .05 ? 1 : c.v < -.05 ? -1 : 0; c.fase = (c.fase + Math.abs(c.v) * dt / 1.66 + 1) % 1; c.ruedaI += c.v * dt / .65; c.ruedaD = c.ruedaI; this.pon(c, dt); this.acompaña(c, dt);
    }
  }
  /** Quien lo lleva anda junto a la cabeza del animal, por el lado de la calle; el boyero, delante de la yunta. */
  private acompaña(c: Carreta, dt: number): void { const f = c.hombre!, [x, y] = c.punto(...c.med.guia), k = Math.min(1, dt * 4), lejos = Math.hypot(x - f.x, y - f.y) > 4; f.x += (x - f.x) * (lejos ? 1 : k); f.y += (y - f.y) * (lejos ? 1 : k); f.a = c.a; f.z = this.m.pie(f.x, f.y); f.v = Math.abs(c.v); f.gesto = c.v ? 'andar' : 'quieto'; f.fase += Math.abs(c.v) * dt / 1.4; void this.vida; }
}
