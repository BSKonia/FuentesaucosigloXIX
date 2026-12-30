import * as THREE from 'three';
import type { Obra } from './interiores.ts';
import type { Acabado, V3 } from './villa.ts';
/** Imágenes de madera pintada de las iglesias: cabezas, manos y crucificado (herramientas/gente/tallas.py) y ropas con pliegues. Qué santos había, INV. */
export type Quien = 'barbado' | 'joven' | 'fraile' | 'virgen';
interface Pieza { p: number[]; f: number[]; c: number[] }
let T: Record<string, Pieza> | null = null;
/** Si no llega, las imágenes se quedan sin cabeza ni manos, pero el juego sigue. */
export async function traeTallas(): Promise<void> { const r = await fetch(`${import.meta.env.BASE_URL}gente/tallas.gzb`).catch(() => null); if (r?.ok && r.body && !(r.headers.get('content-type') ?? '').includes('html')) T = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json() as Record<string, Pieza>; }
/** De la pieza (adelante, arriba, lado) al mundo. */
type Lleva = (x: number, y: number, z: number) => V3;
/** ¿El cambio de ejes da la vuelta a las caras? */
const espejo = (f: Lleva): boolean => { const o = f(0, 0, 0), [a, b, c] = [f(1, 0, 0), f(0, 1, 0), f(0, 0, 1)].map((q) => new THREE.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2])); return a.cross(b).dot(c) < 0; };
export function pieza(o: Obra, nombre: string, f: Lleva, k: Acabado): void {
  const t = T?.[nombre]; if (!t) return; const v0 = o.M.p.length / 3, P: V3[] = [], C = t.c.map((h) => new THREE.Color(h)), da = espejo(f); for (let i = 0; i < t.p.length; i += 3) P.push(f(t.p[i] / 1e4, t.p[i + 1] / 1e4, t.p[i + 2] / 1e4));
  for (let i = 0; i < t.f.length; i += 3) { const a = t.f[i], b = t.f[i + (da ? 2 : 1)], c = t.f[i + (da ? 1 : 2)], u = (q: V3): [number, number] => [q[0] + q[2], q[1]]; o.M.tri(P[a], P[b], P[c], k, u(P[a]), u(P[b]), u(P[c]), [C[a], C[b], C[c]]); }
  o.liso.push([v0, o.M.p.length / 3]);
}
/** Paño: superficie de `n` por `m` pasos; `col` da el acabado de cada paso, para las orlas. */
function pano(o: Obra, f: Lleva, n: number, m: number, q: (i: number, j: number) => [number, number, number], col: (i: number, j: number) => Acabado, hueco?: (i: number, j: number) => number): void {
  const v0 = o.M.p.length / 3, G = Array.from({ length: (n + 1) * (m + 1) }, (_, x) => f(...q(x % (n + 1), Math.floor(x / (n + 1))))), da = espejo(f);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, L = [G[a], G[a + n + 1], G[a + n + 2], G[a + 1]], K = col(i, j); if (!hueco) { if (da) L.reverse(); o.M.cuad(L[0], L[1], L[2], L[3], K); continue; }
    const C = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => K.col.clone().multiplyScalar(hueco(a, b))), u = (q: V3): [number, number] => [q[0] + q[2], q[1]]; if (da) { L.reverse(); C.reverse(); } o.M.tri(L[0], L[1], L[2], K, u(L[0]), u(L[1]), u(L[2]), [C[0], C[1], C[2]]); o.M.tri(L[0], L[2], L[3], K, u(L[0]), u(L[2]), u(L[3]), [C[0], C[2], C[3]]); } o.liso.push([v0, o.M.p.length / 3]);
}
const en = (t: number, L: readonly (readonly number[])[], k: number): number => { let i = 0; while (i < L.length - 2 && t > L[i + 1][0]) i++; const a = L[i], b = L[i + 1], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), s = u * u * (3 - 2 * u); return a[k] + (b[k] - a[k]) * s; };
/** Altura, medio ancho y medio fondo, en partes de la altura de la imagen. */
const CUERPO = [[0, .155, .125], [.1, .142, .115], [.3, .125, .10], [.45, .118, .092], [.58, .128, .09], [.66, .125, .082], [.70, .085, .065], [.735, .034, .04], [.75, .03, .036]] as const;
const VELO = [[.60, .15, .115], [.68, .135, .10], [.735, .092, .088], [.78, .079, .092], [.85, .077, .096], [.90, .062, .080], [.928, .036, .05], [.94, .002, .003]] as const;
export interface Ropa { tunica: Acabado; manto: Acabado; orla: Acabado; piel: Acabado }
/** Una imagen de altura `h` con los pies en el origen de `f`. */
export function santo(o: Obra, quien: Quien, h: number, f: Lleva, r: Ropa, sem: number): void {
  const F: Lleva = (x, y, z) => f(x * h, y * h, z * h), PI = Math.PI, cos = Math.cos, sin = Math.sin, s7 = sem * 1.7;
  // Pliegues hondos abajo y casi nada en el pecho
  const pl = (a: number, y: number, q: number): number => (sin(a * 7 + s7 + q + sin(y * 9 + s7) * .5) * .6 + sin(a * 13 - s7 * 2 + y * 5) * .3 + sin(a * 4 + q) * .35) * .030 * Math.max(.12, 1 - y / .62);
  const vuelta = (L: readonly (readonly number[])[], a: number, y: number, mas: number, plie: number, dx = 0): [number, number, number] => { const e = 1 + (plie ? pl(a, y, plie) / .12 : 0); return [cos(a) * (en(y, L, 2) + mas) * e + dx, y, sin(a) * (en(y, L, 1) + mas) * e]; };
  pano(o, F, 44, 18, (i, j) => vuelta(CUERPO, i / 44 * 2 * PI, j / 18 * .75, 0, 1), (_, j) => j ? r.tunica : r.orla, (i, j) => .84 + 17 * pl(i / 44 * 2 * PI, j / 18 * .75, 1));
  { const n = 40, m = 15, y1 = quien === 'virgen' ? .67 : .715; pano(o, F, n, m, (i, j) => { const y = .035 + (y1 - .035) * j / m, ab = quien === 'fraile' ? .5 : .78 - .42 * j / m, a = ab + (2 * PI - 2 * ab) * i / n; return vuelta(CUERPO, a, y, .017 + .006 * (1 - j / m), 3); }, (i, j) => i === 0 || i === n - 1 || !j ? r.orla : r.manto, (i, j) => { const y = .035 + (y1 - .035) * j / m, ab = quien === 'fraile' ? .5 : .78 - .42 * j / m; return .88 + 17 * pl(ab + (2 * PI - 2 * ab) * i / n, y, 3); }); }
  if (quien === 'virgen') { const n = 26, m = 14; pano(o, F, n, m, (i, j) => { const y = .60 + .34 * j / m, ab = y < .73 ? .95 : 1.12 - .5 * Math.max(0, y - .85) / .09, a = ab + (2 * PI - 2 * ab) * i / n, q = vuelta(VELO, a, y, .003 * sin(a * 9 + y * 20), 0, y > .74 ? .022 : .022 * (y - .60) / .14); return q; }, (i, j) => i === 0 || i === n - 1 || !j ? r.orla : r.manto); }
  if (quien === 'fraile') pano(o, F, 24, 4, (i, j) => { const a = i / 24 * 2 * PI, w = j / 4 * PI; return [cos(a) * (.066 + .022 * cos(w)) - .012, .705 + .026 * sin(w), sin(a) * (.082 + .022 * cos(w))]; }, () => r.manto);   // capucha echada atrás
  // Brazos: mangas anchas y las manos juntas
  for (const q of [-1, 1]) { const E = [[0, .655, .112], [.035, .475, .148], [.142, .548, .020]], ra = [.036, .043, .029]; pano(o, F, 12, 10, (i, j) => { const t = j / 10 * 2, k = Math.min(1, Math.floor(t)), u = t - k, a = E[k], b = E[k + 1], c = a.map((v, x) => v + (b[x] - v) * u), d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], (b[2] - a[2])).normalize(), n1 = new THREE.Vector3(1, .2, 0).cross(d).normalize(), n2 = d.clone().cross(n1), w = i / 12 * 2 * PI * q, R = (ra[k] + (ra[k + 1] - ra[k]) * u) * (1 + .09 * sin(w * 4 + t * 7)); return [c[0] + (n1.x * cos(w) + n2.x * sin(w)) * R, c[1] + (n1.y * cos(w) + n2.y * sin(w)) * R, (c[2] + (n1.z * cos(w) + n2.z * sin(w)) * R) * q]; }, (_, j) => j > 8 ? r.orla : r.manto);
    pieza(o, 'mano', (x, y, z) => F(.150 - x * .5 + y * .16, .535 + y * .62, q * (.0125 - z * (z > 0 ? .28 : .6))), r.piel); }
  pieza(o, quien, (x, y, z) => F(x * .68, .732 + y * .68, z * .68), r.piel);
}
