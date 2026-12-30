/** Segundo paso: niveles de detalle y un solo archivo.  node herramientas/ganado/niveles.ts <carpeta de trabajo> */
import { readFileSync, writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib'; import { join } from 'node:path'; import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready; const O = process.argv[2], SAL = new URL('../../publico/ganado/', import.meta.url).pathname, info = JSON.parse(readFileSync(join(O, 'info.json'), 'utf8')) as Record<string, Record<string, unknown>>;
const f = (n: string): ArrayBuffer => { const b = readFileSync(join(O, n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const CARAS: Record<string, number[]> = { vaca: [15000, 4200, 1100], oveja: [13000, 3000, 700], carnero: [14000, 3400, 850], gallina: [1761, 800, 260], cerdo: [14000, 3600, 900], cabra: [5278, 2400, 700] };
const tr: Buffer[] = []; let l = 0; const mete = (a: ArrayBufferView): number => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), r = (4 - l % 4) % 4; if (r) { tr.push(Buffer.alloc(r)); l += r; } const o = l; tr.push(b); l += b.length; return o; };
for (const [n, d] of Object.entries(info)) {
  const P = new Float32Array(f(`${n}.P`)), N = new Float32Array(f(`${n}.N`)), U = new Float32Array(f(`${n}.U`)), G = new Float32Array(f(`${n}.G`)), I = new Uint32Array(f(`${n}.I`)), V = P.length / 3, at = new Float32Array(V * 5); for (let i = 0; i < V; i++) at.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 5);
  d.niveles = CARAS[n].map((c) => { const ix = I.length / 3 <= c ? I : MeshoptSimplifier.simplifyWithAttributes(I, P, 3, at, 5, [.2, .2, .2, .5, .5], null, c * 3, 1, [])[0], usa = [...new Set(ix)], nu = new Map(usa.map((x, i) => [x, i])), v = usa.length, p = new Int16Array(v * 4), no = new Int8Array(v * 4), u = new Float32Array(v * 2), g1 = new Uint8Array(v * 4), g2 = new Uint8Array(v * 4);
    usa.forEach((x, i) => { for (let k = 0; k < 3; k++) { p[i * 4 + k] = Math.round(P[x * 3 + k] * 12000); no[i * 4 + k] = Math.round(N[x * 3 + k] * 127); } u.set([U[x * 2], U[x * 2 + 1]], i * 2); for (let k = 0; k < 4; k++) { g1[i * 4 + k] = Math.round(G[x * 8 + k] * 255); g2[i * 4 + k] = Math.round(G[x * 8 + 4 + k] * 255); } });
    return { v, i: ix.length, pos: mete(p), nor: mete(no), uv: mete(u), g1: mete(g1), g2: mete(g2), ind: mete(new Uint16Array([...ix].map((x) => nu.get(x)!))) }; });
  console.log(n, (d.niveles as { v: number; i: number }[]).map((q) => `${q.v}v ${q.i / 3}t`).join(' | '));
}
const z = gzipSync(Buffer.concat(tr), { level: 9 }); writeFileSync(join(SAL, 'ganado.gzb'), z); writeFileSync(join(SAL, 'ganado.json'), JSON.stringify(info)); console.log('gzb', z.length);
