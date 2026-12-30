/** La mula y el carro de varas. Van unidos por las varas: giran sobre el eje y la mula se desplaza de lado para orientar.
 *  Se le pide algo a la mula; ella responde con retraso y según puede. Masas y fuerzas, INV con orden de magnitud real (A-04). */
import type { Mapa } from './mapa.ts';

export const MARCHAS = ['atrás', 'parada', 'paso', 'paso vivo', 'trote'] as const;
const VEL = [-0.55, 0, 1.4, 2.0, 3.2];
const G = 9.81, MULA = 400, LARGO = 2.75;
export const CARRO = { ancho: 1.6, rueda: .65, vacio: 350 };
export interface Orden { giro: number; marcha?: -1 | 1; so?: boolean; animo?: boolean; empuje?: number; sigue?: boolean }
export type Aviso = 'roza' | 'rehusa' | 'no-cabe' | 'atascado' | 'sale-del-barro' | 'arranca' | 'para' | 'limite';
/** Círculos de choque: adelante, izquierda, radio, ¿es la mula? */
const BULTO: [number, number, number, boolean][] = [[0, .72, .1, false], [0, -.72, .1, false], [-1.15, .6, .1, false], [-1.15, -.6, .1, false], [1.05, .55, .1, false], [1.05, -.55, .1, false], [2, 0, .36, true], [2.9, 0, .34, true], [3.75, 0, .22, true]];

export class Carro {
  x = 0; y = 0; z = 0; a = 0; v = 0; w = 0;
  marcha = 0; private pedida = 0; private espera = 0;
  /** Lo cambian los animales (cuadra.ts). Con la mula enganchada y descansada valen esto y el manejo es el de siempre. */
  enganchada = true; brio = 1;
  carga = 300; hundido = 0; atascado = false;
  /** Cuánto se vuelve la mula respecto al carro, para dibujarla. */
  mulaGiro = 0; esfuerzo = 0; animoT = 0; fase = 0;
  ruedaI = 0; ruedaD = 0; cabeceo = 0; balanceo = 0; botes = 0;
  suelo: 'camino' | 'calle' | 'campo' = 'camino'; barro = 0; roce = 0;
  avisos: Aviso[] = [];
  private calle = -1; private quieto = 0;
  private readonly mapa: Mapa;
  constructor(mapa: Mapa, x: number, y: number, a: number) { this.mapa = mapa; this.x = x; this.y = y; this.a = a; this.asentar(1); }

  get masa(): number { return CARRO.vacio + this.carga; }
  punto(ade: number, izq: number): [number, number] { const c = Math.cos(this.a), s = Math.sin(this.a); return [this.x + c * ade - s * izq, this.y + s * ade + c * izq]; }

