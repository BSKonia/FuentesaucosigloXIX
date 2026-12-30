/** Sitio que hay detrás de una puerta. Lo usan las casas que se abren y el reparto de puertas, que las pone donde se pueda entrar. */
import type { Mapa, P2 } from './mapa.ts';
import type { Hueco } from './plantillas.ts';
import type { Puerta } from './puertas.ts';
export const enPoligono = (q: P2[], [x, y]: P2): boolean => { let d = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [ax, ay] = q[i], [bx, by] = q[j]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) d = !d; } return d; };
/** Sitio que hay detrás de una puerta, dentro de los muros de la casa. */
export function hueco(m: Mapa, casa: number, p: Puerta, /** Una tienda se conforma con menos fachada. */ estrecha = false): Hueco | null {
  const k = m.villa.casas[casa], q = k.p, alt = q.map(([x, y]) => m.altura(x, y)), alto = Math.min(p.al + .5, 2.75, alt.reduce((a, b) => a + b) / alt.length + k.h - p.z - .12); if (alto < 2.2) return null;
  const xy = (u: number, v: number): P2 => [p.x - p.ny * u - p.nx * v, p.y + p.nx * u - p.ny * v], cabe = (u: number, v: number): boolean => { const [x, y] = xy(u, v); return enPoligono(q, [x, y]); };
  let mejor: Hueco | null = null, nota = 0; const lados = (s: number, v1: number): number => { let u = p.an / 2 + .1; for (; u < 6; u += .1) for (let v = .3; v <= v1 + .42; v += .3) if (!cabe(s * (u + .45), v)) return u; return u; };
  for (const [v0, W, L] of [[4.4, 4.4, 2.4], [3.6, 3.4, 1.9], ...(estrecha ? [[3.6, 2, 1.2]] : [])]) { if (mejor) break;   // primero, una casa holgada; si no, una pequeña
  for (let v1 = v0; v1 <= 9.2; v1 += .4) { const a = lados(-1, v1), b = lados(1, v1); let ok = true; for (let u = -a; u <= b; u += .4) if (!cabe(u, v1 + .42)) ok = false; if (!ok) break; let A = a, B = b; const sobra = A + B - 6.2; if (sobra > 0) { const x = Math.min(sobra, Math.max(0, Math.min(A, B) - 1.6)); if (A < B) A -= x; else B -= x; const y = A + B - 6.2; if (y > 0) if (A > B) A -= y; else B -= y; } const n = Math.min(A + B, 5.8) * Math.min(v1, 8); if (A + B >= W && Math.max(A, B) >= L && n > nota) { nota = n; mejor = { u0: -Math.round(A * 20) / 20, u1: Math.round(B * 20) / 20, v1: Math.round(v1 * 20) / 20, alto, an: p.an }; } } } return mejor;
}
