import ritmo from '../datos/ritmo.json' with { type: 'json' };
import type { Mapa } from './mapa.ts';
import type { Carro } from './carro.ts';
import type { Bestia } from './bestia.ts';
/** Metros por segundo, andando y corriendo. En km/h, en datos/ritmo.json. */
const ANDA = ritmo.velocidades.andar / 3.6, CORRE = ritmo.velocidades.correr / 3.6;
/** Metros de una zancada, o sea, de dos pasos. */
export const zancada = (v: number): number => .75 + .45 * v;
/** El arriero a pie. */
export class Arriero {
  x = 0; y = 0; z = 0; a = 0; v = 0; vx = 0; vy = 0; fase = 0; enCarro = true; montado: Bestia | null = null;
  /** Sentado en un poyete o un escaño. Al andar se levanta y queda delante. */ sentado: { x: number; y: number; a: number; /** Hasta dónde sale al levantarse. */ sale?: number; /** Si es a una mesa donde sirven, de qué casa: una de `tiendas`, en datos/trato.json. */ mesa?: string } | null = null;
  /** Menos de 1 cuando tira de un animal que no quiere. */
  freno = 1;
  /** El de la villa o, en las bodegas, el de abajo. */ mapa: Mapa;
  private readonly arriba: Mapa; constructor(mapa: Mapa) { this.mapa = this.arriba = mapa; }
  /** ade e izq: lo que se pide, de -1 a 1. a: hacia dónde mira. */
  /** Mesas arrimadas a una pared, que les queda a la izquierda. */ rincones: readonly { x: number; y: number; a: number }[] = [];
  paso(dt: number, ade: number, izq: number, corre: boolean, carro: Carro): void {
    if (this.enCarro) { this.sentado = null; [this.x, this.y] = carro.punto(.95, .28); this.z = carro.z; this.v = 0; return; }
    if (this.montado) { this.v = 0; this.sentado = null; return; }
    if (this.sentado) { const s = this.sentado; this.v = this.vx = this.vy = 0; if (Math.hypot(ade, izq) < .3) { this.x = s.x; this.y = s.y; this.z = this.mapa.pie(s.x + Math.cos(s.a) * .4, s.y + Math.sin(s.a) * .4); return; } this.sentado = null; this.x = s.x + Math.cos(s.a) * (s.sale ?? .62); this.y = s.y + Math.sin(s.a) * (s.sale ?? .62); }
    const m = this.mapa, n = Math.hypot(ade, izq) || 1, q = Math.min(1, n), c = Math.cos(this.a), s = Math.sin(this.a);
    const barro = m.barro(this.x, this.y), vel = (corre ? CORRE : ANDA) * (ade < -.1 ? .7 : 1) * (1 - .45 * barro) * (m.suelo(this.x, this.y) === 'campo' ? .88 : 1) * q / n * this.freno;
    const k = Math.min(1, dt * (vel > ANDA * 1.05 ? 3.2 : 9)); this.vx += ((c * ade - s * izq) * vel - this.vx) * k; this.vy += ((s * ade + c * izq) * vel - this.vy) * k;
    this.x += this.vx * dt; this.y += this.vy * dt;
    for (let i = 0; i < 4; i++) { const t = m.contacto(this.x, this.y, .28); if (!t) break; this.x += t.nx * (t.hondo + .001); this.y += t.ny * (t.hondo + .001); }
    // Entre la pared y los que están sentados a una mesa no se cabe: se sale por el cabo
    if (this.mapa === this.arriba) for (const q of this.rincones) { const dx = this.x - q.x, dy = this.y - q.y; if (Math.abs(dx) > 2 || Math.abs(dy) > 2) continue; const c0 = Math.cos(q.a), s0 = Math.sin(q.a), u = dx * c0 + dy * s0, w = -dx * s0 + dy * c0; if (Math.abs(u) < 1.33 && w > 0 && w < 1.4) { const d = (u < 0 ? -1.33 : 1.33) - u; this.x += c0 * d; this.y += s0 * d; } }
    this.apartar(carro);
    if (m.contacto(this.x, this.y, .15)) { this.x -= this.vx * dt; this.y -= this.vy * dt; }
    if (!m.dentroZona(this.x, this.y, 60)) { this.x -= this.vx * dt; this.y -= this.vy * dt; }
    this.v = Math.hypot(this.vx, this.vy); this.fase += this.v * dt / zancada(this.v); this.z = m.pie(this.x, this.y);
  }
  private apartar(c: Carro): void {
    for (const [de, hasta, an] of [[-1.35, 1.25, 1.05], [1.25, 3.9, .62]] as const) {
      const dx = this.x - c.x, dy = this.y - c.y, u = dx * Math.cos(c.a) + dy * Math.sin(c.a), w = -dx * Math.sin(c.a) + dy * Math.cos(c.a);
      if (u <= de || u >= hasta || Math.abs(w) >= an) continue;
      const sal = [[u - de, 1], [hasta - u, 2], [an - Math.abs(w), 3]].sort((p, q) => p[0] - q[0])[0][1];
      [this.x, this.y] = c.punto(sal === 1 ? de : sal === 2 ? hasta : u, sal === 3 ? Math.sign(w || 1) * an : w);
    }
  }
  puedeSubir(c: Carro): boolean { const [x, y] = c.punto(.9, 0); return !this.enCarro && !this.montado && Math.hypot(this.x - x, this.y - y) < 2.3 && Math.abs(c.v) < .5; }
  juntoARueda(c: Carro): boolean { const [x, y] = c.punto(-.5, 0); return !this.enCarro && !this.montado && Math.hypot(this.x - x, this.y - y) < 1.9; }
  bajar(c: Carro): boolean {
    if (Math.abs(c.v) > 1.6) return false;
    for (const [u, w] of [[1.2, 1.35], [1.2, -1.35], [-1.8, 0], [3, 1.1], [3, -1.1]] as const) {
      const [x, y] = c.punto(u, w), [sx, sy] = c.punto(Math.max(u, -1), 0);
      if (this.mapa.contacto(x, y, .28) || this.mapa.corta(sx, sy, x, y)) continue;
      this.enCarro = false; this.x = x; this.y = y; this.z = this.mapa.pie(x, y); this.vx = this.vy = 0; return true;
    }
    return false;
  }
}