  paso(dt: number, o: Orden): void {
    const m = this.mapa;
    if (!this.enganchada) { this.v = this.w = 0; this.marcha = this.pedida = 0; this.esfuerzo = 0; this.asentar(dt); return; }
    // Órdenes: la mula tarda algo en obedecer
    if (o.so) { if (this.pedida > 0 || this.v > .05) { this.pedida = 0; this.espera = .3; } }
    else if (o.marcha) { this.pedida = Math.max(-1, Math.min(3, this.pedida + o.marcha)); this.espera = .35; }
    if (o.animo) { this.animoT = 2.6; if (this.pedida < 1) { this.pedida = 1; this.espera = .25; } }
    this.animoT = Math.max(0, this.animoT - dt);
    if (this.marcha !== this.pedida && (this.espera -= dt) <= 0) { const antes = this.marcha; this.marcha = this.pedida; if (!antes && this.marcha) this.avisos.push('arranca'); if (antes && !this.marcha) this.avisos.push('para'); }

    // Terreno bajo las ruedas y la mula
    const [ix, iy] = this.punto(0, .72), [dx, dy] = this.punto(0, -.72), [mx, my] = this.punto(LARGO, 0);
    const zi = m.altura(ix, iy), zd = m.altura(dx, dy), zm = m.altura(mx, my), pend = (zm - (zi + zd) / 2) / LARGO;
    this.suelo = m.suelo(this.x, this.y); this.barro = Math.max(m.barro(ix, iy), m.barro(dx, dy));

    // Dirección: riendas o, si no se tocan, la costumbre de la mula de seguir el camino
    let giro = Math.max(-1, Math.min(1, o.giro));
    if (Math.abs(giro) < .04 && this.marcha > 0 && o.sigue !== false) giro = this.seguir();
    const lento = 1 - .35 * Math.abs(giro);
    let vo = VEL[this.marcha + 1] * (this.marcha > 0 ? lento * (1 - Math.min(.45, Math.max(0, pend) * 3)) : 1);
    if (this.suelo === 'campo') vo *= .8;
    if (this.brio < 1 && this.marcha > 0) vo *= this.brio;
    // Ve el muro antes de darse
    const [hx, hy] = this.punto(4.7, 0); if (this.marcha > 0 && m.contacto(hx, hy, .3)) vo = Math.min(vo, .7);

    // Fuerzas
    const Mt = this.masa + MULA, N = this.masa * G;
    let rod = this.suelo === 'camino' ? .035 : this.suelo === 'calle' ? .03 : .085;
    if (this.barro > 0) {
      if (Math.abs(this.v) < .25) this.hundido = Math.min(1, this.hundido + dt * .05 * this.barro);
      rod += this.barro * (.3 + .12 * this.hundido);
    } else this.hundido = Math.max(0, this.hundido - dt * .5);
    const roz = rod * N, cuesta = Mt * G * pend;
    const fuerte = this.animoT > 0 ? 2500 : 1500, tope = Math.min(fuerte, (this.animoT > 0 ? 2600 : 1500) / Math.max(.4, Math.abs(this.v)));
    let tiro = 0;
    if (this.marcha !== 0 || Math.abs(this.v) > .02) tiro = Math.max(this.v > 0 ? -1100 : -900, Math.min(tope, (vo - this.v) * Mt * 1.5 + cuesta + (this.marcha > 0 ? roz : this.marcha < 0 ? -roz : 0)));
    const ayuda = this.marcha > 0 ? (o.empuje ?? 0) : 0, F = tiro + ayuda - cuesta;
    if (this.marcha === 0 && Math.abs(this.v) < .06) this.v = 0;                 // la mula aguanta el carro en la cuesta
    else if (Math.abs(this.v) < .03 && Math.abs(F) <= roz) this.v = 0;
    else { const s = Math.sign(this.v || F), nv = this.v + (F - s * roz) / Mt * dt; this.v = s * nv < 0 && Math.abs(F) <= roz ? 0 : nv; }
    this.esfuerzo += (Math.min(1, Math.abs(tiro) / 1500) - this.esfuerzo) * Math.min(1, dt * 3);

    const clavado = this.marcha > 0 && this.v < .05 && this.barro > .1;
    this.quieto = clavado ? this.quieto + dt : 0;
    if (this.quieto > 1.2 && !this.atascado) { this.atascado = true; this.avisos.push('atascado'); }
    if (this.atascado && this.barro < .08) { this.atascado = false; this.avisos.push('sale-del-barro'); }

    // Giro: cuanto más despacio, más cerrado; casi parada puede volverse sobre las ruedas
    const av = Math.abs(this.v), wm = av < .15 ? (this.barro > .1 ? .05 : .2) : Math.min(.4, .2 + .2 * av) * (this.marcha === 3 ? .85 : 1);
    this.w += (giro * wm * (this.v < -.05 ? -1 : 1) - this.w) * Math.min(1, dt / .38);
    if (Math.abs(this.w) < 1e-4) this.w = 0;
    this.mulaGiro += (Math.max(-.3, Math.min(.3, giro * .28)) - this.mulaGiro) * Math.min(1, dt * 3.5);

    const ax = this.x, ay = this.y, aa = this.a;
    this.x += Math.cos(this.a + this.w * dt / 2) * this.v * dt; this.y += Math.sin(this.a + this.w * dt / 2) * this.v * dt; this.a += this.w * dt;
    this.chocar(dt, ax, ay, aa);

    if (!this.mapa.dentroZona(this.x, this.y, 80)) { this.x = ax; this.y = ay; this.a = aa; this.v = this.w = 0; if (this.marcha) this.avisos.push('limite'); this.marcha = this.pedida = 0; }

    const vi = this.v - this.w * .72, vd = this.v + this.w * .72;
    this.ruedaI += vi * dt / CARRO.rueda; this.ruedaD += vd * dt / CARRO.rueda;
    const vm = Math.hypot(this.v, this.w * LARGO); this.fase = (this.fase + dt * vm / (this.marcha === 3 ? 2.3 : 1.55 + .1 * vm)) % 1;
    this.asentar(dt);
  }

