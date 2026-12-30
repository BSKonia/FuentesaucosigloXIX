import { conLumbre } from './lumbre.ts';
import * as THREE from 'three';
import type { Mapa } from '../sim/mapa.ts';
import { C, type Campo } from '../sim/campo.ts';
import { ASPECTO } from './aspecto.ts';
import { RAFAGA, type Compartido } from './vegetacion.ts';
import { EN_CAJAS, EN_EXTRA } from '../sim/tramo.ts';
import { GLSL_CAPAS, type Texturas } from './materiales.ts';

/** Terreno por cuadrantes: detalle de 1 m junto a la cámara y cada vez menos lejos. */
const N = 64, MIN = 62.5;
const ruido = (x: number, y: number): number => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const grano = (): THREE.CanvasTexture => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!, im = g.createImageData(512, 512);
  let s = 5; const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  const b = new Float32Array(512 * 512).fill(.93);
  for (let k = 0; k < 2600; k++) { const x = r() * 512, y = r() * 512, q = 1 + r() * r() * 7, o = (r() - .6) * .3; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) if (i * i + j * j < q * q) b[((y + j) & 511) * 512 + ((x + i) & 511)] += o * (1 - (i * i + j * j) / (q * q)); }
  for (let i = 0; i < b.length; i++) { const v = Math.max(0, Math.min(255, (b[i] + (r() - .5) * .13) * 255)); im.data.set([v, v, v, 255], i * 4); }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
};

