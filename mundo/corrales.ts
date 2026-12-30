import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { azar } from '../sim/campo.ts';
import type { Mapa } from '../sim/mapa.ts';
import type { Puesto } from '../sim/multitud.ts';
import type { Puerta } from '../sim/puertas.ts';
import { TABLERO, type Mesa } from '../sim/mesas.ts';
import type { Portillo } from '../sim/pastoreo.ts';
/** Lo que no se mueve de los corrales, el mercado y las tabernas. */
const K = new THREE.Color();
export class Obra {
  private readonly l: THREE.BufferGeometry[] = []; private M = new THREE.Matrix4();
  en(x: number, y: number, z: number, a: number): this { this.M = new THREE.Matrix4().makeRotationY(a).setPosition(x, z, -y); return this; }
  pon(g: THREE.BufferGeometry, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this { const q = g.index ? g.toNonIndexed() : g, n = q.getAttribute('position').count, a = new Float32Array(n * 3); K.set(c); for (let i = 0; i < n; i++) { const v = n > 400 ? 1 : .88 + azar(Math.floor(i / 6), this.l.length) * .2; a.set([K.r * v, K.g * v, K.b * v], i * 3); } q.deleteAttribute('uv'); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)).applyMatrix4(this.M); this.l.push(q); return this; }
  caja(w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this { return this.pon(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  palo(r: number, h: number, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this { return this.pon(new THREE.CylinderGeometry(r, r, h, 6), c, x, y, z, rx, ry, rz); }
  bulto(a: number, b: number, d: number, c: number, x = 0, y = 0, z = 0): this { return this.pon(this.monton(a, b, d), c, x, y, z); }
  /** Bola con bultos, para sacos, paja y estiércol. */
  private monton(a: number, b: number, d: number): THREE.BufferGeometry { const g = new THREE.SphereGeometry(1, a > .5 ? 20 : 9, a > .5 ? 12 : 6), p = g.getAttribute('position'); if (a > .5) for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .07 * Math.sin(x * 7 + z * 5) + .05 * Math.sin(y * 11 + z * 13 + x * 3); p.setXYZ(i, x * k, y * k, z * k); } g.scale(a, b, d); g.computeVertexNormals(); return g; }
  malla(): THREE.Mesh { const m = new THREE.Mesh(this.l.length ? mergeGeometries(this.l)! : new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.name = 'corral'; return m; }
}
const TABLA = 0x7d684c, VIEJA = 0x6a5842, PAJA = 0xa8925f;
/** Las hojas de los portillos, que se abren hacia dentro. */
export class Portones {
  readonly m: THREE.InstancedMesh; private readonly l: Portillo[]; private readonly z: number[]; private readonly visto: number[];
  constructor(mapa: Mapa, l: Portillo[]) {
    this.l = l; this.z = l.map((p) => mapa.altura(...p.en)); this.visto = l.map(() => -1); const o = new Obra(); o.en(0, 0, 0, 0); for (let i = 0; i < 5; i++) o.caja(.045, 1.78 + azar(i, 3) * .06, .222, i % 3 ? TABLA : VIEJA, 0, .97, .115 + i * .227); for (const s of [1, -1]) { for (const h of [.4, 1.5]) o.caja(.045, .13, 1.12, VIEJA, s * .042, h, .57); o.caja(.04, .11, 1.45, VIEJA, s * .042, .95, .57, .78); }
    const g = o.malla(); this.m = new THREE.InstancedMesh(g.geometry, g.material, l.length * 2); this.m.name = 'portones'; this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; this.actualizar();
  }
  actualizar(): void { let hay = false; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), u = new THREE.Vector3(1, 1, 1); this.l.forEach((g, i) => { if (this.visto[i] === g.hoja) return; this.visto[i] = g.hoja; hay = true; const a = Math.atan2(g.ny, g.nx), k = g.hoja * g.hoja * (3 - 2 * g.hoja) * 1.75, h = 1.15; for (const s of [0, 1]) { const x = g.en[0] + (s ? 1 : -1) * g.ny * h, y = g.en[1] - (s ? 1 : -1) * g.nx * h; this.m.setMatrixAt(i * 2 + s, M.compose(p.set(x, this.z[i], -y), q.setFromEuler(e.set(0, a + (s ? Math.PI : 0) + k * (s ? -1 : 1) * -1, 0)), u)); } }); if (hay) this.m.instanceMatrix.needsUpdate = true; }
}
export function corrales(m: Mapa, L: Portillo[], ramos: Puerta[]): THREE.Mesh {
  const o = new Obra();
  for (const { c, en: [x, y], nx, ny } of L) { const a = Math.atan2(ny, nx), z = m.altura(x, y); o.en(x, y, z, a);
    for (const s of [1, -1]) { for (const e of [-1.2, 1.2]) o.palo(.1, 2.3, 0x59482f, s * .28, 1.1, e); } o.palo(.12, 2.8, 0x59482f, 0, 2.2, 0, Math.PI / 2);
    const [cx, cy] = c.centro, zc = m.altura(cx, cy), g = azar(Math.round(cx), 4) * 6.28, sitio = (r: number, k: number): [number, number] | null => { for (let i = 0; i < 16; i++) { const w = g + k + i * .4, X = cx + Math.cos(w) * r, Y = cy + Math.sin(w) * r; if (!m.contacto(X, Y, .75)) return [X, Y]; } return null; };
    const p = sitio(c.radio * .8, 0); if (p) { o.en(p[0], p[1], m.altura(...p), g); o.caja(.5, .1, 2, VIEJA, 0, .3, 0); for (const s of [-1, 1]) o.caja(.06, .3, 2, TABLA, s * .25, .45, 0); for (const s of [-1, 1]) o.caja(.5, .35, .08, TABLA, 0, .42, s); o.bulto(.2, .13, .9, PAJA, 0, .55, 0); for (const s of [-.8, .8]) o.caja(.4, .3, .1, VIEJA, 0, .13, s); }
    const e = sitio(c.radio * .85, 2.4); if (e) o.en(e[0], e[1], m.altura(...e) - .1, 1).bulto(1.1, .55, .9, 0x4a3b2a).bulto(.7, .42, .8, 0x57452f, .7, 0, .4); const h = sitio(c.radio * .75, 4.2); if (h) { o.en(h[0], h[1], m.altura(...h) - .1, 2).bulto(.95, 1.05, .95, PAJA).bulto(.62, .75, .62, 0xb39c68, .05, .75, 0).bulto(1.15, .3, 1.1, 0x9a855a, .1, .05, .1); o.palo(.03, 2.4, 0x8a7558, 0, .8, 0); }
    void zc; }
  // Un ramo sobre la puerta dice que hay vino
  for (const p of ramos) { o.en(p.x, p.y, p.z + p.al + .25, Math.atan2(p.ny, p.nx)); o.palo(.02, .9, 0x59482f, .4, .1, 0, 0, 0, -1.2); for (let i = 0; i < 16; i++) o.bulto(.05 + azar(i, 1) * .05, .16, .05, i % 3 ? 0x4f5b2f : 0x6b6a3a, .72 + (azar(i, 2) - .5) * .28, .1 + (azar(i, 3) - .5) * .4, (azar(i, 4) - .5) * .34); }
  const r = o.malla(); r.name = 'corrales'; return r;
}
/** Mesas de la calle con sus bancos. Lo que hay encima va aparte: de noche se recoge. */
export function terrazas(L: readonly Mesa[]): { muebles: THREE.Group; servicio: THREE.Group } {
  const muebles = new THREE.Group(), servicio = new THREE.Group(); muebles.name = 'mesas'; servicio.name = 'servicio'; for (const de of new Set(L.map((q) => q.de))) { const [a, b] = terraza(L.filter((q) => q.de === de)); muebles.add(a); servicio.add(b); } return { muebles, servicio };
}
/** Las de una casa van juntas, y así no se dibujan las que no se ven. */
function terraza(L: readonly Mesa[]): [THREE.Mesh, THREE.Mesh] {
  const o = new Obra(), s = new Obra(), BARRO = [0x755642, 0x634634, 0x857055], CLARA = 0x6d5f4c, OSCURA = 0x574b3c, { l, w } = TABLERO;
  for (const q of L) { o.en(q.x, q.y, q.z, q.a); s.en(q.x, q.y, q.z, q.a); const R = (k: number): number => azar(q.id * 53 + k, 617);
    for (let i = 0; i < 4; i++) o.caja(l * 2, .035, w / 2 - .008, i % 2 ? CLARA : OSCURA, (R(i) - .5) * .06, .727 + R(i + 4) * .006, -w + (i + .5) * w / 2); for (const e of [-1, 1]) { o.caja(.07, .06, w * 1.8, OSCURA, e * l * .74, .68, 0); for (const k of [-1, 1]) o.palo(.026, .92, OSCURA, e * l * .74, .3, k * w * .72, k * .24); } o.caja(l * 1.45, .05, .06, OSCURA, 0, .3, 0);
    for (const k of q.doble ? [1, -1] : [-1]) { const z = k * .68; o.caja(l * 1.95, .04, .25, k > 0 ? CLARA : OSCURA, (R(k + 9) - .5) * .1, .43, z); for (const e of [-1, 1]) for (const j of [-1, 1]) o.palo(.021, .56, OSCURA, e * l * .78, .17, z + j * .08, j * .17); }
    s.pon(new THREE.CylinderGeometry(.13, .1, .1, 14), BARRO[q.id % 3], -.1, .8, .02); s.pon(new THREE.CylinderGeometry(.115, .115, .012, 14), 0x85683c, -.1, .845, .02); s.pon(new THREE.CylinderGeometry(.045, .075, .22, 12), BARRO[(q.id + 1) % 3], .32, .855, -.06).pon(new THREE.CylinderGeometry(.05, .045, .06, 12), BARRO[(q.id + 1) % 3], .32, .985, -.06);
    s.pon(new THREE.SphereGeometry(1, 16, 10).scale(.14, .07, .13), 0x8a6a45, .62, .79, .06).pon(new THREE.SphereGeometry(1, 12, 8).scale(.07, .05, .06), 0xa88e63, .8, .775, -.14); s.pon(new THREE.CylinderGeometry(.1, .1, .07, 16), 0xb7a67c, -.62, .78, -.07); s.pon(new THREE.CylinderGeometry(.14, .13, .015, 16), 0x8a7558, -.62, .75, -.07); for (const k of [1, -1]) for (const u of [-.68, 0, .68]) if (k < 0 || q.doble) s.pon(new THREE.CylinderGeometry(.095, .06, .03, 14), R(u * 9 + k) > .5 ? 0xa39a85 : BARRO[1], u + .06, .762, k * .2);
    if (q.naipes) for (let i = 0; i < 6; i++) s.caja(.055, .004, .085, 0xe2d9c0, -.3 + R(i + 20) * .7, .749 + i * .001, (R(i + 30) - .5) * .22, 0, R(i + 40) * 3); }
  const a = o.malla(), b = s.malla(); b.castShadow = false; return [a, b];
}
/** Puestos: mesa de tablas con género, y toldo en algunos. */
export function mercado(m: Mapa, P: Puesto[]): THREE.Mesh {
  const o = new Obra();
  for (const [n, p] of P.entries()) { const R = (k: number): number => azar(n * 37 + k, 611), z = m.altura(p.x, p.y); o.en(p.x, p.y, z, p.a);
    const suelo = p.que === 2 || p.que === 5; if (!suelo) { o.caja(.85, .05, 2.05, TABLA, 0, .74, 0); for (const s of [-.8, .8]) for (const t of [-.3, .3]) o.palo(.03, .78, VIEJA, t, .37, s, 0, 0, t * .35); }
    if (n % 2 === 0) { for (const [x, w] of [[-.75, -1.15], [-.75, 1.15], [.7, -1.15], [.7, 1.15]]) o.palo(.025, x > 0 ? 2 : 2.35, 0x8a7558, x, x > 0 ? 1 : 1.17, w); o.caja(1.75, .02, 2.55, [0xc9bc9d, 0xb9a57f, 0xa8a08c][n % 3], 0, 2.17, 0, 0, 0, -.235); }
    const sobre = (f: (x: number, w: number, i: number) => void, a = 3, b = 6): void => { for (let i = 0; i < a * b; i++) f(-.28 + (i % a) * .28 + (R(i) - .5) * .06, -.85 + Math.floor(i / a) * (1.7 / (b - 1)) + (R(i + 50) - .5) * .06, i); };
    if (p.que === 0) sobre((x, w, i) => o.bulto(.12, .06, .12, i % 4 ? 0xb07f45 : 0xc39556, x, .8, w));                                   // pan
    else if (p.que === 1) sobre((x, w, i) => { const c = [0x6f8a45, 0xb7a98a, 0x8a3f3a][Math.floor(i / 6)]; o.bulto(.09, .08, .1, c, x, .82, w); });   // hortaliza
    else if (p.que === 2) { for (let i = 0; i < 6; i++) { const x = (i % 2 - .5) * .8, w = (Math.floor(i / 2) - 1) * .75; o.bulto(.27, .3, .27, 0xa8946c, x, .24, w); o.pon(new THREE.CylinderGeometry(.21, .21, .05, 10), [0xc9a964, 0xb98f4a, 0xd2bd87][i % 3], x, .5, w); } }   // grano y garbanzo
    else if (p.que === 3) sobre((x, w, i) => { const c = i % 2 ? 0xa7663f : 0x8f5434; o.bulto(.1, .13, .1, c, x, .88, w); o.pon(new THREE.CylinderGeometry(.06, .045, .1, 8), c, x, 1.03, w); }, 2, 5);  // cacharros
    else if (p.que === 4) for (let i = 0; i < 9; i++) o.caja(.62, .07, .34, [0x6b4a3a, 0x4f5d70, 0xb7a888, 0x7c3b35, 0x5a5a48][i % 5], 0, .8 + Math.floor(i / 5) * .075, -.8 + (i % 5) * .4);   // paño
    else if (p.que === 5) for (let i = 0; i < 7; i++) { const x = (R(i) - .5) * .9, w = -.95 + i * .32; o.pon(new THREE.CylinderGeometry(.2, .14, .26, 10, 1, true), i % 2 ? 0xa58a56 : 0x8f7646, x, .13, w); o.pon(new THREE.TorusGeometry(.19, .012, 4, 12, 3.14), 0x8f7646, x, .26, w); }   // cestos
    else sobre((x, w, i) => o.pon(new THREE.CylinderGeometry(.1, .1, .08, 12), i % 3 ? 0xd3bd84 : 0xbda166, x, .8, w), 3, 5);        // queso
    if (R(90) < .6) o.bulto(.26, .34, .24, 0x9b8a66, -.85, .28, R(91) < .5 ? 1.25 : -1.25); }
  const r = o.malla(); r.name = 'mercado'; r.visible = false; return r;
}
