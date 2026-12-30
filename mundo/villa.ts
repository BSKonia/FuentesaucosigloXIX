import { CUADRAS, PORTAL } from '../sim/plumillas.ts';
import { enTramo } from '../sim/tramo.ts';
import * as THREE from 'three';
import { az, fachadas } from '../sim/puertas.ts';
import { muroDe, type Fabrica } from '../sim/muros.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mapa, type P2, type Volumen } from '../sim/mapa.ts';
import type { Taller } from './barrios.ts';
import { CAPA, materialAlero, materialVilla, type Texturas } from './materiales.ts';

/** La villa: casas con huecos de verdad, tejados con alero, soportales, iglesias, fuente y tapias. */
export interface Acabado { capa: number; bajo?: number; desgaste?: number; col: THREE.Color }
export type V3 = [number, number, number];
export class Malla {
  // Memoria reservada, que se dobla al llenarse: con listas corrientes, levantar la villa costaba el triple
  private n = 0; private P: Float64Array; private C: Uint8Array; private D: Uint8Array; private U: Float64Array;
  constructor(cabe = 96) { this.P = new Float64Array(cabe * 3); this.C = new Uint8Array(cabe * 3); this.D = new Uint8Array(cabe * 4); this.U = new Float64Array(cabe * 2); }
  /** Posiciones puestas hasta ahora. */
  get p(): Float64Array { return this.P.subarray(0, this.n * 3); }
  /** Repinta vértices ya puestos, para que un color pase a otro sin escalones. */
  tiñe(a: number, b: number, f: (x: number, y: number, z: number) => THREE.Color): void { for (let i = a; i < b; i++) { const c = f(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]); this.C[i * 3] = c.r * 255; this.C[i * 3 + 1] = c.g * 255; this.C[i * 3 + 2] = c.b * 255; } }
  private crece(): void { const k = this.P.length / 3 * 2, a = new Float64Array(k * 3), b = new Uint8Array(k * 3), c = new Uint8Array(k * 4), d = new Float64Array(k * 2); a.set(this.P); b.set(this.C); c.set(this.D); d.set(this.U); this.P = a; this.C = b; this.D = c; this.U = d; }
  private pon(v: V3, u: P2, r: number, g: number, b: number, k: Acabado): void {
    const n = this.n++, i = n * 3, j = n * 4; this.P[i] = v[0]; this.P[i + 1] = v[1]; this.P[i + 2] = v[2]; this.C[i] = r; this.C[i + 1] = g; this.C[i + 2] = b; this.U[n * 2] = u[0]; this.U[n * 2 + 1] = u[1];
    this.D[j] = k.capa; this.D[j + 1] = k.bajo ?? 1; this.D[j + 2] = k.desgaste ?? 0; this.D[j + 3] = Math.max(0, Math.min(255, (v[1] - this.suelo(v[0], v[2])) * 20));
  }
  /** Rejas, canes y barrotes van aparte: solo se dibujan de cerca. */
  menudo: Malla | null = null;
  private suelo: (x: number, z: number) => number = () => -99;
  /** Desde aquí, la altura sobre el suelo se mide con esta función: sirve para ensuciar los bajos. */
  sobre(f: ((x: number, z: number) => number) | null): this { this.suelo = f ?? ((): number => -99); this.menudo?.sobre(f); return this; }
  tri(a: V3, b: V3, d: V3, k: Acabado, ua: P2, ub: P2, ud: P2, cc?: readonly THREE.Color[]): void {
    if ((this.n + 3) * 3 > this.P.length) this.crece(); const R = Math.min(255, k.col.r * 255), G = Math.min(255, k.col.g * 255), B = Math.min(255, k.col.b * 255);
    if (cc) { [a, b, d].forEach((v, i) => this.pon(v, [ua, ub, ud][i], Math.min(255, cc[i].r * 255), Math.min(255, cc[i].g * 255), Math.min(255, cc[i].b * 255), k)); return; }
    this.pon(a, ua, R, G, B, k); this.pon(b, ub, R, G, B, k); this.pon(d, ud, R, G, B, k);
  }
  /** Cuadrilátero a, b, c, d. Sin coordenadas propias, se miden sus lados en metros. `veta`: la madera corre a lo largo de a-b. */
  cuad(a: V3, b: V3, c: V3, d: V3, k: Acabado, uv?: [P2, P2, P2, P2], veta = false): void {
    if (!uv) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), o = (a[0] * 3.7 + a[2] * 1.3) % 5, q = a[1] % 7; uv = veta ? [[o, q], [o, q + l], [o + h, q + l], [o + h, q]] : [[o, q], [o + l, q], [o + l, q + h], [o, q + h]]; }
    this.tri(a, b, c, k, uv[0], uv[1], uv[2]); this.tri(a, c, d, k, uv[0], uv[2], uv[3]);
  }
  /** Reparte los triángulos en celdas de `l` metros. */
  partir(l: number): Malla[] {
    const N = this.n / 3, id = new Int32Array(N), ids = new Map<number, number>(), cu: number[] = [], P = this.P; let k0 = NaN, c0 = 0;
    for (let i = 0; i < N; i++) { const k = Math.floor(P[i * 9] / l) * 65536 + Math.floor(P[i * 9 + 2] / l); if (k !== k0) { k0 = k; const c = ids.get(k); if (c === undefined) { ids.set(k, (c0 = cu.length)); cu.push(0); } else c0 = c; } id[i] = c0; cu[c0]++; }
    const o = cu.map((n) => new Malla(n * 3)); for (let i = 0; i < N; i++) { const q = o[id[i]], n = q.n; q.n += 3; for (let j = 0; j < 9; j++) { q.P[n * 3 + j] = P[i * 9 + j]; q.C[n * 3 + j] = this.C[i * 9 + j]; } for (let j = 0; j < 12; j++) q.D[n * 4 + j] = this.D[i * 12 + j]; for (let j = 0; j < 6; j++) q.U[n * 2 + j] = this.U[i * 6 + j]; }
    return o;
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.computeVertexNormals();
    const n = g.getAttribute('normal').array, n8 = new Int8Array(n.length); for (let i = 0; i < n.length; i++) n8[i] = Math.round(n[i] * 127); g.setAttribute('normal', new THREE.BufferAttribute(n8, 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.C.slice(0, this.n * 3), 3, true)); g.setAttribute('mat', new THREE.BufferAttribute(this.D.slice(0, this.n * 4), 4)); g.setAttribute('metros', new THREE.BufferAttribute(new Float32Array(this.U.subarray(0, this.n * 2)), 2)); return g;
  }
}
export type Clase = 'portal' | 'puerta' | 'porton' | 'ventana' | 'balcon' | 'arco' | 'nicho';
export interface Hueco { s: number; an: number; z: number; al: number; que: Clase }
const T = (h: number, k = 1): THREE.Color => new THREE.Color(h).multiplyScalar(k);
const PIEDRA = 0xcfbf9d, HIERRO: Acabado = { capa: CAPA.madera, col: T(0x2b2826) }, NEGRO: Acabado = { capa: CAPA.revoco, col: T(0x2c2218) };
const CAL = [0xdbd3c2, 0xd4c8b0, 0xcfc4b4, 0xd8c7a2, 0xc9b48c, 0xd2bd9c], BARRO = [0xc2a681, 0xb59a78, 0xcab08c, 0xae9474];

