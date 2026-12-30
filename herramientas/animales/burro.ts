/** El burro, sacado de la mula ya preparada: más pequeño, con la cabeza y las orejas mayores, más barriga y menos pata. Sustituye al modelo de Sketchfab de origen dudoso.
 *  node herramientas/animales/burro.ts   (después de cuerpos.ts, que hace el caballo y la mula) */
import { readFileSync, writeFileSync } from 'node:fs'; import { gunzipSync, gzipSync } from 'node:zlib';
const DIR = new URL('../../publico/animales/', import.meta.url).pathname;
interface Nivel { v: number; cuerpo: number; pelo: number; pos: number; nor: number; uv: number; hue: number; pes: number; ojo: number; ind: number }
const info = JSON.parse(readFileSync(DIR + 'animales.json', 'utf8')) as { huesos: string[]; tipos: Record<string, { juntas: Record<string, number[]>; niveles: Nivel[] }> }, b = gunzipSync(readFileSync(DIR + 'animales.gzb'));
delete info.tipos.burro; const trozos: Buffer[] = []; let largo = 0; const mete = (a: Uint8Array): number => { const r = (4 - largo % 4) % 4; if (r) { trozos.push(Buffer.alloc(r)); largo += r; } const o = largo; trozos.push(Buffer.from(a)); largo += a.length; return o; }, copia = (o: number, n: number): Buffer => b.subarray(o, o + n);
const pasa = (n: Nivel, pos: Uint8Array): Nivel => ({ v: n.v, cuerpo: n.cuerpo, pelo: n.pelo, pos: mete(pos), nor: mete(copia(n.nor, n.v * 4)), uv: mete(copia(n.uv, n.v * 8)), hue: mete(copia(n.hue, n.v * 4)), pes: mete(copia(n.pes, n.v * 4)), ojo: mete(copia(n.ojo, n.v)), ind: mete(copia(n.ind, (n.cuerpo + n.pelo) * 2)) });
const antes = info.tipos.mula.niveles; for (const t of Object.values(info.tipos)) t.niveles = t.niveles.map((n) => pasa(n, copia(n.pos, n.v * 6)));
const J = info.tipos.mula.juntas, H = info.huesos, K = 1.12 / 1.42, OREJA = 1.22, TESTA = 1.1, codo = J.altoDI[1], suave = (x: number, a: number, c: number): number => { const u = Math.max(0, Math.min(1, (x - a) / (c - a))); return u * u * (3 - 2 * u); };
/** Todo el cuerpo: pata un 7 % más corta, tronco más ancho y con más barriga, y luego la talla. */
const cuerpo = (p: number[], tr: number): number[] => { const y = p[1] < codo ? p[1] * .93 : p[1] - codo * .07, m = suave(p[0], -.6, -.25) * (1 - suave(p[0], .25, .55)); return [p[0] * .97 * K, (y - .035 * tr * m * suave(p[1], 1.1, .8)) * K, p[2] * (1 + .1 * tr) * K]; };
const cab = J.cabeza, testa = (p: number[], w: number): number[] => p.map((x, c) => cab[c] + (x - cab[c]) * (1 + (TESTA - 1) * w));
const iI = H.indexOf('orejaI'), iD = H.indexOf('orejaD'), iC = H.indexOf('cabeza');
const cambia = (n: Nivel): Uint8Array => {
  const P = new Int16Array(b.buffer.slice(b.byteOffset + n.pos, b.byteOffset + n.pos + n.v * 6)), h = copia(n.hue, n.v * 4), w = copia(n.pes, n.v * 4), o = new Int16Array(n.v * 3), pe = (i: number, k: number): number => { let s = 0; for (let c = 0; c < 4; c++) if (h[i * 4 + c] === k) s += w[i * 4 + c] / 255; return s; };
  const eje = [iI, iD].map((k) => { const j = J[H[k]]; let g = 0, r = [0, 1, 0]; for (let i = 0; i < n.v; i++) if (pe(i, k) > .8) { const d = [0, 1, 2].map((c) => P[i * 3 + c] / 12000 - j[c]), l = Math.hypot(...d); if (l > g) { g = l; r = d.map((x) => x / l); } } return r; });
  for (let i = 0; i < n.v; i++) { let p = [0, 1, 2].map((c) => P[i * 3 + c] / 12000); [iI, iD].forEach((k, q) => { const s = pe(i, k); if (!s) return; const j = J[H[k]], d = Math.max(0, p.reduce((a, x, c) => a + (x - j[c]) * eje[q][c], 0)); p = p.map((x, c) => x + eje[q][c] * d * (OREJA - 1) * s); }); p = cuerpo(testa(p, pe(i, iC) + pe(i, iI) + pe(i, iD)), pe(i, 0)); for (let c = 0; c < 3; c++) o[i * 3 + c] = Math.round(p[c] * 12000); }
  return new Uint8Array(o.buffer);
};
// Su nivel mejor es el segundo de la mula: siempre se ve más pequeño
info.tipos.burro = { juntas: Object.fromEntries(Object.entries(J).map(([k, p]) => [k, cuerpo(/^(oreja|bocado)/.test(k) ? testa(p, 1) : p, 0).map((x) => +x.toFixed(4))])), niveles: ((a, c) => [a, a, c])(pasa(antes[1], cambia(antes[1])), pasa(antes[2], cambia(antes[2]))) };
writeFileSync(DIR + 'animales.gzb', gzipSync(Buffer.concat(trozos), { level: 9 })); writeFileSync(DIR + 'animales.json', JSON.stringify(info)); console.log('burro', info.tipos.burro.niveles.map((n) => `${n.v}v ${n.cuerpo / 3}+${n.pelo / 3}t`).join(' | '));
