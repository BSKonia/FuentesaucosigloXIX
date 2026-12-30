/** Carros de caballo y de bueyes: andan una hora entera sin atascarse, sin entrar en muros y sin atravesar a nadie. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, nuevoMapa } from './comun.ts';
import { Vida } from '../sim/vida.ts'; import { hacerVia, Trafico, MEDIDAS } from '../sim/trafico.ts'; import { Carro } from '../sim/carro.ts'; import { Arriero } from '../sim/arriero.ts';
import { Multitud } from '../sim/multitud.ts'; import { Reloj } from '../sim/reloj.ts';
import type { Momento } from '../sim/campo.ts';
const T = JSON.parse(readFileSync(new URL('../datos/trafico.json', import.meta.url), 'utf8'));
for (const mo of ['1808-mayo', '1812-junio'] as Momento[]) test(`una hora de carros en ${mo}`, () => {
  const m = nuevoMapa(), vida = new Vida(m, campo(mo), []), t = new Trafico(m, vida, T, mo), c = new Carro(m, -900, -1900, 0), a = new Arriero(m); a.x = -900; a.y = -1900; a.enCarro = false; const andado = new Map<string, number>(), peor = new Map<string, number>(); let junto = 0;
  assert.ok(t.carros.some((k) => k.tiro === 'bueyes')); assert.ok(t.carros.some((k) => k.tiro === (mo === '1808-mayo' ? 'galera' : 'bagaje')));
  for (let i = 0; i < 36000; i++) { t.paso(.1, c, a, 10); if (i % 10) continue; const l = t.carros.filter((k) => !k.fuera); for (const k of l) { andado.set(k.id, (andado.get(k.id) ?? 0) + Math.abs(k.v)); let h = 0; for (const [u, w, r] of MEDIDAS[k.tiro].discos) h = Math.max(h, m.contacto(...k.punto(u, w), r * .8)?.hondo ?? 0); if (h > .25) peor.set(k.id, (peor.get(k.id) ?? 0) + 1); for (const o of l) if (o.id > k.id) for (const p of MEDIDAS[k.tiro].discos) for (const q of MEDIDAS[o.tiro].discos) { const [x, y] = k.punto(p[0], p[1]), [X, Y] = o.punto(q[0], q[1]); if (Math.hypot(x - X, y - Y) < (p[2] + q[2]) * .55) junto++; } } }
  for (const k of t.carros) assert.ok((andado.get(k.id) ?? 0) > 900, `${k.id} anda ${andado.get(k.id)} m en una hora`); console.log(mo, Object.fromEntries(andado), 'en el muro', Object.fromEntries(peor), 'encima', junto);
  for (const [id, n] of peor) assert.ok(n < 90, `${id}: ${n} s metido en un muro`); assert.ok(junto < 60, `carros encima de otros: ${junto}`);
});

/** Con el pueblo entero puesto: las mesas dejan paso, y ningún carro roza a quien está sentado ni un pozo. */
for (const mo of ['1808-mayo', '1812-junio'] as Momento[]) test(`los carros pasan junto a las mesas sin rozarlas en ${mo}`, () => {
  const J = <X>(f: string): X => JSON.parse(readFileSync(new URL(`../datos/${f}.json`, import.meta.url), 'utf8')) as X, m = nuevoMapa(), c0 = campo(mo), r = new Reloj(J('ritmo'), mo, true), vida = new Vida(m, c0, J<{ hitos: never[] }>('vida').hitos); for (const [x, y] of m.villa.pozos ?? []) vida.pozo(x, y);
  const LOC = J<{ interiores: { id: string; puerta: [number, number] }[] }>('interiores').interiores.filter((i) => /^(meson|posada)/.test(i.id)).map((i) => ({ id: i.id, puerta: i.puerta })), aj = Object.values(J<{ lugares: Record<string, { puerta?: [number, number] }> }>('vecinos').lugares).flatMap((l) => l.puerta ? [l.puerta] : []);
  const mu = new Multitud(m, c0, J('censo'), J<{ corrales: never[] }>('corrales').corrales, r, vida, aj, LOC, [], Object.values(T.rutas).map((q) => hacerVia(m, q as never).p)), as = mu.mesas.flatMap((q) => q.asientos), t = new Trafico(m, vida, T, mo, as), c = new Carro(m, -900, -1900, 0), a = new Arriero(m); a.x = -900; a.y = -1900; a.enCarro = false;
  const mal = new Map<string, number>(), muro = new Map<string, number>(); console.log(mo, mu.mesas.length, 'mesas', mu.mesas.map((q) => q.de).join(' ')); assert.ok(mu.mesas.length >= (mo === '1808-mayo' ? 12 : 4));
  for (let i = 0; i < 24000; i++) { t.paso(.1, c, a, 10); if (i % 5) continue; for (const k of t.carros) if (!k.fuera) for (const [u, w, R] of MEDIDAS[k.tiro].discos) { const [x, y] = k.punto(u, w); if (as.some((q) => Math.hypot(q.x - x, q.y - y) < R + .25)) mal.set(k.id, (mal.get(k.id) ?? 0) + 1); if ((m.contacto(x, y, R)?.hondo ?? 0) > .2) { const z = `${k.id} ${x.toFixed(0)},${y.toFixed(0)}`; muro.set(z, (muro.get(z) ?? 0) + 1); } } }
  console.log('roza', Object.fromEntries(mal), 'muro', Object.fromEntries(muro)); assert.equal(mal.size, 0);
});
