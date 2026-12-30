import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapa, idx } from './comun.ts';
import { Carro, type Orden } from '../sim/carro.ts';
import { Arriero } from '../sim/arriero.ts';
import { Cuadra } from '../sim/cuadra.ts';
import { Reloj, type Ritmo } from '../sim/reloj.ts';
const DT = 1 / 120, monta = (): { c: Carro; a: Arriero; q: Cuadra } => { const i = idx('camino-salamanca'), [x, y] = mapa.puntoEn(i, 1020), [u, v] = mapa.puntoEn(i, 1024), c = new Carro(mapa, x, y, Math.atan2(v - y, u - x)), a = new Arriero(mapa); a.paso(DT, 0, 0, false, c); return { c, a, q: new Cuadra(mapa, c, a) }; };
const G = 180 / Math.PI, ritmo = JSON.parse(readFileSync(new URL('../datos/ritmo.json', import.meta.url), 'utf8')) as Ritmo;
test('el caballo atado sigue al carro hasta la plaza sin perderse', () => {
  const { c, a, q } = monta(); c.paso(DT, { giro: 0, marcha: 1 }); let peor = 0;
  for (let t = 0; t < 330; t += DT) { c.paso(DT, { giro: 0 }); a.paso(DT, 0, 0, false, c); q.paso(DT, DT / 1200, { giro: 0 }); const [x, y] = c.punto(-1.45, 0); peor = Math.max(peor, Math.hypot(q.caballo.x - x, q.caballo.y - y)); }
  assert.ok(peor < 3.2, `se quedó a ${peor} m`); assert.equal(q.atado, true); assert.equal(c.brio, 1, 'en la llegada la mula no pierde brío');
});
test('montar, galopar, parar y desmontar', () => {
  const { c, a, q } = monta(), h = q.caballo; a.enCarro = false; [a.x, a.y] = h.punto(0, 1); assert.equal(q.montar(), ''); assert.equal(q.atado, false);
  const an = (s: number, o = {}): void => { q.paso(DT, 0, { giro: 0, ...o }); for (let t = 0; t < s; t += DT) { a.paso(DT, 0, 0, false, c); q.paso(DT, 0, { giro: 0 }); } };
  h.a += Math.PI; for (let i = 0; i < 3; i++) an(.6, { marcha: 1 }); an(5); assert.ok(h.v > 6, `v ${h.v}`); assert.ok(Math.hypot(a.x - h.x, a.y - h.y) < .01); assert.match(q.montar()!, /parar/); an(3, { so: true }); assert.ok(Math.abs(h.v) < .1); assert.equal(q.montar(), ''); assert.equal(a.montado, null); assert.ok(!mapa.contacto(a.x, a.y, .25));
});
test('desenganchar, llevar la mula del ronzal y volver a enganchar', () => {
  const { c, a, q } = monta(); a.enCarro = false; [a.x, a.y] = c.punto(2.6, 1); assert.match(q.enganche(), /Fuera/); const x0 = c.x;
  const lado = Math.PI / 2; a.a = c.a; for (let t = 0; t < 9; t += DT) { a.a = c.a + (t < 5 ? 0 : lado); c.paso(DT, { giro: 0, marcha: 1 }); a.paso(DT, 1, 0, false, c); q.paso(DT, 0, { giro: 0 }); } assert.equal(c.x, x0, 'el carro solo no anda'); assert.ok(Math.hypot(q.mula.x - a.x, q.mula.y - a.y) < 3.4); assert.ok(Math.hypot(q.mula.x - c.x, q.mula.y - c.y) > 5);
  const [vx, vy] = c.punto(2.6, 1.2); q.mula.poner(...c.punto(3.5, 1), c.a); a.x = vx; a.y = vy; assert.match(q.enganche(), /Atrás/); for (let t = 0; t < 2; t += DT) { c.paso(DT, { giro: 0 }); q.paso(DT, 0, { giro: 0 }); } assert.equal(c.enganchada, true);
});
test('llevar del ronzal a la mula con el carro', () => {
  const { c, a, q } = monta(); a.enCarro = false; [a.x, a.y] = c.punto(5, 0); a.a = c.a; q.lleva = c; const x0 = c.x, y0 = c.y;
  for (let t = 0; t < 14; t += DT) { const o: Orden = { giro: 0 }; const [px, py] = c.punto(6, 0); a.a = Math.atan2(py - a.y, px - a.x); q.guiar(DT, o); c.paso(DT, o); a.paso(DT, t < 10 ? 1 : 0, 0, false, c); q.paso(DT, 0, { giro: 0 }); }
  assert.ok(Math.hypot(c.x - x0, c.y - y0) > 7, `anduvo ${Math.hypot(c.x - x0, c.y - y0)}`); assert.ok(c.v < .1, 'para cuando paro');
});
test('carácter: el caballo se asusta antes, la confianza ayuda, el cansancio se nota y se pasa', () => {
  const { q } = monta(), h = q.caballo, m = q.mula; h.asustar(.5); m.asustar(.5); assert.ok(h.miedo > m.miedo); h.miedo = 0; const antes = h.confianza; for (let i = 0; i < 20; i++) h.calmar(); assert.ok(h.confianza > antes); h.asustar(.5); assert.ok(h.miedo < .55);
  for (let i = 0; i < 90; i++) h.vivir(.05, 1, 7, 1.2); assert.ok(h.energia < .4 && h.brio < 1, `energía ${h.energia}`); assert.ok(h.sed > .5); assert.ok(h.beber()); assert.equal(h.sed, 0); for (let i = 0; i < 10; i++) h.vivir(1, 1, 0, 1); assert.ok(h.brio === 1);
});
test('reloj: sol de junio, ritmo lento y normal', () => {
  const r = new Reloj(ritmo, '1812-junio'), s0 = r.sol(); assert.ok(s0.alt * G > 5 && s0.alt * G < 12, `alt ${s0.alt * G}`); assert.ok(s0.azi * G > 55 && s0.azi * G < 75, `azi ${s0.azi * G}`); let h = 0; for (let i = 0; i < 3600; i++) h += r.paso(.1); assert.ok(h > .28 && h < .32, `6 min: ${h} h`);
  r.lento = false; for (let i = 0; i < 600; i++) r.paso(.1); h = 0; for (let i = 0; i < 2400; i++) h += r.paso(.1); assert.ok(Math.abs(h - 1) < .01); r.t = 12; assert.ok(Math.abs(r.sol().alt * G - 72) < 1); r.t = 0; assert.ok(r.sol().alt < 0);
  // Luna llena comprobable: eclipse total de luna del 26 de febrero de 1812 (llena); aquí, la edad de la luna el 24 de junio de 1812 debe estar cerca de la llena
  r.t = 11 * 24; assert.ok(Math.abs(r.faseLuna - .5) < .06, `fase ${r.faseLuna}`);
});
