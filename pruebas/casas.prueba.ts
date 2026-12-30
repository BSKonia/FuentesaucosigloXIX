/** Casas sin ladrillo y poyetes que no estorban. */
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { campo, nuevoMapa } from './comun.ts'; import { muroDe, type Fabrica } from '../sim/muros.ts'; import { Vida } from '../sim/vida.ts'; import { Reloj } from '../sim/reloj.ts';
import { Multitud } from '../sim/multitud.ts'; import { CasasAbiertas } from '../sim/interiores.ts'; import { Subsuelo } from '../sim/subsuelo.ts'; import { Trafico, hacerVia, MEDIDAS } from '../sim/trafico.ts'; import { Carro } from '../sim/carro.ts'; import { Arriero } from '../sim/arriero.ts'; import { POYETE } from '../sim/poyetes.ts'; import { fachadas } from '../sim/puertas.ts';
import type { P2 } from '../sim/mapa.ts';
const J = <X>(f: string): X => JSON.parse(readFileSync(new URL(`../datos/${f}.json`, import.meta.url), 'utf8')) as X, SUB = J<{ bodegas: { id: string; puerta: P2 }[] }>('subsuelo');
test('ninguna casa enseña ladrillo, y la plaza es de piedra', () => {
  const m = nuevoMapa(), n = new Map<Fabrica, number>(); let plaza = 0;
  for (const c of m.villa.casas) { const w = muroDe(m, c); n.set(w.fabrica, (n.get(w.fabrica) ?? 0) + 1); if (w.plaza) { plaza++; assert.ok(['silleria', 'mamposteria'].includes(w.fabrica)); } if (w.bajo) assert.ok(['adobe', 'mamposteria'].includes(w.bajo)); }
  console.log(Object.fromEntries(n), 'en la plaza', plaza); assert.ok(plaza >= 12); assert.ok((n.get('adobe') ?? 0) + (n.get('barro') ?? 0) > 200);
  for (const f of ['villa', 'interiores', 'barrios']) assert.ok(!/CAPA\.ladrillo(?!,| \?)/.test(readFileSync(new URL(`../mundo/${f}.ts`, import.meta.url), 'utf8')), f);
});
test('los poyetes no tapan puertas, bodegas ni carros, y hay gente sentada', () => {
  const mo = '1808-mayo', m = nuevoMapa(), c0 = campo(mo), r = new Reloj(J('ritmo'), mo, true), vida = new Vida(m, c0, J<{ hitos: never[] }>('vida').hitos), T = J<{ rutas: Record<string, unknown> }>('trafico'), IN = J<{ interiores: { id: string; puerta: P2 }[] }>('interiores').interiores;
  const aj = Object.values(J<{ lugares: Record<string, { puerta?: P2 }> }>('vecinos').lugares).flatMap((l) => l.puerta ? [l.puerta] : []), mu = new Multitud(m, c0, J('censo'), J<{ corrales: never[] }>('corrales').corrales, r, vida, aj, IN.filter((i) => /^(meson|posada)/.test(i.id)).map((i) => ({ id: i.id, puerta: i.puerta })), [], Object.values(T.rutas).map((q) => hacerVia(m, q as never).p), SUB.bodegas.map((b) => b.puerta));
  const N = mu.poyetes.length, casas = new Set(mu.gente.map((p) => p.hogar.id)).size; console.log(N, 'poyetes en', casas, 'casas habitadas'); assert.ok(N > 90 && N < casas * .5);
  const A = new CasasAbiertas(m, IN as never, mu, vida, [], mo), s = new Subsuelo(m, SUB as never, A.fijas, false, (p) => A.vivienda(p)); assert.equal(s.bodegas.length, SUB.bodegas.length);
  for (const q of mu.poyetes) {
    for (const p of fachadas(m).p) assert.ok(Math.hypot(p.x + p.nx * .3 - q.x, p.y + p.ny * .3 - q.y) > p.an / 2 + q.l, `puerta tapada en ${q.x},${q.y}`);
    for (const k of [...s.bocas.filter((b) => b.que === 'portezuela').map((b) => b.m), ...s.cerradas]) assert.ok(Math.hypot(k.x - q.x, k.y - q.y) > q.l + .5, `portezuela tapada en ${q.x},${q.y}`);
    for (const a of q.asientos) assert.ok(!m.contacto(a.x + q.nx * .9, a.y + q.ny * .9, .28), 'no se llega');
  }
  const t = new Trafico(m, vida, T as never, mo, mu.mesas.flatMap((q) => q.asientos)), c = new Carro(m, -900, -1900, 0), a = new Arriero(m); a.x = -900; a.y = -1900; a.enCarro = false; let roza = 0;
  for (let i = 0; i < 12000; i++) { t.paso(.1, c, a, 10); if (i % 5) continue; for (const k of t.carros) if (!k.fuera) for (const [u, w, R] of MEDIDAS[k.tiro].discos) { const [x, y] = k.punto(u, w); if (mu.poyetes.some((q) => { const dx = x - q.x, dy = y - q.y; return Math.hypot(Math.max(0, Math.abs(dx * -q.ny + dy * q.nx) - q.l), Math.max(0, Math.abs(dx * q.nx + dy * q.ny) - POYETE.f / 2)) < R * .8; })) roza++; } }
  assert.equal(roza, 0); r.lento = false; let top = 0; for (const h of [9.5, 11, 16]) { r.t = Math.floor(r.t / 24) * 24 + h; mu.situar(); const n = mu.gente.filter((p) => p.fuera && !p.va && p.poyo && p.x === p.poyo.x && p.y === p.poyo.y).length; console.log(h, n, 'sentados'); top = Math.max(top, n); } assert.ok(top > 40);
});
test('el arriero se sienta y, al andar, se levanta delante', () => {
  const m = nuevoMapa(), a = new Arriero(m), c = new Carro(m, -900, -1900, 0); a.enCarro = false; const p = fachadas(m).p.find((q) => !m.contacto(q.x + q.nx * 1.2, q.y + q.ny * 1.2, .5))!, g = Math.atan2(p.ny, p.nx); a.sentado = { x: p.x + p.nx * .25, y: p.y + p.ny * .25, a: g }; a.paso(.016, 0, 0, false, c); assert.equal(a.x, p.x + p.nx * .25); a.a = g; for (let i = 0; i < 30; i++) a.paso(.016, 1, 0, false, c); assert.equal(a.sentado, null); assert.ok((a.x - p.x) * p.nx + (a.y - p.y) * p.ny > .8);
});

test('tampoco hay ladrillo en las obras sueltas: ermitas, convento y casetas', async () => {
  const { readFileSync } = await import('node:fs'); const t = readFileSync('mundo/barrios.ts', 'utf8');
  assert.ok(!/bajo: ?2\b|CAPA\.ladrillo/.test(t));
});
