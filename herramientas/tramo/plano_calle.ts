/** Vuelca el plano de la calle y la plaza para que Python pinte el suelo (calle.py). Uso: node plano_calle.ts salida.bin [templo] */
import { writeFileSync } from 'node:fs';
import { mapa } from '../../pruebas/comun.ts';
import { CALLE, EXTRA, TEMPLO } from '../../sim/tramo.ts';
const X = EXTRA.find((q) => q.id === process.argv[3]), T = !!X || process.argv[3] === 'templo', B = X ?? (T ? TEMPLO : { ...CALLE, y: CALLE.y - 8, h: CALLE.h + 8 }), e = .25, W = B.w / e, H = B.h / e, N = 7, o = new Float32Array(W * H * N), S = ['campo', 'camino', 'calle', 'plaza', 'solar'], id = mapa.villa.calles.findIndex((q) => q.id === 'derecha-salamanca');
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const x = B.x + (i + .5) * e, y = B.y + (j + .5) * e, k = mapa.cercaCalle(x, y, 14), b = T ? k : mapa.cercaCalle(x, y, 60, id), s = mapa.suelo(x, y); if (!S.includes(s)) S.push(s);
  o.set([S.indexOf(s), k ? k.d : 99, k ? mapa.villa.calles[k.calle].ancho ?? 5 : 0, b ? (x - b.x) * b.ty - (y - b.y) * b.tx : 99, b ? b.s : -1, mapa.barro(x, y), k && (T || k.calle === id) ? 1 : 0], (j * W + i) * N);
}
writeFileSync(process.argv[2], Buffer.from(o.buffer)); console.log(W, H, S.join(','));
