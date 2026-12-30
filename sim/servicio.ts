/** Quien sirve la mesa de quien juega: viene andando con lo pedido, lo deja y se vuelve. En la calle sale por la puerta; dentro, lo hace quien ya está allí. */
import type { Mapa, P2 } from './mapa.ts';
import type { Caminos } from './caminos.ts';
import type { Interior } from './interiores.ts';
import type { Mesa } from './mesas.ts';
import type { Puerta } from './puertas.ts';
import type { Figura, Vida } from './vida.ts';
const V = 1.25, dif = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Camino corto entre muebles, por casillas de 20 cm, hasta donde mejor se alcanza `a` sin pisar a quien está sentado. */
export function rodeo(m: Mapa, de: P2, a: P2, cabe: (x: number, y: number) => boolean, G = .2): P2[] {
  const k = (i: number, j: number): string => `${i},${j}`, xy = (i: number, j: number): P2 => [de[0] + i * G, de[1] + j * G], de0 = new Map<string, string | null>([[k(0, 0), null]]), q: [number, number][] = [[0, 0]]; let g = 1e9, fin = k(0, 0);
  for (let n = 0; n < q.length && n < 6000; n++) { const [i, j] = q[n], [x, y] = xy(i, j), d = Math.hypot(x - a[0], y - a[1]); if (d > .62 && d < g - .02) { g = d; fin = k(i, j); if (d < .8) break; } for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const h = k(i + u, j + v); if (de0.has(h)) continue; const [X, Y] = xy(i + u, j + v); if (!cabe(X, Y) || m.contacto(X, Y, .2)) continue; de0.set(h, k(i, j)); q.push([i + u, j + v]); } }
  const r: P2[] = []; for (let c: string | null = fin; c; c = de0.get(c) ?? null) { const [i, j] = c.split(',').map(Number); r.unshift(xy(i, j)); }
  // Se quitan los puntos que sobran: en línea recta mientras no se roce nada
  const libre = (p: P2, s: P2): boolean => { const L = Math.hypot(s[0] - p[0], s[1] - p[1]), n = Math.ceil(L / .12); for (let i = 1; i < n; i++) { const x = p[0] + (s[0] - p[0]) * i / n, y = p[1] + (s[1] - p[1]) * i / n; if (!cabe(x, y) || m.contacto(x, y, .19)) return false; } return true; };
  const o: P2[] = [r[0]]; for (let i = 0; i < r.length - 1;) { let j = r.length - 1; while (j > i + 1 && !libre(r[i], r[j])) j--; o.push(r[j]); i = j; } return o;
}
export class Servicio {
  /** Puertas que tiene que dejar abiertas. */ readonly puertas = new Set<Puerta>(); /** Quien viene, y si trae algo todavía. */ quien: Figura | null = null; trae: string | null = null;
  private via: P2[] = []; private i = 0; private vuelve = false; private t = 0; /** Segundos sin avanzar: alguien le corta el paso. */ private atasco = 0; private mejor = 0; private paraI = -1; private antes: Partial<Figura> | null = null; private hecho: (() => void) | null = null; private mira: P2 = [0, 0]; private puerta: Puerta | null = null;
  private readonly m: Mapa; private readonly vida: Vida; private readonly red: Caminos;
  constructor(m: Mapa, vida: Vida, red: Caminos) { this.m = m; this.vida = vida; this.red = red; }
  get libre(): boolean { return !this.quien && !this.hecho; }
  /** Dentro de una casa: `f` es quien ya está allí sirviendo. */
  dentro(f: Figura, casa: Interior, a: P2, que: string, hecho: () => void): void { const antes = { x: f.x, y: f.y, z: f.z, a: f.a, gesto: f.gesto, lleva: f.lleva, descansa: f.descansa }; this.empieza(f, rodeo(this.m, [f.x, f.y], a, (x, y) => casa.dentro(x, y)), a, que, hecho); this.antes = antes; f.descansa = false; }
  /** En la calle: sale por la puerta de la casa. */
  fuera(p: Puerta, mesa: Mesa, a: P2, que: string, hecho: () => void): boolean {
    const r = mesa.sirve && this.red.ruta([p.x + p.nx * 1.1, p.y + p.ny * 1.1], mesa.sirve); if (!r) return false; r.unshift([p.x - p.nx * .7, p.y - p.ny * .7]); const f = this.vida.vecino('mujer', 'gente'); Object.assign(f, { x: r[0][0], y: r[0][1], z: this.m.altura(...r[0]), guiado: true, cuerpo: 'moza' }); this.puerta = p; this.empieza(f, r, a, que, hecho); return true;
  }
  /** Sin nadie que lo lleve: al cabo de un rato está en la mesa. */
  solo(que: string, hecho: () => void): void { this.trae = que; this.hecho = hecho; this.t = 3; }
  private empieza(f: Figura, via: P2[], mira: P2, que: string, hecho: () => void): void { this.quien = f; this.via = via; this.i = 1; this.vuelve = false; this.t = 0; this.mira = mira; this.trae = que; this.hecho = hecho; this.antes = null; f.gesto = 'andar'; f.lleva = que === 'vino' ? 'jarra' : undefined; }
  private acaba(): void { const f = this.quien!; if (this.antes) Object.assign(f, this.antes, { v: 0 }); else { const i = this.vida.figuras.indexOf(f); if (i >= 0) this.vida.figuras.splice(i, 1); f.vive = false; } this.quien = null; this.antes = null; this.puerta = null; this.hecho = null; this.trae = null; }
  /** `espera`: quien juega sigue a la mesa. */
  paso(dt: number, espera: boolean): void {
    this.puertas.clear(); if (!espera && this.hecho) { this.hecho = null; if (!this.quien) { this.trae = null; return; } if (this.trae && !this.vuelve) this.gira(); }
    const f = this.quien; if (!f) { if (this.hecho && (this.t -= dt) <= 0) { const h = this.hecho; this.hecho = null; this.trae = null; h(); } return; }
    if (f.vive === false || f.fuera && this.antes) { this.hecho?.(); this.acaba(); return; } if (this.puerta && Math.hypot(f.x - this.puerta.x, f.y - this.puerta.y) < 3) this.puertas.add(this.puerta);
    if (this.t > 0) { f.v = 0; f.a += dif(Math.atan2(this.mira[1] - f.y, this.mira[0] - f.x) - f.a) * Math.min(1, dt * 6); f.gesto = 'servir'; if ((this.t -= dt) < .7 && this.hecho) { const h = this.hecho; this.hecho = null; this.trae = null; h(); } if (this.t <= 0) this.gira(); return; }
    { const p = this.via[this.i], d = p ? Math.hypot(p[0] - f.x, p[1] - f.y) : 0; if (this.i !== this.paraI || d < this.mejor - .04) { this.mejor = d; this.paraI = this.i; this.atasco = 0; } else this.atasco += dt; }
    // Con quien juega en medio, sirve desde donde está; a la vuelta, si no puede pasar, se deja de porfiar
    if (this.atasco > .5) { this.atasco = 0; if (this.vuelve) this.i++; else if (Math.hypot(f.x - this.mira[0], f.y - this.mira[1]) < 1.7) this.i = this.via.length; else this.i = Math.min(this.i + 1, this.via.length); }
    const p = this.via[this.i]; if (!p) { if (this.vuelve) this.acaba(); else this.t = 1.6; return; }
    const dx = p[0] - f.x, dy = p[1] - f.y, d = Math.hypot(dx, dy), w = Math.min(d, V * dt); if (d > 1e-4) { f.x += dx / d * w; f.y += dy / d * w; f.a += dif(Math.atan2(dy, dx) - f.a) * Math.min(1, dt * 7); } if (d <= V * dt + 1e-4) this.i++; f.v = V; f.z = this.m.pie(f.x, f.y);
  }
  private gira(): void { const f = this.quien!; this.vuelve = true; this.t = 0; this.atasco = 0; const k = Math.min(this.i, this.via.length); this.via = this.via.slice(0, k).reverse(); this.i = 0; f.gesto = 'andar'; }
}
