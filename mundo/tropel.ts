import * as THREE from 'three';
import { PERSONA, tela, type Gente, type TipoGente } from './gente.ts';
/** Todo el gentío de una vez: los huesos de cada persona van en una fila de una textura, y cada tipo y nivel de detalle es un solo dibujo. */
const TIPOS: TipoGente[] = ['hombre', 'jornalero', 'viejo', 'mujer', 'vieja', 'moza', 'niño', 'niña', 'cura', 'chaqueta', 'labrador', 'manta', 'mantona', 'infante', 'casaca', 'oficial', 'miñon', 'bandolero', 'miliciano'], NIV = 4, H = 14;
const HUESO = `attribute vec4 skinIndex;attribute vec4 skinWeight;attribute float aFila;uniform highp sampler2D tHue;
mat4 hueso(float i){int x=int(i+.5)*3,y=int(aFila+.5);vec4 a=texelFetch(tHue,ivec2(x,y),0),b=texelFetch(tHue,ivec2(x+1,y),0),c=texelFetch(tHue,ivec2(x+2,y),0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
mat4 huesos(){return hueso(skinIndex.x)*skinWeight.x+hueso(skinIndex.y)*skinWeight.y+hueso(skinIndex.z)*skinWeight.z+hueso(skinIndex.w)*skinWeight.w;}`;
interface Tanda { g: THREE.InstancedBufferGeometry; m: THREE.Mesh; fila: THREE.InstancedBufferAttribute; tinte: THREE.InstancedBufferAttribute; pers: THREE.InstancedBufferAttribute; n: number }
export class Tropel {
  /** Los trajes que se han descargado, en el orden de `t`. */ private readonly orden: TipoGente[];
  readonly grupo = new THREE.Group(); readonly cap: number; n = 0; private readonly dat: Float32Array; private readonly tex: THREE.DataTexture; private readonly t: Tanda[] = []; private readonly gente: Gente; private readonly aux = new THREE.Matrix4();
  constructor(gente: Gente, cap = 512) {
    this.gente = gente; this.cap = cap; this.dat = new Float32Array(H * 3 * 4 * cap); this.tex = new THREE.DataTexture(this.dat, H * 3, cap, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const u = { value: this.tex }, mat = tela(null, HUESO, u), som = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); som.onBeforeCompile = (h) => { h.uniforms.tHue = u; h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>\nattribute float aPers;attribute vec4 mez0,mez1;\n#ifndef USE_COLOR_ALPHA\nattribute vec4 color;\n#endif\n${HUESO}`).replace('#include <begin_vertex>', `${PERSONA}vec3 transformed=(huesos()*vec4(pC,1.)).xyz;`); };
    this.orden = TIPOS.filter((k) => gente[k]); for (const k of this.orden) for (let i = 0; i < NIV; i++) { const o = gente[k].geos[i], g = new THREE.InstancedBufferGeometry(); g.setIndex(o.index); for (const [n, a] of Object.entries(o.attributes)) g.setAttribute(n, a); const fila = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1), tinte = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3), pers = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); pers.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPers', pers); fila.setUsage(THREE.DynamicDrawUsage); tinte.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aFila', fila); g.setAttribute('aTinte', tinte); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.customDepthMaterial = som; m.frustumCulled = false; m.castShadow = i < 3; m.receiveShadow = true; m.visible = false; this.grupo.add(m); this.t.push({ g, m, fila, tinte, pers, n: 0 }); }
  }
  /** Apunta a una persona. `huesos` devuelve la matriz de cada tramo en el mundo. */
  pon(tipo: TipoGente, nivel: number, quien: number, tinte: THREE.Color, descubierto: boolean, huesos: (i: number) => THREE.Matrix4): void {
    if (this.n >= this.cap) return; const f = this.n++, inv = this.gente[tipo].inv, d = this.dat; let o = f * H * 12;
    for (let i = 0; i < H; i++) { const e = this.aux.multiplyMatrices(huesos(i), inv[i]).elements; for (let r = 0; r < 3; r++) { d[o++] = e[r]; d[o++] = e[4 + r]; d[o++] = e[8 + r]; d[o++] = e[12 + r]; } }
    const t = this.t[this.orden.indexOf(tipo) * NIV + nivel]; t.fila.array[t.n] = f; t.pers.array[t.n] = quien % 97 + (descubierto ? 1000 : 0); t.tinte.setXYZ(t.n++, tinte.r, tinte.g, tinte.b);
  }
  /** Copia los huesos de la última persona apuntada, para repetirla. */
  guarda(a?: Float32Array): Float32Array { const o = a ?? new Float32Array(H * 12), i = (this.n - 1) * H * 12; o.set(this.dat.subarray(i, i + H * 12)); return o; }
  /** Repite una postura guardada, trasladada a donde está ahora. */
  repite(tipo: TipoGente, nivel: number, quien: number, tinte: THREE.Color, descubierto: boolean, h: Float32Array, dx: number, dy: number, dz: number): void {
    if (this.n >= this.cap) return; const f = this.n++, d = this.dat, o = f * H * 12; d.set(h, o); for (let i = 0; i < H; i++) { d[o + i * 12 + 3] += dx; d[o + i * 12 + 7] += dy; d[o + i * 12 + 11] += dz; }
    const t = this.t[this.orden.indexOf(tipo) * NIV + nivel]; t.fila.array[t.n] = f; t.pers.array[t.n] = quien % 97 + (descubierto ? 1000 : 0); t.tinte.setXYZ(t.n++, tinte.r, tinte.g, tinte.b);
  }
  fin(): void { if (this.n) this.tex.needsUpdate = true; for (const t of this.t) { t.m.visible = t.n > 0; t.g.instanceCount = t.n; if (t.n) for (const [a, k] of [[t.fila, 1], [t.pers, 1], [t.tinte, 3]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, t.n * k); a.needsUpdate = true; } t.n = 0; } this.n = 0; }
}