/** Casas del tramo con modelo propio (mundo/casas.ts). Las de siempre siguen ahí para los niveles ligeros. */
export const FINAS = [120, 9, 151], TAPIAS_FINAS = [132, 136];
/** Medidas de esas casas, para que herramientas/tramo/casas.py las levante con los mismos huecos. */
export interface PlanoCasa { ic: number; p: P2[]; z0: number; z1: number; tejado: number[]; muros: { calle: boolean; suelo: number[]; huecos: Hueco[] }[]; chimenea: number[] | null }
export const planos: PlanoCasa[] = [];
export function villa(m: Mapa, tx: Texturas, fijos: { t: string; x: number; y: number; a: number }[] = [], /** Lado de los trozos de menudencias: grandes, menos dibujos; pequeños, menos triángulos. */ trozo = 80, /** Lo propio de cada barrio. */ obras: (t: Taller) => void = () => undefined, /** De las casas que se abren: sus ventanas y su lumbre, para que casen por fuera. */ casas: Map<number, { ventanas: [number, number, number][]; fuego: P2 | null }> = new Map()): THREE.Group {
  const G = new THREE.Group(), sectores = new Map<string, { m: Malla; al: Malla }>(), lucesT: number[] = [], lucesV: number[] = [], bulto: number[] = [];
  const sector = (p: P2): { m: Malla; al: Malla } => { const k = `${Math.floor(p[0] / 160)},${Math.floor(p[1] / 160)}`; let s = sectores.get(k); if (!s) { sectores.set(k, (s = { m: new Malla(), al: new Malla() })); s.m.menudo = new Malla(); } return s; };
  const viejas = { m: new Malla(), al: new Malla() }; viejas.m.menudo = new Malla(); let luces = lucesT;
  const v3 = (p: P2, z: number): V3 => [p[0], z, -p[1]], tierra = (x: number, z: number): number => m.altura(x, -z);

  /** Prisma girado: centro, giro, medio largo y medio fondo, de z0 a z1. */
  const caja = (M: Malla, c: P2, g: number, a: number, b: number, z0: number, z1: number, k: Acabado, veta = false): void => {
    if (M.menudo && Math.min(a, b, (z1 - z0) / 2) < .12) M = M.menudo; const x = Math.cos(g), y = Math.sin(g), q = ([[-a, -b], [a, -b], [a, b], [-a, b]] as P2[]).map(([i, j]): P2 => [c[0] + i * x - j * y, c[1] + i * y + j * x]);
    q.forEach((p, i) => { const r = q[(i + 1) % 4]; M.cuad(v3(p, z0), v3(r, z0), v3(r, z1), v3(p, z1), k, undefined, veta && i % 2 === 0); });
    M.cuad(v3(q[0], z1), v3(q[1], z1), v3(q[2], z1), v3(q[3], z1), k, undefined, veta); if (z0 > m.altura(c[0], c[1]) + .3) M.cuad(v3(q[3], z0), v3(q[2], z0), v3(q[1], z0), v3(q[0], z0), k, undefined, veta);
  };

  /** Muro de a hasta b, con el exterior a la derecha, abierto en cada hueco. */
  const muro = (M: Malla, a: P2, b: P2, z0: number, techo: (p: P2) => number, k: Acabado, huecos: Hueco[] = [], cortes: number[] = [], marco: Acabado | null = null, u0 = 0): void => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .02) return; const tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, nx = ty, ny = -tx, g = Math.atan2(ty, tx), q = (s: number, e = 0): P2 => [a[0] + tx * s + nx * e, a[1] + ty * s + ny * e], w = (s: number, z: number, e = 0): V3 => v3(q(s, e), z);
    const cs = [0, l, ...cortes, ...huecos.flatMap((h) => [h.s - h.an / 2, h.s + h.an / 2])].filter((s) => s >= 0 && s <= l).sort((i, j) => i - j);
    for (let i = 1; i < cs.length; i++) {
      const s0 = cs[i - 1], s1 = cs[i]; if (s1 - s0 < .004) continue; const mid = (s0 + s1) / 2, t0 = techo(q(s0)), t1 = techo(q(s1)); let z = z0;
      const pieza = (u: number, v0: number, v1: number): void => { if (Math.max(v0, v1) - u > .01) M.cuad(w(s0, u), w(s1, u), w(s1, v1), w(s0, v0), k, [[u0 + s0, u], [u0 + s1, u], [u0 + s1, v1], [u0 + s0, v0]]); };
      for (const h of huecos.filter((h) => Math.abs(h.s - mid) < h.an / 2).sort((c, d) => c.z - d.z)) { pieza(z, h.z, h.z); z = h.z + h.al; } pieza(z, t0, t1);
    }
    const mad: Acabado = { capa: CAPA.madera, col: T([0x9a7a58, 0x86694c, 0xa88c6c, 0x868274][Math.floor(az(a[0], b[1]) * 4)]) }, jamba: Acabado = marco ?? { capa: k.capa, col: k.col.clone().multiplyScalar(.93) };
    for (const h of huecos) {
      const i = h.s - h.an / 2, d = h.s + h.an / 2, z = h.z, t = z + h.al, F = h.que === 'arco' ? .9 : .3, r = az(q(h.s)[0], z);
      M.cuad(w(i, z), w(i, z, -F), w(i, t, -F), w(i, t), jamba); M.cuad(w(d, z, -F), w(d, z), w(d, t), w(d, t, -F), jamba); M.cuad(w(i, t, -F), w(d, t, -F), w(d, t), w(i, t), jamba); M.cuad(w(i, z), w(d, z), w(d, z, -F), w(i, z, -F), jamba);
      if (h.que === 'arco' || h.que === 'nicho') { const R = h.an / 2, n = 6; for (const e of [0, -F]) for (let j = 0; j < n; j++) { const A = Math.PI * j / n, B = Math.PI * (j + 1) / n, x0 = h.s - R * Math.cos(A), x1 = h.s - R * Math.cos(B), y0 = t - R + R * Math.sin(A), y1 = t - R + R * Math.sin(B); M.cuad(w(x0, y0, e), w(x1, y1, e), w(x1, t, e), w(x0, t, e), k); if (!e) M.cuad(w(x0, y0), w(x0, y0, -F), w(x1, y1, -F), w(x1, y1), jamba); } if (h.que === 'nicho') M.cuad(w(i, z, -F), w(d, z, -F), w(d, t, -F), w(i, t, -F), k); continue; }
      if (h.que === 'portal') { // Portal abierto bajo la planta alta: viga, un poste, y al fondo puerta y ventana
        const f = PORTAL.f, jam: Acabado = { capa: CAPA.silleria, col: T(PIEDRA) }; M.cuad(w(i, z, -f), w(d, z, -f), w(d, t, -f), w(i, t, -f), k); M.cuad(w(i, z, -.3), w(i, z, -f), w(i, t, -f), w(i, t, -.3), k); M.cuad(w(d, z, -f), w(d, z, -.3), w(d, t, -.3), w(d, t, -f), k); M.cuad(w(i, t, -f), w(d, t, -f), w(d, t, 0), w(i, t, 0), mad); M.cuad(w(i, z + .02, 0), w(d, z + .02, 0), w(d, z + .02, -f), w(i, z + .02, -f), { capa: CAPA.empedrado ?? CAPA.tierra, col: T(0xa89878) });
        for (const x of [i - .22, d + .22]) for (let y = -.4, j = 0; y < h.al; y += .42, j++) caja(M, q(x, .02), g, .24 + (j % 2) * .06, .07, z + y, z + Math.min(h.al, y + .41), jam); caja(M, q(h.s, -.12), g, h.an / 2 + .3, .16, t - .02, t + .26, mad, true); caja(M, q(h.s + .35, -.12), g, .085, .085, z + .22, t - .16, mad); caja(M, q(h.s + .35, -.12), g, .3, .1, t - .17, t - .02, mad, true); caja(M, q(h.s + .35, -.12), g, .15, .15, z - .2, z + .24, jam);
        caja(M, q(h.s + .75, -f + .04), g, .5, .04, z + .02, z + 1.95, mad); for (const x of [.22, 1.28]) caja(M, q(h.s + x, -f + .05), g, .07, .06, z, z + 2, mad); caja(M, q(h.s + .75, -f + .05), g, .62, .07, z + 1.95, z + 2.12, mad, true); caja(M, q(h.s - .85, -f + .03), g, .36, .03, z + 1, z + 1.75, NEGRO); for (const x of [-1.24, -.46]) caja(M, q(h.s + x, -f + .05), g, .05, .05, z + .95, z + 1.8, mad); for (const y of [.95, 1.78]) caja(M, q(h.s - .85, -f + .05), g, .44, .05, z + y - .05, z + y + .04, mad, true); for (let x = -1.1; x < -.5; x += .16) caja(M, q(h.s + x, -f + .07), g, .011, .011, z + 1, z + 1.75, HIERRO); caja(M, q(h.s - .9, -f + .3), g, .6, .2, z, z + .44, jam); continue;
      }
      const puerta = h.que === 'puerta' || h.que === 'porton';
      if (puerta) {
        const n = h.que === 'porton' ? 2 : 1; for (let j = 0; j < n; j++) { const x0 = i + h.an * j / n + .015, x1 = i + h.an * (j + 1) / n - .015; M.cuad(w(x0, z, -F), w(x1, z, -F), w(x1, t, -F), w(x0, t, -F), mad); for (const y of [.18, .55, .86]) caja(M, q((x0 + x1) / 2, -F + .02), g, (x1 - x0) / 2 - .03, .025, z + h.al * y - .06, z + h.al * y + .06, mad, true); } M.cuad(w(i, z, -F - .02), w(d, z, -F - .02), w(d, t, -F - .02), w(i, t, -F - .02), NEGRO);
        caja(M, q(h.s, .12), g, h.an / 2 + .1, .2, z - .3, z + .07, { capa: CAPA.silleria, col: T(0xa8987c) });
      } else {
        const e = -F, abierta = r > .4, medio = (i + d) / 2;
        if (r > .55) { for (const v of [w(i, z, e), w(d, z, e), w(d, t, e), w(i, z, e), w(d, t, e), w(i, t, e)]) luces.push(...v); } else M.cuad(w(i, z, e), w(d, z, e), w(d, t, e), w(i, t, e), NEGRO);
        if (abierta) { caja(M, q(medio, e + .03), g, .025, .02, z, t, mad); caja(M, q(medio, e + .03), g, h.an / 2, .02, z + h.al * .5 - .025, z + h.al * .5 + .025, mad, true); for (const x of [i + .03, d - .03]) caja(M, q(x, e + .03), g, .03, .02, z, t, mad); }
        else { M.cuad(w(i, z, e + .05), w(medio - .01, z, e + .05), w(medio - .01, t, e + .05), w(i, t, e + .05), mad); if (r > .16) M.cuad(w(medio + .01, z, e + .05), w(d, z, e + .05), w(d, t, e + .05), w(medio + .01, t, e + .05), mad); }
        if (h.que === 'ventana' && h.an < 1.1 && z - z0 < 3.2) for (let x = i + .12; x < d - .05; x += .15) caja(M, q(x, -.05), g, .011, .011, z, t, HIERRO);
      }
      if (marco) { for (const x of [i - .1, d + .1]) caja(M, q(x, 0), g, .1, .035, z - (puerta ? .1 : .12), t, marco); caja(M, q(h.s, 0), g, h.an / 2 + .26, .05, t, t + .24, marco); if (!puerta) caja(M, q(h.s, .02), g, h.an / 2 + .24, .08, z - .16, z, marco); }
      else { caja(M, q(h.s, 0), g, h.an / 2 + .2, .025, t, t + .17, mad, true); if (!puerta && h.que !== 'balcon') caja(M, q(h.s, .01), g, h.an / 2 + .07, .05, z - .07, z, jamba); }
      if (h.que === 'balcon') balcon(M, q(h.s, 0), g, h.an / 2 + .38, z, marco ?? mad);
    }
  };
  const balcon = (M: Malla, c: P2, g: number, a: number, z: number, losa: Acabado): void => {
    const nx = Math.sin(g), ny = -Math.cos(g), f = .5, q = (s: number, e: number): P2 => [c[0] + Math.cos(g) * s + nx * e, c[1] + Math.sin(g) * s + ny * e]; caja(M, q(0, f / 2 + .03), g, a, f / 2 + .03, z - .14, z - .01, losa, true);
    for (const x of [-a * .7, a * .7]) caja(M, q(x, .2), g, .07, .22, z - .32, z - .14, losa); const barra = (p: P2, u: number, v: number, z0: number, z1: number): void => caja(M, p, g, u, v, z0, z1, HIERRO);
    barra(q(0, f), a, .02, z + .9, z + .94); barra(q(0, f), a, .012, z + .06, z + .09); for (const x of [-a, a]) barra(q(x, f / 2), .015, f / 2, z + .9, z + .94);
    for (let s = -a; s <= a + .01; s += a / 6) barra(q(s, f), .01, .01, z, z + .92); for (const x of [-a, a]) barra(q(x, f * .5), .01, .01, z, z + .92);
  };

  /** Tejado a dos aguas (o a cuatro) sobre cualquier planta. Devuelve la altura del faldón en cada punto. */
  const cubierta = (p: P2[], z: number, sube: number | null, cuatro: boolean): { e: number[]; alto: (q: P2) => number; d: (q: P2) => number; dibuja: (S: { m: Malla; al: Malla }, col: THREE.Color, vuelo: number, calle: (boolean | null)[]) => void } => {
    let mejor = 1e9, e: number[] = [];
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) return; let x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l, u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9; for (const [i, j] of p) { const u = i * x + j * y, w = -i * y + j * x; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
      const A = (u1 - u0) * (w1 - w0); if (A < mejor - .01) { mejor = A; if (u1 - u0 < w1 - w0) { [u0, u1, w0, w1] = [w0, w1, -u1, -u0]; [x, y] = [-y, x]; } e = [x, y, u0, u1, w0, w1]; } });
    const [x, y, u0, u1, w0, w1] = e, W = (w1 - w0) / 2, cw = (w0 + w1) / 2, cu = (u0 + u1) / 2, L = (u1 - u0) / 2, pend = sube ? sube / W : Math.min(.36, 2.7 / W);
    const U = (q: P2): number => q[0] * x + q[1] * y - cu, D = (q: P2): number => -q[0] * y + q[1] * x - cw, alto = (q: P2): number => z + pend * Math.min(W - Math.abs(D(q)), cuatro ? L - Math.abs(U(q)) : 1e9);
    const dibuja = (S: { m: Malla; al: Malla }, col: THREE.Color, vuelo: number, calle: (boolean | null)[]): void => {
      const n = p.length, k: Acabado = { capa: CAPA.teja, col }, mad: Acabado = { capa: CAPA.madera, col: T(0x8a6f52) };
      const f = p.map((b, i): P2 => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, n1: P2 = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], n2: P2 = [(c[1] - b[1]) / r, -(c[0] - b[0]) / r], s = Math.max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]); const d1 = calle[(i + n - 1) % n] === null ? 0 : vuelo, d2 = calle[i] === null ? 0 : vuelo;   // bajo el soportal no hay alero
        if (d1 !== d2 || !d1) { const e = n1[0] * n2[0] + n1[1] * n2[1], q = 1 - e * e, A = q > .1 ? (d1 - d2 * e) / q : 0, B = q > .1 ? (d2 - d1 * e) / q : 0; return [b[0] + n1[0] * A + n2[0] * B, b[1] + n1[1] * A + n2[1] * B]; } return [b[0] + (n1[0] + n2[0]) / s * vuelo, b[1] + (n1[1] + n2[1]) / s * vuelo]; });
      const parte = (q: P2[], g: (v: P2) => number): P2[] => { const o: P2[] = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length], da = g(a), db = g(b); if (da >= 0) o.push(a); if (da * db < 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
      const cara = (q: P2[], uv: (v: P2) => P2): void => { if (q.length < 3) return; const h = Math.sqrt(1 + pend * pend); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(q.map((v) => new THREE.Vector2(v[0], v[1])), [])) { const t = [a, b, c].map((i) => q[i]), g = t.map((v): P2 => { const [r, s] = uv(v); return [r, -s * h]; }); S.m.tri(v3(t[0], alto(t[0])), v3(t[1], alto(t[1])), v3(t[2], alto(t[2])), k, g[0], g[1], g[2]); } };
      S.m.sobre(null);
      for (const s of [1, -1]) { let q = parte(f, (v) => s * D(v)); if (cuatro) for (const r of [1, -1]) q = parte(q, (v) => (L - r * U(v)) - (W - s * D(v))); cara(q, (v) => [U(v), Math.abs(D(v))]); }
      if (cuatro) for (const r of [1, -1]) { let q = parte(f, (v) => r * U(v)); for (const s of [1, -1]) q = parte(q, (v) => (W - s * D(v)) - (L - r * U(v))); cara(q, (v) => [D(v), Math.abs(U(v))]); }
      f.forEach((a, i) => { const b = f[(i + 1) % n], c = p[i], d = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3 || calle[i] === null) return; const za = alto(a), zb = alto(b), cruza = D(a) * D(b) < 0, tt = cruza ? D(a) / (D(a) - D(b)) : 1;
        const tramo = (r: number, t: number): void => { const A: P2 = [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r], B: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], C: P2 = [c[0] + (d[0] - c[0]) * r, c[1] + (d[1] - c[1]) * r], E: P2 = [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t], h = .13;
          S.al.cuad(v3(A, alto(A) - .05), v3(B, alto(B) - .05), v3(B, alto(B) + h - .04), v3(A, alto(A) + h - .04), k, [[l * r, 0], [l * t, 0], [l * t, 1.05], [l * r, 1.05]]);
          if (calle[i]) S.m.cuad(v3(A, alto(A) - .06), v3(B, alto(B) - .06), v3(E, alto(E) - .06), v3(C, alto(C) - .06), mad, undefined, true); };
        if (cruza) { tramo(0, tt); tramo(tt, 1); } else tramo(0, 1);
        if (calle[i] && !cruza && Math.abs(za - zb) < .5 && vuelo > .2) { const g = Math.atan2(d[1] - c[1], d[0] - c[0]), nx = Math.sin(g), ny = -Math.cos(g), k = Math.round(l / .62); for (let j = 0; j < k; j++) { const t = (j + .5) / k, P: P2 = [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t], zz = alto([P[0] + nx * vuelo, P[1] + ny * vuelo]); caja(S.m, [P[0] + nx * vuelo * .42, P[1] + ny * vuelo * .42], g, .05, vuelo * .42, zz - .15, zz - .03, mad); } } });
    };
    return { e: [x, y, cu, cw, W, L, pend, z], alto, d: D, dibuja };
  };
  const cumbreEn = (a: P2, b: P2, d: (q: P2) => number): number[] => { const x = d(a), y = d(b); return x * y < 0 ? [Math.hypot(b[0] - a[0], b[1] - a[1]) * x / (x - y)] : []; };

  // Casas
  const F = fachadas(m).f;
  for (const [ic, c] of m.villa.casas.entries()) {
    if (c.id === 'santa-maria' || c.id === 'san-juan') continue;
    const fina = FINAS.includes(ic), S = fina ? viejas : sector(c.p[0]), M = S.m, alt = c.p.map((p) => m.altura(p[0], p[1])), z0 = Math.min(...alt) - .6, z1 = alt.reduce((a, b) => a + b) / alt.length + c.h, r0 = az(c.p[0][0], c.p[0][1]), r1 = az(c.p[0][1], c.p[0][0] * 1.7), piedra = !!c.id && c.id !== 'molino', tono = .9 + az(r0 * 99, 2) * .2;
    const w = muroDe(m, c), cap = (q: Fabrica): number => ({ silleria: CAPA.silleria, mamposteria: CAPA.mamposteria, adobe: CAPA.adobe, barro: CAPA.barro, cal: CAPA.revoco })[q], noble = piedra || w.plaza;
    const k: Acabado = { capa: cap(w.fabrica), bajo: w.bajo ? cap(w.bajo) : undefined, desgaste: w.desgaste, col: T(w.fabrica === 'silleria' ? PIEDRA : w.fabrica === 'mamposteria' ? 0xc8b490 : w.fabrica === 'cal' ? CAL[Math.floor(r1 * 6)] : BARRO[Math.floor(r1 * 4)], tono) };
    const marco: Acabado | null = noble ? { capa: CAPA.silleria, col: T(PIEDRA, tono * 1.08) } : r1 > .86 ? { capa: CAPA.silleria, col: T(0xd0bd9b, tono) } : null, te = cubierta(c.p, z1, null, c.id === 'consistorio'), calle: (boolean | null)[] = [], plano: PlanoCasa | null = fina ? { ic, p: c.p, z0, z1, tejado: te.e, muros: [], chimenea: null } : null; let u = 0; if (plano) planos.push(plano);
    luces = fina ? lucesV : lucesT; M.sobre(tierra);
    c.p.forEach((a, i) => {
      const b = c.p[(i + 1) % c.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), H: Hueco[] = [], tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, nx = ty, ny = -tx, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const { tapada, portico, vano } = F[ic][i]; calle.push(portico ? null : !tapada);
      const suelo = (s: number): number => Math.max(z0 + .1, m.altura(a[0] + tx * s + nx * .3, a[1] + ty * s + ny * .3)), cabe = (h: Hueco): boolean => h.s - h.an / 2 > .35 && h.s + h.an / 2 < l - .35 && h.z + h.al < z1 - .32 && !(portico && h.z + h.al > suelo(h.s) + 2.5) && !H.some((o) => Math.abs(o.s - h.s) < (o.an + h.an) / 2 + .3 && o.z < h.z + h.al + .3 && h.z < o.z + o.al + .3), pon = (s: number, an: number, de: number, al: number, que: Clase): void => { const h = { s, an, z: suelo(s) + de, al, que }; if (cabe(h)) H.push(h); };
      if (ic === PORTAL.casa && i === PORTAL.lado) { H.push({ s: PORTAL.s, an: PORTAL.an, z: suelo(PORTAL.s), al: PORTAL.al, que: 'portal' }); pon(PORTAL.balcon, 1.05, 3, 1.95, 'balcon'); pon(PORTAL.balcon, 1.1, .04, 2.1, 'puerta'); pon(PORTAL.balcon - 2, .8, 1.1, 1, 'ventana'); pon(PORTAL.s, .7, 3.4, .75, 'ventana'); pon(PORTAL.s + 4.4, .6, 3.3, .7, 'ventana'); if (vano) pon(vano.s, vano.an, vano.de, vano.al, vano.que); }
      else if (CUADRAS.includes(ic) && !tapada && l > 4) { if (vano) pon(vano.s, vano.an, vano.de, vano.al, vano.que); for (let s = 1.1; s < l - .9; s += 1.95) pon(s, .82 + az(s, ic) * .12, .04, 1.72 + az(ic, s) * .12, 'puerta'); }
      else if (!tapada && l > 2.6 && c.h > 2.6) {
        const r = az(mx, my), k = Math.max(1, Math.floor(l / 3.1)), dos = c.h > 4.9; if (vano) pon(vano.s, vano.an, vano.de, vano.al, vano.que); for (const [x, y, z] of casas.get(ic)?.ventanas ?? []) { const s = (x - a[0]) * tx + (y - a[1]) * ty, h: Hueco = { s, an: .72, z, al: .82, que: 'ventana' }; if (Math.abs((x - a[0]) * nx + (y - a[1]) * ny) < .3 && cabe(h)) H.push(h); }
        if (c.id === 'convento') { for (let s = 2.4; s < l - 2; s += 3.9) { pon(s, .55, 5, .8, 'ventana'); if (r > .5) pon(s, .4, 2.2, .55, 'ventana'); } }
        else if (piedra) { const med = k >> 1; for (let j = 0; j < k; j++) { const s = l * (j + .5) / k; if (j !== med || !vano) pon(s, .85, 1.15, 1.35, 'ventana'); pon(s, 1.05, 3.6, 2, j % 2 === med % 2 || c.id === 'consistorio' ? 'balcon' : 'ventana'); } }
        else {
          for (let j = 0; j < k; j++) { const s = l * (j + .5) / k + (az(mx, j) - .5) * .7, q = az(my, j); if (q > .35) pon(s, .5 + q * .35, 1.25 + (1 - q) * .3, .55 + q * .35, 'ventana'); if (dos && q > .2) { if (q > .82 && c.h > 5.4) pon(s, .95, 3.1, 1.95, 'balcon'); else pon(s, .55 + q * .3, 3.45, .6 + q * .4, 'ventana'); } else if (!dos && c.h > 3.6 && q > .75) pon(s, .45, 2.75, .4, 'ventana'); }
        }
      }
      plano?.muros.push({ calle: !tapada, suelo: Array.from({ length: 9 }, (_, j) => m.altura(a[0] + tx * l * j / 8 + nx * .1, a[1] + ty * l * j / 8 + ny * .1)), huecos: H }); const n0 = v3(a, z0), n1 = v3(b, z0), n2 = v3(b, te.alto(b)), n3 = v3(a, te.alto(a)); bulto.push(...n0, ...n1, ...n2, ...n0, ...n2, ...n3);
      muro(M, a, b, z0, (p) => te.alto(p) - .02, k, H, cumbreEn(a, b, te.d), marco, u); u += l;
      // Zócalo de piedra en algunas casas de cal
      if (!tapada && (k.capa === CAPA.revoco || k.capa === CAPA.barro || k.capa === CAPA.adobe) && r1 > .22 && l > 2) { const g = Math.atan2(ty, tx); let s = 0; for (const h of [...H.filter((h) => h.que === 'puerta' || h.que === 'porton' || h.que === 'portal').sort((p, q) => p.s - q.s), { s: l + 9, an: 18 }]) { const e = Math.min(l, h.s - h.an / 2); if (e - s > .2) { const zm = Math.max(suelo(s), suelo(e)); caja(M, [a[0] + tx * (s + e) / 2, a[1] + ty * (s + e) / 2], g, (e - s) / 2, .035, z0, zm + .55 + r1 * .3, { capa: CAPA.mamposteria, col: T(0xbba888, tono) }); } s = h.s + h.an / 2; } }
    });
    te.dibuja(S, T([0xb07f60, 0xa87c5e, 0xb98e70, 0x9e7558, 0xaa8a70][Math.floor(r1 * 5)], .85 + r0 * .3), piedra ? .5 : .36, calle);
    let cx = 0, cy = 0; for (const [x, y] of c.p) { cx += x / c.p.length; cy += y / c.p.length; } const suya = casas.get(ic)?.fuego; if (suya) [cx, cy] = suya; if ((suya || r1 > .35) && c.h > (suya ? 2.6 : 3.2) && dentro(c.p, [cx, cy])) { const zt = te.alto([cx, cy]); if (plano) plano.chimenea = [cx, cy, zt]; const kk: Acabado = { capa: r0 > .62 ? CAPA.adobe : CAPA.revoco, bajo: CAPA.adobe, desgaste: 70, col: r0 > .62 ? T(0xb59a78) : T(0xbfb29a) }, g = Math.atan2(c.p[1][1] - c.p[0][1], c.p[1][0] - c.p[0][0]); M.sobre(null); caja(M, [cx, cy], g, .34, .26, zt - .8, zt + .75, kk); for (const s of [-1, 1]) caja(M, [cx + Math.cos(g) * s * .28, cy + Math.sin(g) * s * .28], g, .06, .26, zt + .75, zt + .95, kk); caja(M, [cx, cy], g, .42, .34, zt + .95, zt + 1.03, { capa: CAPA.teja, col: T(0x9c6a4e) }); caja(M, [cx, cy], g, .2, .24, zt + .7, zt + .76, NEGRO); }
  }

  luces = lucesT; soportales(); iglesias(); fuentes(); tapias(); for (const f of fijos) (f.t === 'pozo' ? pozo : cruz)([f.x, f.y], f.a);
  obras({ m, sector, v3, tierra, caja, muro, bulto, cubierta });
  const mat = materialVilla(tx), matAl = materialAlero();
  for (const s of sectores.values()) for (const [ml, mt] of [[s.m, mat], [s.al, matAl], ...s.m.menudo!.partir(trozo).map((x) => [x, mat] as const)] as const) { if (!ml.p.length) continue; const o = new THREE.Mesh(ml.geo(), mt); o.receiveShadow = true; o.castShadow = mt === mat; o.name = ml === s.m ? 'cuerpo' : ml === s.al ? 'alero' : 'menudo'; o.geometry.computeBoundingSphere(); G.add(o); }
  for (const [ml, mt] of [[viejas.m, mat], [viejas.al, matAl], [viejas.m.menudo, mat]] as const) { const o = new THREE.Mesh(ml.geo(), mt); o.receiveShadow = true; o.castShadow = mt === mat; o.name = ml === viejas.al ? 'alero' : ml === viejas.m ? 'cuerpo' : 'menudo'; o.userData.vieja = true; o.geometry.computeBoundingSphere(); G.add(o); }
  const cristal = new THREE.MeshBasicMaterial({ color: 0x2a2824, side: THREE.DoubleSide });
  // La luz de dentro no llega igual a todo el hueco
  cristal.onBeforeCompile = (h): void => { h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCr=position;'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCr;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.62+.30*sin(vCr.x*2.9+vCr.z*2.3)*sin(vCr.y*3.1+vCr.x*.7)+.16*sin(vCr.y*7.+vCr.z*5.);'); };
  for (const [l, vieja] of [[lucesT, false], [lucesV, true]] as const) { const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); const v = new THREE.Mesh(lg, cristal); v.name = 'ventanas'; v.userData.vieja = vieja; G.add(v); }
  // Bulto sencillo de las casas, solo para las sombras del nivel ligero
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bulto, 3)); bg.setDrawRange(0, 0); const b = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); b.name = 'bulto'; b.castShadow = true; b.onBeforeShadow = (): void => bg.setDrawRange(0, Infinity); b.onAfterShadow = (): void => bg.setDrawRange(0, 0); G.add(b);
  G.add(menudencias(m)); return G;

  /** Pilares de piedra con zapata de madera y, encima, la planta alta de las casas. */
  function soportales(): void {
    for (const [a, b] of m.villa.soportales ?? []) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, [nx, ny] = Mapa.normal(a, b), n = Math.round(l / 3.1), g = Math.atan2(-ty, -tx), q = (s: number, e: number): P2 => [a[0] + tx * s + nx * e, a[1] + ty * s + ny * e];
      const der = nx * -ty + ny * tx < 0;   // el frente mira a la derecha de a→b
      for (let i = 0, casa = 0; i < n; casa++) {
        const num = Math.min(n - i, 2 + Math.floor(az(a[0], i) * 3)), s0 = l * i / n - (i ? 0 : .25), s1 = l * (i + num) / n + (i + num === n ? .25 : 0), r = az(casa * 7.3, a[1]), S = sector(q(s0, 0)), M = S.m; let zs = -1e9; for (let s = s0; s <= s1; s += 1) for (const e of [0, 3]) zs = Math.max(zs, m.altura(...q(s, e)));
        const zf = zs + 2.85, zt = zf + 2.75 + r * .35, F = 3.22, E = -2.4, k: Acabado = r > .2 ? { capa: CAPA.silleria, col: T(PIEDRA, .9 + r * .14) } : { capa: CAPA.mamposteria, col: T(0xc8b490, .95 + r * .1) }, jam: Acabado = { capa: CAPA.silleria, col: T(PIEDRA, 1.02) }, viga: Acabado = { capa: CAPA.madera, col: T(0x86694c) };
        M.sobre(null); const p: P2[] = der ? [q(s0, F), q(s1, F), q(s1, -F), q(s0, -F)] : [q(s1, F), q(s0, F), q(s0, -F), q(s1, -F)], [A, B] = p, len = s1 - s0, H: Hueco[] = []; for (let j = 0; j < num; j++) { const s = len * (j + .5) / num; H.push(j % 2 === casa % 2 ? { s, an: 1, z: zf + .16, al: 2, que: 'balcon' } : { s, an: .8, z: zf + .95, al: 1.15, que: 'ventana' }); }
        const alto = (v: P2): number => { const e = (v[0] - a[0]) * nx + (v[1] - a[1]) * ny; return zt + (F - Math.abs(e)) * .33 - .02; };
        muro(M, A, B, zf, alto, k, H, [], jam); muro(M, B, der ? q(s1, E) : q(s0, E), zf, alto, k, [], [F]); muro(M, der ? q(s0, E) : q(s1, E), A, zf, alto, k, [], [-E]); muro(M, der ? q(s1, E) : q(s0, E), der ? q(s0, E) : q(s1, E), zf, alto, k);
        const teja: Acabado = { capa: CAPA.teja, col: T(0xac8569, .85 + r * .3) }, V = F + .4, h = .33; for (const e of [1, -1]) { if (e < 0) { M.cuad(v3(q(s0, 0), zt + F * h), v3(q(s1, 0), zt + F * h), v3(q(s1, E - .3), zt + (F + E - .3) * h), v3(q(s0, E - .3), zt + (F + E - .3) * h), teja, [[s0, 0], [s1, 0], [s1, -2.85], [s0, -2.85]]); continue; } M.cuad(v3(q(s0, V), zt - .4 * h), v3(q(s1, V), zt - .4 * h), v3(q(s1, 0), zt + F * h), v3(q(s0, 0), zt + F * h), teja, [[s0, -V * 1.05], [s1, -V * 1.05], [s1, 0], [s0, 0]]); }
        S.al.cuad(v3(q(s0, V), zt - .4 * h - .05), v3(q(s1, V), zt - .4 * h - .05), v3(q(s1, V), zt - .4 * h + .09), v3(q(s0, V), zt - .4 * h + .09), teja, [[s0, 0], [s1, 0], [s1, 1.05], [s0, 1.05]]);
        // Remate de los costados: tabla y tejas de canto bajo el faldón
        for (const [s, d] of [[s0, -.07], [s1, .07]]) { const e0 = V, z = zt - .4 * h, zc = zt + F * h; M.cuad(v3(q(s + d, e0), z - .16), v3(q(s + d, 0), zc - .16), v3(q(s + d, 0), zc + .03), v3(q(s + d, e0), z + .03), teja); M.cuad(v3(q(s, e0), z + .02), v3(q(s + d, e0), z + .02), v3(q(s + d, 0), zc + .02), v3(q(s, 0), zc + .02), teja); M.cuad(v3(q(s + d, 0), zc - .16), v3(q(s + d, E - .3), zc + (E - .3) * h - .16), v3(q(s + d, E - .3), zc + (E - .3) * h + .03), v3(q(s + d, 0), zc + .03), teja); }
        caja(M, q((s0 + s1) / 2, 3), g, len / 2, .14, zf - .26, zf, viga, true); M.cuad(v3(q(s0, E), zf - .005), v3(q(s1, E), zf - .005), v3(q(s1, F), zf - .005), v3(q(s0, F), zf - .005), viga);
        for (let s = s0 + .3; s < s1; s += .62) caja(M, q(s, .4), g, .07, 3, zf - .16, zf - .01, viga); for (let s = s0 + .25; s < s1; s += .62) caja(M, q(s, F + .2), g, .05, .2, zt - .17, zt - .05, viga);
        M.sobre(tierra); for (let j = i ? i : 0; j <= i + num; j++) { if (j === i && i) continue; const c = q(l * j / n, 3), z = m.altura(...c), pi: Acabado = { capa: CAPA.silleria, col: T(0xd2bf9c, .92 + az(j, a[0]) * .16) }; const gr = .185 + az(j * 3.1, a[0]) * .035, gi = g + (az(j, b[1]) - .5) * .09, ba = .25 + az(j * 5.3, b[0]) * .14; caja(M, c, gi, gr + .08, gr + .08, z - .4, z + ba, pi); caja(M, c, gi, gr, gr, z + ba, zf - .5, pi); caja(M, c, g, .27, .27, zf - .7, zf - .46, pi); caja(M, c, g, .68, .14, zf - .5, zf - .25, viga, true); }
        i += num;
      }
    }
  }

  function iglesias(): void {
    const oro: Acabado = { capa: CAPA.silleria, col: T(PIEDRA) }, claro: Acabado = { capa: CAPA.silleria, col: T(0xdfc89d) }, teja = T(0xac8a6e), sueloDe: Record<string, number> = {};
    for (const s of m.villa.singulares) if (s.torre) sueloDe[s.id] = m.altura(...s.torre.punto);
    const cuerpo = (v: Volumen): void => {
      const S = sector(v.p[0]), z = sueloDe[v.de], te = cubierta(v.p, z + v.alero, v.cumbre - v.alero, !!v.cuatro); let u = 0; S.m.sobre(v.base ? null : tierra);
      const base = v.base ? z + v.base : Math.min(...v.p.map((q) => m.altura(...q))) - .8;
      v.p.forEach((a, i) => { const b = v.p[(i + 1) % v.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), g = Math.atan2(b[1] - a[1], b[0] - a[0]), H: Hueco[] = [], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, fachada = v.de === 'santa-maria' && v.que === 'nave' && i === 3, pie = v.de === 'san-juan' && v.que === 'nave' && i === 3;
        if (fachada) { const c = l / 2; H.push({ s: c, an: 2.3, z: m.altura(a[0], a[1]) + .1, al: 3.3, que: 'porton' }, { s: c, an: .9, z: z + 5.6, al: 1.7, que: 'nicho' }, { s: c, an: 1, z: z + 8.8, al: 1, que: 'arco' }, { s: c, an: .8, z: z + 14, al: 1, que: 'ventana' }, { s: 2, an: .8, z: z + 13.4, al: 1.5, que: 'ventana' }, { s: l - 2, an: .8, z: z + 13.4, al: 1.5, que: 'ventana' }, { s: l - 2, an: .6, z: z + 7, al: 1, que: 'ventana' }); }
        else if (pie) H.push({ s: l / 2, an: 2, z: m.altura(mx, my) + .1, al: 3, que: 'porton' });
        else if (!v.base && v.alero > 10 && l > 8) H.push({ s: l * .3, an: .7, z: z + v.alero * .68, al: 1.9, que: 'arco' }, { s: l * .7, an: .7, z: z + v.alero * .68, al: 1.9, que: 'arco' });
        for (const h of H) if (h.que === 'arco') { const t = (s: number): P2 => [a[0] + Math.cos(g) * s - Math.sin(g) * -.0, a[1] + Math.sin(g) * s], e = .7, nx = Math.sin(g), ny = -Math.cos(g), q = (s: number): P2 => { const o = t(s); return [o[0] - nx * e, o[1] - ny * e]; }; S.m.cuad(v3(q(h.s - h.an / 2), h.z), v3(q(h.s + h.an / 2), h.z), v3(q(h.s + h.an / 2), h.z + h.al), v3(q(h.s - h.an / 2), h.z + h.al), NEGRO); }
        const n0 = v3(a, base), n1 = v3(b, base), n2 = v3(b, te.alto(b)), n3 = v3(a, te.alto(a)); bulto.push(...n0, ...n1, ...n2, ...n0, ...n2, ...n3);
        muro(S.m, a, b, base, (p) => te.alto(p) - .02, oro, H, cumbreEn(a, b, te.d), claro, u); u += l;
        const nx = Math.sin(g), ny = -Math.cos(g), en = (s: number, e: number): P2 => [a[0] + Math.cos(g) * s + nx * e, a[1] + Math.sin(g) * s + ny * e];
        if (v.alero > 10) { caja(S.m, en(l / 2, .1), g, l / 2 + .2, .22, z + v.alero - .45, z + v.alero - .05, claro); if (!v.base) caja(S.m, en(l / 2, .02), g, l / 2, .09, z + v.alero * .66 - .12, z + v.alero * .66 + .1, claro); }
        // Contrafuertes: cada cuatro metros en la cabecera y en los costados
        if (!v.base && !fachada && !pie && v.alero > 14 && !m.villa.iglesias!.some((o) => o !== v && o.alero > 10 && dentro(o.p, en(l / 2, .6)))) for (const s of l > 9 ? [.6, l / 2, l - .6] : l > 3 ? [.3, l - .3] : [l / 2]) { caja(S.m, en(s, .5), g, .5, .55, base, z + v.alero * .72, oro); caja(S.m, en(s, .25), g, .5, .3, z + v.alero * .72, z + v.alero * .86, oro); }
        if (fachada) { const c = l / 2; for (const s of [.45, c - 3.4, c + 3.4, l - .45]) caja(S.m, en(s, .16), g, .5, .3, base, z + v.alero - .4, claro);
          for (const s of [c - 1.75, c + 1.75]) { caja(S.m, en(s, .2), g, .26, .3, base, z + 4.2, claro); caja(S.m, en(s, .2), g, .2, .2, z + 4.7, z + 7.4, claro); caja(S.m, en(s, .2), g, .14, .14, z + 7.4, z + 8.1, claro); } caja(S.m, en(c, .25), g, 2.3, .38, z + 4.2, z + 4.6, claro); caja(S.m, en(c, .2), g, 1.5, .3, z + 7.4, z + 7.65, claro);
          const P = (s: number, e: number, h: number): V3 => v3(en(s, e), z + h); S.m.tri(P(c - 1.6, .4, 7.65), P(c + 1.6, .4, 7.65), P(c, .4, 8.5), claro, [0, 0], [3.2, 0], [1.6, .9]);
          for (const s of [-1, 1]) { const x = (t: number): number => c + s * (3.5 + t * (c - 4)), y = (t: number): number => 17.7 + 3.2 * (1 - t) ** 2.4; for (let j = 0; j < 7; j++) { const p = j / 7, r = (j + 1) / 7; S.m.cuad(P(x(p), -.1, 17.5), P(x(r), -.1, 17.5), P(x(r), -.1, y(r)), P(x(p), -.1, y(p)), oro); S.m.cuad(P(x(p), .1, y(p)), P(x(r), .1, y(r)), P(x(r), -.7, y(r)), P(x(p), -.7, y(p)), claro); } pinaculo(S.m, en(s < 0 ? .5 : l - .5, -.35), g, z + 17.6); } }
      });
      te.dibuja(S, teja, .42, v.p.map(() => !v.base));
    };
    (m.villa.iglesias ?? []).forEach(cuerpo);
    for (const s of m.villa.singulares) if (s.torre) { const c = s.torre.punto, z = sueloDe[s.id], M = sector(c).m; M.sobre(null); if (s.torre.tipo === 'espadaña') espadana(M, c, z, s.torre.alto); else torre(M, c, z); }
    function pinaculo(M: Malla, c: P2, g: number, z: number): void { caja(M, c, g, .32, .32, z, z + .7, claro); const y = Math.cos(g) * .3, w = Math.sin(g) * .3, q: P2[] = [[c[0] - y + w, c[1] - w - y], [c[0] + y + w, c[1] + w - y], [c[0] + y - w, c[1] + w + y], [c[0] - y - w, c[1] - w + y]]; q.forEach((a, i) => M.tri(v3(a, z + .7), v3(q[(i + 1) % 4], z + .7), v3(c, z + 2.1), claro, [0, 0], [.6, 0], [.3, 1.4])); }
    /** Santa María: fuste, cuerpo de campanas, balaustrada y remate ochavado. */
    function torre(M: Malla, c: P2, z: number): void {
      const g = -.137, L = 3.5, x = Math.cos(g), y = Math.sin(g), q = (i: number, j: number): P2 => [c[0] + i * x - j * y, c[1] + i * y + j * x], esq = (h: number): P2[] => [q(-h, -h), q(h, -h), q(h, h), q(-h, h)];
      esq(L).forEach((a, i) => { const b = esq(L)[(i + 1) % 4], H: Hueco[] = [{ s: L, an: .8, z: z + 19.4, al: .95, que: 'ventana' }, { s: L - 1.15, an: 1.25, z: z + 22.8, al: 3.1, que: 'arco' }, { s: L + 1.15, an: 1.25, z: z + 22.8, al: 3.1, que: 'arco' }], gg = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = Math.sin(gg), ny = -Math.cos(gg);
        bulto.push(...v3(a, z + 16), ...v3(b, z + 16), ...v3(b, z + 31), ...v3(a, z + 16), ...v3(b, z + 31), ...v3(a, z + 31)); muro(M, a, b, z + 16, () => z + 27.4, oro, H, [], claro); const en = (s: number, e: number): P2 => [a[0] + Math.cos(gg) * s + nx * e, a[1] + Math.sin(gg) * s + ny * e];
        for (const s of [.45, L, 2 * L - .45]) { caja(M, en(s, .08), gg, s === L ? .24 : .42, .14, z + 22, z + 26.9, claro); caja(M, en(s, .12), gg, s === L ? .32 : .5, .2, z + 26, z + 26.25, claro); } for (const s of [.45, 2 * L - .45]) caja(M, en(s, .08), gg, .42, .14, z + 17.6, z + 21.4, claro);
        for (let s = .75; s < 2 * L - .5; s += .36) { caja(M, en(s, .02), gg, .07, .07, z + 28.1, z + 28.95, claro); caja(M, en(s, .02), gg, .11, .11, z + 28.3, z + 28.55, claro); } caja(M, en(L, .02), gg, L, .17, z + 28.95, z + 29.15, claro); caja(M, en(L, .02), gg, L, .17, z + 27.9, z + 28.1, claro);
        for (const s of [L - 1.15, L + 1.15]) campana(M, en(s, -.75), z + 23.5); });
      for (const [h, e, t] of [[17.4, .3, .45], [21.4, .28, .5], [27, .3, .35], [27.35, .62, .4]]) caja(M, c, g, L + e, L + e, z + h, z + h + t, claro); caja(M, c, g, L - .9, L - .9, z + 21, z + 21.2, NEGRO); for (const p of esq(L - .1)) pinaculo(M, p, g, z + 28);
      const oct = (r: number): P2[] => Array.from({ length: 8 }, (_, i): P2 => { const a = Math.PI / 8 + i * Math.PI / 4; return q(r * Math.cos(a), r * Math.sin(a)); }), o = oct(2.85), t = oct(3.35);
      o.forEach((a, i) => { const j = (i + 1) % 8, b = o[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]); muro(M, a, b, z + 27.7, () => z + 30.9, oro, i % 2 ? [{ s: l / 2, an: .8, z: z + 29.4, al: .9, que: 'nicho' }] : []); M.cuad(v3(a, z + 30.6), v3(b, z + 30.6), v3(t[j], z + 30.95), v3(t[i], z + 30.95), claro); M.tri(v3(t[i], z + 30.95), v3(t[j], z + 30.95), v3(c, z + 32.5), { capa: CAPA.teja, col: teja }, [0, -3.6], [2.5, -3.6], [1.25, 0]); });
      // Friso del ochavo: pilastrillas en las esquinas y óculos ciegos
      for (const p of oct(2.93)) caja(M, p, g, .13, .13, z + 28.9, z + 30.5, claro); o.forEach((a, i) => { const b = o[(i + 1) % 8], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, n = 12; for (const s of [l * .32, l * .68]) for (let j = 0; j < n; j++) { const P = (w: number, r: number): V3 => v3([a[0] + tx * (s + Math.cos(w) * r) + ty * .05, a[1] + ty * (s + Math.cos(w) * r) - tx * .05], z + 30.32 + Math.sin(w) * r), u = j / n * 6.2832, e = (j + 1) / n * 6.2832; M.cuad(P(u, .15), P(u, .24), P(e, .24), P(e, .15), claro); } });
      caja(M, c, g, .05, .05, z + 32.3, z + 34, HIERRO); caja(M, c, g, .05, .4, z + 33.3, z + 33.4, HIERRO);
    }
    /** San Juan (V-61): cuerpo ancho, encima otro más estrecho con dos arcos y arriba uno solo, bajo tejado a dos aguas. */
    function espadana(M: Malla, c: P2, z: number, alto: number): void {
      const g = -Math.PI / 2 - .06, x = Math.cos(g), y = Math.sin(g), F = .8, q = (s: number, e: number): P2 => [c[0] + x * s + y * e, c[1] + y * s - x * e], T0 = z + alto, z1 = T0 - 10.4, z2 = T0 - 5, zc = T0 - 1.25, A = [4.1, 3.45, 2.3];
      const cuerpo = (a: number, b0: number, b1: number, cima: ((p: P2) => number) | null, H: Hueco[], cor: number[] = []): void => { const te = cima ?? ((): number => b1); for (const e of [F, -F]) muro(M, q(-a * Math.sign(e), e), q(a * Math.sign(e), e), b0, te, oro, H.map((h) => ({ ...h, s: e > 0 ? h.s : 2 * a - h.s })), cor, claro); for (const s of [-a, a]) { const p = q(s, F), r = q(s, -F); M.cuad(v3(p, b0), v3(r, b0), v3(r, te(r)), v3(p, te(p)), oro); } }, hombro = (a: number, b: number, h0: number, h1: number): void => { for (const s of [-1, 1]) { for (const e of [F, -F]) M.tri(v3(q(s * a, e), h0), v3(q(s * b, e), h0), v3(q(s * b, e), h1), oro, [0, 0], [a - b, 0], [a - b, h1 - h0]); M.cuad(v3(q(s * a, F), h0), v3(q(s * a, -F), h0), v3(q(s * b, -F), h1), v3(q(s * b, F), h1), claro); } };
      cuerpo(A[0], z + 9, z1, null, []); hombro(A[0] + .12, A[1], z1, z1 + .75); cuerpo(A[1], z1, z2, null, [-1, 1].map((s) => ({ s: A[1] + s * 1.45, an: 1.3, z: z1 + 1.15, al: 2.75, que: 'arco' as const }))); hombro(A[1] + .1, A[2], z2, z2 + 1.05);
      const cima = (p: P2): number => T0 - .22 - Math.abs((p[0] - c[0]) * x + (p[1] - c[1]) * y) * .45; cuerpo(A[2], z2, zc, cima, [{ s: A[2], an: 1.2, z: z2 + .7, al: 2.35, que: 'arco' }], [A[2]]);
      const teja: Acabado = { capa: CAPA.teja, col: T(0xac8a6e) }, u = A[2] + .42, zb = T0 - .1 - u * .45; for (const s of [-1, 1]) { M.cuad(v3(q(s * u, F + .3), zb), v3(q(0, F + .3), T0), v3(q(0, -F - .3), T0), v3(q(s * u, -F - .3), zb), teja, [[0, -3], [0, 0], [2.2, 0], [2.2, -3]]); for (const e of [F + .3, -F - .3]) M.cuad(v3(q(s * u, e), zb - .16), v3(q(0, e), T0 - .16), v3(q(0, e), T0 + .02), v3(q(s * u, e), zb + .02), claro); }
      for (const [a, h] of [[A[0], z1 - .3], [A[1], z1 + 1], [A[2], z2 + .55], [A[2], zc - .2]] as const) caja(M, c, g, a + .13, F + .13, h - .1, h + .1, claro);
      for (const s of [-1, 1]) campana(M, q(s * 1.45, 0), z1 + 1.95, .95); campana(M, c, z2 + 1.35, .9);
      caja(M, c, g, .14, .14, T0 - .1, T0 + .25, claro); caja(M, c, g, .045, .045, T0 + .2, T0 + 1.9, HIERRO); caja(M, c, g, .38, .045, T0 + 1.25, T0 + 1.34, HIERRO);
    }
    function campana(M: Malla, c: P2, z: number, e = 1): void { const pr = [[.5, 0], [.4, .16], [.32, .5], [.28, .78], [.1, .92]], n = 10, br: Acabado = { capa: CAPA.revoco, col: T(0x94855a) }; for (let i = 1; i < pr.length; i++) for (let j = 0; j < n; j++) { const v = (k: number, a: number): V3 => [c[0] + Math.cos(a) * pr[k][0] * e, z + pr[k][1] * e, -c[1] + Math.sin(a) * pr[k][0] * e], a = j / n * 6.283, b = (j + 1) / n * 6.283; M.cuad(v(i - 1, a), v(i - 1, b), v(i, b), v(i, a), br); } caja(M, c, -.137, .5 * e, .16, z + .92 * e, z + 1.35 * e, { capa: CAPA.madera, col: T(0x86694c) }); }
  }

  function fuentes(): void {
    for (const c of m.villa.fuentes ?? []) { const M = sector(c).m, z = m.altura(...c), pi: Acabado = { capa: CAPA.silleria, col: T(0xb59f78) }, d = (x: number, y: number): P2 => [c[0] + x, c[1] + y]; M.sobre(tierra);
      caja(M, d(0, -.98), 0, 2.6, .13, z - .5, z + .69, pi); for (const s of [-1, 1]) caja(M, d(s * 2.47, 0), 0, .13, 1.1, z - .5, z + .69, pi); caja(M, d(0, .98), 0, 2.6, .15, z - .5, z + 1.7, pi); caja(M, d(0, .98), 0, 2.72, .24, z + 1.7, z + 1.86, pi); caja(M, d(0, 0), 0, 2.34, .84, z - .4, z + .59, { capa: CAPA.revoco, col: T(0x2f3b36) });
      for (const u of [-1.2, 1.2]) { caja(M, d(u, .7), 0, .035, .16, z + .92, z + .98, HIERRO); caja(M, d(u, .55), 0, .012, .012, z + .59, z + .93, { capa: CAPA.revoco, col: T(0xaebfc0) }); } }
  }

  /** Brocal de sillares, dos pies de madera con garrucha, soga y herrada. */
  function pozo(c: P2, g: number): void {
    const M = sector(c).m, z = m.altura(...c), n = 14, pi: Acabado = { capa: CAPA.silleria, col: T(0xc9b592, .9 + az(...c) * .2) }, ma: Acabado = { capa: CAPA.madera, col: T(0x9a7f60) }, x = Math.cos(g), y = Math.sin(g), q = (i: number, j: number): P2 => [c[0] + i * x - j * y, c[1] + i * y + j * x], aro = (r: number, i: number): P2 => q(Math.cos(i / n * 6.2832) * r, Math.sin(i / n * 6.2832) * r); M.sobre(tierra);
    for (let i = 0; i < n; i++) { const u0 = i * .28, u1 = u0 + .28, h = z + .74, f: Acabado = { ...pi, col: pi.col.clone().multiplyScalar(.88 + az(i, c[0]) * .24) }, A = (r: number, k: number): P2 => aro(r, i + k); M.cuad(v3(A(.63, 0), z - .4), v3(A(.63, 1), z - .4), v3(A(.6, 1), h - .13), v3(A(.6, 0), h - .13), f, [[u0, 0], [u1, 0], [u1, 1.1], [u0, 1.1]]); M.cuad(v3(A(.6, 0), h - .13), v3(A(.6, 1), h - .13), v3(A(.66, 1), h - .11), v3(A(.66, 0), h - .11), f); M.cuad(v3(A(.66, 0), h - .11), v3(A(.66, 1), h - .11), v3(A(.65, 1), h), v3(A(.65, 0), h), f); M.cuad(v3(A(.65, 0), h), v3(A(.65, 1), h), v3(A(.42, 1), h - .015), v3(A(.42, 0), h - .015), f); M.cuad(v3(A(.42, 1), h - 1.6), v3(A(.42, 0), h - 1.6), v3(A(.42, 0), h - .015), v3(A(.42, 1), h - .015), { ...f, col: f.col.clone().multiplyScalar(.42) }); M.tri(v3(A(.42, 0), h - 1.5), v3(A(.42, 1), h - 1.5), v3(c, h - 1.5), { capa: CAPA.revoco, col: T(0x131a1a) }, [0, 0], [.2, 0], [.1, .4]); }
    M.sobre(null); for (const s of [-1, 1]) { caja(M, q(0, s * .53), g, .065, .06, z + .5, z + 2.02, ma); caja(M, q(0, s * .36), g, .035, .19, z + 1.72, z + 1.78, ma, true); } caja(M, c, g, .07, .72, z + 2.02, z + 2.14, ma);
    const R = .15, ct = z + 1.8; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283, w = (t: number, r: number, j: number): V3 => v3(q(Math.cos(t) * r, j), ct + Math.sin(t) * r); M.cuad(w(a, R, -.035), w(b, R, -.035), w(b, R - .025, 0), w(a, R - .025, 0), HIERRO); M.cuad(w(a, R - .025, 0), w(b, R - .025, 0), w(b, R, .035), w(a, R, .035), HIERRO); for (const j of [-.035, .035]) M.cuad(w(a, R, j), w(b, R, j), w(b, R - .05, j), w(a, R - .05, j), HIERRO); } for (const t of [0, .785, 1.57, 2.356]) { const d = Math.cos(t) * R * .8, e = Math.sin(t) * R * .8; M.cuad(v3(q(-d - e * .08, 0), ct - e + d * .08), v3(q(d - e * .08, 0), ct + e + d * .08), v3(q(d + e * .08, 0), ct + e - d * .08), v3(q(-d + e * .08, 0), ct - e - d * .08), HIERRO); } caja(M, q(0, 0), g, .015, .06, ct - .015, z + 2.02, HIERRO);
    const soga: Acabado = { capa: CAPA.revoco, col: T(0xb39c6c) }; caja(M, q(R, 0), g, .011, .011, z - .4, ct, soga); caja(M, q(-R, 0), g, .011, .011, z + 1.02, ct, soga);
    const he = q(-R, 0); for (let i = 0; i < 10; i++) { const P = (k: number, r: number, h: number): V3 => v3([he[0] + Math.cos(k * .6283) * r, he[1] + Math.sin(k * .6283) * r], h); M.cuad(P(i, .15, z + .68), P(i + 1, .15, z + .68), P(i + 1, .115, z + .95), P(i, .115, z + .95), ma); for (const h of [.72, .88]) M.cuad(P(i, .153 - (h - .68) * .13, z + h), P(i + 1, .153 - (h - .68) * .13, z + h), P(i + 1, .15 - (h - .68) * .13, z + h + .03), P(i, .15 - (h - .68) * .13, z + h + .03), HIERRO); M.tri(P(i, .118, z + .93), P(i + 1, .118, z + .93), v3(he, z + .93), { capa: CAPA.revoco, col: T(0x26302e) }, [0, 0], [.1, 0], [0, .1]); }
  }
  /** Crucero: gradas, fuste ochavado y cruz. */
  function cruz(c: P2, g: number): void {
    const M = sector(c).m, z = m.altura(...c), pi: Acabado = { capa: CAPA.silleria, col: T(0xcbb893) }; M.sobre(tierra); caja(M, c, g, .8, .8, z - .5, z + .2, pi); caja(M, c, g, .55, .55, z + .2, z + .42, pi); caja(M, c, g, .27, .27, z + .42, z + .95, pi); caja(M, c, g, .31, .31, z + .95, z + 1.02, pi);
    const o = (r: number, i: number): P2 => { const a = (i + .5) * Math.PI / 4 + g; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; }; for (let i = 0; i < 8; i++) M.cuad(v3(o(.15, i), z + 1.02), v3(o(.15, i + 1), z + 1.02), v3(o(.115, i + 1), z + 2.6), v3(o(.115, i), z + 2.6), pi); caja(M, c, g, .17, .17, z + 2.6, z + 2.74, pi); caja(M, c, g, .125, .125, z + 2.74, z + 3.6, pi); caja(M, c, g, .125, .34, z + 3.1, z + 3.32, pi);
  }

  function tapias(): void {
    for (const [n, t] of m.tapias.entries()) for (let i = 1, it = m.origen.get(n) ?? n, t0 = m.villa.tapias[it][0]; i < t.length; i++) {
      const a = t[i - 1], b = t[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const nx = (b[1] - a[1]) / l * .2, ny = -(b[0] - a[0]) / l * .2, M = (TAPIAS_FINAS.includes(it) ? viejas : sector(a)).m.sobre(tierra), za = m.altura(...a), zb = m.altura(...b), q = (p: P2, s: number): P2 => [p[0] + nx * s, p[1] + ny * s], r = az(t0[0], t0[1]), k: Acabado = r > .6 ? { capa: CAPA.mamposteria, col: T(0xab9470) } : { capa: CAPA.barro, bajo: 4, desgaste: 70, col: T(BARRO[Math.floor(r * 6)]) }, h = 1.95, te: Acabado = { capa: CAPA.teja, col: T(0xa4795c) };
      for (const s of [1, -1]) { const [c, d, zc, zd] = s > 0 ? [a, b, za, zb] : [b, a, zb, za]; M.cuad(v3(q(c, s), zc - .5), v3(q(d, s), zd - .5), v3(q(d, s), zd + h), v3(q(c, s), zc + h), k, [[0, zc - .5], [l, zd - .5], [l, zd + h], [0, zc + h]]); M.cuad(v3(q(c, s * 1.7), zc + h - .02), v3(q(d, s * 1.7), zd + h - .02), v3(d, zd + h + .17), v3(c, zc + h + .17), te, [[0, 0], [l, 0], [l, .4], [0, .4]]); }
      for (const [p, z] of [[a, za], [b, zb]] as const) M.cuad(v3(q(p, 1), z - .5), v3(q(p, -1), z - .5), v3(q(p, -1), z + h), v3(q(p, 1), z + h), k);
    }
  }
}
/** Lo menudo se ve de cerca; lejos no se distingue y cuesta. */
export function detalleVilla(G: THREE.Group, x: number, y: number, z: number, lejos: number, sombra: boolean, ligera: boolean): void {
  for (const o of G.children) { if (o.name === 'cuerpo') o.castShadow = !ligera; if (o.name === 'bulto') o.visible = ligera; if (o instanceof THREE.Group) for (const p of o.children) p.castShadow = !ligera; }
  for (const o of G.children) { if (o.name !== 'menudo' && o.name !== 'alero') continue; const s = (o as THREE.Mesh).geometry.boundingSphere!; o.visible = s.center.distanceTo(ojo.set(x, y, z)) - s.radius < (o.name === 'alero' ? lejos * 3 : lejos); if (o.name === 'menudo') o.castShadow = sombra; }
}
const ojo = new THREE.Vector3();
function dentro(p: P2[], [x, y]: P2): boolean { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; }
/** Piedras, matas y mojones junto al camino: dan sensación de velocidad y de escala. */
function menudencias(m: Mapa): THREE.Group {
  const G = new THREE.Group(), pi: THREE.Matrix4[] = [], ma: THREE.Matrix4[] = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  m.villa.calles.forEach((c, n) => { if (!c.libre || c.id === 'plaza-mayor') return; const L = m.largos[n];
    for (let s = 0; s < L; s += .55) { const [x, y] = m.puntoEn(n, s), [u, v] = m.puntoEn(n, s + .5), l = Math.hypot(u - x, v - y) || 1, r = az(s, n), r2 = az(n + 3, s * 1.7), lado = r > .5 ? 1 : -1, d = (c.ancho ?? 5) / 2 * (.85 + r2 * r2 * 4), px = x - (v - y) / l * d * lado, py = y + (u - x) / l * d * lado; if (m.contacto(px, py, .6)) continue;
      const piedra = az(s * 3.1, 2) > .5, t = piedra ? .05 + r2 * r2 * .16 : .1 + r2 * .14; q.setFromEuler(e.set(r, r2 * 6, 0)); M.compose(new THREE.Vector3(px, m.altura(px, py) + (piedra ? 0 : t * .4), -py), piedra ? q : q.setFromEuler(e.set(0, r2 * 6, 0)), new THREE.Vector3(t, t * (piedra ? .7 : 1.1), t)); (piedra ? pi : ma).push(M.clone()); } });
  const mata = mergeGeometries([0, 1, 2, 3, 4, 5, 6].map((k) => { const g = new THREE.ConeGeometry(.13, 1.5 + (k % 3) * .5, 3, 1, true); g.translate(0, .6, 0); g.rotateX(.25 + (k % 3) * .22); g.rotateY(k * .9); return g; }))!;
  const parte = (l: THREE.Matrix4[], d: boolean): THREE.Matrix4[] => l.filter((x) => enTramo(x.elements[12], -x.elements[14]) === d);
  for (const [l, g, c, d] of [pi, ma].flatMap((l, k) => [false, true].map((d) => [parte(l, d), k ? mata : new THREE.IcosahedronGeometry(1, 0), k ? 0x8f8a6c : 0x99948a, d] as const))) { if (!l.length) continue; const o = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true, side: THREE.DoubleSide }), l.length); l.forEach((x, i) => o.setMatrixAt(i, x)); o.receiveShadow = true; o.castShadow = true; o.computeBoundingSphere(); if (d) o.name = 'menudo-viejo'; G.add(o); }
  return G;
}
