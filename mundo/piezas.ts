import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
/** Piezas sueltas con las que se arman el carro, los arreos y las figuras. */
export const mat = (c: number, r = .9, m = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
type Aro = [x: number, y: number, ancho: number, alto: number];
export function lomo(aros: Aro[], n = 14): THREE.BufferGeometry {
  const p: number[] = [], ix: number[] = [], c = new THREE.CatmullRomCurve3(aros.map((a) => new THREE.Vector3(a[0], a[1], 0))), K = (aros.length - 1) * 3;
  const w = new THREE.CatmullRomCurve3(aros.map((a) => new THREE.Vector3(a[2], a[3], 0)));
  for (let k = 0; k <= K; k++) { const o = c.getPoint(k / K), t = c.getTangent(k / K), r = w.getPoint(k / K); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = Math.sin(a) * r.y, z = Math.cos(a) * r.x; p.push(o.x - t.y * s, o.y + t.x * s, z); } }
  for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
  const f0 = p.length / 3; p.push(aros[0][0], aros[0][1], 0, aros.at(-1)![0], aros.at(-1)![1], 0); for (let i = 0; i < n; i++) { ix.push(f0, i, (i + 1) % n); ix.push(f0 + 1, K * n + (i + 1) % n, K * n + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const entre = (a: THREE.Vector3, b: THREE.Vector3, r1: number, r2 = r1, n = 8): THREE.BufferGeometry => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r1, d.length(), n); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g; };
export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const caja = (x: number, y: number, z: number, a: number, b: number, c: number): THREE.BufferGeometry => { const g = new THREE.BoxGeometry(a, b, c); g.translate(x, y, z); return g; };
export const pieza = (g: THREE.BufferGeometry[], m: THREE.Material, en: THREE.Object3D): THREE.Mesh => { const o = new THREE.Mesh(g.length > 1 ? mergeGeometries(g.map((x) => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute('uv'); return y; }))! : g[0], m); o.castShadow = o.receiveShadow = true; en.add(o); return o; };
