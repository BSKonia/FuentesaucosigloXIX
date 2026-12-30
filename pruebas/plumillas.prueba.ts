import { test } from 'node:test'; import assert from 'node:assert/strict';
import { nuevoMapa } from './comun.ts'; import { CARREVENIALBO, en, PORTADA, PORTAL, TEJADILLO, estorba } from '../sim/plumillas.ts';
const m = nuevoMapa(); estorba(m);
const llega = (a: [number, number], b: [number, number], r = .35): boolean => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s <= l; s += .2) if (m.contacto(a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l, r)) return false; return true; };
/** Inunda en cuadrícula: ¿se llega a pie de un punto a otro? */
const pie = (a: [number, number], b: [number, number], m0: number): boolean => { const P = .7, k = (i: number, j: number): string => `${i},${j}`, V = new Set([k(0, 0)]), c = [[0, 0]]; while (c.length) { const [i, j] = c.shift()!, x = a[0] + i * P, y = a[1] + j * P; if (Math.hypot(x - b[0], y - b[1]) < 1) return true; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = k(i + u, j + v), X = x + u * P, Y = y + v * P; if (V.has(n) || Math.hypot(X - a[0], Y - a[1]) > m0 || m.contacto(X, Y, .3)) continue; V.add(n); c.push([i + u, j + v]); } } return false; };
test('a Carrevenialbo se llega a pie desde el camino del norte y se entra entre las cercas', () => {
  const camino: [number, number] = [896, 1391], c = CARREVENIALBO; assert.ok(!m.contacto(...camino, .4)); assert.ok(pie(camino, [c.x, c.y], 60));
  for (const q of c.chozas) assert.ok(pie(camino, [q.c[0] + Math.sin(q.g) * (q.b + 1.6), q.c[1] - Math.cos(q.g) * (q.b + 1.6)], 60), q.que);
  for (const q of c.chozas.slice(0, 2)) assert.ok(!pie(camino, q.c, 60), 'no se entra en ' + q.que);
});
test('la portada de San Juan deja libre la puerta y no se atraviesan sus jambas', () => {
  const p = PORTADA; assert.ok(llega([p.x + p.nx * 5, p.y + p.ny * 5], [p.x + p.nx * .9, p.y + p.ny * .9])); assert.ok(m.contacto(p.x + p.nx * .9 - p.ny * 3, p.y + p.ny * .9 + p.nx * 3, .2));
});
test('se pasa bajo el tejadillo de Santa María y se entra en el portal', () => {
  const t = TEJADILLO; assert.ok(pie(en(t, 7, 9) as [number, number], en(t, t.l * .5, 1.8) as [number, number], 20));
  const q = m.villa.casas[PORTAL.casa].p, a = q[PORTAL.lado], b = q[PORTAL.lado + 1] ?? q[0], l = Math.hypot(b[0] - a[0], b[1] - a[1]), L = { x: a[0], y: a[1], tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l, nx: (b[1] - a[1]) / l, ny: -(b[0] - a[0]) / l };
  assert.ok(pie(en(L, PORTAL.s - .8, 3) as [number, number], en(L, PORTAL.s - .8, -.9) as [number, number], 12)); assert.ok(m.contacto(...en(L, PORTAL.s, -PORTAL.f + .1), .2));
});
