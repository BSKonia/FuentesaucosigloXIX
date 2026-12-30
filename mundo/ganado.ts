import * as THREE from 'three';
import type { Figura } from '../sim/vida.ts';
import { conLumbre } from './lumbre.ts';
/** Vacas, ovejas, carneros, gallinas, cerdos y cabras (modelos en CREDITOS.md, preparados por herramientas/ganado). Cada especie y nivel es un solo dibujo:
 *  las patas, el cuello y la cola se doblan en el sombreador, con los pesos que trae cada vértice. */
export type Res = 'vaca' | 'oveja' | 'carnero' | 'gallina' | 'cerdo' | 'cabra';
interface Nivel { v: number; i: number; pos: number; nor: number; uv: number; g1: number; g2: number; ind: number }
interface Molde { patas: Record<string, [number, number, number][]>; cuello: [number, number]; nuca: [number, number]; cola: [number, number] | null; tex: string; niveles: Nivel[] }
type Modelos = { info: Partial<Record<Res, Molde>>; b: ArrayBuffer; tx: Record<string, { c: THREE.Texture; n: THREE.Texture | null }> };
/** Cómo se mueve cada una: vaivén de la pata, cuánto baja el cuello y la cabeza al comer, cuánto baja el cuerpo al echarse, y metros de cada nivel. */
const MODO: Record<Res, { amp: number; come: [number, number]; echa: number; lejos: [number, number, number]; cap: number }> = {
  vaca: { amp: .3, come: [-1.35, -.35], echa: .5, lejos: [13, 42, 230], cap: 60 }, oveja: { amp: .34, come: [-1.6, -.2], echa: .2, lejos: [9, 30, 420], cap: 200 }, carnero: { amp: .34, come: [-1.6, -.15], echa: .22, lejos: [9, 30, 420], cap: 24 },
  gallina: { amp: .55, come: [-1.75, -.6], echa: .08, lejos: [6, 16, 90], cap: 140 }, cerdo: { amp: .36, come: [-.52, -.3], echa: .22, lejos: [9, 30, 200], cap: 80 }, cabra: { amp: .36, come: [-1.35, -.1], echa: .24, lejos: [9, 30, 260], cap: 90 },
};
/** Color del pelo: tinte y cuánto manda sobre el del modelo. */
const CAPA: Record<Res, [number, number][]> = {
  vaca: [[0x74452a, .95], [0x553422, .95], [0x2a211c, .97], [0x8c5d36, .95], [0x857059, .92]], oveja: [[0xb5a88e, .9], [0xa6987c, .9], [0xbcb199, .9], [0xae9f82, .9], [0x3a3029, .95]], carnero: [[0xa89a7c, .85]],
  gallina: [[0xa8602f, 1], [0x8a4a26, 1], [0xf2ece0, 1], [0x3a3230, 1], [0xc08a4e, 1]], cerdo: [[0x3b302a, .93], [0x5e4030, .9], [0x28231f, .95], [0x4c3a30, .92]],
  cabra: [[0x6e4526, .85], [0x2a2320, .95], [0x8a5a30, .8], [0x4a3628, .92], [0xb5a48c, .85]],   // retinta, negra, colorada, castaña y clara
};
export async function cargarGanado(floja: boolean): Promise<Modelos> {
  const base = `${import.meta.env.BASE_URL}ganado/`, tl = new THREE.TextureLoader(), tx: Modelos['tx'] = {}, [info, b] = await Promise.all([fetch(`${base}ganado.json`).then((r) => r.json() as Promise<Modelos['info']>), fetch(`${base}ganado.gzb`).then((r) => new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]);
  await Promise.all(Object.values(info).map(async ({ tex }) => { const una = async (n: string, color: boolean): Promise<THREE.Texture> => { const t = await tl.loadAsync(`${base}${n}.webp`); t.flipY = false; if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = floja ? 1 : 4; return t; }; tx[tex] = { c: await una(tex, true), n: floja || tex === 'gallina' || tex === 'cerdo' ? null : await una(`${tex}-n`, false) }; })); return { info, b, tx };
}
const v3 = (a: number[]): string => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`;
function codigo(r: Res, m: Molde): string {
  const o = ['TI', 'DI', 'TD', 'DD'], M = MODO[r], J = o.flatMap((k) => m.patas[k] ?? m.patas['T' + k[1]]), dos = r === 'gallina';
  return `attribute vec4 g1,g2,aMov,aTin;attribute vec3 aPose;varying vec4 vTin;uniform float uTg;
  const vec3 JP[12]=vec3[12](${J.map(v3).join(',')});vec3 gP,gN;
  void gz(vec2 c,float a){float s=sin(a),k=cos(a);vec2 d=gP.xy-c;gP.xy=c+vec2(d.x*k-d.y*s,d.x*s+d.y*k);gN.xy=vec2(gN.x*k-gN.y*s,gN.x*s+gN.y*k);}
  void res(){gP=position;gN=normal;vTin=aTin;float ec=aPose.x;int k=int(g1.w*3.+.5);bool del=${dos ? 'false' : 'k==1||k==3'};
    float f=6.2832*(aMov.x+${dos ? '(k>=2?.5:0.)' : '(k==0?0.:k==1?.25:k==2?.5:.75)'}),am=aMov.y,al=max(0.,cos(f))*am;
    if(g1.x>0.){float h=am*${M.amp.toFixed(2)}*sin(f),c=-al*(del?1.05:${dos ? '.9' : '.6'}),p=-al*.7;
      // echada: las manos dobladas bajo el pecho y las patas recogidas a un lado
      h=mix(h,del?1.15:${dos ? '.2' : '1.0'},ec);c=mix(c,del?-2.55:${dos ? '.2' : '-1.95'},ec);p=mix(p,del?.4:.5,ec);
      gz(JP[k*3+2].xy,p*g1.z);gz(JP[k*3+1].xy,c*g1.y);gz(JP[k*3].xy,h*g1.x);}
    if(g2.x>0.){float co=aMov.z,ru=ec*sin(uTg*5.+aPose.z*9.)*.02;gz(vec2(${m.nuca.map((x) => x.toFixed(3)).join(',')}),(${M.come[1].toFixed(2)}*co+ru)*g2.y);float gi=aMov.w*g2.x*(1.-.7*co)+aMov.w*.5*g2.y;vec2 o=vec2(${m.cuello[0].toFixed(3)},0.),d=gP.xz-o;float s=sin(gi),c=cos(gi);gP.xz=o+vec2(d.x*c+d.y*s,-d.x*s+d.y*c);gN.xz=vec2(gN.x*c+gN.z*s,-gN.x*s+gN.z*c);gz(vec2(${m.cuello.map((x) => x.toFixed(3)).join(',')}),(${M.come[0].toFixed(2)}*co+.03*sin(f*2.)*am)*g2.x);}
    ${m.cola ? `if(g2.z>0.){float a=${dos ? '0.' : '(.10*sin(uTg*1.7+aPose.z*7.)+.22*max(0.,sin(uTg*.6+aPose.z*11.))*sin(uTg*5.))'}*g2.z,s=sin(a),c=cos(a);vec2 d=gP.yz-vec2(${m.cola[1].toFixed(3)},0.);gP.yz=vec2(${m.cola[1].toFixed(3)},0.)+vec2(d.x*c-d.y*s,d.x*s+d.y*c);}` : ''}
    gP.y+=${dos ? '.006' : '.012'}*abs(sin(f*2.))*am-ec*${M.echa.toFixed(2)};}`;
}
class Hato {
  readonly mallas: THREE.InstancedMesh[] = []; private readonly n = [0, 0, 0]; private readonly mov: THREE.InstancedBufferAttribute[] = []; private readonly tin: THREE.InstancedBufferAttribute[] = []; private readonly pose: THREE.InstancedBufferAttribute[] = []; private readonly cap: number;
  constructor(r: Res, m: Molde, M: Modelos, uT: { value: number }) {
    const cap = this.cap = MODO[r].cap, cod = codigo(r, m), t = M.tx[m.tex], gal = r === 'gallina', mat = new THREE.MeshStandardMaterial({ map: t.c, normalMap: t.n, roughness: r === 'oveja' || r === 'carnero' ? 1 : .8, alphaTest: gal ? .5 : 0, side: gal || r === 'cabra' ? THREE.DoubleSide : THREE.FrontSide });
    mat.onBeforeCompile = (h) => { h.uniforms.uTg = uT; h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>\n${cod}`).replace('#include <beginnormal_vertex>', 'res();vec3 objectNormal=gN;').replace('#include <begin_vertex>', 'vec3 transformed=gP;');
      h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTin;').replace('#include <map_fragment>', `#include <map_fragment>\n{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.55,.15)),mx=max(c.r,max(c.g,c.b)),sa=(mx-min(c.r,min(c.g,c.b)))/max(mx,.001);${gal ? 'float m=1.-smoothstep(.45,.7,sa);diffuseColor.rgb=mix(c,c*vTin.rgb*1.9,m*vTin.a);' : `float m=smoothstep(${r === 'vaca' ? '.55,.8' : '.12,.4'},sa);diffuseColor.rgb=mix(c,vTin.rgb*pow(l/${r === 'vaca' ? '.13' : r === 'cerdo' ? '.17' : r === 'cabra' ? '.20' : '.26'},.8),${r === 'cerdo' ? '1.' : 'm'}*vTin.a);`}}`); };
    mat.customProgramCacheKey = () => `ganado-${r}`; conLumbre(mat);
    const som = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: gal ? t.c : null, alphaTest: gal ? .5 : 0 }); som.onBeforeCompile = (h) => { h.uniforms.uTg = uT; h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>\n${cod}`).replace('#include <begin_vertex>', 'res();vec3 transformed=gP;'); }; som.customProgramCacheKey = () => `ganado-s-${r}`;
    m.niveles.forEach((q, i) => { const g = new THREE.BufferGeometry(), p = new THREE.InterleavedBuffer(Float32Array.from(new Int16Array(M.b, q.pos, q.v * 4), (x) => x / 12000), 4), i8 = new THREE.InterleavedBuffer(new Int8Array(M.b, q.nor, q.v * 4), 4); g.setAttribute('position', new THREE.InterleavedBufferAttribute(p, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(i8, 3, 0, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(M.b, q.uv, q.v * 2), 2)); g.setAttribute('g1', new THREE.BufferAttribute(new Uint8Array(M.b, q.g1, q.v * 4), 4, true)); g.setAttribute('g2', new THREE.BufferAttribute(new Uint8Array(M.b, q.g2, q.v * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(M.b, q.ind, q.i), 1));
      const at = (k: number, n: string, l: THREE.InstancedBufferAttribute[]): void => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); l.push(a); }; at(4, 'aMov', this.mov); at(4, 'aTin', this.tin); at(3, 'aPose', this.pose);
      const o = new THREE.InstancedMesh(g, mat, cap); o.customDepthMaterial = som; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; o.visible = false; this.mallas.push(o); });
  }
  pon(i: number, M: THREE.Matrix4, mov: [number, number, number, number], tin: THREE.Color, fu: number, echa: number, quien: number): void { const k = this.n[i]; if (k >= this.cap) return; this.n[i]++; this.mallas[i].setMatrixAt(k, M); this.mov[i].setXYZW(k, ...mov); this.tin[i].setXYZW(k, tin.r, tin.g, tin.b, fu); this.pose[i].setXYZ(k, echa, 0, quien % 17 / 17); }
  fin(): void { this.mallas.forEach((o, i) => { const n = this.n[i]; o.count = n; o.visible = n > 0; if (n) for (const [a, k] of [[o.instanceMatrix, 16], [this.mov[i], 4], [this.tin[i], 4], [this.pose[i], 3]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; } this.n[i] = 0; }); }
}
const az = (i: number, s: number): number => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
export class Ganado {
  readonly grupo = new THREE.Group(); private readonly h: Partial<Record<Res, Hato>> = {}; private readonly uT = { value: 0 }; private readonly est = new WeakMap<object, { come: number; echa: number; giro: number; fase: number; a: number }>(); private readonly col = {} as Record<Res, [THREE.Color, number][]>;
  private readonly M = new THREE.Matrix4(); private readonly p = new THREE.Vector3(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(); private readonly s = new THREE.Vector3(); private readonly largo = {} as Record<Res, number>;
  constructor(M: Modelos) { for (const [k, m] of Object.entries(M.info) as [Res, Molde][]) { const h = this.h[k] = new Hato(k, m, M, this.uT); this.grupo.add(...h.mallas); this.col[k] = CAPA[k].map(([c, f]) => [new THREE.Color(c), f]); this.largo[k] = 4 * MODO[k].amp * m.patas.TI[0][1]; } }
  tiene(t: string): t is Res { return t in this.h; }
  /** `desde`: nivel de detalle más fino que se permite. `ve`: si está en pantalla; si no, solo se lleva la cuenta de su postura. */
  pon(f: Figura, d: number, dt: number, desde: number, ve: boolean): void {
    const r: Res = f.t === 'oveja' && f.n % 19 === 0 && this.h.carnero ? 'carnero' : f.t as Res, h = this.h[r]!, m = MODO[r]; let s = this.est.get(f); if (!s) this.est.set(f, (s = { come: 0, echa: 0, giro: 0, fase: az(f.n, 1), a: f.a }));
    const t = this.uT.value, para = f.v < .05, gal = r === 'gallina', k = Math.min(1, dt * (gal ? 9 : 1.6)), echa = para && !gal && !f.guiado && az(f.n, 5) < .45 && Math.sin(t * .021 + f.n * 2.3) > -.2, come = para && !echa && (gal ? Math.sin(t * 1.3 + f.n * 2) > .1 : Math.sin(t * .13 + f.n * 1.7) > (r === 'vaca' ? .15 : -.35));
    s.echa += Math.max(-dt * .7, Math.min(dt * .35, (echa ? 1 : 0) - s.echa)); s.come += ((come ? 1 - (gal ? .35 * Math.max(0, Math.sin(t * 9 + f.n)) : 0) : 0) - s.come) * k; s.giro += ((come ? .25 : 1) * Math.sin(t * .23 + f.n) * Math.sin(t * .11 + f.n * 3) * (para ? .75 : .15) - s.giro) * Math.min(1, dt * 1.5); s.fase = (s.fase + f.v * dt / this.largo[r]) % 1;
    const fo = f.forceja ?? 0; if (fo) { s.come += (0 - s.come) * Math.min(1, dt * 6); s.giro += (Math.sin(t * 3.1) * .55 * fo - s.giro) * Math.min(1, dt * 5); }
    f.tuerce = s.giro; if (!ve || d > m.lejos[2]) return; const e = f.buey ? 1.13 : (r === 'oveja' ? .93 : 1) * (.93 + az(f.n, 76) * .14), c = this.col[r], [co, fu] = c[r === 'oveja' && f.n % 13 ? f.n % 4 : r === 'oveja' ? 4 : Math.floor(az(f.n, 75) * c.length)];
    const u = s.echa, su = u * u * (3 - 2 * u); this.M.compose(this.p.set(f.x - Math.cos(f.a) * fo * .1, f.z - fo * .04, -f.y + Math.sin(f.a) * fo * .1), this.q.setFromEuler(this.e.set(0, f.a, fo * (.055 + Math.sin(t * 2.6) * .012), 'YZX')), this.s.set(e, e, f.buey ? 1.2 : e)); this.e.order = 'XYZ'; h.pon(Math.max(desde, d < m.lejos[0] ? 0 : d < m.lejos[1] ? 1 : 2), this.M, [s.fase, Math.min(1, f.v * 3), s.come, s.giro], co, fu, su, f.n);
  }
  /** Un buey del yugo: la vaca, más grande y más ancha, con la cabeza quieta. Se dibuja en el cuadro siguiente. */
  uncido(x: number, y: number, z: number, a: number, cuesta: number, fase: number, anda: number, n: number, d: number, desde: number, ve: boolean): void {
    const h = this.h.vaca; if (!h || !ve) return; const [co, fu] = this.col.vaca[[0, 3, 3, 1][n % 4]]; this.M.compose(this.p.set(x, z, -y), this.q.setFromEuler(this.e.set(0, a, cuesta, 'YZX')), this.s.set(1.13, 1.13, 1.22)); this.e.order = 'XYZ'; h.pon(Math.max(desde, d < 13 ? 0 : d < 42 ? 1 : 2), this.M, [fase, anda, 0, 0], co, fu, 0, n + 3);
  }
  fin(dt: number): void { this.uT.value += dt; for (const h of Object.values(this.h)) h.fin(); }
}
