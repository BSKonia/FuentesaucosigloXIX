import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Carro } from '../sim/carro.ts';
import type { Bestia } from '../sim/bestia.ts';
import type { Mapa } from '../sim/mapa.ts';
import type { ArrieroModelo } from './arriero.ts';
import { Equido, type Fauna } from './equido.ts';
import { V, caja, entre, mat, pieza } from './piezas.ts';
export { V, caja, entre, mat, pieza } from './piezas.ts';
/** El carro, hecho con piezas. Adelante es +X, arriba +Y, izquierda −Z. */
const RIENDA = new THREE.MeshLambertMaterial({ color: 0x1c130d, side: THREE.DoubleSide }), MAD = mat(0x7d7365), MAD2 = mat(0x635a4e), HIERRO = mat(0x4a4a4c, .45, .7), SACO = mat(0xa39a86, 1), LIENZO = mat(0xbdb5a4, 1), PIEL = mat(0xa5806a, .7);
/** Cuerda entre dos puntos, con su comba. */
export class Cuerda {
  readonly m = new THREE.Mesh(new THREE.BufferGeometry(), RIENDA); constructor(en: THREE.Object3D) { this.m.frustumCulled = false; this.m.castShadow = true; this.m.visible = false; en.add(this.m); }
  /** `aparta`: hacia dónde se abre en medio, para rodear un cuello. */
  pon(a: THREE.Vector3, b: THREE.Vector3, largo: number, aparta?: THREE.Vector3): void { this.m.visible = true; const d = a.distanceTo(b), q = a.clone().lerp(b, .5); q.y -= Math.min(.8, Math.sqrt(Math.max(0, largo * largo - d * d)) * .45 + .03); if (aparta) q.add(aparta); cinta(this.m.geometry, new THREE.CatmullRomCurve3([a.clone(), q, b.clone()])); }
}
function rueda(): THREE.Group {
  const g = new THREE.Group(), pinas = new THREE.TorusGeometry(.595, .045, 8, 40), llanta = new THREE.CylinderGeometry(.65, .65, .075, 44, 1, true), b: THREE.BufferGeometry[] = []; pinas.scale(1, 1, .9); llanta.rotateX(Math.PI / 2);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.push(entre(V(Math.cos(a) * .08, Math.sin(a) * .08, 0), V(Math.cos(a) * .58, Math.sin(a) * .58, 0), .027, .021, 6)); }
  const cubo = new THREE.CylinderGeometry(.1, .1, .3, 14); cubo.rotateX(Math.PI / 2); pieza([...b, pinas, cubo], MAD, g); const l = pieza([llanta], HIERRO, g); l.material = new THREE.MeshStandardMaterial({ color: 0x55565a, metalness: .75, roughness: .38, side: THREE.DoubleSide });
  const a1 = new THREE.TorusGeometry(.1, .012, 6, 16), a2 = a1.clone(); a1.translate(0, 0, .13); a2.translate(0, 0, -.13); pieza([a1, a2], HIERRO, g); return g;
}
/** Rienda: un tubo de tres caras cuya malla se reutiliza en cada cuadro. */
const TR = 18;
function cinta(g: THREE.BufferGeometry, c: THREE.CatmullRomCurve3): void {
  let p = g.getAttribute('position') as THREE.BufferAttribute | undefined, n = g.getAttribute('normal') as THREE.BufferAttribute;
  if (!p) { const ix: number[] = []; for (let i = 0; i < TR; i++) for (let k = 0; k < 3; k++) { const a = i * 3 + k, b = i * 3 + (k + 1) % 3; ix.push(a, b, a + 3, b, b + 3, a + 3); } p = new THREE.BufferAttribute(new Float32Array((TR + 1) * 9), 3).setUsage(THREE.DynamicDrawUsage); n = new THREE.BufferAttribute(new Float32Array((TR + 1) * 9), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', p); g.setAttribute('normal', n); g.setIndex(ix); }
  const o = new THREE.Vector3(), t = new THREE.Vector3(), l = new THREE.Vector3(), u = new THREE.Vector3();
  for (let i = 0; i <= TR; i++) { c.getPoint(i / TR, o); c.getTangent(i / TR, t); l.set(-t.z, 0, t.x).normalize(); u.crossVectors(l, t); for (let k = 0; k < 3; k++) { const a = k * 2.094, x = Math.cos(a), y = Math.sin(a), j = i * 3 + k; n.setXYZ(j, l.x * x + u.x * y, l.y * x + u.y * y, l.z * x + u.z * y); p.setXYZ(j, o.x + n.getX(j) * .009, o.y + n.getY(j) * .009, o.z + n.getZ(j) * .009); } }
  p.needsUpdate = n.needsUpdate = true;
}
/** Lo que hace falta saber de un carro para dibujarlo. */
export type CarroVisto = Pick<Carro, 'x' | 'y' | 'z' | 'a' | 'v' | 'w' | 'marcha' | 'fase' | 'esfuerzo' | 'mulaGiro' | 'balanceo' | 'cabeceo' | 'ruedaI' | 'ruedaD' | 'enganchada' | 'punto'>;
export class CarroModelo {
  readonly g = new THREE.Group(); private readonly caja = new THREE.Group(); private readonly ri = rueda(); private readonly rd = rueda(); readonly mula: Equido; /** El farol cuenta como luz también apagado: así de día y de noche valen los mismos sombreadores. */ siempre = false; readonly farol = new THREE.PointLight(0xffb060, 0, 16, 1.6);
  readonly manos = [new THREE.Group(), new THREE.Group()]; private readonly riendas: THREE.Mesh[] = []; private readonly brazos = new THREE.Group();
  private readonly llama: THREE.Mesh; private inclina = 0;
  private readonly mapa: Mapa;
  /** `ajeno`: el carro de otro. Su farol no alumbra, para no añadir luces. */
  constructor(mapa: Mapa, escena: THREE.Scene, fauna: Fauna, ajeno = false) {
    this.mapa = mapa; this.mula = new Equido('mula', fauna); escena.add(this.g, this.mula.g); this.g.add(this.caja, this.ri, this.rd); this.g.rotation.order = this.mula.g.rotation.order = 'YZX';
    this.ri.position.set(0, .65, -.72); this.rd.position.set(0, .65, .72);
    const t: THREE.BufferGeometry[] = [], h: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {   // varas: rectas en la caja y algo alzadas hacia la mula
      t.push(entre(V(-1.2, .82, s * .46), V(1.15, .84, s * .46), .05, .05), entre(V(1.13, .84, s * .46), V(3.5, 1.03, s * .30), .05, .03), entre(V(-1.15, 1.34, s * .56), V(1.1, 1.34, s * .56), .028), entre(V(-1.15, 1.1, s * .55), V(1.1, 1.1, s * .55), .02));
      for (let i = 0; i < 8; i++) t.push(entre(V(-1.1 + i * .31, .84, s * .52), V(-1.1 + i * .31, 1.4, s * .57), .019, .016, 6)); h.push(entre(V(3.45, 1.026, s * .302), V(3.53, 1.033, s * .298), .038, .034));
    }
    for (let i = 0; i < 9; i++) t.push(caja(-1.06 + i * .262, .885, 0, .245, .03, 1.02)); t.push(entre(V(-1.15, 1.32, -.56), V(-1.15, 1.32, .56), .025));
    pieza(t, MAD, this.caja); pieza([entre(V(0, .65, -.86), V(0, .65, .86), .035), ...h], HIERRO, this.caja);
    pieza([caja(.86, 1.17, 0, .3, .04, 1.0), caja(1.32, .8, 0, .2, .035, .92), caja(0, .73, 0, .14, .14, 1.0)], MAD2, this.caja);
    const saco = (x: number, y: number, z: number, r: number, l = .42): THREE.BufferGeometry => { const g = new THREE.CapsuleGeometry(.2, l, 5, 12); g.rotateZ(Math.PI / 2); g.scale(1, .78, 1.15); g.rotateY(r); g.translate(x, y, z); return g; };
    pieza([saco(-.75, 1.05, -.28, .1), saco(-.72, 1.05, .26, -.14), saco(-.1, 1.05, -.27, 1.5, .3), saco(-.08, 1.05, .27, 1.62, .3), saco(-.6, 1.33, 0, .3)], SACO, this.caja); pieza([saco(.32, 1.06, .05, 1.57, .5)], MAD2, this.caja);
    pieza([caja(1.05, 1.5, .62, .02, .02, .16), caja(1.05, 1.27, .68, .11, .015, .11), caja(1.05, 1.46, .68, .11, .02, .11), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => caja(1.05 + a * .05, 1.365, .68 + b * .05, .01, .19, .01)))], HIERRO, this.caja); this.llama = pieza([new THREE.SphereGeometry(.035, 8, 6).scale(.8, 1.3, .8).translate(1.05, 1.35, .68)], new THREE.MeshBasicMaterial({ color: 0xffc070 }), this.caja); this.llama.castShadow = false; this.farol.position.set(1.15, 1.42, .8); if (!ajeno) this.caja.add(this.farol);
    this.caja.add(this.brazos); for (const s of [-1, 1]) { const m = this.manos[(s + 1) / 2]; this.brazos.add(m); pieza([entre(V(-.34, -.06, s * .1), V(-.03, 0, 0), .058, .043, 10)], LIENZO, m); const p = new THREE.SphereGeometry(.048, 10, 8); p.scale(1.25, .8, .9); pieza([p], PIEL, m); const r = new THREE.Mesh(new THREE.BufferGeometry(), RIENDA); r.castShadow = true; r.frustumCulled = false; escena.add(r); this.riendas.push(r); }
  }
  private readonly bultos = new Map<string, THREE.Mesh>();
  /** Lo que llevo por encargo, encima de lo mío. */
  bulto(id: string | null): void {
    for (const [k, m] of this.bultos) m.visible = k === id; if (!id || this.bultos.has(id)) return; const l: THREE.BufferGeometry[] = [], en = (g: THREE.BufferGeometry, x: number, y: number, z: number, r = 0): void => { g.rotateY(r); g.translate(x, y, z); l.push(g.index ? g.toNonIndexed() : g); }; let c = 0xb7a27a;
    if (id === 'cantaros') { c = 0xa9643e; for (let i = 0; i < 8; i++) en(new THREE.LatheGeometry([[.0, 0], [.06, 0], [.115, .1], [.12, .17], [.05, .27], [.045, .31], [.06, .33]].map(([r, y]) => new THREE.Vector2(r, y)), 14), .52 - Math.floor(i / 2) * .27, 1.36 - (i < 2 ? .22 : 0), i % 2 ? .3 : -.3, i); }
    else if (id === 'verdura') { c = 0x6d8a3f; for (let i = 0; i < 4; i++) { en(new THREE.CylinderGeometry(.2, .15, .2, 12), .1 - Math.floor(i / 2) * .5, 1.42, i % 2 ? .27 : -.27); for (let j = 0; j < 6; j++) en(new THREE.IcosahedronGeometry(.075, 1), .1 - Math.floor(i / 2) * .5 + Math.cos(j) * .1, 1.55, (i % 2 ? .27 : -.27) + Math.sin(j) * .1, j); } }
    else if (id.startsWith('cera')) { c = 0x7a5a3a; en(new THREE.BoxGeometry(.62, .3, .42), -.15, 1.46, 0, .06); en(new THREE.BoxGeometry(.66, .04, .46), -.15, 1.63, 0, .06); }
    else { if (id.startsWith('vino')) c = 0x4a2f22; else if (id === 'carbon') c = 0x4b463f; else if (id === 'lana') c = 0xd9cfb8; for (let i = 0; i < (id === 'lana' ? 2 : id.startsWith('vino') ? 3 : 4); i++) { const g = new THREE.CapsuleGeometry(id === 'lana' ? .23 : .18, .44, 5, 12); g.rotateZ(Math.PI / 2); g.scale(1, .82, 1.1); en(g, .02 - Math.floor(i / 2) * .55, 1.45 + (i === 2 && id.startsWith('vino') ? .02 : 0), i % 2 ? .24 : -.24, 1.5 + i * .07); } }
    const m = new THREE.Mesh(mergeGeometries(l.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; })), new THREE.MeshStandardMaterial({ color: c, roughness: .9 })); m.castShadow = m.receiveShadow = true; this.caja.add(m); this.bultos.set(id, m);
  }
  private viejo: THREE.Object3D[] | null = null; private nuevo: THREE.Object3D[] = [];
  /** Cambia las piezas sencillas por el carro de Blender (herramientas/tramo/carro.py). Medidas y movimiento son los mismos. */
  fino(p: Record<string, THREE.Mesh> | null): void {
    if (!this.viejo) this.viejo = [...this.caja.children.filter((o) => o instanceof THREE.Mesh && o !== this.llama && ![...this.bultos.values()].includes(o)), ...this.ri.children, ...this.rd.children];
    if (p && !this.nuevo.length) { const pon = (m: THREE.Mesh, en: THREE.Object3D): void => { const o = m.clone(); en.add(o); this.nuevo.push(o); }; pon(p.caja, this.caja); pon(p.carga, this.caja); pon(p.rueda, this.ri); pon(p.rueda, this.rd); }
    for (const o of this.viejo) o.visible = !p; for (const o of this.nuevo) o.visible = !!p;
  }
  /** Rueda partida: el carro descansa sobre el eje. */ rota = false;
  /** Lo aparta de la vista entero, con sus riendas. */
  ver(si: boolean): void { this.g.visible = si; if (!si) for (const r of this.riendas) r.visible = false; }
  actualizar(dt: number, c: CarroVisto, giro: number, subido: boolean, cuerpo: ArrieroModelo | null, b0: Bestia | null, noche: number): void {
    this.farol.intensity = noche * 26; this.farol.visible = this.siempre || noche > .02; this.llama.visible = noche > .05; this.inclina += ((c.enganchada ? 0 : -.31) - this.inclina) * Math.min(1, dt * 3);
    const g = this.g; g.position.set(c.x, c.z, -c.y); g.rotation.set(c.balanceo, c.a, c.cabeceo); this.caja.rotation.z = this.inclina; this.caja.position.set(Math.sin(this.inclina) * .65, .65 * (1 - Math.cos(this.inclina)), 0); this.ri.rotation.z = -c.ruedaI; this.rd.rotation.z = -c.ruedaD;
    if (c.enganchada) { const [mx, my] = c.punto(2.62, 0), M = this.mapa, am = c.a + c.mulaGiro * .35, z0 = M.altura(mx + Math.cos(am) * .5, my + Math.sin(am) * .5), z1 = M.altura(mx - Math.cos(am) * .5, my - Math.sin(am) * .5);
    this.mula.g.position.set(mx, (z0 + z1) / 2 - M.barro(mx, my) * .1, -my); this.mula.g.rotation.set(0, am, Math.atan2(z0 - z1, 1)); this.mula.actualizar(dt, c, { cansancio: b0 ? 1 - Math.min(1, b0.energia * 1.6) : 0, miedo: b0?.miedo ?? 0 }); } else if (b0) this.mula.suelta(dt, b0);
    this.rd.visible = !this.rota; if (this.rota) { g.rotation.x += .42; g.position.y -= .24; }
    this.brazos.visible = subido && !cuerpo; const w = Math.sin(c.fase * 12.56) * .012 * Math.min(1, c.v);
    for (const s of [-1, 1]) { const i = (s + 1) / 2, m = this.manos[i]; m.position.set(1.2 - giro * s * -.09 + w, 1.52 + Math.abs(giro) * .02, s * .13); }
    this.g.updateMatrixWorld(); this.mula.g.updateMatrixWorld(); const a = new THREE.Vector3(), b = new THREE.Vector3();
    this.riendas.forEach((r, i) => { r.visible = c.enganchada; if (!r.visible) return; const s = i ? 1 : -1; if (subido) (cuerpo ?? this).manos[i].getWorldPosition(a); else this.g.localToWorld(a.set(1.1, 1.36, s * .4)); this.mula.bocado[i].getWorldPosition(b); const an = this.mula.g.localToWorld(new THREE.Vector3(.3, 1.44, s * .19)), t = giro * s > .05 ? .02 : .09, q = a.clone().lerp(an, .5); q.y -= t; cinta(r.geometry, new THREE.CatmullRomCurve3([a.clone(), q, an, b.clone()])); });
  }
}
