import * as THREE from 'three';
import type { Bestia } from '../sim/bestia.ts';
import type { Mapa } from '../sim/mapa.ts';
import type { Carreta, Trafico } from '../sim/trafico.ts';
import type { Calidad } from './calidad.ts';
import { TiroModelo } from './tiros.ts';
import type { Ganado } from './ganado.ts';
import { CAPAS, Equido, HUESOS, type Fauna, type TipoEquido } from './equido.ts';
import { conLumbre } from './lumbre.ts';
import { CarroModelo } from './modelos.ts';
/** Caballos, mulas y burros de los demás, y sus carros. Los cercanos se mueven tramo a tramo; los demás se dibujan juntos, con un paso sencillo. */
export interface Res { /** Quién es, para que no cambie de cuerpo. */ de: object; tipo: TipoEquido; capa: number; x: number; y: number; z: number; a: number; cuesta: number; v: number; fase: number; marcha: number; pelada: boolean; talla?: number; b?: Bestia }
interface Arreos { cuero: THREE.Material; paño: THREE.Material; zalea: THREE.Material; corral?: THREE.Material; carro: Record<string, THREE.Mesh> }
/** Animales enteros, carros a la vez y metros hasta donde se ven. */
const N: Record<Calidad, [number, number, number]> = { ligera: [4, 2, 70], media: [7, 3, 90], alta: [12, 5, 140], ultra: [18, 8, 200] };
/** Todos los de una especie, en un solo dibujo: la malla sencilla con las patas balanceadas en el sombreador. */
class Recua {
  readonly m: THREE.InstancedMesh; readonly cap: number; n = 0; private readonly paso: THREE.InstancedBufferAttribute; private readonly M = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(); private readonly p = new THREE.Vector3(); private readonly u = new THREE.Vector3(1, 1, 1); private readonly col: THREE.Color[];
  constructor(tipo: TipoEquido, fauna: Fauna, cap: number) {
    this.cap = cap;
    const F = fauna[tipo], g0 = F.geos[F.geos.length - 1], g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g0.attributes)) g.setAttribute(k, a); g.setIndex(g0.index); for (const q of g0.groups) g.addGroup(q.start, q.count, q.materialIndex);
    this.paso = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPaso', this.paso);
    const j = ['TI', 'DI', 'TD', 'DD'].map((k) => F.J['raiz' + k]), i0 = HUESOS.indexOf('raizTI'), cab = `attribute vec4 skinIndex;attribute vec4 skinWeight;attribute vec2 aPaso;const vec3 JR[4]=vec3[4](${j.map((v, i) => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${(i * .25).toFixed(2)})`).join(',')});`;
    const anda = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => { m.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>\n${cab}`).replace('#include <begin_vertex>', `vec3 transformed=position;{float wP=0.;int pP=0;for(int i=0;i<4;i++){float s=skinIndex[i]-${i0}.;if(s>=-.5&&s<15.5){wP+=skinWeight[i];pP=int(s+.5)/4;}}if(wP>.01){vec3 r=JR[pP];float an=sin(6.2832*(aPaso.x+r.z))*aPaso.y*wP,c=cos(an),s=sin(an);vec2 d=transformed.xy-r.xy;transformed.xy=r.xy+vec2(d.x*c-d.y*s,d.x*s+d.y*c);}}`); }; m.customProgramCacheKey = () => `recua-${tipo}`; return conLumbre(m); };
    const [c, p] = F.mats as THREE.MeshStandardMaterial[]; this.m = new THREE.InstancedMesh(g, [anda(new THREE.MeshStandardMaterial({ map: c.map, vertexColors: true, roughness: .85 })), anda(new THREE.MeshStandardMaterial({ map: p.map, color: p.color, alphaTest: .4, roughness: .9, side: THREE.DoubleSide }))], cap); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true; this.m.setColorAt(0, new THREE.Color()); this.m.count = 0;
    this.col = CAPAS[tipo].map(([, t, l]) => new THREE.Color(t).multiplyScalar(l));
  }
  pon(r: Res): void { if (this.n >= this.cap) return; this.M.compose(this.p.set(r.x, r.z, -r.y), this.q.setFromEuler(this.e.set(0, r.a, Math.atan2(r.cuesta, 1), 'YZX')), this.u.setScalar(r.talla ?? 1)); this.m.setMatrixAt(this.n, this.M); this.m.setColorAt(this.n, this.col[r.capa % this.col.length]); this.paso.setXY(this.n++, r.fase, Math.min(1, Math.abs(r.v) / .5) * (r.marcha >= 3 ? .55 : .34)); }
  fin(): void { this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) { this.m.instanceMatrix.needsUpdate = this.m.instanceColor!.needsUpdate = this.paso.needsUpdate = true; } this.n = 0; }
}
export class Cabana {
  readonly grupo = new THREE.Group(); nivel: Calidad = 'alta'; private finos: Arreos | null = null; private readonly fauna: Fauna; private readonly mapa: Mapa; private readonly pool: Record<TipoEquido, Equido[]> = { caballo: [], mula: [], burro: [], tiro: [], cargado: [] }; private readonly puesto = new Map<object, { tipo: TipoEquido; e: Equido }>(); private readonly recuas: Record<Exclude<TipoEquido, 'tiro' | 'cargado'>, Recua>; private readonly tiros = new Map<Carreta, TiroModelo>(); /** Quien dibuja las vacas: también los bueyes. */ ganado: Ganado | null = null; private readonly carros = new Map<Carreta, CarroModelo>(); private readonly esf = new THREE.Sphere(new THREE.Vector3(), 2.2); private readonly fr = new THREE.Frustum(); private readonly pv = new THREE.Matrix4();
  constructor(mapa: Mapa, fauna: Fauna) { this.mapa = mapa; this.fauna = fauna; this.recuas = { caballo: new Recua('caballo', fauna, 80), mula: new Recua('mula', fauna, 40), burro: new Recua('burro', fauna, 40) }; for (const r of Object.values(this.recuas)) this.grupo.add(r.m); }
  /** Cuero, lana y madera del acabado fino, o null. */
  viste(f: Arreos | null): void { this.finos = f; for (const l of Object.values(this.pool)) for (const e of l) e.fino(f, false); for (const { e } of this.puesto.values()) e.fino(f, false); for (const c of this.carros.values()) { c.fino(f ? f.carro : null); c.mula.fino(f, false); } for (const c of this.tiros.values()) c.fino(f); }
  /** El cuerpo que tiene ahora un animal, si está entero. */
  cuerpo(de: object): Equido | null { return this.puesto.get(de)?.e ?? null; }
  /** `fijos`: los que llevo o monto, que siempre tienen cuerpo. */
  animales(dt: number, l: Res[], fijos: ReadonlySet<object>, cam: THREE.Camera): void {
    this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = cam.position, tope = N[this.nivel][0], k = l.map((r) => ({ r, d: fijos.has(r.de) ? -1 : Math.hypot(r.x - p.x, -r.y - p.z) })).filter((q) => q.d < 420 && (q.d < 12 || this.fr.intersectsSphere((this.esf.center.set(q.r.x, q.r.z + 1, -q.r.y), this.esf)))).sort((a, b) => a.d - b.d);
    const vale = new Set(k.filter((q, i) => q.d < 0 || i < tope && q.d < 60).map((q) => q.r.de)); for (const [de, q] of this.puesto) if (!vale.has(de)) { q.e.g.visible = false; this.pool[q.tipo].push(q.e); this.puesto.delete(de); }
    for (const { r, d } of k) {
      if (!vale.has(r.de)) { this.recuas[r.tipo as 'mula'].pon(r); continue; } let q = this.puesto.get(r.de); if (!q) { let e = this.pool[r.tipo].pop(); if (!e) { e = new Equido(r.tipo, this.fauna); e.g.rotation.order = 'YZX'; e.fino(this.finos, false); this.grupo.add(e.g); } this.puesto.set(r.de, (q = { tipo: r.tipo, e })); }
      const e = q.e; e.g.visible = true; e.g.scale.setScalar(r.talla ?? 1); e.pinta(r.capa); e.arrea(r.pelada); e.nivel(d < 9 && this.nivel !== 'ligera' ? 0 : d < 28 ? 1 : 2); if (r.b) e.suelta(dt, r.b); else { e.g.position.set(r.x, r.z, -r.y); e.g.rotation.set(0, r.a, Math.atan2(r.cuesta, 1)); e.actualizar(dt, { v: r.v, w: 0, marcha: r.marcha, fase: r.fase, esfuerzo: 0, mulaGiro: 0 }, { aire: r.marcha >= 3 ? 'galope' : r.marcha === 2 ? 'trote' : 'paso', come: false }); }
    } for (const r of Object.values(this.recuas)) r.fin();
  }
  private tiro(c: Carreta, escena: THREE.Scene): TiroModelo { let m = this.tiros.get(c); if (!m) { m = new TiroModelo(this.mapa, escena, this.fauna, c); if (this.finos) m.fino(this.finos); this.tiros.set(c, m); } return m; }
  /** Los tiros se hacen en la carga: crearlos al cruzarse con ellos daba un tirón de 170 ms. */
  adelanta(t: Trafico, escena: THREE.Scene): void { for (const c of [...t.carros, ...t.parados]) if (c.tiro !== 'mula') this.tiro(c, escena).ver(false); }
  trafico(dt: number, t: Trafico, x: number, y: number, noche: number, escena: THREE.Scene): void {
    const [, n, R] = N[this.nivel], cerca = [...t.carros, ...t.parados].map((c) => ({ c, d: Math.hypot(c.x - x, c.y - y) })).filter((q) => !q.c.fuera && q.d < R).sort((a, b) => a.d - b.d).slice(0, n), si = new Set(cerca.map((q) => q.c));
    for (const [c, m] of this.carros) if (!si.has(c)) { m.ver(false); m.mula.g.visible = false; }
    for (const [c, m] of this.tiros) if (!si.has(c)) m.ver(false);
    for (const { c, d } of cerca) if (c.tiro !== 'mula') { const m = this.tiro(c, escena); m.ver(true); m.actualizar(dt, c, d, this.nivel === 'ligera' ? 1 : 0, this.ganado, d < 16 || this.fr.intersectsSphere((this.esf.center.set(c.x, c.z + 1, -c.y), this.esf.radius = 5, this.esf))); this.esf.radius = 2.2; }
    for (const { c, d } of cerca) if (c.tiro === 'mula') { let m = this.carros.get(c); if (!m) { m = new CarroModelo(this.mapa, escena, this.fauna, true); if (this.finos) { m.fino(this.finos.carro); m.mula.fino(this.finos, false); } m.bulto(c.lleva || null); m.mula.pinta(c.capa); this.carros.set(c, m); } m.ver(true); m.mula.g.visible = c.enganchada; m.mula.nivel(d < 10 && this.nivel !== 'ligera' ? 0 : d < 45 ? 1 : 2); m.actualizar(dt, c, 0, false, null, null, noche); }
  }
}
