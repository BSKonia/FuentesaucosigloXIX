/** Los soldados: cuándo están, dónde y qué hacen. El encuentro con el arriero se decide en sim/alto.ts. */
import type { Arriero } from './arriero.ts';
import { dif, largo } from './bestia.ts';
import { azar, type Momento } from './campo.ts';
import type { Carro } from './carro.ts';
import type { Mapa, P2 } from './mapa.ts';
import { fachadas } from './puertas.ts';
import type { Reloj } from './reloj.ts';
import { hacerVia, enVia, type DTrafico, type Via } from './trafico.ts';
import type { Figura, Gesto, Vida } from './vida.ts';
export type Nacion = 'francia' | 'aliados' | 'portugal' | 'partida';
type Cuando = [string, number];
export interface DPresencia { id: string; que: 'columna' | 'rezagados' | 'puesto' | 'campamento' | 'patrulla' | 'alojados'; nacion: Nacion; n: number; ruta?: string; sentido?: 1 | -1; calle?: string; s?: number; calles?: [string, 1 | -1][]; montada?: boolean; v?: number; desde: Cuando; hasta?: Cuando; para?: [number, string, number]; clase: string; fichas: string[] }
export interface DLejos { id: string; que: 'humo' | 'fuego' | 'polvo'; en: P2; ancho: number; alto: number; desde: Cuando; hasta: Cuando }
export interface DTropa { nota: string; naciones: Record<Nacion, { cuerpo: string; ropa: string; jefe: string; caballo: string }>; campamento: { en: P2; caballos: P2; bagaje: P2 }; presencias: Record<Momento, DPresencia[]>; lejos: { cosas: DLejos[] }; canones: [string, number, number][] }
interface Sitio { x: number; y: number; a: number; gesto: Gesto; v: number; mosquete?: Figura['mosquete'] }
interface Soldado { f: Figura | null; i: number; dx: number; dy: number }
/** Un grupo que está ahora en la villa o en el campo. */
export interface Grupo { d: DPresencia; t0: number; t1: number; gente: Soldado[]; via: Via | null; /** Metros que lleva andados la cabeza. */ av: number; para: number; sitios: Sitio[]; parado: boolean; cx: number; cy: number }
export interface Alto { g: Grupo; f: Figura; t: number; x: number; y: number }
/** Un soldado con cuerpo lo conserva estos metros más. */
const MARGEN = 20;
export class Tropa {
  readonly grupos: Grupo[] = []; readonly dichos: { texto: string; s: number }[] = []; /** Los que se ven sin detalle, lejos. */ readonly lejanos: { x: number; y: number; a: number; nacion: Nacion; montado: boolean; fase: number; n: number }[] = []; private son = 0; private golpe = 0; private readonly m: Mapa; private readonly vida: Vida; private readonly r: Reloj; readonly d: DTropa; private readonly rutas: DTrafico['rutas']; private readonly todo: { d: DPresencia; t0: number; t1: number }[]; private readonly vias = new Map<string, Via>(); private seg = 0; /** Modo libre: se ven y hablan, pero no paran, no quitan y no pasa ninguna columna. */ readonly libre: boolean; /** Metros hasta los que llevan cuerpo entero. */ cerca = 125;
  /** A quién ya han mirado los papeles, y hasta cuándo no se los vuelven a pedir. */ readonly visto = new Map<string, number>(); alto: Alto | null = null; /** Se ha ido sin parar. */ huida: Grupo | null = null;
  /** 0, nada; 1, hay guarnición; 2, están entrando o pasando. */ tension = 0; private avisado = new Set<string>();
  constructor(m: Mapa, vida: Vida, r: Reloj, d: DTropa, traf: DTrafico, momento: Momento) {
    this.libre = r.libre; this.m = m; this.vida = vida; this.r = r; this.d = d; this.rutas = traf.rutas; const t = (c: Cuando): number => this.t(c); this.todo = (d.presencias[momento] ?? []).filter((p) => !this.libre || p.que !== 'columna' && p.que !== 'rezagados').map((p) => { const t0 = t(p.desde), L = p.ruta ? this.via(p).L : 0; return { d: p, t0, t1: p.hasta ? t(p.hasta) : t0 + (L + p.n * 9) / (p.v ?? 1.2) / 60 / r.normal + (p.para ? 9 : 0) + 6 }; });
  }
  t([f, h]: Cuando): number { return (Date.parse(f + 'T00:00:00Z') - this.r.fechaDe(0).getTime()) / 36e5 + h; }
  /** En el modo libre es siempre el mismo día. */
  private get ahora(): number { return this.libre ? this.r.hora : this.r.t; }
  private via(p: DPresencia): Via { const k = p.ruta ?? JSON.stringify(p.calles); let v = this.vias.get(k); if (!v) this.vias.set(k, (v = hacerVia(this.m, p.calles ?? this.rutas[p.ruta!], !!p.ruta))); return v; }
  /** Dónde está el campamento, si lo hay a esa hora. */
  campamento(t = this.ahora): DPresencia | null { return this.todo.find((q) => q.d.que === 'campamento' && t >= q.t0 && t < q.t1)?.d ?? null; }
  /** ¿Hay guarnición o paso de tropa a esa hora? */
  presente(t: number): DPresencia | null { return this.libre ? null : this.todo.find((q) => t >= q.t0 && t < q.t1 && q.d.que !== 'rezagados' && q.d.que !== 'patrulla')?.d ?? null; }
  /** Hora en que se va el último campamento que hubo antes de `t`, o -1. */
  seFue(t: number): number { let o = -1; for (const q of this.todo) if (q.d.que === 'campamento' && q.t1 <= t) o = Math.max(o, q.t1); return o; }
  // ---- Dónde va cada uno
  private monta(q: { d: DPresencia; t0: number; t1: number }): Grupo {
    const d = q.d, g: Grupo = { ...q, gente: Array.from({ length: d.n }, (_, i) => ({ f: null, i, dx: 0, dy: 0 })), via: d.ruta || d.calles ? this.via(d) : null, av: 0, para: d.para ? this.t([d.para[1], d.para[2]]) : 0, sitios: [], parado: false, cx: 0, cy: 0 }; const m = this.m, s = g.sitios, z = (i: number, k: number): number => azar(i * 7 + d.id.length * 13, 1200 + k);
    if (d.que === 'puesto') { const k = m.villa.calles.findIndex((c) => c.id === d.calle), [x, y] = m.puntoEn(k, d.s!), [u, v] = m.puntoEn(k, d.s! + 1), a = Math.atan2(v - y, u - x); g.cx = x; g.cy = y; for (let i = 0; i < d.n; i++) { const l = i % 2 ? 1 : -1; let w = 1.2; while (w < 6 && !m.contacto(x - Math.sin(a) * l * (w + .1), y + Math.cos(a) * l * (w + .1), .5)) w += .1; w = Math.min(w, 2.9 + Math.floor(i / 2) * .5); const t = (i >> 1) * 1.5 - .5; s.push({ x: x - Math.sin(a) * l * w + Math.cos(a) * t, y: y + Math.cos(a) * l * w + Math.sin(a) * t, a: i < 2 ? a + Math.PI : a + (l > 0 ? -1.6 : 1.6), gesto: i < 2 ? 'firme' : i % 2 ? 'sentado' : 'hablar', v: 0, mosquete: i < 2 ? 'terciado' : null }); } }
    else if (d.que === 'campamento') { const [cx, cy] = this.d.campamento.en; g.cx = cx; g.cy = cy; for (let i = 0; i < d.n; i++) { if (i < 4) { const a = i * 1.57 + .5; s.push({ x: cx + Math.cos(a) * 31, y: cy + Math.sin(a) * 25, a, gesto: 'firme', v: 0, mosquete: 'hombro' }); continue; } const n = Math.floor((i - 4) / 6), [fx, fy] = this.fuego(n), a = i * 1.047 + z(i, 1) * .4, R = 1.5 + z(i, 2) * .5, q2 = z(i, 3); s.push({ x: fx + Math.cos(a) * R, y: fy + Math.sin(a) * R, a: a + Math.PI, gesto: q2 < .45 ? 'suelo' : q2 < .7 ? 'hablar' : q2 < .8 ? 'guisar' : 'quieto', v: 0, mosquete: null }); } }
    else if (d.que === 'alojados') { const pm = m.villa.calles.findIndex((c) => c.id === 'plaza-mayor'), c = m.puntoEn(pm, 24), P = [...fachadas(m).p].filter((p) => Math.hypot(p.x - c[0], p.y - c[1]) < 330 && p.y > 150).sort((a, b) => azar(Math.round(a.x * 3), 1210) - azar(Math.round(b.x * 3), 1210)); let n = 0; for (const p of P) { for (let k = 0; k < 2 && n < d.n; k++, n++) { const e = (k ? 1 : -1) * (p.an / 2 + .7 + z(n, 4) * .5), x = p.x + p.nx * (.7 + k * .4) - p.ny * e, y = p.y + p.ny * (.7 + k * .4) + p.nx * e; if (m.contacto(x, y, .4)) continue; const q2 = z(n, 5); s.push({ x, y, a: Math.atan2(p.ny, p.nx) + (k ? -.7 : .7), gesto: q2 < .35 ? 'suelo' : q2 < .7 ? 'hablar' : q2 < .85 ? 'coser' : 'quieto', v: 0, mosquete: null }); } if (n >= d.n) break; } g.gente.length = s.length; g.cx = c[0]; g.cy = c[1]; }
    return g;
  }
  /** Hogueras del campamento. */
  fuego(n: number): P2 { const [cx, cy] = this.d.campamento.en, a = n * 2.4 + .3, r = 5 + 5.6 * Math.sqrt(n); return [cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * .9]; }
  private sitio(g: Grupo, i: number): Sitio | null {
    const d = g.d; if (g.sitios.length) { const s = g.sitios[i]; if (!s) return null; if (d.que === 'alojados' && (this.r.hora < 6 + (i % 5) * .4 || this.r.hora > 21 + (i % 4) * .3)) return null; return s; } if (!g.via) return null; const z = (k: number): number => azar(i * 7 + d.id.length * 13, 1200 + k);
    let s: number, lat: number; if (d.que === 'rezagados') { s = g.av - i * 5.5 - z(6) * 5; lat = (z(7) - .5) * 2.4; } else if (d.montada) { s = g.av - (i >> 1) * 3.3 - z(6) * .3; lat = (i % 2 ? .85 : -.85) + (z(7) - .5) * .2; } else if (i === 0) { s = g.av + 2.2; lat = .2; } else { const fila = Math.floor((i - 1) / 3); s = g.av - fila * 1.35 - Math.floor(fila / 12) * 5 - z(6) * .22; lat = ((i - 1) % 3 - 1) * .78 + (z(7) - .5) * .16; }
    if (s < 0 || s > g.via.L) return null; const q = enVia(g.via, d.sentido === -1 ? g.via.L - s : s), a = d.sentido === -1 ? q.a + Math.PI : q.a, lado = d.sentido === -1 ? [q.i, q.d] : [q.d, q.i], w = Math.max(-Math.max(.2, lado[0] - .45), Math.min(Math.max(.2, lado[1] - .45), lat));
    const quieto = g.parado && d.que !== 'rezagados'; return { x: q.x - Math.sin(a) * w, y: q.y + Math.cos(a) * w, a, gesto: quieto ? (z(8) < .3 ? 'hablar' : 'quieto') : d.que === 'rezagados' && z(9) < .5 ? 'cojea' : 'andar', v: quieto ? 0 : d.v ?? 1.2, mosquete: d.montada ? null : d.que === 'rezagados' ? (z(10) < .4 ? 'hombro' : null) : quieto ? 'suelto' : 'hombro' };
  }
  /** Metros andados a la hora `t`, para colocar una columna tras un salto. */
  private avance(g: Grupo, t: number): number { const v = (g.d.v ?? 1.2) * 60 * this.r.normal, s = (t - g.t0) * v; if (!g.d.para || s < g.d.para[0]) return s; return t < g.para ? g.d.para[0] : Math.min(s, g.d.para[0] + (t - g.para) * v); }
  situar(): void { for (const g of this.grupos) this.desmonta(g); this.grupos.length = 0; this.alto = null; const t = this.ahora; for (const q of this.todo) if (t >= q.t0 && t < q.t1) { const g = this.monta(q); if (g.via) g.av = q.d.calles ? 0 : this.avance(g, t); if (g.via && !q.d.calles && g.av > g.via.L + q.d.n * 9) continue; this.grupos.push(g); this.avisado.add(q.d.id); } }
  private desmonta(g: Grupo): void { for (const s of g.gente) this.quita(s); }
  private quita(s: Soldado): void { if (!s.f) return; for (const f of [s.f, s.f.montura]) if (f) { const i = this.vida.figuras.indexOf(f); if (i >= 0) this.vida.figuras.splice(i, 1); f.vive = false; } s.f = null; }
  private encarna(g: Grupo, s: Soldado, q: Sitio): Figura {
    const N = this.d.naciones[g.d.nacion], jefe = s.i === 0 && g.d.que !== 'rezagados' && g.d.que !== 'patrulla' && !(g.d.que === 'puesto') && g.d.nacion !== 'partida', f = this.vida.vecino('hombre', 'tropa'); s.f = f; s.dx = s.dy = 0; f.x = q.x; f.y = q.y; f.a = q.a; f.cuerpo = jefe || g.d.que === 'campamento' && s.i === 4 ? 'oficial' : N.cuerpo; f.ropa = parseInt((f.cuerpo === 'oficial' ? N.jefe : g.d.montada ? N.caballo : N.ropa).slice(1), 16); f.n = 12000 + s.i + g.d.id.length * 401; f.fase = g.d.que === 'columna' ? (s.i % 3) * .02 + .5 * (Math.floor(s.i / 3) % 2) * .06 : azar(f.n, 6); f.nacion = g.d.nacion; f.mosquete = q.mosquete;
    if (g.d.montada) { const h = this.vida.vecino('caballo', 'tropa'); h.n = f.n; h.capa = Math.floor(azar(f.n, 9) * 4); f.montura = h; f.gesto = 'monta'; } return f;
  }
  paso(dt: number, c: Carro, ar: Arriero, lleva: boolean): void {
    this.seg += dt; this.lejanos.length = 0; const t = this.ahora;
    for (const q of this.todo) if (t >= q.t0 && t < q.t1 && !this.grupos.some((g) => g.d === q.d) && !this.avisado.has(q.d.id)) { this.avisado.add(q.d.id); this.grupos.push(this.monta(q)); }
    const jx = ar.enCarro ? c.x : ar.x, jy = ar.enCarro ? c.y : ar.y; let ten = 0, al: Figura | null = null, dal = 1e9;
    for (let k = this.grupos.length - 1; k >= 0; k--) {
      const g = this.grupos[k], d = g.d; if (t >= g.t1 && g.gente.every((s) => !s.f || Math.hypot(s.f.x - jx, s.f.y - jy) > 60) || g.via && !d.calles && g.av > g.via.L + d.n * 9) { this.desmonta(g); this.grupos.splice(k, 1); if (this.alto?.g === g) this.alto = null; continue; }
      if (g.via) { const v = d.v ?? 1.15; g.parado = !!d.para && t < g.para && g.av >= d.para[0] || !!d.para && t < g.para && g.av + v * dt >= d.para[0]; if (this.alto?.g === g) g.parado = true; if (!g.parado) g.av += v * dt; if (d.calles && g.av > g.via.L * 2) g.av = 0; }
      let vivos = 0; for (const s of g.gente) {
        const q = d.calles ? this.ronda(g, s.i) : this.sitio(g, s.i); if (!q) { this.quita(s); continue; } if (s.i === 0) { if (g.via) { g.cx = q.x; g.cy = q.y; } } const D = Math.hypot(q.x - jx, q.y - jy); if (!s.f) { if (D < this.cerca) this.encarna(g, s, q); else { if (D < 1100) this.lejanos.push({ x: q.x, y: q.y, a: q.a, nacion: d.nacion, montado: !!d.montada, fase: q.v ? this.seg * q.v / 1.4 + s.i * .37 : 0, n: s.i }); continue; } } else if (D > this.cerca + MARGEN) { this.quita(s); continue; } vivos++;
        this.mueve(g, s, q, dt, c, ar); if (g.via && s.f && D < dal) { dal = D; al = s.f; }
      }
      const enVilla = Math.hypot(g.cx - 660, g.cy - 420) < 330; if (d.que === 'columna' && enVilla && vivos | 1) ten = Math.max(ten, 2); if (d.que === 'columna' || d.que === 'patrulla') this.suena(dt, g, jx, jy); else if (d.que === 'campamento' || d.que === 'alojados' || d.que === 'puesto') ten = Math.max(ten, 1);
    }
    if (this.libre) return; this.tension = ten; this.vida.alarma = al ? { x: al.x, y: al.y } : null; this.vigila(dt, c, ar, lleva);
  }
  /** Pasos a compás y, a pie, un tambor delante. */
  private suena(dt: number, g: Grupo, jx: number, jy: number): void { if (g.parado || g.d.nacion === 'partida' && g.d.que === 'columna') return; const D = Math.hypot(g.cx - jx, g.cy - jy); if ((this.son -= dt) > 0 || D > 420 + g.d.n) return; this.son = .5; this.golpe++; let s: Figura | null = null, e = 60; for (const k of g.gente) if (k.f) { const d = Math.hypot(k.f.x - jx, k.f.y - jy); if (d < e) { e = d; s = k.f; } } if (s) this.vida.ruidos.push({ t: g.d.montada ? 'casco' : 'botas', x: s.x, y: s.y, z: s.z }); if (g.d.que === 'columna' && !g.d.montada && g.d.n > 40 && [0, 2, 3, 4, 6, 7].includes(this.golpe % 8)) this.vida.ruidos.push({ t: 'tambor', x: g.cx, y: g.cy, z: this.m.altura(g.cx, g.cy) }); }
  private ronda(g: Grupo, i: number): Sitio { const L = g.via!.L, s0 = g.av - (i >> 1) * 1.5, u = ((s0 % (2 * L)) + 2 * L) % (2 * L), va = u < L, q = enVia(g.via!, va ? u : 2 * L - u), a = va ? q.a : q.a + Math.PI, w = (i % 2 ? .55 : -.55); return { x: q.x - Math.sin(a) * w, y: q.y + Math.cos(a) * w, a, gesto: g.parado ? 'firme' : 'andar', v: g.parado ? 0 : g.d.v ?? 1.15, mosquete: 'hombro' }; }
  private mueve(g: Grupo, s: Soldado, q: Sitio, dt: number, c: Carro, ar: Arriero): void {
    const f = s.f!; if (f.habla) return; const A = this.alto; let { x, y, a, gesto, v } = q; let mos = q.mosquete;
    if (A && A.g === g) { if (A.f === f) { x = A.x; y = A.y; const jx = ar.enCarro ? c.punto(3.4, 0)[0] : ar.x, jy = ar.enCarro ? c.punto(3.4, 0)[1] : ar.y; a = Math.atan2(jy - f.y, jx - f.x); const d = Math.hypot(x - f.x, y - f.y); if (d > .15) { const w = Math.min(2.6, d * 3); f.x += (x - f.x) / d * w * dt; f.y += (y - f.y) / d * w * dt; f.v = w; f.gesto = 'andar'; f.fase += w * dt / 1.4; f.a += dif(Math.atan2(y - f.y, x - f.x) - f.a) * Math.min(1, dt * 8); } else { f.v = 0; f.gesto = 'alto'; f.a += dif(a - f.a) * Math.min(1, dt * 6); } f.mosquete = 'terciado'; f.z = this.m.pie(f.x, f.y); return; } gesto = f.montura ? gesto : 'firme'; mos = s.i % 3 === 1 ? 'apunta' : 'terciado'; const jx = ar.enCarro ? c.x : ar.x, jy = ar.enCarro ? c.y : ar.y; a = Math.atan2(jy - f.y, jx - f.x); v = 0; }
    // Se aparta quien tiene el carro encima, y vuelve a su sitio
    if (f.aparte > 0) { s.dx = f.x - x; s.dy = f.y - y; const l = Math.hypot(s.dx, s.dy); if (l > 3) { s.dx *= 3 / l; s.dy *= 3 / l; } } else { const l = Math.hypot(s.dx, s.dy), k = l > 0 ? Math.max(0, 1 - dt * 1.1 / l) : 0; s.dx *= k; s.dy *= k; }
    const X = x + s.dx, Y = y + s.dy, d = Math.hypot(X - f.x, Y - f.y); if (f.aparte <= 0) { if (d > 6) { f.x = X; f.y = Y; } else { const k = Math.min(1, dt * 5); f.x += (X - f.x) * k; f.y += (Y - f.y) * k; } }
    f.a += dif(a - f.a) * Math.min(1, dt * 5); f.v = v; f.mosquete = mos; f.z = this.m.pie(f.x, f.y); if (f.montura) { const h = f.montura; h.x = f.x; h.y = f.y; h.a = f.a; h.z = f.z; h.v = v; h.fase = (h.fase + v * dt / largo('caballo', v > 5 ? 'galope' : v > 2.3 ? 'trote' : 'paso', v)) % 1; f.gesto = 'monta'; f.fase = h.fase; } else { f.gesto = gesto; if (v) f.fase += v * dt / 1.4; }
  }
  // ---- El alto
  private vigila(dt: number, c: Carro, ar: Arriero, lleva: boolean): void {
    const jx = ar.enCarro ? c.x : ar.montado ? ar.montado.x : ar.x, jy = ar.enCarro ? c.y : ar.montado ? ar.montado.y : ar.y, v = ar.enCarro ? Math.abs(c.v) : ar.montado ? Math.abs(ar.montado.v) : ar.v, A = this.alto;
    if (A) { const t0 = A.t; A.t += dt; if (t0 < 4 && A.t >= 4 && v > .5) this.dichos.push({ texto: '«¡Para el carro!»', s: 2.5 }); if (Math.hypot(jx - A.g.cx, jy - A.g.cy) > 34 || A.t > 9 && v > .7) { this.huida = A.g; this.visto.set(A.g.d.id, this.r.t + 12); this.alto = null; } return; }
    if (!(ar.enCarro || ar.montado || lleva)) return; for (const g of this.grupos) { const d = g.d; if (d.nacion === 'partida' || d.que !== 'puesto' && d.que !== 'patrulla' && !(d.que === 'columna' && g.parado) || (this.visto.get(d.id) ?? -1e9) > this.r.t) continue;
      const D = Math.hypot(jx - g.cx, jy - g.cy); if (D > (d.que === 'puesto' ? 19 : 11) || this.m.corta(jx, jy, g.cx, g.cy)) continue; const s = g.gente.find((q) => q.f && !q.f.montura && (q.i > 0 || d.que !== 'columna')); if (!s) continue; const [px, py] = ar.enCarro ? c.punto(6.6, .9) : ar.montado ? ar.montado.punto(2.7, .7) : [jx + (g.cx - jx) / D * 1.7, jy + (g.cy - jy) / D * 1.7];
      let x = px, y = py; if (this.m.contacto(x, y, .35)) { x = s.f!.x; y = s.f!.y; } this.alto = { g, f: s.f!, t: 0, x, y }; this.dichos.push({ texto: d.nacion === 'francia' ? '«Halte-là! ¡Alto!»' : d.nacion === 'aliados' ? '«Halt! ¡Alto ahí!»' : '«¡Alto!»', s: 3 }); return; }
  }
  /** ¿Se ha parado y se puede hablar? */
  listo(c: Carro, ar: Arriero): boolean { const A = this.alto; if (!A) return false; const v = ar.enCarro ? Math.abs(c.v) : ar.montado ? Math.abs(ar.montado.v) : ar.v; return A.t > 1.2 && v < .35 && Math.hypot(A.f.x - A.x, A.f.y - A.y) < .5; }
  /** Ya está hablado: no lo paran otra vez en `h` horas. */
  pasa(h: number): void { const A = this.alto; if (!A) return; this.visto.set(A.g.d.id, this.r.t + h); this.alto = null; }
  /** ¿Suenan cañones a lo lejos? */
  canones(): boolean { const t = this.ahora; return this.d.canones.some(([f, a, b]) => t >= this.t([f, a]) && t < this.t([f, b])); }
  lejos(): DLejos[] { const t = this.ahora; return this.d.lejos.cosas.filter((q) => t >= this.t(q.desde) && t < this.t(q.hasta)); }
}
