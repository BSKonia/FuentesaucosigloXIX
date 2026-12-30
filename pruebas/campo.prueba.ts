import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, idx, nuevoMapa } from './comun.ts';
import { C, MOMENTOS } from '../sim/campo.ts';
import { Vida, type Hito } from '../sim/vida.ts';
import { Carro } from '../sim/carro.ts';
import { Arriero } from '../sim/arriero.ts';
export const SALIDA = 1020;
const hitos = (JSON.parse(readFileSync(new URL('../datos/vida.json', import.meta.url), 'utf8')) as { hitos: Hito[] }).hitos;

test('cerca de la mitad de la tierra de cereal descansa, y la mies cambia con el momento', () => {
  const cuenta = (k: number): number[] => { const f = campo(MOMENTOS[k]), n = new Array(16).fill(0); for (let i = 0; i < f.tipo.length; i += 7) n[f.enIndice(i)]++; return n; };
  const [m, j, l] = [0, 1, 2].map(cuenta), siembra = m[C.trigo] + m[C.cebada]; const d = m[C.barbecho] / (m[C.barbecho] + siembra); assert.ok(d > .42 && d < .56, `${d}`);
  assert.equal(m[C.gavillas] + m[C.pisado], 0); assert.ok(j[C.trigo] === m[C.trigo]); assert.ok(l[C.gavillas] > 0 && l[C.pisado] > 0 && l[C.trigo] < j[C.trigo] * .5);
  for (const k of [C.garbanzo, C.vina, C.linde, C.vereda, C.prado, C.huerta, C.era, C.agua]) assert.ok(m[k] > 100, `código ${k}`);
});
for (const mom of MOMENTOS) test(`${mom}: llegada de 5 a 6 minutos, algo cada 40 s como mucho y nadie atropellado`, () => {
  for (const [s0, largo] of [[SALIDA, false], [100, true]] as const) {
    const mapa = nuevoMapa(), i = idx('camino-salamanca'), [x, y] = mapa.puntoEn(i, s0), [u, v] = mapa.puntoEn(i, s0 + 3), c = new Carro(mapa, x, y, Math.atan2(v - y, u - x)), ar = new Arriero(mapa), vida = new Vida(mapa, campo(mom), hitos), [px, py] = mapa.puntoEn(idx('plaza-mayor'), 5);
    const visto = new Map<string, number>(); let t = 0, arre = 0, parado = 0; const DT = 1 / 40; c.paso(DT, { giro: 0, marcha: 1 });
    for (; t < 1500 && Math.hypot(c.x - px, c.y - py) > 9; t += DT) {
      const o = { giro: 0, animo: false }; if (c.atascado) { parado += DT; if ((arre -= DT) <= 0) { o.animo = true; arre = 3.2; } }
      c.paso(DT, o); ar.paso(DT, 0, 0, false, c); vida.paso(DT, c, ar); vida.ruidos.length = 0;
      assert.ok(!c.avisos.some((a) => a === 'rehusa' || a === 'no-cabe'), `${mom} s0 ${s0}: ${c.avisos} en ${c.x.toFixed(0)},${c.y.toFixed(0)}`); c.avisos.length = 0;
      for (const f of vida.figuras) { const dx = f.x - c.x, dy = f.y - c.y, d = Math.hypot(dx, dy); if (d > 45 || !f.vive) continue; const a = dx * Math.cos(c.a) + dy * Math.sin(c.a), w = Math.abs(-dx * Math.sin(c.a) + dy * Math.cos(c.a));
        if (f.t !== 'fragua' && f.t !== 'aves' && f.t !== 'perro') assert.ok(!(a > -1.1 && a < 3.8 && w < .62), `${mom}: ${f.hito}/${f.t} bajo el carro (${a.toFixed(1)}, ${w.toFixed(2)})`);
        if (d < 26 && !visto.has(f.hito)) visto.set(f.hito, t - parado); }
    }
    if (process.env.VER) console.log([...visto].map(([k, v]) => `${k} ${v.toFixed(0)}`).join(" · "));
    const m = [0, ...visto.values(), t - parado].sort((a, b) => a - b); let hueco = 0; for (let k = 1; k < m.length; k++) { if (m[k] - m[k - 1] > 38) console.log(`   hueco de ${(m[k] - m[k - 1]).toFixed(0)} s en ${m[k - 1].toFixed(0)}`); hueco = Math.max(hueco, m[k] - m[k - 1]); }
    console.log(`   ${mom} desde ${s0}: ${(t / 60).toFixed(1)} min, ${visto.size} encuentros, hueco mayor ${hueco.toFixed(0)} s`);
    assert.ok(t < 1500, 'no llega'); if (!largo) assert.ok(t >= 300 && t <= 360, `${t}`); assert.ok(hueco <= 41, `hueco ${hueco}`);
  }
});
