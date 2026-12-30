/** Ganado que se puede mover: rebaños de fuera y de los corrales. Se juntan, huyen despacio de quien los arrea y entran por los portillos abiertos. */
import type { Arriero } from './arriero.ts';
import { dif } from './bestia.ts';
import { azar, type Momento } from './campo.ts';
import type { Carro } from './carro.ts';
import type { Mapa, P2 } from './mapa.ts';
import type { DCorral, Figura, Tipo, Vida } from './vida.ts';
export interface DHato { id: string; nombre: string; t: 'vaca' | 'oveja' | 'cabra' | 'cerdo'; n: number; x: number; y: number; r: number; momentos: Momento[]; clase: string; nota?: string }
export interface Portillo { c: DCorral; en: P2; /** Hacia fuera. */ nx: number; ny: number; abierto: boolean; /** De 0 a 1. */ hoja: number; muros: number[] }
export type Hueco = { c: DCorral; en: P2; nx: number; ny: number };
interface Hato { id: string; nombre: string; t: Tipo; l: Figura[]; x: number; y: number; r: number; arreo: number; dx: number; dy: number; quieto: number; corral: DCorral | null }
/** Metros por segundo al ir de un sitio a otro y con prisa; metros a los que nota a quien se acerca; largo del cuerpo. */
const ANDAR: Record<string, { paso: number; prisa: number; huye: number; largo: number; ciclo: number }> = { vaca: { paso: .8, prisa: 1.9, huye: 5.2, largo: 1.15, ciclo: 1.3 }, oveja: { paso: .8, prisa: 2.7, huye: 6.5, largo: .45, ciclo: .7 }, cabra: { paso: .9, prisa: 2.9, huye: 5.5, largo: .45, ciclo: .7 }, cerdo: { paso: .7, prisa: 2.2, huye: 4.2, largo: .5, ciclo: .6 } };
const NOMBRE: Record<string, [string, string]> = { vaca: ['una vaca', 'las vacas'], oveja: ['una oveja', 'las ovejas'], cabra: ['una cabra', 'las cabras'], cerdo: ['un cerdo', 'los cerdos'] };
export const ANCHO_PORTILLO = 2.3;
export class Pastoreo {
  readonly hatos: Hato[] = []; readonly portillos: Portillo[] = []; /** La vaca que llevo del ronzal. */ lleva: Figura | null = null; private readonly m: Mapa; private readonly vida: Vida; private readonly ar: Arriero; private readonly c: Carro; private t = 0; private n = 0;
  constructor(m: Mapa, vida: Vida, ar: Arriero, c: Carro, D: DHato[], huecos: Hueco[], momento: Momento) {
    this.m = m; this.vida = vida; this.ar = ar; this.c = c;
    for (const d of D) { if (!d.momentos.includes(momento)) continue; const l: Figura[] = []; for (let i = 0; i < d.n; i++) { const f = vida.vecino(d.t, d.id); for (let k = 0; k < 40; k++) { const a = azar(f.n, 80 + k) * 6.28, r = Math.sqrt(azar(f.n, 130 + k)) * d.r; f.x = d.x + Math.cos(a) * r; f.y = d.y + Math.sin(a) * r; if (!m.contacto(f.x, f.y, 1) && l.every((g) => Math.hypot(g.x - f.x, g.y - f.y) > ANDAR[d.t].largo * 2)) break; } this.prepara(f); l.push(f); } this.hatos.push({ id: d.id, nombre: d.nombre, t: d.t, l, x: d.x, y: d.y, r: d.r, arreo: 0, dx: 0, dy: 0, quieto: 0, corral: null }); }
    for (const { c: c0 } of huecos) { const l = vida.figuras.filter((f) => f.hito === c0.id && ANDAR[f.t]), t = l[0]?.t; for (const f of l) this.prepara(f); if (l.length) this.hatos.push({ id: c0.id, nombre: NOMBRE[t][1], t, l, x: c0.centro[0], y: c0.centro[1], r: c0.radio, arreo: 0, dx: 0, dy: 0, quieto: 0, corral: c0 }); }
    for (const p of huecos) { const g: Portillo = Object.assign(p, { abierto: false, hoja: 0, muros: [] as number[] }); this.cierra(g); this.portillos.push(g); }
  }
  private prepara(f: Figura): void { f.guiado = true; f.suelto = true; f.a = azar(f.n, 79) * 6.28; f.reloj = azar(f.n, 78) * 60; f.z = this.m.altura(f.x, f.y); }
  private cierra(g: Portillo): void { const h = ANCHO_PORTILLO / 2; g.muros = this.m.cerrar([[g.en[0] - g.ny * h, g.en[1] + g.nx * h], [g.en[0] + g.ny * h, g.en[1] - g.nx * h]]); g.abierto = false; }
  /** El portillo que tengo delante. */
  aMano(): Portillo | null { const a = this.ar; if (a.enCarro) return null; let d = a.montado ? 3 : 2.1, r: Portillo | null = null; for (const g of this.portillos) { const e = Math.hypot(g.en[0] - a.x, g.en[1] - a.y); if (e < d) { d = e; r = g; } } return r; }
  /** E junto a un portillo: abrir o cerrar. Devuelve lo que hay que decir. */
  portillo(g: Portillo): string { if (!g.abierto) { this.m.abrir(g.muros.splice(0)); g.abierto = true; for (const h of this.hatos) if (h.corral === g.c) for (const f of h.l) if (!f.fuera) f.libre = true; return 'Portillo abierto.'; } const [x, y] = g.en, en = (q: { x: number; y: number }, r: number): boolean => Math.abs((q.x - x) * g.nx + (q.y - y) * g.ny) < r && Math.abs((q.y - y) * g.nx - (q.x - x) * g.ny) < 1.3; if (en(this.ar, .5) || this.vida.figuras.some((f) => f.vive && !f.fuera && en(f, f.t === 'vaca' ? 1.2 : .45))) return 'Hay alguien en medio.'; this.cierra(g); return 'Portillo cerrado.'; }
  /** La vaca o el buey que tengo a mano. */
  res(): Figura | null { const a = this.ar; if (a.enCarro || a.montado) return null; let d = 2, r: Figura | null = null; for (const h of this.hatos) if (h.t === 'vaca') for (const f of h.l) { if (Math.abs(f.x - a.x) > 4 || Math.abs(f.y - a.y) > 4) continue; const e = Math.min(...[.9, 0, -.6].map((u) => Math.hypot(f.x + Math.cos(f.a) * u - a.x, f.y + Math.sin(f.a) * u - a.y))); if (e < d) { d = e; r = f; } } return r; }
  /** R: coger o soltar una vaca. */
  ronzal(): string | null { if (this.lleva) { this.lleva = null; return 'Ahí te quedas.'; } const f = this.res(); if (!f) return null; this.lleva = f; return 'Vamos, guapa.'; }
  /** El hato al que alcanza la voz, por delante de mí. */
  cerca(R = 16): Hato | null { const a = this.ar, h0 = a.montado?.a ?? a.a; let d = R, r: Hato | null = null; for (const h of this.hatos) { for (const f of h.l) { if (f.fuera || Math.abs(f.x - a.x) > R || Math.abs(f.y - a.y) > R) continue; const e = Math.hypot(f.x - a.x, f.y - a.y); if (e < d && Math.abs(dif(Math.atan2(f.y - a.y, f.x - a.x) - h0)) < 1.3 && !this.m.corta(a.x, a.y, f.x, f.y)) { d = e; r = h; } } } return r; }
  /** F: arrear. El hato echa a andar hacia donde miro. */
  arrea(): string | null { const h = this.cerca(); if (!h) return null; const a = this.ar.montado?.a ?? this.ar.a; h.arreo = 7; h.dx = Math.cos(a); h.dy = Math.sin(a); return h.t === 'vaca' ? '¡Hala, vaca, hala!' : h.t === 'cerdo' ? '¡Chino, chino!' : '¡Riiia, arriba!'; }
  nombre(h: Hato): string { return NOMBRE[h.t][1]; }
  paso(dt: number): void {
    this.t += dt; this.n++; const { ar, c, m } = this, jx = ar.enCarro ? c.x : ar.x, jy = ar.enCarro ? c.y : ar.y, perros = this.vida.figuras.filter((f) => f.t === 'perro' && f.conmigo); for (const p of perros) p.meta = undefined;
    for (const g of this.portillos) g.hoja += Math.max(-dt * 1.4, Math.min(dt * 1.4, (g.abierto ? 1 : 0) - g.hoja));
    if (this.lleva && (ar.enCarro || !this.lleva.vive)) this.lleva = null;
    for (const h of this.hatos) {
      let cx = 0, cy = 0; for (const f of h.l) { cx += f.x; cy += f.y; } cx /= h.l.length; cy /= h.l.length; if (Math.hypot(cx - jx, cy - jy) > 150) continue; h.arreo = Math.max(0, h.arreo - dt);
      let movidos = 0; if (h.arreo > 0) this.ayuda(h, cx, cy, perros);
      for (const f of h.l) if (f.fuera) continue; else if (this.lleva === f) { this.sigue(f, dt); movidos++; } else if (this.mueve(h, f, cx, cy, dt, jx, jy, perros)) movidos++;
      // Donde se paran, se quedan a pastar
      if (movidos) h.quieto = 0; else if ((h.quieto += dt) > 4 && Math.hypot(cx - h.x, cy - h.y) > 3) { h.x = cx; h.y = cy; h.r = Math.min(h.r, h.t === 'vaca' ? 9 : 7); }
      const g = h.corral && this.portillos.find((p) => p.c === h.corral); if (g && !g.abierto && h.l.every((f) => Math.hypot(f.x - g.c.centro[0], f.y - g.c.centro[1]) > g.c.radio + 3)) h.corral = null;
    } void m;
  }
  /** El perro va por el lado contrario, detrás del que se queda más atrás. */
  private ayuda(h: Hato, cx: number, cy: number, perros: Figura[]): void { perros.forEach((p, i) => { let k = 1e9, u = h.l[0]; for (const f of h.l) { const e = (f.x - cx) * h.dx + (f.y - cy) * h.dy - Math.abs((f.x - cx) * h.dy - (f.y - cy) * h.dx) * .8 * (i % 2 ? 1 : .5); if (e < k) { k = e; u = f; } } p.meta = { x: u.x - h.dx * 2.4 + (u.x - cx) * .25, y: u.y - h.dy * 2.4 + (u.y - cy) * .25 }; }); }
  private sigue(f: Figura, dt: number): void {
    const a = this.ar, cab = a.montado ? a.montado.punto(-.6) : [a.x, a.y] as const, dx = cab[0] - f.x, dy = cab[1] - f.y, d = Math.hypot(dx, dy), l = 2, q = dif(Math.atan2(dy, dx) - f.a); if (d > 7) { this.lleva = null; return; }
    if (d > l) f.a += Math.max(-1.3 * dt, Math.min(1.3 * dt, q)); const v = d > l + .1 ? Math.min(1.9, (d - l) * 1.6 + .2) * Math.max(.15, Math.cos(q)) : 0; f.v += Math.max(-dt * 2, Math.min(dt * 1.6, v - f.v)); if (!v && f.v < .05) f.v = 0; this.anda(f, dt); if (d > 3.1 && !a.montado) a.freno = Math.min(a.freno, .45);
  }
  private anda(f: Figura, dt: number): boolean {
    const m = this.m, L = ANDAR[f.t].largo, r = f.t === 'vaca' ? .4 : .24, X = f.x + Math.cos(f.a) * f.v * dt, Y = f.y + Math.sin(f.a) * f.v * dt; let ok = true;
    if (!m.contacto(X, Y, r)) { f.x = X; f.y = Y; } else ok = false; const k = m.contacto(f.x + Math.cos(f.a) * L * .7, f.y + Math.sin(f.a) * L * .7, r * .85); if (k) { f.x += k.nx * Math.min(k.hondo, dt); f.y += k.ny * Math.min(k.hondo, dt); if (m.contacto(f.x, f.y, r * .8)) { f.x -= k.nx * Math.min(k.hondo, dt); f.y -= k.ny * Math.min(k.hondo, dt); } f.a += dif(Math.atan2(k.nx, -k.ny) - f.a) * (Math.abs(dif(Math.atan2(k.nx, -k.ny) - f.a)) < Math.PI / 2 ? 1 : -1) * Math.min(1, dt * 2.4); }
    f.fase += f.v * dt / ANDAR[f.t].ciclo; f.z = m.pie(f.x, f.y); return ok;
  }
  private mueve(h: Hato, f: Figura, cx: number, cy: number, dt: number, jx: number, jy: number, perros: Figura[]): boolean {
    const K = ANDAR[f.t], ar = this.ar; let mx = 0, my = 0, prisa = 0; const teme = (x: number, y: number, R: number, k: number): void => { const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy) || .1; if (d >= R) return; const p = (1 - d / R) * k; mx += dx / d * p; my += dy / d * p; prisa = Math.max(prisa, p); };
    // A quien va despacio y no arrea casi no le temen
    const mio = h.t === 'vaca' && this.lleva !== null, v = ar.enCarro ? Math.abs(this.c.v) : ar.montado ? Math.abs(ar.montado.v) : ar.v; if (!mio) teme(jx, jy, K.huye * (ar.montado || ar.enCarro ? 1.35 : 1) * (h.arreo > 0 ? 1.9 : v > .3 ? 1 : .45), 1.5); for (const p of perros) if (p.meta || Math.hypot(p.x - jx, p.y - jy) > 3) teme(p.x, p.y, p.meta ? 7 : 2.5, 1.2);
    if (h.arreo > 0) { const u = Math.min(1, h.arreo / 2) * .75; mx += h.dx * u; my += h.dy * u; prisa = Math.max(prisa, .45); }
    if (prisa > .06) {
      const dc = Math.hypot(cx - f.x, cy - f.y), an = Math.sqrt(h.l.length) * K.largo * 1.1; if (dc > an) { const k = Math.min(.8, (dc - an) * .12); mx += (cx - f.x) / dc * k; my += (cy - f.y) / dc * k; }
      // Por la calle siguen la calle; hacia un portillo abierto, el portillo
      const l = Math.hypot(mx, my) || 1, q = this.m.cercaCalle(f.x, f.y, 6); if (q && !h.corral) { const s = Math.sign(q.tx * mx + q.ty * my) || 1; mx += q.tx * s * l * .7; my += q.ty * s * l * .7; }
      for (const g of this.portillos) { if (!g.abierto) continue; const dx = g.en[0] - f.x, dy = g.en[1] - f.y, d = Math.hypot(dx, dy); if (d > 15) continue; const lado = -(dx * g.nx + dy * g.ny), t = Math.sign(lado) || 1, w = dx * -g.ny + dy * g.nx, alin = Math.abs(w) < .75, hacia = Math.hypot(mx, my) || 1; if ((mx * dx + my * dy) / hacia / (d || 1) < (d < 5 ? -.35 : .25)) continue; const tx = alin ? -g.nx * t : g.en[0] + g.nx * t * 1.6 - f.x, ty = alin ? -g.ny * t : g.en[1] + g.ny * t * 1.6 - f.y, e = Math.hypot(tx, ty) || 1; mx = tx / e * 1.6; my = ty / e * 1.6; break; }
    } else {   // A lo suyo: un paso y a comer, sin alejarse
      const ci = (f.reloj * .045 + f.n * .37) % 1, d = Math.hypot(h.x - f.x, h.y - f.y); if (ci > (h.t === 'cerdo' ? .35 : .2) && d < h.r * 1.6) { f.v = Math.max(0, f.v - dt * 1.5); return false; } const a = d > h.r * .8 ? Math.atan2(h.y - f.y, h.x - f.x) : f.a + Math.sin(f.reloj * .4 + f.n) * .8; mx = Math.cos(a); my = Math.sin(a);
    }
    // Un muro delante: el rumbo libre más parecido
    let a = Math.atan2(my, mx); const mira = K.largo * .7 + .9; if (this.m.contacto(f.x + Math.cos(a) * mira, f.y + Math.sin(a) * mira, .3)) for (const e of [.4, -.4, .8, -.8, 1.25, -1.25, 1.8, -1.8]) if (!this.m.contacto(f.x + Math.cos(a + e) * mira, f.y + Math.sin(a + e) * mira, .3)) { a += e; break; }
    const q = dif(a - f.a), quiere = prisa > .06 ? K.paso + (K.prisa - K.paso) * Math.min(1, prisa) : K.paso * .55; f.a += q * Math.min(1, dt * (f.t === 'vaca' ? 1.8 : 4)); f.v += Math.max(-dt * 3, Math.min(dt * 2.5, quiere * Math.max(.2, Math.cos(q)) - f.v));
    if (prisa <= .06 && h.l.some((g) => g !== f && Math.hypot(g.x - f.x - Math.cos(f.a) * K.largo, g.y - f.y - Math.sin(f.a) * K.largo) < K.largo)) { f.v = 0; f.a += dt; return false; } this.anda(f, dt); return prisa > .06;
  }
}