  private seguir(): number {
    const m = this.mapa, c = Math.cos(this.a), s = Math.sin(this.a), [px, py] = this.punto(1.6, 0);
    let q = this.calle >= 0 ? m.cercaCalle(px, py, 4.5, this.calle) : null;
    const vale = (r: typeof q): boolean => !!r && Math.abs(r.tx * c + r.ty * s) > .72;
    const quedan = (r: NonNullable<typeof q>): number => r.tx * c + r.ty * s > 0 ? m.largos[r.calle] - r.s : r.s;
    if (!vale(q) || quedan(q!) < 2.5) {
      this.calle = -1; q = null; let mejor = .72;
      m.villa.calles.forEach((_, i) => { const r = m.cercaCalle(px, py, 5, i); if (!r || quedan(r) < 6) return; const al = Math.abs(r.tx * c + r.ty * s) - r.d * .04; if (al > mejor) { mejor = al; q = r; } });
      if (!q) return 0; this.calle = (q as { calle: number }).calle;
    }
    const sen = q!.tx * c + q!.ty * s > 0 ? 1 : -1, [ox, oy] = m.puntoEn(q!.calle, Math.min(m.largos[q!.calle], q!.s + sen * (4 + Math.abs(this.v) * 1.2)));
    let e = Math.atan2(oy - this.y, ox - this.x) - this.a; e = Math.atan2(Math.sin(e), Math.cos(e));
    return Math.max(-.85, Math.min(.85, e * 2.2));
  }

  private chocar(dt: number, ax: number, ay: number, aa: number): void {
    let roce = 0, frente = false, lados = 0;
    for (let k = 0; k < 5; k++) {
      let toca = false;
      for (const [ade, izq, r, mula] of BULTO) {
        const [px, py] = this.punto(ade, izq), c = this.mapa.contacto(px, py, r); if (!c) continue;
        toca = true; const f = c.nx * Math.cos(this.a) + c.ny * Math.sin(this.a);
        if (k === 0) { roce = Math.max(roce, Math.min(1, c.hondo * 30)); if (f * Math.sign(this.v || 1) < -.62) frente = true; if (!mula && Math.abs(izq) > .7) lados |= izq > 0 ? 1 : 2; }
        const brazo = (px - this.x) * c.ny - (py - this.y) * c.nx;     // el muro empuja y hace girar
        this.a += Math.max(-.03, Math.min(.03, brazo * c.hondo / (1.2 + brazo * brazo)));
        const e = c.hondo / (1 + brazo * brazo * .5) + .001; this.x += c.nx * e; this.y += c.ny * e;
      }
      if (!toca) break;
    }
    let mal = 0; for (const [ade, izq, r] of BULTO) mal = Math.max(mal, this.mapa.contacto(...this.punto(ade, izq), r)?.hondo ?? 0);
    if (mal > .04) { this.x = ax; this.y = ay; this.a = aa; frente = true; }
    if (frente && Math.abs(this.v) > .02) {
      if (Math.abs(this.v) > .12 || this.marcha > 0) this.avisos.push(lados === 3 ? 'no-cabe' : 'rehusa');
      this.v = 0; this.w = 0; this.marcha = this.pedida = 0;
    } else if (roce) this.v *= Math.max(0, 1 - dt * 1.4);
    if (roce > .15 && this.roce < .05 && Math.abs(this.v) > .3) this.avisos.push('roza');
    this.roce += ((Math.abs(this.v) > .1 ? roce : 0) - this.roce) * Math.min(1, dt * 8);
  }

  asentar(dt: number): void {
    const m = this.mapa, h = (x: number, y: number): number => m.altura(x, y) - m.barro(x, y) * (.1 + .12 * this.hundido);
    const [ix, iy] = this.punto(0, .72), [dx, dy] = this.punto(0, -.72), [mx, my] = this.punto(LARGO, 0);
    const bache = (x: number, y: number): number => (Math.sin(x * 3.1 + y * 1.7) * Math.sin(y * 2.3 - x * 1.1) + .5 * Math.sin(x * 7.7 + 1) * Math.sin(y * 6.9)) * (this.suelo === 'campo' ? .035 : this.suelo === 'camino' ? .014 : .009);
    const zi = h(ix, iy) + bache(ix, iy), zd = h(dx, dy) + bache(dx, dy), k = Math.min(1, dt * 14), zz = (zi + zd) / 2;
    const antes = this.z; this.z += (zz - this.z) * (dt >= 1 ? 1 : k);
    this.botes += (Math.abs(this.z - antes) / Math.max(dt, .001) - this.botes) * Math.min(1, dt * 6);
    this.balanceo += (Math.atan2(zi - zd, 1.44) - this.balanceo) * (dt >= 1 ? 1 : k);
    this.cabeceo += (Math.atan2(m.altura(mx, my) - zz, LARGO) - this.cabeceo) * (dt >= 1 ? 1 : Math.min(1, dt * 6));
  }
}
