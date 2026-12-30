/** Tablas pintadas y género de las tiendas, y lo que se come y se bebe en la mano o en la mesa. */
import * as THREE from 'three';
import { azar } from '../sim/campo.ts';
import type { Escaparate } from '../sim/escaparate.ts';
import type { Zurron } from '../sim/zurron.ts';
import { Obra } from './corrales.ts';
const HIERRO = 0x2e2b28, SACO = 0xa8946c, MADERA = 0x6a5842, CLARA = 0x7d684c, BARRO = 0x8f5434;
const ROTULOS = ['ABACERÍA', 'CARNICERÍA', 'PAN', 'BOTICA', 'MESÓN', 'POSADA'];
/** Las tablas, todas en una textura: letra de pincel sobre madera pintada. */
function pintura(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256 * ROTULOS.length; const g = c.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle';
  ROTULOS.forEach((t, i) => {
    const y = i * 256; g.fillStyle = ['#d9c9a0', '#d3c3a0', '#e0d0a8', '#c9d0b8', '#c8b48c', '#d2c096'][i]; g.fillRect(0, y, 512, 256); g.fillStyle = ['#6d2a20', '#7a2620', '#7b4a1e', '#2f4a34', '#4a2c1a', '#5a2f1c'][i]; for (const [a, b] of [[10, 9], [26, 3]]) { g.fillRect(a, y + a, 512 - 2 * a, b); g.fillRect(a, y + 256 - a - b, 512 - 2 * a, b); g.fillRect(a, y + a, b, 256 - 2 * a); g.fillRect(512 - a - b, y + a, b, 256 - 2 * a); }
    let s = 120; do g.font = `700 ${s -= 4}px "Palatino Linotype",Palatino,Georgia,serif`; while (g.measureText(t).width > 446); g.fillText(t, 256, y + (i ? 134 : 108)); if (!i) { g.font = '600 38px "Palatino Linotype",Palatino,Georgia,serif'; g.fillText('Aceite · Sal · Bacalao', 256, y + 188); }
    // Desgaste: vetas, desconchones y chorretones, distintos en cada tabla
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(60,42,24,${.04 + azar(k, i) * .07})`; g.fillRect(0, y + azar(k, i + 9) * 256, 512, 1 + azar(k, i + 19) * 3); } for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(110,84,54,${.3 + azar(k, i + 29) * .4})`; g.beginPath(); g.ellipse(azar(k, i + 39) * 512, y + azar(k, i + 49) * 256, 1 + azar(k, i + 59) ** 3 * 9, 1 + azar(k, i + 69) * 3, azar(k, 3) * 3, 0, 7); g.fill(); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Dos mallas: lo que es de bulto y las tablas pintadas. */
export function tiendas(L: readonly Escaparate[]): THREE.Mesh[] {
  const o = new Obra(), P: number[] = [], U: number[] = [], N: number[] = [], I: number[] = [];
  L.forEach((e, n) => {
    const p = e.puerta, a = Math.atan2(p.ny, p.nx), R = (k: number): number => azar(n * 41 + k, 633); o.en(p.x, p.y, p.z, a); const Z = (w: number): number => -w;   // w, a lo largo de la fachada como en sim
    // Tabla: colgada de un brazo de hierro, que se lee a lo largo de la calle; bajo un soportal, de la viga y de cara a la plaza
    const c = Math.cos(a), s = Math.sin(a), i = ROTULOS.indexOf(e.rotulo), v0 = 1 - (i + 1) / ROTULOS.length, v1 = 1 - i / ROTULOS.length, V = e.viga, W2 = V ? .62 : .46, H2 = V ? .3 : .23, tw = Z(V ? V.w : e.tabla * (p.an / 2 + .3)), top = V ? 2.98 : p.al + .64, cy = V ? 2.42 : top - .1 - H2, cx = V ? V.d : W2 + .14;
    if (V) { for (const q of [-.5, .5]) o.caja(.012, top - cy, .012, HIERRO, cx, (top + cy) / 2, tw + q); o.caja(.03, H2 * 2, W2 * 2, MADERA, cx, cy, tw); }
    else { o.caja(1.1, .025, .025, HIERRO, .55, top, tw).caja(.5, .02, .02, HIERRO, .25, top - .17, tw, 0, 0, .72).caja(.03, .5, .07, HIERRO, .02, top - .12, tw); for (const x of [.26, .96]) o.caja(.008, .1, .008, HIERRO, x, top - .05, tw); o.caja(W2 * 2, H2 * 2, .03, MADERA, cx, cy, tw); }
    for (const k of [1, -1]) { const b = P.length / 3; for (const [u, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = cx + (V ? k * .017 : u * k * W2), z = tw + (V ? -u * k * W2 : k * .017); P.push(p.x + x * c + z * s, p.z + cy + y * H2, -(p.y + x * s - z * c)); N.push(V ? c * k : s * k, 0, V ? -s * k : c * k); U.push((u + 1) / 2, y < 0 ? v0 : v1); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    if (e.que === 'abacera') { const x0 = Z((e.genero ?? 0) > 0 ? -(p.an / 2 + .12) : p.an / 2 + .12); for (let k = 0; k < 11; k++) for (const j of [0, 1, 2]) o.bulto(.038, .034, .038, j === 1 ? 0xb9a78c : 0xcdbfa6, .05 + (j === 1 ? .025 : 0), p.al - .12 - k * .075, x0 + (j - 1) * .045); }   // ristra de ajos junto a la puerta
    if (e.genero === null) return; const chico = e.l < .6, lw = e.l + .1, w = Z(e.genero), en = (x: number, z: number): [number, number] => [x, w + z];
    // Toldo: dos palos, travesaño y lona que cae un poco en el centro
    const T = p.al + .28, B = Math.max(1.98, p.al - .02), F = 1.15; for (const q of [-lw, lw]) o.palo(.02, F * 1.05, CLARA, F / 2, (T + B) / 2, w + q, 0, 0, Math.PI / 2 - Math.atan2(T - B, F)); o.palo(.02, lw * 2 + .06, CLARA, F, B, w, Math.PI / 2);
    { const g = new THREE.PlaneGeometry(F + .04, lw * 2 + .1, 8, 12), q = g.getAttribute('position'); for (let k = 0; k < q.count; k++) { const x = (q.getX(k) / (F + .04) + .5), z = q.getY(k); q.setXYZ(k, x * (F + .04), T + (B - T) * x + .02 - Math.sin(x * Math.PI) * .05 * (1 - (z / lw) ** 2), w + z); } g.computeVertexNormals(); o.pon(g, [0xb9a57f, 0xc9bc9d, 0xa8a08c][n % 3]); for (let k = 0, m = chico ? 6 : 9, g = (lw * 2 + .08) / m; k < m; k++) o.caja(.012, .13 + R(k) * .02, g - .005, k % 2 ? 0xc9bc9d : 0x8a5a44, F + .02, B - .06, w - lw - .04 + (k + .5) * g, 0, 0, .06); }
    const saco = (x: number, z: number, col: number, h = .5): void => { const [X, W] = en(x, z); o.bulto(.2, h / 2 + .03, .2, SACO, X, h / 2, W); o.pon(new THREE.TorusGeometry(.165, .03, 6, 14), 0xb8a67e, X, h, W, Math.PI / 2); const g = new THREE.SphereGeometry(.16, 14, 6, 0, 6.3, 0, 1.57); g.scale(1, .4, 1); o.pon(g, col, X, h - .015, W); };
    const cesta = (x: number, z: number): [number, number] => { const [X, W] = en(x, z); o.pon(new THREE.CylinderGeometry(.21, .16, .22, 14, 1, true), 0x8f7646, X, .11, W); o.pon(new THREE.TorusGeometry(.21, .016, 5, 16), 0xa58a56, X, .22, W, Math.PI / 2); return [X, W]; };
    if (e.que === 'abacera') {
      saco(.3, chico ? -.22 : -.5, 0xc9a964); saco(.32, chico ? .24 : -.06, 0xe4ded0, .42); if (!chico) { const [X, W] = en(.32, .42); o.pon(new THREE.CylinderGeometry(.19, .17, .55, 16), MADERA, X, .28, W); for (const h of [.1, .45]) o.pon(new THREE.CylinderGeometry(.194, .19, .035, 16, 1, true), HIERRO, X, h, W); for (let k = 0; k < 9; k++) o.caja(.05, .02, .16, k % 2 ? 0x8d8f8a : 0xa9a79a, X + Math.cos(k * 2.4) * .08, .57 + k * .006, W + Math.sin(k * 2.4) * .08, 0, k * 2.4); }   // garbanzos, sal y un barril de sardinas
      for (let k = 0; k < 3; k++) { const z = w + (k - 1) * (chico ? .28 : .42), g = new THREE.ConeGeometry(.15, .62, 7, 1); g.scale(1, 1, .16); o.pon(g, k % 2 ? 0xd3c7a6 : 0xc4b790, F * .62, T + (B - T) * .62 - .42, z, 0, .4 + R(k)); o.caja(.006, .1, .006, 0x7a6a48, F * .62, T + (B - T) * .62 - .06, z); }   // pencas de bacalao
    } else if (e.que === 'panadera') { for (const q of chico ? [-.22, .24] : [-.4, .15]) { const [X, W] = cesta(.32, q); for (let k = 0; k < 6; k++) o.bulto(.095, .055, .085, k % 2 ? 0xb07f45 : 0xc39556, X + Math.cos(k * 1.9) * (k ? .09 : 0), .2 + k * .022, W + Math.sin(k * 1.9) * (k ? .09 : 0)); } }
    else { const [X, W] = en(.34, chico ? 0 : -.2); o.pon(new THREE.CylinderGeometry(.2, .23, .62, 14), 0x7a6347, X, .31, W); o.caja(.02, .13, .2, 0x8a8a86, X, .69, W, .3); for (let k = 0; k < 3; k++) { const z = w + (k - 1) * (chico ? .28 : .45); for (let j = 0; j < 7; j++) o.bulto(.022, .05, .022, 0x8a3a2a, F * .6, T + (B - T) * .6 - .14 - j * .075, z + Math.sin(j * .9) * .02); } }   // tajo y chorizos
  });
  const a = o.malla(); a.name = 'corrales'; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const b = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: pintura() })); b.name = 'rotulos'; b.receiveShadow = true; b.matrixAutoUpdate = false; return [a, b];
}
/** Lo que se está comiendo o bebiendo. Cada cosa es una malla pequeña, y solo se ve la que toca. */
export class Comida {
  readonly grupo = new THREE.Group(); private readonly de = new Map<string, THREE.Mesh>(); private readonly cuchara: THREE.Mesh; private readonly caldo: THREE.Mesh; private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler();
  constructor() {
    this.grupo.name = 'comida'; const hace = (k: string, f: (o: Obra) => void): THREE.Mesh => { const o = new Obra(); o.en(0, 0, 0, 0); f(o); const m = o.malla(); m.castShadow = false; m.visible = false; m.frustumCulled = false; this.grupo.add(m); this.de.set(k, m); return m; };
    hace('vino', (o) => { o.pon(new THREE.LatheGeometry([[0, 0], [.036, 0], [.042, .03], [.04, .08], [.034, .1], [.031, .1], [.036, .07], [.034, .015], [0, .012]].map(([x, y]) => new THREE.Vector2(x, y)), 18), BARRO, 0, -.05, 0); o.pon(new THREE.TorusGeometry(.024, .006, 6, 12, 3.6), BARRO, -.04, 0, 0, 0, 0, 1.3); o.pon(new THREE.CircleGeometry(.035, 16), 0x3d0f16, 0, .035, 0, -Math.PI / 2); });
    hace('jicara', (o) => { o.pon(new THREE.LatheGeometry([[0, 0], [.022, 0], [.034, .035], [.036, .065], [.033, .065], [.03, .02], [0, .01]].map(([x, y]) => new THREE.Vector2(x, y)), 18), 0xcfc4a8, 0, -.03, 0); o.pon(new THREE.CircleGeometry(.032, 16), 0x3a2114, 0, .025, 0, -Math.PI / 2); });
    hace('pan', (o) => { o.bulto(.075, .042, .065, 0xb07f45).bulto(.05, .034, .052, 0xe0cda2, .034, .004, 0); }); hace('rosca', (o) => { o.pon(new THREE.TorusGeometry(.045, .017, 8, 18, 5.6), 0xbd8b4c, 0, 0, 0, Math.PI / 2); });
    hace('queso', (o) => { const g = new THREE.CylinderGeometry(.085, .085, .04, 10, 1, false, 0, .8); o.pon(g, 0xdcc58c, -.03, 0, -.05); }); hace('chorizo', (o) => { for (let i = 0; i < 6; i++) o.bulto(.017, .017, .02, 0x8a3a2a, Math.sin(i * .4) * .02, 0, (i - 2.5) * .026); }); hace('chocolate', (o) => { o.caja(.05, .014, .035, 0x4a2a1a); });
    const plato = (k: string, col: number, f: (o: Obra) => void): void => { hace(k, (o) => { o.pon(new THREE.LatheGeometry([[0, 0], [.05, 0], [.06, .01], [.098, .052], [.093, .054], [.056, .016], [0, .012]].map(([x, y]) => new THREE.Vector2(x, y)), 22), BARRO); f(o); }); void col; }; plato('cocido', 0, () => undefined); plato('caldo', 0, () => undefined);
    this.caldo = hace('lleno', (o) => { o.pon(new THREE.CircleGeometry(.086, 20), 0xa07a3c, 0, .042, 0, -Math.PI / 2); for (let i = 0; i < 26; i++) { const r = Math.sqrt(azar(i, 5)) * .07, w = i * 2.4; o.bulto(.009, .008, .009, i % 9 === 0 ? 0x9a4a30 : 0xd2b070, Math.cos(w) * r, .044, Math.sin(w) * r); } });
    this.cuchara = hace('cuchara', (o) => { o.caja(.1, .005, .008, 0x8a7558, -.05, 0, 0).bulto(.02, .007, .014, 0x8a7558, .014, -.002, 0); });
  }
  /** Para compilarlo todo antes de que haga falta. */ muestra(si: boolean): void { for (const m of this.de.values()) m.visible = si; }
  /** `mano`: dónde está la mano; `sitio`: dónde va el plato. `yaw`: hacia dónde se mira. */
  actualizar(z: Zurron, mano: THREE.Vector3 | null, sitio: THREE.Vector3 | null, yaw: number): void {
    for (const m of this.de.values()) m.visible = false; const c = z.toma; if (!c || !mano) return; const k = z.alza(), m = this.de.get(c.que); if (!m) return; m.visible = true;
    if (c.que === 'cocido' || c.que === 'caldo') { if (!sitio) { m.visible = false; return; } m.position.copy(sitio); m.scale.setScalar(1); this.caldo.visible = c.quedan > 0; const r = z.resto(); this.caldo.position.copy(sitio); this.caldo.position.y -= (1 - r) * .024; this.caldo.scale.set(.72 + r * .28, 1, .72 + r * .28); this.cuchara.visible = true; this.cuchara.position.copy(mano).add(new THREE.Vector3(Math.cos(yaw) * .05, .015, -Math.sin(yaw) * .05)); this.cuchara.quaternion.setFromEuler(this.e.set(0, yaw + Math.PI * k, -.45 + k * .45, 'YXZ')); return; }
    m.position.copy(mano); const bebe = c.g.uso === 'bebe'; if (!bebe) m.scale.setScalar(.35 + .65 * z.resto()); this.q.setFromEuler(this.e.set(0, yaw, bebe ? k * (.75 + (1 - z.resto()) * .5) : k * .3, 'YXZ')); m.quaternion.copy(this.q); m.position.y += .02;
  }
}
