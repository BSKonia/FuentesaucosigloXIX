import test from 'node:test';
import assert from 'node:assert/strict';
import { mapa, idx } from './comun.ts';
import { Carro, type Orden, type Aviso } from '../sim/carro.ts';
import { Arriero } from '../sim/arriero.ts';
const DT = 1 / 60;
const en = (id: string, s: number, inv = false): Carro => { const i = idx(id), [x, y] = mapa.puntoEn(i, s), [u, v] = mapa.puntoEn(i, s + 3); return new Carro(mapa, x, y, Math.atan2(v - y, u - x) + (inv ? Math.PI : 0)); };
const corre = (c: Carro, seg: number, f: (t: number) => Orden = () => ({ giro: 0 })): Aviso[] => { const l: Aviso[] = []; for (let t = 0; t < seg; t += DT) { c.paso(DT, f(t)); l.push(...c.avisos.splice(0)); } return l; };
const hondo = (c: Carro): number => Math.max(...[[0, .72, .1], [0, -.72, .1], [-1.15, .6, .1], [3.75, 0, .22]].map(([u, w, r]) => mapa.contacto(...c.punto(u, w), r)?.hondo ?? 0));

test('arranca con retraso, alcanza el paso y para con «so»', () => {
  const c = en('camino-salamanca', 100); c.paso(DT, { giro: 0, marcha: 1 }); corre(c, .2); assert.equal(c.v, 0);
  corre(c, 6); assert.ok(c.v > 1 && c.v < 1.6, `v ${c.v}`);
  c.paso(DT, { giro: 0, so: true }); corre(c, 3); assert.equal(c.v, 0);
});
test('la llegada: con la mula al paso, sin tocar riendas, se entra en la villa y se llega a la plaza', () => {
  const c = en('camino-salamanca', 330); let peor = 0, t = 0, atascos = 0, arre = 0; c.paso(DT, { giro: 0, marcha: 1 });
  const [px, py] = mapa.puntoEn(idx('plaza-mayor'), 5);
  for (; t < 1200 && Math.hypot(c.x - px, c.y - py) > 9; t += DT) {
    const o: Orden = { giro: 0 }; if (c.atascado && (arre -= DT) <= 0) { o.animo = true; arre = 3.2; }
    c.paso(DT, o); atascos += c.avisos.filter((a) => a === 'atascado').length; const malo = c.avisos.find((a) => a === 'rehusa' || a === 'no-cabe'); assert.ok(!malo, `${malo} en ${c.x.toFixed(0)},${c.y.toFixed(0)}`); c.avisos.length = 0; peor = Math.max(peor, hondo(c));
  }
  console.log(`   llegada: ${(t / 60).toFixed(1)} min, atascos ${atascos}, penetración máxima ${(peor * 100).toFixed(1)} cm`);
  assert.ok(t < 1200, `se quedó en ${c.x.toFixed(0)},${c.y.toFixed(0)}`); assert.ok(peor < .06);
});
test('gira en redondo en la plaza', () => {
  const c = en('plaza-mayor', 25), a0 = c.a; c.paso(DT, { giro: 0, marcha: 1 }); let t = 0; for (; t < 60 && Math.abs(c.a - a0) < Math.PI; t += DT) c.paso(DT, { giro: 1 }); assert.ok(t < 30, `${t}`);
});
test('el barro atasca al paso; con ánimo y empujando se sale', () => {
  const b = mapa.villa.barro[1], i = idx('camino-salamanca'), q = mapa.cercaCalle(b.punto[0], b.punto[1], 12, i)!; const c = en('camino-salamanca', q.s - 16);
  c.paso(DT, { giro: 0, marcha: 1 }); const l = corre(c, 40); assert.ok(l.includes('atascado')); assert.ok(c.v < .05);
  const l2 = corre(c, 45, (t) => ({ giro: 0, empuje: 450, animo: Math.floor(t / 3) !== Math.floor((t - DT) / 3) })); assert.ok(l2.includes('sale-del-barro'), `sigue en ${c.x},${c.y}`);
});
test('nunca atraviesa muros, haga lo que haga', () => {
  let s = 7; const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647; let peor = 0;
  for (const id of ['derecha-salamanca', 'iglesia', 'papatos', 'santa-maria', 'derecha-toro']) for (const inv of [false, true]) {
    const c = en(id, 40, inv); let g = 0; if (hondo(c) > 0) continue;
    for (let t = 0; t < 90; t += DT) { const o: Orden = { giro: g }; if (r() < .02) { g = r() * 2 - 1; o.marcha = r() < .75 ? 1 : -1; } c.paso(DT, o); peor = Math.max(peor, hondo(c)); assert.ok(Number.isFinite(c.x + c.y + c.v + c.a)); }
  }
  assert.ok(peor < .08, `penetró ${peor}`);
});
test('no cabe donde no hay 1,6 m', () => {
  let probadas = 0;
  const { seg } = mapa; void seg;
  // pasillo artificial de 1,3 m entre dos muros
  const m = Object.create(mapa) as typeof mapa; m.contacto = (x, y, r) => { if (x < 5) return null; const d = .65 - Math.abs(y); return d < r ? { nx: 0, ny: -Math.sign(y), hondo: r - d } : null; }; m.altura = () => 800; m.barro = () => 0; m.suelo = () => 'calle'; m.cercaCalle = () => null;
  const c = new Carro(m, 0, 0, 0); c.paso(DT, { giro: 0, marcha: 1 }); corre(c, 20); probadas++; assert.ok(c.x < 5.6, `entró hasta ${c.x}`); assert.equal(probadas, 1);
});
test('subir y bajar del carro, sin quedar dentro de un muro', () => {
  for (const id of ['camino-salamanca', 'papatos', 'iglesia', 'derecha-toro']) { const c = en(id, 50), a = new Arriero(mapa); assert.ok(a.bajar(c), id); assert.ok(!mapa.contacto(a.x, a.y, .27)); assert.ok(a.puedeSubir(c), id); }
});
