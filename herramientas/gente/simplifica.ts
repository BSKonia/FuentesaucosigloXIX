/** Aligera una malla sin mezclar prendas: solo quita puntos, no inventa ninguno.  node simplifica.ts <carpeta con P, A, I> <caras> <error> */
import { readFileSync, writeFileSync } from 'node:fs'; import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready; const [, , d, n, e] = process.argv, f = (k: string): ArrayBuffer => { const b = readFileSync(`${d}/${k}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const P = new Float32Array(f('P')), A = new Float32Array(f('A')), I = new Uint32Array(f('I'));
writeFileSync(`${d}/O`, MeshoptSimplifier.simplifyWithAttributes(I, P, 3, A, 6, [.12, .12, .12, .25, .25, .25], null, Math.min(I.length, Number(n) * 3), Number(e), ['Prune'])[0]);