export class Terreno {
  readonly grupo = new THREE.Group();
  private readonly nodos = new Map<string, THREE.Mesh>();
  private readonly mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: grano() });
  private readonly indice: THREE.BufferAttribute;
  private readonly mapa: Mapa;
  detalle = 1.25; /** Metros que baja el terreno corriente bajo el suelo fino del tramo. */ readonly uBajo = { value: 0 };
  private readonly campo: Campo;
  constructor(mapa: Mapa, campo: Campo, uso: Compartido, tx: Texturas) {
    this.mapa = mapa; this.campo = campo; const surcos = ASPECTO[campo.momento].map((a) => a.surco ?? 0);
    this.mat.onBeforeCompile = (h) => {   // peso 1: camino y calles; peso 0: el color sale del mosaico de tierras
      Object.assign(h.uniforms, { uBajo: this.uBajo, ...uso, ...tx, uSurco: { value: surcos } });
      h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBajo;attribute vec2 peso;varying float vPeso,vPiedra;varying vec3 vMundo;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvPeso=peso.x;vPiedra=peso.y;vMundo=position;vec2 pB=vec2(position.x,-position.z);transformed.y-=uBajo*max(${EN_CAJAS('pB', 1)},${EN_EXTRA('pB', 1)});`);
      h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>
        ${GLSL_CAPAS}
        vec3 piedraG(vec3 c){float g=dot(c,vec3(.33));return mix(vec3(g),c,.45)*vec3(1.1,1.1,1.12);}
        varying float vPeso,vPiedra;varying vec3 vMundo;uniform sampler2D uCampo,uDato;uniform vec3 uZona;uniform float uT,uSurco[16];uniform vec4 uOjo;${RAFAGA}`)
        .replace('#include <color_fragment>', `vec2 pm=vec2(vMundo.x,-vMundo.z),pd=pm+uFino*(vec2(sin(pm.y*.7)+sin(pm.x*.31+pm.y*.2),sin(pm.x*.6+1.)+sin(pm.y*.27-pm.x*.2))*.55+(vec2(manchas(pm*1.3),manchas(pm*1.3+7.))-.5)*1.5),uvc=(pd-uZona.xy)/(uZona.z*2000.),gx=dFdx(uvc),gy=dFdy(uvc);vec3 cs=vColor.rgb;if(vPeso<.995){vec3 cc=textureGrad(uCampo,uvc,gx,gy).rgb;float dj=distance(pm,uOjo.xy);
        ivec2 ic=clamp(ivec2(uvc*2000.),ivec2(0),ivec2(1999));vec4 dd=texelFetch(uDato,ic,0)*255.;int co=int(dd.r+.5);float an=dd.g/255.*PI,sw=uSurco[co]*(1.-smoothstep(25.,110.,dj));
        if(sw>0.){float s=dot(pm,vec2(-sin(an),cos(an)));cc*=1.+sw*.3*sin(s*8.4+sin(dot(pm,vec2(cos(an),sin(an)))*.6)*.3);}
        if((co==1||co==2)&&dd.a>.5)/* donde se ha quitado la mies no hay sombra de mies */cc*=mix(uFino<.5?.9:.62,.84+.36*rafaga(pm,uT),smoothstep(10.,42.,dj));
        cs=mix(cc*1.05,vColor.rgb,vPeso);}
        vec2 nT=vec2(0.),ta=dFdx(pm),tb=dFdy(pm);float dt=distance(pm,uOjo.xy),cerca=1.-smoothstep(60.,140.,dt);if(cerca>0.){float em=vPiedra*vPeso*smoothstep(.43,.53,manchas(pm*.16));vec3 tt=capaC(7,pm,ta,tb);if(em>0.)tt=mix(tt,piedraG(capaC(8,pm,ta,tb)),em);if(uFino>.5)nT=mix(capaN(7,pm,ta,tb),capaN(8,pm,ta,tb),em)*cerca*mix(.5,1.,vPeso);cs*=mix(vec3(1.),tt,cerca*mix(.55,1.,vPeso));}cs*=.84+.32*manchas(pm*.05);diffuseColor.rgb*=cs;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uFino>.5&&cerca>0.)normal=relieveV(-vViewPosition,pm,normal,nT);');
    }; conLumbre(this.mat, 'suelo'); const M = N + 3, ix: number[] = [];
    for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const a = j * M + i; ix.push(a, a + 1, a + M, a + 1, a + M + 1, a + M); }
    this.indice = new THREE.BufferAttribute(new Uint16Array(ix), 1);
    this.grupo.add(this.lejos());
  }
  /** 1 en caminos, calles y solares; 0 donde manda el mosaico. */
  private peso(x: number, y: number): number {
    const m = this.mapa; if (m.barro(x, y) > .02) return 1; const k = m.cercaCalle(x, y, 8), q = this.campo.cubierta(x, y), l = k && m.villa.calles[k.calle].libre ? (m.villa.calles[k.calle].ancho ?? 5) / 2 : 0;
    const via = k && l ? 1 - Math.min(1, Math.max(0, (k.d - l) / 1.1)) : 0; return q === C.solar ? 1 : via;
  }
  private color(x: number, y: number, c: THREE.Color): void {
    const m = this.mapa, k = m.cercaCalle(x, y, 8), s = m.suelo(x, y), b = m.barro(x, y), n = ruido(Math.floor(x * 1.1), Math.floor(y * 1.1));
    if (s === 'campo') { c.setRGB(.4, .33, .22);
    } else if (s === 'camino') { const d = k ? k.d : 0, r = Math.abs(Math.abs(d) - .75) < .35 ? -.05 : 0; c.setRGB(.44 + r, .345 + r, .235 + r); }
    else c.setRGB(.4, .325, .23);
    c.multiplyScalar(.95 + n * .1); if (b > 0) c.lerp(new THREE.Color(.17, .15, .13), Math.min(1, b * 2.4));
  }
  /** Una baldosa, por tandas de filas: entera de golpe cuesta unos diez milisegundos y se nota el tirón. */
  private *crear(x0: number, y0: number, t: number): Generator<void, THREE.Mesh> {
    const M = N + 3, e = t / N, p = new Float32Array(M * M * 3), n = new Float32Array(M * M * 3), c = new Float32Array(M * M * 3), uv = new Float32Array(M * M * 2), w = new Float32Array(M * M * 2), co = new THREE.Color(), m = this.mapa;
    for (let j = 0; j < M; j++) { if (j && j % 9 === 0) yield; for (let i = 0; i < M; i++) {
      const falda = i === 0 || j === 0 || i === M - 1 || j === M - 1, x = x0 + Math.min(N, Math.max(0, i - 1)) * e, y = y0 + Math.min(N, Math.max(0, j - 1)) * e, k = j * M + i;
      p.set([x, m.altura(x, y) - m.barro(x, y) * .07 - (falda ? e * .8 + .1 : 0), -y], k * 3);
      const h = Math.max(1, e), a = m.altura(x + h, y) - m.altura(x - h, y), b = m.altura(x, y + h) - m.altura(x, y - h), l = Math.hypot(a, b, 2 * h);
      n.set([-a / l, 2 * h / l, b / l], k * 3); this.color(x, y, co); c.set([co.r, co.g, co.b], k * 3); uv.set([x / 3.2, y / 3.2], k * 2); w[k * 2] = this.peso(x, y); w[k * 2 + 1] = m.suelo(x, y) === 'calle' || m.suelo(x, y) === 'plaza' as string ? 1 : 0;
    } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('peso', new THREE.BufferAttribute(w, 2)); g.setIndex(this.indice);
    const o = new THREE.Mesh(g, this.mat); o.receiveShadow = true; o.matrixAutoUpdate = false; return o;
  }
  /** Horizonte real: relieve de 200 m hasta 32 km, con la curvatura de la Tierra. */
  private lejos(): THREE.Mesh {
    const z = this.mapa.rel.zona, L = 160, e = 200, M = 2 * L + 1, p = new Float32Array(M * M * 3), ix: number[] = [], x0 = z.x - 14000 - 16000, y0 = z.y - 14000 - 16000;
    const c = new Float32Array(M * M * 3), A = ASPECTO[this.campo.momento];
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = x0 + i * e, y = y0 + j * e, k = (j * M + i) * 3, d2 = (x - 600) ** 2 + (y - 400) ** 2; p.set([x, this.mapa.lejos(x, y) - d2 / (2 * 6371000 * 1.15), -y], k); const h = ruido(i, j); const o = new THREE.Color(A[[C.trigo, C.barbecho, C.cebada, C.barbecho, C.vina, C.linde][Math.floor(h * 6)]].suelo); c.set([o.r * .55 + .14, o.g * .55 + .12, o.b * .55 + .08], k); }
    for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const x = x0 + i * e, y = y0 + j * e; if (x >= z.x && x < z.x + 4000 && y >= z.y && y < z.y + 4000) continue; const a = j * M + i; ix.push(a, a + 1, a + M, a + 1, a + M + 1, a + M); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  }
  private obra: { k: string; g: Generator<void, THREE.Mesh> } | null = null; private paro = 0;
  /** Con `creaciones` a 1 trabaja poco a poco; con más, de golpe. */
  actualizar(x: number, y: number, creaciones = 6): number {
    const golpe = creaciones === 1; if (!golpe || ++this.paro > 90) { this.obra = null; this.paro = 0; }
    const z = this.mapa.rel.zona, ver = new Set<string>(); let faltan = 0;
    const ir = (x0: number, y0: number, t: number): boolean => {
      const d = Math.hypot(Math.max(x0 - x, 0, x - x0 - t), Math.max(y0 - y, 0, y - y0 - t)), h = t / 2;
      const k = `${x0},${y0},${t}`;
      if (t > MIN && d < t * this.detalle / 2) {
        const antes = new Set(ver); let ok = true;
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ok = ir(x0 + i * h, y0 + j * h, h) && ok;
        if (ok) return true;
        if (this.nodos.has(k)) { for (const v of [...ver]) if (!antes.has(v)) ver.delete(v); ver.add(k); return true; }   // mientras faltan hijos, se queda el padre
      }
      let n = this.nodos.get(k);
      if (!n) { if (creaciones <= 0 || golpe && this.obra && this.obra.k !== k) { faltan++; return false; } creaciones--; if (!this.obra || this.obra.k !== k) this.obra = { k, g: this.crear(x0, y0, t) }; const q = this.obra.g; let r = q.next(); while (!golpe && !r.done) r = q.next(); if (!r.done) { faltan++; return false; } this.obra = null; n = r.value; this.nodos.set(k, n); this.grupo.add(n); }
      ver.add(k); return true;
    };
    ir(z.x, z.y, 4000);
    for (const [k, n] of this.nodos) { n.visible = ver.has(k); if (!n.visible && this.nodos.size > 250) { this.grupo.remove(n); n.geometry.dispose(); this.nodos.delete(k); } }
    return faltan;
  }
}
