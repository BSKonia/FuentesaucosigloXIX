import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapa } from './comun.ts';
const d = JSON.parse(readFileSync(new URL('../datos/calles.json', import.meta.url), 'utf8')) as { calles: { id: string; clase: string; nombre_clase: string; nota: string }[]; singulares: { clase: string; nota: string }[]; barro: { clase: string }[] };
const E = ['DOC', 'VER', 'INV'];
test('cada calle, su nombre y cada edificio singular llevan etiqueta y nota', () => {
  for (const c of d.calles) { assert.ok(E.includes(c.clase) && E.includes(c.nombre_clase) && c.nota.length > 10, c.id); if (c.clase === 'DOC') assert.match(c.nota, /[A-Z]-\d\d/); }
  for (const s of d.singulares) assert.ok(E.includes(s.clase) && s.nota); for (const b of d.barro) assert.ok(E.includes(b.clase));
});
test('el relieve casa: sin saltos en la villa ni en el borde con el horizonte', () => {
  for (let x = 420; x < 980; x += 7) for (let y = 100; y < 720; y += 7) assert.ok(Math.abs(mapa.altura(x, y) - mapa.altura(x + 1, y)) < 1.2, `${x},${y}`);
  const z = mapa.rel.zona; for (let k = 50; k < 3950; k += 50) for (const [x, y] of [[z.x, z.y + k], [z.x + 4000, z.y + k], [z.x + k, z.y], [z.x + k, z.y + 4000]]) assert.ok(Math.abs(mapa.altura(x + (x === z.x ? 1 : -1) * (y === z.y || y === z.y + 4000 ? 0 : 1), y) - mapa.lejos(x, y)) < 1.5);
});
test('las calles pasan entre las casas y los pozos no las tapan', () => {
  mapa.villa.calles.forEach((c, i) => { for (let s = 2; s < mapa.largos[i] - 2; s += 1) { const [x, y] = mapa.puntoEn(i, s), k = mapa.contacto(x, y, .5); assert.ok(!k, `${c.id} en ${s} m (${x.toFixed(0)}, ${y.toFixed(0)})`); } });
  assert.equal(mapa.villa.pozos!.length + 2, 20); for (const [x, y] of mapa.villa.pozos!) { assert.ok(!mapa.contacto(x, y, 1.1), `pozo ${x},${y}`); const q = mapa.cercaCalle(x, y, 4); assert.ok(!q || q.d > 1.9, `pozo ${x},${y}`); }
});
