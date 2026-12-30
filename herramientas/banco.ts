/** WebGL frente a WebGPU con la misma escena: la geometría, los animales y las luces del juego, con los materiales corrientes de Three.js en los tres casos.
 *  Los materiales propios del juego están escritos para WebGL y no valen en el otro; por eso no se usan aquí. Solo entra con `vite build --mode banco`. */
import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';
export type Modo = 'webgl' | 'webgpu' | 'nodos-webgl';
interface Juego { escena: THREE.Scene; cam: THREE.PerspectiveCamera; R: THREE.WebGLRenderer; luz: { sol: THREE.DirectionalLight } }
let hecha: { e: THREE.Scene; sol: THREE.DirectionalLight } | null = null;
const geos = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
function limpia(g: THREE.BufferGeometry): THREE.BufferGeometry {
  let o = geos.get(g); if (o) return o; o = new THREE.BufferGeometry(); if (g.index) o.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1));
  for (const k of ['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight']) { const a = g.getAttribute(k); if (!a) continue; const n = a.itemSize, f = k === 'skinIndex' ? new Uint32Array(a.count * n) : new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) f[i * n + c] = a.getComponent(i, c); o.setAttribute(k, new THREE.BufferAttribute(f, n)); }
  if (!o.getAttribute('normal')) o.computeVertexNormals(); geos.set(g, o); return o;
}
/** Copia de lo que se ve ahora. */
export function copiar(j: Juego): void {
  const e = new THREE.Scene(); e.background = new THREE.Color(0x9fb6cc); e.fog = j.escena.fog; const mats = new Map<string, THREE.Material>(); j.escena.updateMatrixWorld();
  const mat = (m: THREE.MeshStandardMaterial, color: boolean): THREE.Material => { const k = `${m.uuid}${color}`; let r = mats.get(k); if (!r) { r = new THREE.MeshStandardMaterial({ color: m.color ?? 0xffffff, vertexColors: color, map: (m.map as THREE.Texture | undefined)?.isTexture && m.map!.matrix ? m.map : null, side: m.side, alphaTest: m.alphaTest, roughness: .94 }); mats.set(k, r); } return r; };
  const ver = (o: THREE.Object3D): void => {
    if (!o.visible) return; for (const h of o.children) ver(h); if (!(o instanceof THREE.Mesh) || (o.material as THREE.ShaderMaterial).isShaderMaterial) return; const g = limpia(o.geometry), M = mat(o.material as THREE.MeshStandardMaterial, !!g.getAttribute('color')); let n: THREE.Mesh;
    const ig = o.geometry as THREE.InstancedBufferGeometry;
    if (ig.isInstancedBufferGeometry) { const c = ig.instanceCount, q = new THREE.InstancedMesh(g, M, c), m = new THREE.Matrix4(), L = Math.ceil(Math.sqrt(c)), paso = Math.min(1, 60 / L); for (let i = 0; i < c; i++) { m.makeScale(1, .8, 1); m.setPosition(j.cam.position.x + (i % L - L / 2) * paso, j.cam.position.y - 2.4, j.cam.position.z + (Math.floor(i / L) - L / 2) * paso); q.setMatrixAt(i, m); } q.frustumCulled = false; n = q; }
    else if (o instanceof THREE.InstancedMesh) { const q = new THREE.InstancedMesh(g, M, Math.max(1, o.count)); q.count = o.count; (q.instanceMatrix.array as Float32Array).set((o.instanceMatrix.array as Float32Array).subarray(0, q.instanceMatrix.array.length)); if (o.instanceColor) q.instanceColor = new THREE.InstancedBufferAttribute((o.instanceColor.array as Float32Array).slice(0, q.instanceMatrix.count * 3), 3); q.frustumCulled = false; n = q; }
    else if (o instanceof THREE.SkinnedMesh) { const q = new THREE.SkinnedMesh(g, M); q.bindMode = o.bindMode; q.bind(new THREE.Skeleton(o.skeleton.bones, o.skeleton.boneInverses), o.bindMatrix); q.frustumCulled = false; n = q; }
    else { n = new THREE.Mesh(g, M); n.frustumCulled = o.frustumCulled; }
    n.matrixAutoUpdate = false; n.matrix.copy(o.matrixWorld); n.castShadow = o.castShadow; n.receiveShadow = o.receiveShadow; e.add(n);
  }; ver(j.escena);
  const s = j.luz.sol, sol = new THREE.DirectionalLight(s.color, s.intensity); sol.castShadow = true; sol.position.copy(s.position); sol.target.position.copy(s.target.position); sol.shadow.mapSize.copy(s.shadow.mapSize); const c = s.shadow.camera; Object.assign(sol.shadow.camera, { left: c.left, right: c.right, top: c.top, bottom: c.bottom, near: c.near, far: c.far }); sol.shadow.bias = -.0005; sol.shadow.normalBias = .035;
  e.add(sol, sol.target, new THREE.HemisphereLight(0xb9c9e0, 0x8d8068, 2)); hecha = { e, sol };
}
export async function medir(j: Juego, modo: Modo, foto = false): Promise<Record<string, unknown>> {
  const { e, sol } = hecha!, w = innerWidth, h = innerHeight, cam = j.cam.clone(); sol.shadow.map?.dispose(); sol.shadow.map = null; j.R.setAnimationLoop(null);
  const base = { antialias: true, powerPreference: location.search.includes('floja') ? 'low-power' as const : 'high-performance' as const }, R = modo === 'webgl' ? new THREE.WebGLRenderer(base) : new WebGPURenderer({ ...base, forceWebGL: modo === 'nodos-webgl' }); if (R instanceof WebGPURenderer) await R.init();
  R.setPixelRatio(1); R.setSize(w, h); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .7; R.domElement.style.cssText = 'position:fixed;inset:0;z-index:9'; document.body.append(R.domElement);
  const b = (R as unknown as { backend?: { isWebGPUBackend?: boolean; device?: { queue: { onSubmittedWorkDone(): Promise<void> }; adapterInfo?: { vendor: string; architecture: string; description: string } }; gl?: WebGL2RenderingContext } }).backend, gl = modo === 'webgl' ? (R as THREE.WebGLRenderer).getContext() : b?.gl;
  const fin = async (): Promise<void> => { if (b?.isWebGPUBackend) await b.device!.queue.onSubmittedWorkDone(); else gl!.readPixels(0, 0, 1, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, new Uint8Array(4)); };
  let k = 0; const uno = (): void => { cam.rotation.y += Math.sin(k++ * .3) * .004; cam.updateMatrixWorld(); R.render(e, cam); };
  const t0 = performance.now(); for (let i = 0; i < 4; i++) uno(); await fin(); const arranque = performance.now() - t0; await new Promise((r) => setTimeout(r, 300)); for (let i = 0; i < 10; i++) uno(); await fin();
  const T: number[] = [], P: number[] = []; for (let q = 0; q < 7; q++) { const N = 30, a = performance.now(); for (let i = 0; i < N; i++) uno(); const c = performance.now(); await fin(); T.push((performance.now() - a) / N); P.push((c - a) / N); await new Promise((r) => setTimeout(r, 30)); }
  const med = (l: number[]): number => +l.sort((x, y) => x - y)[l.length >> 1].toFixed(2), f = R.info.render as unknown as { calls: number; drawCalls?: number; triangles: number }; let png; if (foto) { uno(); png = R.domElement.toDataURL('image/jpeg', .85); }
  const o = { modo, real: b ? (b.isWebGPUBackend ? 'webgpu' : 'webgl2') : 'webgl2', tarjeta: b?.device?.adapterInfo ? `${b.device.adapterInfo.vendor} ${b.device.adapterInfo.architecture}` : '', msCuadro: med(T), msCPU: med(P), arranqueMs: Math.round(arranque), dibujos: f.drawCalls ?? f.calls, Mtri: +(f.triangles / 1e6).toFixed(2), png };
  R.domElement.remove(); R.dispose(); return o;
}
