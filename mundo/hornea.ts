import * as THREE from 'three';
import type { Mapa } from '../sim/mapa.ts'; import type { Luz } from './luz.ts'; import type { SombrasFijas } from './sombras.ts';
import { CAPAS, PASO, alto, type Rebote } from './rebote.ts';
/** Calcula la luz rebotada con el propio juego. Solo se usa al preparar los archivos de publico/luz (herramientas/medir.ts hornea), nunca al jugar.
 *  En cada punto dibuja lo que se ve en las seis direcciones, con sus materiales y sombras, y lo resume en armónicos. Dos vueltas: dos rebotes. */
interface Mundo { R: THREE.WebGLRenderer; escena: THREE.Scene; luz: Luz; fijas: SombrasFijas; mapa: Mapa; rebote: Rebote; /** Trae el terreno y los detalles de ese sitio. */ mueve(x: number, y: number): void }
const L = 16, LOTE = 64, DIR: [number[], number[]][] = [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, 1]], [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]]];
/** Metros desde el eje de la calle hasta donde se calcula. */
const LEJOS = 12;
const calles = (m: Mapa, x: number, y: number): number => { let g = 1e9; for (const c of m.villa.calles) { if (c.id.startsWith('camino')) continue; const p = c.puntos as unknown as [number, number][]; for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], X = p[i][0] - a, Y = p[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * X + (y - b) * Y) / (X * X + Y * Y || 1))); g = Math.min(g, Math.hypot(x - a - X * t, y - b - Y * t)); } } return g; };
const dentro = (p: ArrayLike<number>[], x: number, y: number): boolean => { let s = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) s = !s; return s; };
export async function hornea(m: Mundo, x0: number, y0: number, x1: number, y1: number, di: (s: string) => void): Promise<Uint16Array> {
  const { R, escena, luz, fijas, mapa } = m, nx = Math.round((x1 - x0) / PASO) + 1, ny = Math.round((y1 - y0) / PASO) + 1, N = nx * ny, sale = new Uint16Array(8 + N * CAPAS * 16), suelo = new Float32Array(N), casa = new Uint8Array(N), cerca = new Uint8Array(N); new Float32Array(sale.buffer, 0, 4).set([x0, y0, nx, ny]);
  for (let i = 0; i < N; i++) { const x = x0 + i % nx * PASO, y = y0 + Math.floor(i / nx) * PASO; suelo[i] = mapa.altura(x, y); cerca[i] = +(calles(mapa, x, y) < LEJOS); casa[i] = +mapa.villa.casas.some((c) => { const p = c.p as unknown as [number, number][]; return dentro(p, x, y); }); }
  // Solo lo que no se mueve
  const ver = escena.children.map((o) => o.visible), QUIETO = new Set(['terreno', 'bosque', 'corrales']); for (const o of escena.children) if (!(o as THREE.Light).isLight && !QUIETO.has(o.name) && !fijas.es(o)) o.visible = false;
  const fondo = escena.background, fu = escena.backgroundIntensity, niebla = escena.fog, auto = R.shadowMap.autoUpdate, [tx, k] = luz.cieloLlano; escena.background = tx; escena.backgroundIntensity = k; escena.fog = null; R.shadowMap.autoUpdate = false; const holgura = fijas.holgura; fijas.holgura = 0;
  const rt = new THREE.WebGLRenderTarget(L * 6, L * LOTE, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); rt.scissorTest = true; const cam = new THREE.PerspectiveCamera(90, 1, .06, 130); cam.coordinateSystem = R.coordinateSystem; cam.updateProjectionMatrix();
  const giros = DIR.map(([d, u]) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...d), new THREE.Vector3(...u))));
  const base = giros.map((q) => { const o = new Float32Array(L * L * 5), v = new THREE.Vector3(); for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const a = (i + .5) / L * 2 - 1, b = (j + .5) / L * 2 - 1, w = 4 / (L * L) / (1 + a * a + b * b) ** 1.5; v.set(a, b, -1).normalize().applyQuaternion(q); o.set([w * .282095, w * .488603 * v.x, w * .488603 * v.y, w * .488603 * v.z, 0], (j * L + i) * 5); } return o; });
  const bloque = 24, tareas: { i: number; k: number }[][] = []; for (let by = 0; by < ny; by += bloque / PASO) for (let bx = 0; bx < nx; bx += bloque / PASO) { const t: { i: number; k: number }[] = []; for (let y = by; y < Math.min(ny, by + bloque / PASO); y++) for (let x = bx; x < Math.min(nx, bx + bloque / PASO); x++) for (let k = 0; k < CAPAS; k++) { const i = y * nx + x; if (cerca[i] && (!casa[i] || k === CAPAS - 1)) t.push({ i, k }); } if (t.length) tareas.push(t); }
  // Un punto que ve muchas caras por detrás está metido dentro de algo: no vale
  const reves = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}', fragmentShader: 'void main(){gl_FragColor=vec4(gl_FrontFacing?0.:1.);}' }), malo = new Uint8Array(N * CAPAS); let malos = 0;
  const [ga, su] = m.rebote.ajuste; m.rebote.ajuste = [1, 0];
  const buf = new Uint16Array(L * 6 * L * LOTE * 4), H = THREE.DataUtils;
  for (let vuelta = -1; vuelta < 2; vuelta++) {
    const mira = vuelta < 0, c = new Float32Array(N * CAPAS * 12), hay = new Uint8Array(N * CAPAS); let n = 0, dicho = 0; const T0 = performance.now(); m.rebote.fuerza = vuelta > 0 ? 1 : 0; const bos = escena.getObjectByName('bosque'), bv = bos?.visible ?? false; if (mira) { escena.overrideMaterial = reves; escena.background = null; if (bos) bos.visible = false; }
    for (const t of tareas) {
      const q = t[0].i, cx = x0 + (q % nx) * PASO + bloque / 2, cy = y0 + Math.floor(q / nx) * PASO + bloque / 2; m.mueve(cx, cy); fijas.centra(cx, mapa.altura(cx, cy), -cy, luz.dir); luz.sol.updateMatrixWorld(); luz.sol.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true;
      if (n - dicho > 4000) { dicho = n; di(`vuelta ${vuelta + 1}: ${n} puntos`); }
      for (let a = 0; a < t.length; a += LOTE) {
        const lote = t.slice(a, a + LOTE); lote.forEach(({ i, k }, f) => { cam.position.set(x0 + i % nx * PASO, suelo[i] + alto(k), -(y0 + Math.floor(i / nx) * PASO)); giros.forEach((g, s) => { cam.quaternion.copy(g); cam.updateMatrixWorld(); rt.viewport.set(s * L, f * L, L, L); rt.scissor.copy(rt.viewport); R.setRenderTarget(rt); R.render(escena, cam); }); });
        await R.readRenderTargetPixelsAsync(rt, 0, 0, L * 6, L * LOTE, buf);
        if (mira) { lote.forEach(({ i, k }, f) => { let q = 0; for (let e = f * L * L * 6; e < (f + 1) * L * L * 6; e++) q += +(H.fromHalfFloat(buf[e * 4]) > .5); if (q > L * L * 6 * .12) { malo[k * N + i] = 1; malos++; } }); continue; }
        lote.forEach(({ i, k }, f) => { if (malo[k * N + i]) return; const o = (k * N + i) * 12; for (let s = 0; s < 6; s++) for (let p = 0; p < L * L; p++) { const e = ((f * L + Math.floor(p / L)) * L * 6 + s * L + p % L) * 4, b = base[s]; for (let r = 0; r < 3; r++) { const v = Math.min(60, H.fromHalfFloat(buf[e + r])); if (!(v >= 0)) continue; for (let h = 0; h < 4; h++) c[o + h * 3 + r] += v * b[p * 5 + h]; } } hay[k * N + i] = 1; }); n += lote.length;
      }
      if (!mira) di(`vuelta ${vuelta + 1}: ${n} puntos, ${Math.round((performance.now() - T0) / 1000)} s`);
    }
    if (mira) { escena.overrideMaterial = null; escena.background = tx; if (bos) bos.visible = bv; di(`dentro de algo: ${malos}`); continue; }
    // Los puntos que caen dentro de las casas toman la luz de sus vecinos de la calle; más allá, la rejilla se apaga poco a poco
    const peso = new Float32Array(N * CAPAS); for (let o = 0; o < peso.length; o++) peso[o] = hay[o];
    for (let k = 0; k < CAPAS; k++) for (let it = 0; it < 7; it++) { const nuevo: number[] = []; for (let i = 0; i < N; i++) { const o = k * N + i; if (hay[o]) continue; let s = 0; const x = i % nx, y = Math.floor(i / nx), v = new Float32Array(12); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const u = x + dx, w = y + dy, e = k * N + w * nx + u; if (u < 0 || w < 0 || u >= nx || w >= ny || !hay[e]) continue; const p = dx && dy ? .5 : 1; s += p; for (let h = 0; h < 12; h++) v[h] += c[e * 12 + h] * p; } if (s) { for (let h = 0; h < 12; h++) c[o * 12 + h] = v[h] / s; nuevo.push(o); } } if (!nuevo.length) break; for (const o of nuevo) { hay[o] = 1; peso[o] = Math.min(1, (7 - it) / 4); } }
    for (let k = 0; k < CAPAS; k++) for (let i = 0; i < N; i++) for (let h = 0; h < 4; h++) { const d = 8 + ((h * CAPAS + k) * N + i) * 4, o = ((k * N + i) * 4 + h) * 3; for (let r = 0; r < 3; r++) sale[d + r] = H.toHalfFloat(c[o + r]); sale[d + 3] = H.toHalfFloat(h === 1 ? peso[k * N + i] : suelo[i]); }
    m.rebote.pon({ x: x0, y: y0, nx, ny }, sale.slice(8));
  }
  R.setRenderTarget(null); rt.dispose(); escena.children.forEach((o, i) => { o.visible = ver[i]; }); escena.background = fondo; escena.backgroundIntensity = fu; escena.fog = niebla; R.shadowMap.autoUpdate = auto; fijas.holgura = holgura; fijas.rehaz(); R.shadowMap.needsUpdate = true; m.rebote.fuerza = 1; m.rebote.ajuste = [ga, su]; return sale;
}
