/** Caballo o mula sueltos: del ronzal, atados al carro, montados o parados. Con energía, sed, miedo y confianza que nunca se enseñan en números. */
import ritmo from '../datos/ritmo.json' with { type: 'json' };
import type { Mapa } from './mapa.ts';
import type { Carro } from './carro.ts';
export type Susto = 'respinga' | 'desbocado' | 'planta';
/** Lo que hace falta para dibujar un animal que anda. */
export interface Anda { v: number; w: number; marcha: number; fase: number; esfuerzo: number; mulaGiro: number }
export type TipoBestia = 'caballo' | 'mula' | 'burro';
export type Aire = 'paso' | 'trote' | 'galope';
/** Metros por segundo: atrás, parado, paso, trote y galope. Se corrigen en datos/ritmo.json, en km/h. */
const VEL = Object.fromEntries((['caballo', 'mula', 'burro'] as const).map((k) => [k, [-.5, 0, ...ritmo.velocidades[k].map((v) => v / 3.6)]])) as Record<TipoBestia, number[]>, EN_CALLE = ritmo.velocidades.galope_en_calle / 3.6;
/** Desde qué velocidad trota y galopa cada uno. */
const CAMBIO: Record<TipoBestia, [number, number]> = { caballo: [2.3, 5.2], mula: [2, 4], burro: [1.8, 3.4] };
/** Metros que avanza en una zancada: se alarga con la velocidad, como en los animales de verdad. */
export const largo = (t: TipoBestia, a: Aire, v: number): number => (a === 'galope' ? 2.55 + .21 * v : a === 'trote' ? 1.55 + .28 * v : 1.2 + .33 * v) * (t === 'caballo' ? 1 : t === 'mula' ? .95 : .78);
export const dif = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const tope = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export class Bestia implements Anda {
  x = 0; y = 0; z = 0; a = 0; v = 0; w = 0; marcha = 0; fase = 0; esfuerzo = 0; mulaGiro = 0; cuesta = 0;
  /** Ha llegado al límite del terreno. */ borde = 0; energia = 1; sed = .25; miedo = 0; confianza = .45; desboque = 0; atasco = 0; come = 0;
  avisos: Susto[] = []; pedida = 0; private espera = 0; private corrida = 0; private tira = 0;
  readonly tipo: TipoBestia; /** Color del pelo. */ capa = 0; /** Vacío en los dos animales del arriero. */ id = ''; /** Sin collar ni silla. */ pelada = false; /** Los potros, menos de 1. */ talla = 1; /** Tiene quien le dé agua y comida. */ pienso = false; private readonly mapa: Mapa;
  constructor(mapa: Mapa, tipo: TipoBestia) { this.mapa = mapa; this.tipo = tipo; this.confianza = tipo === 'caballo' ? .45 : .6; }
  punto(ade: number, izq = 0): [number, number] { const c = Math.cos(this.a), s = Math.sin(this.a); return [this.x + c * ade - s * izq, this.y + s * ade + c * izq]; }
  poner(x: number, y: number, a: number): void { this.x = x; this.y = y; this.a = a; this.v = this.w = 0; this.marcha = this.pedida = 0; this.asentar(1); }
  /** Cansancio y sed le quitan brío; nunca por debajo del 60 %. Descansado vale 1. */
  get brio(): number { return tope(.6 + this.energia * 1.15 - Math.max(0, this.sed - .7) * .6, .6, 1); }
  /** El paso del tiempo. `horas` son del juego; `v`, a lo que va; `carga`, lo que pesa el trabajo. */
  vivir(horas: number, seg: number, v: number, carga: number): void {
    const trabajo = v < .1 ? -.12 : (.028 + .012 * v * v) * carga; this.energia = tope(this.energia - trabajo * horas, 0, 1); this.sed = tope(this.sed + (.035 + Math.max(0, trabajo) * .7) * horas, 0, 1); this.miedo = Math.max(0, this.miedo - seg * (.06 + this.confianza * .08)); if (this.come > 0) this.come -= seg;
  }
  /** Algo repentino. El caballo se asusta más; con confianza, los dos menos. */
  asustar(q: number): void {
    const antes = this.miedo; this.miedo = Math.min(1, this.miedo + q * (this.tipo === 'caballo' ? 1.25 : .7) * (1.25 - this.confianza)); this.come = 0;
    if (antes < .55 && this.miedo >= .55) { this.confianza = Math.max(0, this.confianza - .03); if (this.tipo !== 'caballo') this.avisos.push('planta'); else { this.avisos.push(this.marcha > 0 ? 'desbocado' : 'respinga'); this.desboque = 2.4; this.tira = this.fase % .1 > .05 ? 1 : -1; } }
  }
  calmar(): void { this.miedo = Math.max(0, this.miedo - .35); this.desboque = 0; this.confianza = Math.min(1, this.confianza + .012); }
  beber(): boolean { if (this.sed < .12) return false; this.sed = 0; this.energia = Math.min(1, this.energia + .08); this.confianza = Math.min(1, this.confianza + .03); return true; }
  /** Montado: mismas órdenes que el carro. */
  montado(dt: number, o: { giro: number; marcha?: -1 | 1; so?: boolean; animo?: boolean }): void {
    if (o.so) { this.pedida = 0; this.espera = .12; if (this.desboque > 0) this.desboque -= .5 + this.confianza; } else if (o.marcha) { this.pedida = tope(this.pedida + o.marcha, -1, 3); this.espera = .3 - .2 * this.confianza; } if (o.animo) { this.pedida = Math.min(3, Math.max(1, this.pedida + 1)); this.espera = .1; }
    if (this.marcha !== this.pedida && (this.espera -= dt) <= 0) this.marcha = this.pedida;
    const m = this.mapa, s = m.suelo(this.x, this.y); let vo = VEL[this.tipo][this.marcha + 1] * (this.marcha > 1 ? this.brio : 1), giro = tope(o.giro, -1, 1);
    if (this.desboque > 0) { this.desboque -= dt; vo = Math.max(vo, this.marcha > 0 ? 7 : 1.6); giro = tope(giro * .5 + this.tira * .55 * Math.sin(this.desboque * 3), -1, 1); if (this.desboque <= 0 && this.marcha > 1) this.marcha = this.pedida = 2; }
    if (s === 'calle') vo = Math.min(vo, EN_CALLE); if (this.marcha === 3) { this.corrida = Math.min(12, this.corrida + dt); vo *= .72 + .28 * Math.min(1, this.corrida / 5); } else this.corrida = 0; vo *= (1 - Math.abs(giro) * .2) * (1 - tope(this.cuesta, 0, .3)) * (1 - .55 * m.barro(this.x, this.y));
    if (vo > 1) for (const f of [.3, .65, 1]) { const l = Math.max(0, this.v) * .55 + this.v * this.v / 11; if (m.contacto(...this.punto(1.6 + l * f), .3)) { vo = Math.min(vo, Math.max(1, Math.sqrt(11 * l * f * .7))); break; } }
    this.v += tope(vo - this.v, -dt * 5.5, dt * (2 + 1.4 * this.brio)); const av = Math.abs(this.v), wm = av < .2 ? .9 : Math.min(1.5, .7 + av * .35) / (1 + Math.max(0, av - 2.5) * .22);
    this.w += (giro * wm * (this.v < -.05 ? -1 : 1) - this.w) * Math.min(1, dt / .2); this.mulaGiro += (giro * .28 - this.mulaGiro) * Math.min(1, dt * 5); this.mover(dt);
  }
  /** Sigue a quien lleva la cuerda, o al carro, dejando `l` metros. */
  seguir(dt: number, tx: number, ty: number, l: number): void {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy), giro = dif(Math.atan2(dy, dx) - this.a), va = d > l + .12;
    const vo = va ? Math.min(6, .35 + (d - l) * 2.2) * Math.max(.15, Math.cos(giro)) * (this.miedo > .5 ? .3 : 1) : 0; this.v += tope(vo - this.v, -dt * 6, dt * 3.5); if (!va && this.v < .06) this.v = 0;
    this.w += ((va || Math.abs(giro) > 1.4 && d > 1 ? tope(giro * 2.4, -1.7, 1.7) : 0) - this.w) * Math.min(1, dt * 6); this.marcha = this.v > .1 ? this.v > 5 ? 3 : this.v > 2.3 ? 2 : 1 : 0; this.mulaGiro += (tope(giro, -.3, .3) * (d > .8 ? 1 : 0) - this.mulaGiro) * Math.min(1, dt * 3);
    this.atasco = d > l + 3.5 ? this.atasco + dt : 0; this.mover(dt);
  }
  quieta(dt: number): void { this.v += tope(-this.v, -dt * 5, dt * 5); this.w *= Math.max(0, 1 - dt * 6); this.marcha = 0; this.mulaGiro *= Math.max(0, 1 - dt * 2); if (this.desboque > 0) { this.desboque -= dt; if (this.miedo > .5) this.v = -.7; } else if (this.miedo < .1 && this.mapa.suelo(this.x, this.y) === 'campo') this.come = 1; this.mover(dt); }
  private mover(dt: number): void {
    const ax = this.x, ay = this.y, aa = this.a, m = this.mapa; this.x += Math.cos(this.a) * this.v * dt; this.y += Math.sin(this.a) * this.v * dt; this.a += this.w * dt;
    for (let k = 0; k < 4; k++) { let toca = false; for (const [u, r] of [[.95, .26], [.35, .32], [-.5, .32]] as const) { const [px, py] = this.punto(u), c = m.contacto(px, py, r); if (!c) continue; toca = true; this.a += tope(((px - this.x) * c.ny - (py - this.y) * c.nx) * c.hondo, -.05, .05); this.x += c.nx * (c.hondo + .001); this.y += c.ny * (c.hondo + .001); if (k === 0 && (c.nx * Math.cos(this.a) + c.ny * Math.sin(this.a)) * Math.sign(this.v) < -.6) this.v *= Math.max(0, 1 - dt * 9); } if (!toca) break; }
    let mal = false; for (const u of [.95, .35, -.5]) if (m.contacto(...this.punto(u), .18)) mal = true;
    if (mal) { this.x = ax; this.y = ay; this.a = aa; this.v = 0; this.w = 0; } else if (!m.dentroZona(this.x, this.y, 60)) { this.x = ax; this.y = ay; this.v = 0; this.borde = 1; }
    this.esfuerzo += (Math.min(1, Math.abs(this.v) / 9 + tope(this.cuesta * 2, 0, .5)) - this.esfuerzo) * Math.min(1, dt * 2);
    const vm = Math.hypot(this.v, this.w * .8); this.cambia(Math.abs(this.v)); this.fase = (this.fase + dt * vm / this.ciclo(vm)) % 1; this.asentar(dt);
  }
  /** Paso, trote o galope, según lo que corre de verdad; con holgura, para que no cambie a cada instante. */
  aire: Aire = 'paso'; private duda = 0;
  private cambia(v: number): void { const [t, g] = CAMBIO[this.tipo], q: Aire = v > g + (this.aire === 'galope' ? -.35 : .15) ? 'galope' : v > t + (this.aire === 'paso' ? .15 : -.25) ? 'trote' : 'paso'; if (q === this.aire) { this.duda = 0; return; } /* Cambia al posar el pie izquierdo, no a media zancada */ if (this.duda++ && (this.fase < .12 || this.duda > 50)) { this.aire = q; this.duda = 0; } }
  ciclo(v: number): number { return largo(this.tipo, this.aire, v); }
  private asentar(dt: number): void { const m = this.mapa, [fx, fy] = this.punto(.5), [tx, ty] = this.punto(-.5), f = m.pie(fx, fy), t = m.pie(tx, ty), k = dt >= 1 ? 1 : Math.min(1, dt * 12); this.z += ((f + t) / 2 - m.barro(this.x, this.y) * .1 - this.z) * k; this.cuesta += (f - t - this.cuesta) * k; }
  /** Fuera del carro: nadie se queda dentro de la caja ni de las varas. */
  apartar(c: Carro): void { for (const u of [.8, -.4]) { const [px, py] = this.punto(u), dx = px - c.x, dy = py - c.y, ca = Math.cos(c.a), sa = Math.sin(c.a), p = dx * ca + dy * sa, q = -dx * sa + dy * ca; if (p < -1.65 || p > 3.9 || Math.abs(q) > 1.2) continue; const l = Math.min(p + 1.65, 1.2 - Math.abs(q)), [X, Y] = p + 1.65 < 1.2 - Math.abs(q) ? [-ca * l, -sa * l] : [-sa * l * Math.sign(q || 1), ca * l * Math.sign(q || 1)]; if (!this.mapa.contacto(this.x + X, this.y + Y, .2)) { this.x += X; this.y += Y; } } }
}
