/** Por dónde se anda a pie: de un sitio a otro por las calles, sin atravesar muros y sin dar rodeos de carro. */
import type { Mapa, P2 } from './mapa.ts';
export interface Senda { p: P2[]; s: number[]; largo: number }
export const senda = (p: P2[]): Senda => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, s, largo: s[s.length - 1] }; };
export function enSenda(q: Senda, s: number): { x: number; y: number; a: number } {
  let i = 1; while (i < q.p.length - 1 && q.s[i] < s) i++; const a = q.p[i - 1], b = q.p[i] ?? a, l = (q.s[i] ?? 0) - q.s[i - 1], t = l ? Math.max(0, Math.min(1, (s - q.s[i - 1]) / l)) : 0; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
const CEL = 6, celda = (i: number, j: number): number => i * 65536 + j;
export class Caminos {
  private readonly m: Mapa; readonly n: P2[] = []; private readonly v: [number, number][][] = []; private readonly h = new Map<number, number[]>();
  constructor(m: Mapa) {
    this.m = m; m.villa.calles.forEach((c, k) => { const L = m.largos[k], N = Math.max(1, Math.round(L / 2)), i0 = this.n.length; void c; for (let i = 0; i <= N; i++) { this.n.push(m.puntoEn(k, L * i / N)); this.v.push([]); if (i) this.une(i0 + i - 1, i0 + i, 1); } });
    this.n.forEach((p, i) => { const k = celda(Math.floor(p[0] / CEL), Math.floor(p[1] / CEL)); const l = this.h.get(k); if (l) l.push(i); else this.h.set(k, [i]); });
    // Los finales de calle no siempre tocan la siguiente: se unen más lejos, si se ve despejado
    let o = 0; m.villa.calles.forEach((_, k) => { const b = o + Math.max(1, Math.round(m.largos[k] / 2)); for (const i of [o, b]) for (const j of this.cerca(this.n[i], 22)) if ((j < o || j > b) && this.libre(this.n[i], this.n[j], .4)) this.une(i, j, 1.05); o = b + 1; });
    this.n.forEach((p, i) => { for (const j of this.cerca(p, 6)) if (j > i + 1 && this.libre(p, this.n[j], .4)) this.une(i, j, 1.05); });
  }
  private une(i: number, j: number, k: number): void { const d = Math.hypot(this.n[i][0] - this.n[j][0], this.n[i][1] - this.n[j][1]) * k; this.v[i].push([j, d]); this.v[j].push([i, d]); }
  private cerca([x, y]: P2, r: number): number[] { const o: number[] = []; for (let i = Math.floor((x - r) / CEL); i <= Math.floor((x + r) / CEL); i++) for (let j = Math.floor((y - r) / CEL); j <= Math.floor((y + r) / CEL); j++) { const l = this.h.get(celda(i, j)); if (l) for (const k of l) { const dx = this.n[k][0] - x, dy = this.n[k][1] - y; if (dx <= r && dx >= -r && dy <= r && dy >= -r && Math.hypot(dx, dy) <= r) o.push(k); } } return o; }
  /** ¿Cabe una persona en línea recta? */
  libre(a: P2, b: P2, r: number): boolean { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), N = Math.max(1, Math.ceil(l / .35)); for (let i = 0; i <= N; i++) if (this.m.contacto(a[0] + (b[0] - a[0]) * i / N, a[1] + (b[1] - a[1]) * i / N, r)) return false; return !this.m.corta(a[0], a[1], b[0], b[1]); }
  /** Punto de calle por el que se entra en la red desde un sitio, o -1. */
  nudo(p: P2, lejos = 45): number { for (const R of [10, 25, 45, 120, 320]) { if (R > lejos) break; const o = this.cerca(p, R).map((k): [number, number] => [Math.hypot(this.n[k][0] - p[0], this.n[k][1] - p[1]), k]).sort((a, b) => a[0] - b[0]); for (const [, k] of R > 120 ? o.filter((_, i) => i < 80 || i % 9 === 0) : o.slice(0, 80)) if (this.libre(p, this.n[k], .32)) return k; } return -1; }
  /** Distancia de toda la red a un punto y por dónde se va. Un árbol por destino sirve a todo el que va o vuelve. */
  arbol(raiz: number): { D: Float32Array; de: Int32Array } {
    const D = new Float32Array(this.n.length).fill(Infinity), de = new Int32Array(this.n.length).fill(-1), M: [number, number][] = [[0, raiz]]; D[raiz] = 0;
    while (M.length) { const [d, k] = M[0], u = M.pop()!; if (M.length) { M[0] = u; for (let i = 0; ;) { let j = i * 2 + 1; if (j >= M.length) break; if (j + 1 < M.length && M[j + 1][0] < M[j][0]) j++; if (M[i][0] <= M[j][0]) break; [M[i], M[j]] = [M[j], M[i]]; i = j; } } if (d > D[k] + 1e-3) continue;
      for (const [j, e] of this.v[k]) { const q = Math.fround(d + e); if (q >= D[j]) continue; D[j] = q; de[j] = k; let i = M.push([q, j]) - 1; while (i) { const h = (i - 1) >> 1; if (M[h][0] <= M[i][0]) break; [M[h], M[i]] = [M[i], M[h]]; i = h; } } }
    return { D, de };
  }
  /** Por dónde entrar en la red para llegar antes a la raíz del árbol, contando lo que se anda hasta allí, o -1. */
  entrada(p: P2, D: Float32Array, lejos = 120): number { for (const R of [22, 45, 120]) { if (R > lejos) break; const o = this.cerca(p, R).filter((k) => D[k] < Infinity).map((k): [number, number] => [Math.hypot(this.n[k][0] - p[0], this.n[k][1] - p[1]) * 1.05 + D[k], k]).sort((a, b) => a[0] - b[0]); for (const [, k] of o) if (this.libre(p, this.n[k], .32)) return k; } return -1; }
  /** Ruta a pie hasta un sitio: por las calles hasta la raíz del árbol y de ahí, por `fin`, a campo abierto. Quien ya va por ese último tramo sigue por él. Null si no hay por dónde entrar. */
  camino(p: P2, raiz: number, A: { D: Float32Array; de: Int32Array }, fin: readonly P2[]): P2[] | null {
    const C = [this.n[raiz], ...fin]; let mejor = 7, r: P2[] | null = null;
    for (let i = 1; i < C.length; i++) { const [x, y] = C[i - 1], dx = C[i][0] - x, dy = C[i][1] - y, L = Math.hypot(dx, dy); if (L < 20) continue; const u = ((p[0] - x) * dx + (p[1] - y) * dy) / L / L; if (u > 1 || u < (i === 1 ? 3 / L : 0)) continue; const q: P2 = [x + dx * u, y + dy * u], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < mejor && this.libre(p, q, .29)) { mejor = d; r = [p, q, ...C.slice(i)]; } }
    if (r) return r; const k = this.entrada(p, A.D); if (k < 0) return null; r = [p]; for (let i = k; i >= 0; i = A.de[i]) r.push(this.n[i]); r.push(...fin); return r;
  }
  /** Hacia dónde andar para seguir una ruta que empieza en R[0]: lo más lejos que se ve de ella, sin pasar de `alcance` metros de camino. */
  rumbo(p: P2, R: readonly P2[], alcance = 24): P2 {
    // Desde dónde se cuenta: el punto de la ruta que se tiene al lado. En un tramo largo, el último nudo queda atrás
    let m: P2 = R[1] ?? R[0], s0 = 0, cerca = Math.hypot(m[0] - p[0], m[1] - p[1]), l = 0;
    for (let i = 2; i < R.length; i++) { const [x, y] = R[i - 1], dx = R[i][0] - x, dy = R[i][1] - y, L = Math.hypot(dx, dy) || 1, u = Math.max(0, Math.min(1, ((p[0] - x) * dx + (p[1] - y) * dy) / L / L)), q: P2 = [x + dx * u, y + dy * u], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 40 && i > 3) break; if (d < cerca - .05 && this.libre(p, q, .29)) { cerca = d; s0 = l + L * u; m = q; } l += L; }
    l = 0; for (let i = 2; i < R.length && l < s0 + alcance; i++) { const [x, y] = R[i - 1], dx = R[i][0] - x, dy = R[i][1] - y, L = Math.hypot(dx, dy), N = Math.max(1, Math.ceil(L / 1.5)); for (let k = 1; k <= N && l + L * k / N <= s0 + alcance; k++) { if (l + L * k / N <= s0) continue; const q: P2 = [x + dx * k / N, y + dy * k / N]; if (this.libre(p, q, .29)) m = q; } l += L; }
    return m;
  }
  /** Quita los pasos que ha cortado un muro puesto después: puestos del mercado y mesas. */
  poda(r = .32): number { let n = 0; this.v.forEach((l, i) => { const q = l.filter(([j]) => this.libre(this.n[i], this.n[j], r)); n += l.length - q.length; this.v[i] = q; }); return n; }
  /** De un nudo a otro por el árbol de un sitio, sin pasar dos veces por el mismo tramo. */
  entre(a: number, b: number, de: Int32Array): P2[] { const A: number[] = [], B: number[] = []; for (let k = a; k >= 0; k = de[k]) A.push(k); for (let k = b; k >= 0; k = de[k]) B.push(k); while (A.length > 1 && B.length > 1 && A[A.length - 2] === B[B.length - 2]) { A.pop(); B.pop(); } if (A[A.length - 1] === B[B.length - 1]) B.pop(); return [...A, ...B.reverse()].map((k) => this.n[k]); }
  /** Quita esquinas: une puntos que se ven, con holgura a los muros. */
  alisa(p: P2[], salto = 9): P2[] { const o: P2[] = [p[0]]; for (let i = 0; i < p.length - 1;) { let j = i + 1; for (let k = Math.min(p.length - 1, i + salto); k > i + 1; k = i + ((k - i) >> 1)) if (this.libre(p[i], p[k], .55)) { j = k; break; } o.push(p[j]); i = j; } return o; }
  /** Puntos de paso entre dos sitios al aire libre, o null si no hay por dónde. */
  ruta(a: P2, b: P2): P2[] | null {
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 45 && this.libre(a, b, .4)) return [a, b];
    const ata = (p: P2): [number, number][] => { for (const R of [14, 45, 90]) { const o = this.cerca(p, R).filter((k) => this.libre(p, this.n[k], .3)).map((k): [number, number] => [k, Math.hypot(this.n[k][0] - p[0], this.n[k][1] - p[1]) * 1.1]); if (o.length) return o; } return []; };
    const D = new Float64Array(this.n.length).fill(Infinity), de = new Int32Array(this.n.length).fill(-1), fin = new Map(ata(b)), mont: [number, number][] = [];
    const mete = (k: number, d: number, p: number): void => { if (d >= D[k]) return; D[k] = d; de[k] = p; let i = mont.push([d, k]) - 1; while (i) { const q = (i - 1) >> 1; if (mont[q][0] <= mont[i][0]) break; [mont[q], mont[i]] = [mont[i], mont[q]]; i = q; } };
    for (const [k, d] of ata(a)) mete(k, d, -1); let mejor = Infinity, ult = -1;
    while (mont.length) { const [d, k] = mont[0], u = mont.pop()!; if (mont.length) { mont[0] = u; for (let i = 0; ;) { let j = i * 2 + 1; if (j >= mont.length) break; if (j + 1 < mont.length && mont[j + 1][0] < mont[j][0]) j++; if (mont[i][0] <= mont[j][0]) break; [mont[i], mont[j]] = [mont[j], mont[i]]; i = j; } } if (d > D[k]) continue; if (d >= mejor) break; const f = fin.get(k); if (f !== undefined && d + f < mejor) { mejor = d + f; ult = k; } for (const [j, e] of this.v[k]) mete(j, d + e, k); }
    if (ult < 0) return null; const p: P2[] = [b]; for (let k = ult; k >= 0; k = de[k]) p.push(this.n[k]); p.push(a); p.reverse();
    // Acorta por donde se ve despejado, con holgura a los muros
    const o: P2[] = [p[0]]; for (let i = 0; i < p.length - 1;) { let j = i + 1; for (let k = Math.min(p.length - 1, i + 16); k > i + 1; k--) if (this.libre(p[i], p[k], .55)) { j = k; break; } o.push(p[j]); i = j; } return o;
  }
}
