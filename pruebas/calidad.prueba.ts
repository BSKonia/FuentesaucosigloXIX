import test from 'node:test';
import assert from 'node:assert/strict';
import { mapa, idx } from './comun.ts';
import { PorDonde, rotulo } from '../sim/rotulo.ts';
import { Caminos, enSenda, senda } from '../sim/caminos.ts';
import { NIVELES, TABLA, elegir, escalaDe, type Calidad } from '../mundo/calidad.ts';
test('todas las calles tienen un nombre presentable', () => { for (const c of mapa.villa.calles) { const r = rotulo(c.nombre); assert.ok(r.length > 4 && !r.includes(', final'), r); } assert.equal(rotulo('Pez'), 'Calle Pez'); assert.equal(rotulo('Ánimas, final'), 'Calle Ánimas'); assert.equal(rotulo('Derecha Toro, final'), 'Derecha Toro'); });
test('por el centro de cada calle sale su nombre, y no baila en los cruces', () => {
  mapa.villa.calles.forEach((c, i) => { const p = new PorDonde(mapa), L = mapa.largos[i], n: string[] = []; for (let s = 0; s < L; s += .12) if (p.paso(.1, ...mapa.puntoEn(i, s))) n.push(p.nombre); assert.ok(n.includes(rotulo(c.nombre)), `${c.id}: ${n}`); });
  const q = senda(new Caminos(mapa).ruta(mapa.puntoEn(idx('camino-salamanca'), 1000), mapa.puntoEn(idx('molinos'), 100))!), p = new PorDonde(mapa), n: string[] = []; for (let s = 0; s < q.largo; s += .12) { const o = enSenda(q, s); if (p.paso(.1, o.x, o.y)) n.push(p.nombre); } console.log('   ' + n.join(' > ')); assert.equal(new Set(n).size, n.length, 'vuelve a una calle ya dejada'); assert.ok(n.length > 3);
});
test('en el campo no hay rótulo', () => { const p = new PorDonde(mapa); p.paso(.1, ...mapa.puntoEn(idx('papatos'), 40)); assert.ok(p.nombre); for (let i = 0; i < 30; i++) p.paso(.1, 300, 700); assert.equal(p.nombre, ''); });
test('la calidad sube solo si hay holgura, se empiece por donde se empiece', async () => {
  for (const de of ['media', 'alta'] as Calidad[]) { const con = async (f: Record<string, number>): Promise<Calidad> => (await elegir((c) => f[c], 'ultra', de)).nivel; assert.equal(await con({ media: 40, alta: 50, ultra: 90 }), 'ligera'); assert.equal(await con({ media: 15, alta: 25, ultra: 40 }), 'media'); assert.equal(await con({ media: 3, alta: 4, ultra: 30 }), 'alta'); assert.equal(await con({ media: 3, alta: 4, ultra: 6 }), 'ultra'); }
  assert.equal((await elegir(() => 1, 'media')).nivel, 'media');
  for (const [w, h, d] of [[1920, 1080, 1], [2560, 1600, 1.5], [390, 844, 3]]) for (const c of NIVELES) { const e = escalaDe(TABLA[c], d, w, h); assert.ok(e >= .5 && e <= d && (e === .5 || w * h * e * e <= TABLA[c].mpx * 1.001e6)); }
});
