import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapa, campo, idx } from './comun.ts';
import { Reloj } from '../sim/reloj.ts';
import { Vida } from '../sim/vida.ts';
import { Carro } from '../sim/carro.ts';
import { Arriero } from '../sim/arriero.ts';
import { Tropa } from '../sim/tropa.ts';
const J = (f: string): any => JSON.parse(readFileSync(new URL(`../datos/${f}.json`, import.meta.url), 'utf8'));
test('modo libre: el día acaba a las 19 y sigue otro, y la noche también', () => {
  const r = new Reloj(J('ritmo'), '1808-mayo', true); assert.equal(r.fecha.toISOString().slice(0, 10), '1808-05-10'); assert.equal(r.oscuro, false); let n = 0;
  for (let i = 0; i < 3600 * 3; i++) { r.paso(1); if (r.acaba) { r.otro(); n++; } assert.ok(r.hora >= 9 && r.hora < 19.1); } assert.ok(n >= 3 && r.dia === n);
  const d = r.dia; r.cambia(); assert.ok(r.oscuro && r.dia === d && !r.acaba); for (let i = 0; i < 3600; i++) { r.paso(1); if (r.acaba) r.otro(); assert.ok(r.oscuro); } r.t = Math.floor(r.t / 24) * 24 + 26; const e = r.dia; r.cambia(); assert.ok(!r.oscuro && !r.acaba && r.dia === e);
});
test('modo libre: el 18 de junio hay tropa, sin columnas, y no para a nadie', () => {
  const r = new Reloj(J('ritmo'), '1812-junio', true), vida = new Vida(mapa, campo('1812-junio'), []), tp = new Tropa(mapa, vida, r, J('tropa'), J('trafico'), '1812-junio'); tp.situar(); const q = tp.grupos.map((g) => g.d.que); assert.ok(['campamento', 'puesto', 'patrulla', 'alojados'].every((k) => q.includes(k as never)), q.join()); assert.ok(!q.includes('columna') && !q.includes('rezagados'));
  const p = tp.grupos.find((g) => g.d.que === 'puesto')!, c = new Carro(mapa, p.cx, p.cy, 0), a = new Arriero(mapa); a.enCarro = true; for (let i = 0; i < 1200; i++) tp.paso(.05, c, a, false); assert.equal(tp.alto, null); assert.equal(tp.tension, 0); assert.equal(vida.alarma, null); assert.equal(tp.presente(r.t), null);
  r.t += 24 * 9; tp.situar(); assert.ok(tp.campamento(), 'otro día, la misma tropa'); void idx;
});
