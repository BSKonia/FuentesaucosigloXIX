/** Vuelca el plano del tramo (x, y en metros del mapa) para que Python pinte el suelo. Uso: node plano.ts salida.bin */
import { writeFileSync } from 'node:fs';
import { mapa, campo } from '../../pruebas/comun.ts';
import { CAJA } from '../../sim/tramo.ts';
const c = campo('1812-junio'), e = .25, W = CAJA.w / e, H = CAJA.h / e, N = 9, o = new Float32Array(W * H * N), S = ['campo', 'camino', 'calle', 'plaza', 'solar'];
const ic = mapa.villa.calles.findIndex((q) => q.id === 'camino-salamanca'), id = mapa.villa.calles.findIndex((q) => q.id === 'derecha-salamanca');
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const x = CAJA.x + (i + .5) * e, y = CAJA.y + (j + .5) * e, k = mapa.cercaCalle(x, y, 12), a = mapa.cercaCalle(x, y, 60, ic), b = mapa.cercaCalle(x, y, 60, id), s = mapa.suelo(x, y), sg = (q: typeof a): number => q ? (x - q.x) * q.ty - (y - q.y) * q.tx : 99; if (!S.includes(s)) S.push(s);
  o.set([c.cubierta(x, y), S.indexOf(s), k ? k.d : 99, sg(a), a ? a.s + (x - a.x) * a.tx + (y - a.y) * a.ty : -1, sg(b), b ? b.s + (x - b.x) * b.tx + (y - b.y) * b.ty : -1, mapa.barro(x, y), k ? mapa.villa.calles[k.calle].ancho ?? 5 : 0], (j * W + i) * N);
}
writeFileSync(process.argv[2], Buffer.from(o.buffer)); console.log(W, H, S.join(','), Object.keys(mapa.cercaCalle(555, 100, 10)!));
