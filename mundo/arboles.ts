import { CARREVENIALBO } from '../sim/plumillas.ts';
import * as THREE from 'three';
import { C, azar, type Campo } from '../sim/campo.ts';
import type { Mapa } from '../sim/mapa.ts';
/** Árboles con ramas y hojas recortadas, en dos niveles de detalle por celdas, . */
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const L = 512;   // lado de cada estampa: chopo, sauce, encina, almendro, corteza lisa, corteza rugosa
function estampas(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = L * 3; c.height = L * 2; const g = c.getContext('2d')!; let s = 7; const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  const hojas: [number, number, number, string[], number][] = [[62, 17, 1.05, ['#5f7838', '#6e8644', '#4e652d', '#7d9352'], 0], [120, 30, .2, ['#66794a', '#76895a', '#546740', '#869868'], 1], [170, 11, .62, ['#48562f', '#56653a', '#3a4726', '#6a7650'], 0], [92, 19, .42, ['#5f7539', '#6f8446', '#4f6530', '#7e9156'], 0]];
  hojas.forEach(([n, t, an, col, cuelga], k) => {
    const x0 = (k % 3) * L, y0 = Math.floor(k / 3) * L; g.save(); g.beginPath(); g.rect(x0 + 2, y0 + 2, L - 4, L - 4); g.clip(); g.fillStyle = col[2] + '00'; g.fillRect(x0, y0, L, L);
    g.strokeStyle = '#5a4c3a'; for (let i = 0; i < 9; i++) { const a = cuelga ? Math.PI / 2 + (r() - .5) * .5 : r() * 6.28, d = 120 + r() * 100, x = x0 + L / 2 + (cuelga ? (r() - .5) * L * .7 : 0), y = y0 + (cuelga ? 20 : L / 2); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * d * .5 + 14, y + Math.sin(a) * d * .5, x + Math.cos(a) * d * (cuelga ? 2 : 1), y + Math.sin(a) * d * (cuelga ? 2 : 1)); g.stroke(); }
    for (let i = 0; i < n; i++) {
      const R = cuelga ? 0 : Math.sqrt(r()) * L * .42, a = r() * 6.28, x = x0 + L / 2 + (cuelga ? (r() - .5) * L * .86 : Math.cos(a) * R), y = y0 + L / 2 + (cuelga ? (r() - .5) * L * .88 : Math.sin(a) * R), q = t * (.75 + r() * .6); g.save(); g.translate(x, y); g.rotate(cuelga ? Math.PI / 2 + (r() - .5) * .9 : r() * 6.28);
      g.fillStyle = col[Math.floor(r() * 4)]; g.beginPath(); g.moveTo(-q, 0); g.bezierCurveTo(-q * .5, -q * an * 1.25, q * .4, -q * an, q * 1.15, 0); g.bezierCurveTo(q * .4, q * an, -q * .5, q * an * 1.25, -q, 0); g.fill(); g.strokeStyle = 'rgba(225,230,180,.32)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-q * 1.5, 0); g.lineTo(q, 0); g.stroke(); g.restore();
    } g.restore();
  });
  for (const [k, base, oscuro, n] of [[4, '#a8a08c', '#6f6656', 150], [5, '#6f6251', '#3b3228', 420]] as const) { const x0 = (k % 3) * L, y0 = L; g.save(); g.beginPath(); g.rect(x0, y0, L, L); g.clip(); g.fillStyle = base; g.fillRect(x0, y0, L, L); for (let i = 0; i < n; i++) { g.strokeStyle = oscuro; g.globalAlpha = .15 + r() * .5; g.lineWidth = 1 + r() * 6; const x = x0 + r() * L, y = y0 + r() * L, d = 20 + r() * 90; g.beginPath(); if (k === 4) { g.moveTo(x, y); g.lineTo(x + d * .5, y + (r() - .5) * 8); } else { g.moveTo(x, y); g.bezierCurveTo(x + 9, y + d * .3, x - 9, y + d * .6, x + 4, y + d); } g.stroke(); } g.restore(); }
  // El verde se extiende por debajo de lo transparente para que los bordes no salgan negros
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data; const pr = [[95, 120, 56], [102, 121, 74], [76, 90, 52], [95, 117, 57]]; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4, k = Math.floor(y / L) * 3 + Math.floor(x / L); if (k < 4 && d[i + 3] < 12) { d[i] = pr[k][0]; d[i + 1] = pr[k][1]; d[i + 2] = pr[k][2]; d[i + 3] = 1; } } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
class Malla {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; ix: number[] = []; private readonly k: number; constructor(k: number) { this.k = k; }
  v(p: THREE.Vector3, n: THREE.Vector3, u: number, w: number, k: number, luz: number, mece: number): number { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push((k % 3 + .01 + u * .98) / 3, 1 - (Math.floor(k / 3) + .01 + (1 - w) * .98) / 2); this.c.push(luz, luz, luz, mece); return this.p.length / 3 - 1; }
  rama(pts: THREE.Vector3[], r0: number, r1: number, lados: number, corteza: number): void {
    let antes: number[] = [], largo = 0; pts.forEach((p, i) => { const d = (pts[i + 1] ?? p).clone().sub(pts[i - 1] ?? p).normalize(), x = V(0, 0, 1).cross(d).normalize(); if (x.lengthSq() < .1) x.set(1, 0, 0); const z = d.clone().cross(x), r = r0 + (r1 - r0) * i / (pts.length - 1), aro: number[] = []; if (i) largo += p.distanceTo(pts[i - 1]);
      for (let j = 0; j <= lados; j++) { const a = j / lados * 6.283, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)); aro.push(this.v(p.clone().addScaledVector(n, r), n, j / lados, Math.abs((largo * .45) % 2 - 1), corteza, .75 + .25 * Math.min(1, p.y / 2), 0)); }
      if (i) for (let j = 0; j < lados; j++) this.ix.push(antes[j], aro[j], antes[j + 1], antes[j + 1], aro[j], aro[j + 1]); antes = aro; });
  }
  hoja(o: THREE.Vector3, l: number, centro: THREE.Vector3, rx: THREE.Vector3, i: number, cuelga: boolean): void {
    const f = V(azar(i, 61) - .5, cuelga ? .1 : azar(i, 62) - .4, azar(i, 63) - .5).normalize(), a = cuelga ? V(0, 1, 0) : V(azar(i, 64) - .5, azar(i, 65) - .2, azar(i, 66) - .5).normalize(), x = a.clone().cross(f).normalize(), y = f.clone().cross(x).normalize(), e = o.clone().sub(centro), h = Math.min(1, Math.hypot(e.x / rx.x, e.y / rx.y, e.z / rx.z)), n = e.divide(rx).add(V(0, .35, 0)).normalize(), luz = (.42 + .58 * h * h) * (.85 + .3 * azar(i, 67)) * (.8 + .2 * Math.max(0, n.y + .3)), q: number[] = [];
    for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) q.push(this.v(o.clone().addScaledVector(x, (u - .5) * l).addScaledVector(y, (w - (cuelga ? .8 : .5)) * l * (cuelga ? 1.5 : 1)), n, u, w, this.k, luz, .3 + .7 * h)); this.ix.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  geo(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('tono', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.ix); return g; }
}
interface Porte { k: number; alto: number; tronco: number; grueso: number; corteza: number; copa: [number, number, number, number, number][]; ramas: number; sube: number }
/** Copas: x, y, z del centro, radio y medio alto. */
const PORTES: Porte[] = [
  { k: 0, alto: 14, tronco: 13, grueso: .2, corteza: 4, copa: [[0, 6.6, 0, 1.25, 4], [.15, 10.6, .1, .95, 3.6]], ramas: 16, sube: 1.5 },     // chopo
  { k: 1, alto: 7, tronco: 2.7, grueso: .32, corteza: 5, copa: [[0, 4.6, 0, 2.5, 1.7], [1.2, 3.9, .7, 1.7, 1.5], [-1.1, 4, -.8, 1.8, 1.5]], ramas: 9, sube: .9 },   // sauce
  { k: 2, alto: 5, tronco: 1.8, grueso: .26, corteza: 5, copa: [[0, 3.3, 0, 2, 1.35], [1, 2.9, -.6, 1.35, 1], [-.9, 3, .7, 1.4, 1.05]], ramas: 8, sube: .7 },     // encina
  { k: 3, alto: 4, tronco: 1.2, grueso: .15, corteza: 5, copa: [[0, 2.9, 0, 1.55, 1.1], [.7, 2.6, .5, 1.05, .85], [-.7, 2.7, -.4, 1.1, .85]], ramas: 8, sube: .8 },     // almendro y frutales
];
function arbol(q: Porte, cerca: boolean): THREE.BufferGeometry {
  const m = new Malla(q.k), s = q.k * 100, alt = q.tronco, eje = Array.from({ length: cerca ? 7 : 3 }, (_, i, ) => { const t = i / (cerca ? 6 : 2); return V(Math.sin(t * 3 + s) * .12 * q.grueso * 6 * t, -.25 + t * (alt + .25), Math.cos(t * 2.3 + s) * .1 * q.grueso * 6 * t); }); m.rama(eje, q.grueso * 1.25, q.k ? q.grueso * .7 : .03, cerca ? 9 : 5, q.corteza);
  const total = q.copa.reduce((a, c) => a + c[3] * c[3] * c[4], 0); let i = 0;
  if (cerca) for (let b = 0; b < q.ramas; b++) { const c = q.copa[b % q.copa.length], a = b * 2.4 + s, t = q.k ? .75 + .25 * azar(b, s) : .2 + .72 * b / q.ramas, o = V(0, 0, 0).lerpVectors(eje[Math.min(5, Math.floor(t * 6))], eje[Math.min(6, Math.floor(t * 6) + 1)], t * 6 % 1), f = V(c[0] + Math.cos(a) * c[3] * .75, q.k ? c[1] + (azar(b, s + 1) - .3) * c[4] : o.y + q.sube, c[2] + Math.sin(a) * c[3] * .75), mid = o.clone().lerp(f, .5).add(V(0, q.k === 1 ? .5 : -.12, 0)); m.rama([o, mid, f], q.grueso * (q.k ? .42 : .16), .012, 5, q.corteza); }
  for (const c of q.copa) { const n = Math.round((cerca ? (q.k === 0 ? 210 : 250) : 44) * c[3] * c[3] * c[4] / total), rx = V(c[3], c[4], c[3]), o = V(c[0], c[1], c[2]); for (let j = 0; j < n; j++, i++) { const a = azar(i, s + 2) * 6.283, h = azar(i, s + 3) * 2 - 1, r = Math.cbrt(.18 + .82 * azar(i, s + 4)), w = Math.sqrt(1 - h * h) * (q.k ? 1 : 1.05 - Math.abs(h) * .25); m.hoja(o.clone().add(V(Math.cos(a) * w * r * c[3], h * r * c[4], Math.sin(a) * w * r * c[3])), (cerca ? (q.k === 0 ? .95 : q.k === 3 ? .8 : 1.05) : (q.k === 0 ? 1.9 : 2)) * (.8 + .4 * azar(i, 9)), o, rx, i + s, q.k === 1); } }
  return m.geo();
}
export interface Arboleda { grupo: THREE.Group; actualizar(x: number, y: number, cerca: number, sombra: boolean): void }
export function arboles(mapa: Mapa, campo: Campo, uT: { value: number }): Arboleda {
  const G = new THREE.Group(), M: Map<string, THREE.Matrix4[]>[] = PORTES.map(() => new Map()), q = new THREE.Quaternion(), UP = V(0, 1, 0), CEL = 150; let n = 0;
  const pon = (t: number, x: number, y: number, e: number): void => { if (mapa.contacto(x, y, 2.5) || (mapa.cercaCalle(x, y, 8)?.d ?? 9) < 3.6) return; const k = `${Math.floor(x / CEL)},${Math.floor(y / CEL)}`; let l = M[t].get(k); if (!l) M[t].set(k, (l = [])); l.push(new THREE.Matrix4().compose(V(x, mapa.altura(x, y) - .05, -y), q.setFromAxisAngle(UP, azar(n, 8) * 6.28), V(e, e * (.85 + azar(n, 9) * .3), e))); n++; mapa.cerrar([[x - .2, y - .2], [x + .2, y - .2], [x + .2, y + .2], [x - .2, y + .2]]); };
  for (const [ia, a] of campo.d.arroyos.entries()) for (let i = 1; i < a.puntos.length; i++) { const [ax, ay] = a.puntos[i - 1], [bx, by] = a.puntos[i], l = Math.hypot(bx - ax, by - ay); for (let s = 0; s < l; s += 5.5) { const k = ia * 9000 + i * 300 + Math.round(s); if (azar(k, 21) > a.arboles) continue; const lado = (azar(k, 22) > .5 ? 1 : -1) * (2.2 + azar(k, 23) * 2.5); pon(azar(k, 24) > .36 ? 0 : 1, ax + (bx - ax) * s / l - (by - ay) / l * lado, ay + (by - ay) * s / l + (bx - ax) / l * lado, .7 + azar(k, 25) * .5); } }
  for (let k = 0, h = 0; k < 9000 && h < 330; k++) { const x = -950 + azar(k, 31) * 3900, y = -1950 + azar(k, 32) * 3900; if (campo.cubierta(x, y) === C.linde) { const r = azar(k, 33); pon(r > .9 ? 0 : r > .45 ? 3 : 2, x, y, .75 + azar(k, 34) * .5); h++; } }
  for (let k = 0; k < 60; k++) { const x = 395 + azar(k, 41) * 95, y = -265 + azar(k, 42) * 105; pon(3, x, y, .65 + azar(k, 43) * .3); }   // frutales junto al camino: manchas de puntos en la foto de 1956
  for (let k = 0, h = 0; k < 4000 && h < 110; k++) { const x = -20 + azar(k, 51) * 530, y = 90 + azar(k, 52) * 590; if (campo.cubierta(x, y) === C.huerta) { pon(3, x, y, .7 + azar(k, 53) * .4); h++; } }   // frutales de las huertas (V-24): el sitio de cada uno, INV
  for (const [p, x, y, e] of CARREVENIALBO.arboles) pon(p, x, y, e);
  const mat = new THREE.MeshLambertMaterial({ map: estampas(), alphaTest: .42, side: THREE.DoubleSide }), mece = `float mv=tono.a*(.05+.012*position.y);vec4 oi=instanceMatrix[3];transformed.x+=sin(uT*1.3+oi.x*.3+position.y*.5)*mv+sin(uT*4.7+position.x*3.+oi.z)*tono.a*.018;transformed.z+=cos(uT*1.1+oi.z*.3+position.y*.4)*mv*.6;`;
  mat.onBeforeCompile = (h) => { h.uniforms.uT = uT; h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tono;uniform float uT;varying float vTn;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvTn=tono.r;${mece}`); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTn;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vTn*1.12;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
  // De cada especie, dos dibujos: los cercanos, enteros, y todos los demás, sencillos. La lista se rehace al andar unos metros.
  const especies = PORTES.map((p, t) => { const l = [...M[t].values()].flat(), hacer = (g: THREE.BufferGeometry): THREE.InstancedMesh => { const o = new THREE.InstancedMesh(g, mat, Math.max(1, l.length)); o.receiveShadow = true; o.frustumCulled = false; o.count = 0; o.visible = false; G.add(o); return o; }; return { l, x: l.map((m) => m.elements[12]), y: l.map((m) => -m.elements[14]), c: hacer(arbol(p, true)), l1: hacer(arbol(p, false)) }; }); let hx = 1e9, hy = 0, hc = 0;
  // Los sencillos se suben una sola vez. Al acercarse, solo se manda a la gráfica el que cambia: mandarlos todos daba un tirón cada ocho metros.
  const nada = new THREE.Matrix4().makeScale(0, 0, 0), dentro = especies.map((e) => { e.l.forEach((m, i) => e.l1.setMatrixAt(i, m)); e.l1.count = e.l.length; e.l1.visible = e.l.length > 0; e.l1.instanceMatrix.needsUpdate = true; return new Uint8Array(e.l.length); });
  return { grupo: G, actualizar: (x, y, cerca, sombra) => { if (Math.hypot(x - hx, y - hy) < 8 && hc === cerca) return; hx = x; hy = y; hc = cerca;
    especies.forEach((e, k) => { const D = dentro[k], M1 = e.l1.instanceMatrix, M0 = e.c.instanceMatrix; let a = 0, b = 0; M1.clearUpdateRanges(); for (let i = 0; i < e.l.length; i++) { const si = +(Math.hypot(e.x[i] - x, e.y[i] - y) < cerca); if (si) e.c.setMatrixAt(a++, e.l[i]); if (si !== D[i]) { D[i] = si; e.l1.setMatrixAt(i, si ? nada : e.l[i]); M1.addUpdateRange(i * 16, 16); b++; } }
      if (b) M1.needsUpdate = true; e.c.count = a; e.c.visible = a > 0; if (a) { M0.clearUpdateRanges(); M0.addUpdateRange(0, a * 16); M0.needsUpdate = true; } e.c.castShadow = sombra; }); } };
}
