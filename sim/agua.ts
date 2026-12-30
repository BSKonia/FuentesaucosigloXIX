/** El agua que corre: cauces, la acequia del molino y por dónde se cruza. Lo usan el dibujo y el sonido. */
import type { Campo } from './campo.ts';
import type { Mapa, P2 } from './mapa.ts';
/** Un punto del cauce: posición, altura del agua, medio ancho y lo recorrido. */
export interface Corte { x: number; y: number; z: number; w: number; s: number; nx: number; ny: number }
export interface Ponton { x: number; y: number; z: number; a: number; an: number; lar: number }
/** Molino de rodezno: el agua entra por arriba, mueve una rueda tendida bajo el suelo y sale por un túnel (V-24, V-39). El trazado es INV; las cotas, del LiDAR: la fuente está a 804,5 m y el arroyo, a 803. */
export const ACEQUIA = { z: 805.09, puntos: [[61, -102.8], [56.5, -97], [54.5, -88], [58, -79], [64.6, -72.2]] as P2[] };
export const DESAGUE = { puntos: [[23, -66], [12, -62], [2, -55], [-9.5, -50]] as P2[] };
function corta(m: Mapa, pts: P2[], ancho: number, fija: number | null, sem: number): Corte[] {
  const q: P2[] = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.6)); for (let k = 0; k < n; k++) q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } q.push(pts[pts.length - 1]);
  for (let v = 0; v < 6; v++) for (let i = 1; i < q.length - 1; i++) q[i] = [(q[i - 1][0] + q[i][0] * 2 + q[i + 1][0]) / 4, (q[i - 1][1] + q[i][1] * 2 + q[i + 1][1]) / 4];   // las esquinas se redondean
  const o: Corte[] = []; let s = 0; q.forEach(([x, y], i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; if (i) s += Math.hypot(x - q[i - 1][0], y - q[i - 1][1]); const w = fija !== null ? ancho : ancho * (1 + .22 * Math.sin(s * .11 + sem) + .16 * Math.sin(s * .27 + sem * 2)); o.push({ x, y, z: fija ?? Math.max(m.altura(x, y), m.altura(x + nx * w, y + ny * w), m.altura(x - nx * w, y - ny * w)) + .05, w, s, nx, ny }); });
  if (fija === null) for (let v = 0; v < 4; v++) for (let i = 1; i < o.length - 1; i++) o[i].z = Math.max(o[i].z, (o[i - 1].z + o[i + 1].z) / 2);   // sin escalones: el agua no sube y baja con cada bache
  return o;
}
export const cauces = (m: Mapa, c: Campo): Corte[][] => c.d.arroyos.map((a, i) => corta(m, a.puntos, .8, null, i * 2 + 1));
export const acequia = (m: Mapa): Corte[] => corta(m, ACEQUIA.puntos, .3, ACEQUIA.z, 0);
export const desague = (m: Mapa): Corte[] => corta(m, DESAGUE.puntos, .5, null, 3);
/** Losas de piedra donde un camino cruza el agua. INV. */
export function pontones(m: Mapa, L: Corte[][], caminos: { puntos: P2[]; ancho?: number }[]): Ponton[] {
  const o: Ponton[] = []; for (const c of caminos) for (let i = 1; i < c.puntos.length; i++) { const [ax, ay] = c.puntos[i - 1], [bx, by] = c.puntos[i], dx = bx - ax, dy = by - ay; for (const q of L) for (let k = 1; k < q.length; k++) { const p = q[k - 1], r = q[k], ex = r.x - p.x, ey = r.y - p.y, D = dx * ey - dy * ex; if (Math.abs(D) < 1e-6) continue; const t = ((p.x - ax) * ey - (p.y - ay) * ex) / D, u = ((p.x - ax) * dy - (p.y - ay) * dx) / D; if (t < 0 || t > 1 || u < 0 || u > 1) continue; const x = ax + dx * t, y = ay + dy * t; if (o.some((z) => Math.hypot(z.x - x, z.y - y) < 7)) continue; const sen = Math.abs(D) / Math.hypot(dx, dy) / Math.hypot(ex, ey); o.push({ x, y, z: p.z, a: Math.atan2(dy, dx), an: Math.min(3.6, c.ancho ?? 3), lar: Math.min(4.5, (p.w + .55) / Math.max(.4, sen)) }); } } return o;
}
