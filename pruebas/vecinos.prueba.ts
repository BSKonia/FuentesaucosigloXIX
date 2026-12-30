import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, nuevoMapa } from './comun.ts';
import { MOMENTOS, type Momento } from '../sim/campo.ts';
import { Reloj, type Ritmo } from '../sim/reloj.ts';
import { Arriero } from '../sim/arriero.ts';
import { Carro } from '../sim/carro.ts';
import { Vida, type Hito } from '../sim/vida.ts';
import { Vecinos, type DVecinos } from '../sim/vecinos.ts';
const lee = (f: string): unknown => JSON.parse(readFileSync(new URL(`../datos/${f}`, import.meta.url), 'utf8'));
const D = lee('vecinos.json') as DVecinos, R = lee('ritmo.json') as Ritmo, H = (lee('vida.json') as { hitos: Hito[] }).hitos;
const crea = (mom: Momento, r = R, t?: number): { V: Vecinos; reloj: Reloj; vida: Vida; m: ReturnType<typeof nuevoMapa> } => { const m = nuevoMapa(), c = campo(mom), reloj = new Reloj(r, mom); if (t !== undefined) reloj.t = t; const vida = new Vida(m, c, H); return { V: new Vecinos(m, c, D, reloj, vida), reloj, vida, m }; };

test('diez vecinos, todos inventados, con etiqueta, saludo identificado y lugares conocidos', () => {
  assert.equal(D.vecinos.length, 10); const ids = new Set(D.vecinos.map((v) => v.saludo.id)); assert.equal(ids.size, 10);
  for (const [k, l] of Object.entries(D.lugares)) { assert.ok(['DOC', 'VER', 'INV'].includes(l.clase) && l.nota.length > 10, k); if (l.clase === 'DOC') assert.match(l.nota, /[A-Z]-\d\d/); }
  for (const v of D.vecinos) { assert.equal(v.clase, 'INV', v.id); assert.ok(v.paso >= .7 && v.paso <= 1.4, v.id); for (const ts of Object.values(v.dias)) { ts!.forEach((t, i) => { assert.ok(D.lugares[t.en], `${v.id}: ${t.en}`); if (i) assert.ok(t.h > ts![i - 1].h, `${v.id} ${t.h}`); }); assert.equal(ts![0].en, ts![ts!.length - 1].en, `${v.id} duerme donde despierta`); } }
});
for (const mom of MOMENTOS) test(`${mom}: caben todas las tareas, los sitios están libres y nadie atraviesa muros`, () => {
  const { V, m } = crea(mom), usadas = new Set<string>(); let mayor = 0;
  for (const v of V.todos) for (let dia = 0; dia < 7; dia++) {
    const a = [...V.agenda(v.d, dia), V.agenda(v.d, dia + 1)[0]], pide = v.d.dias[V.claseDia(dia)] ?? v.d.dias.diario; assert.equal(a.length - 1, pide.length, `${v.d.id} ${V.claseDia(dia)}: no cabe ${pide.filter((p) => !a.some((q) => q.h === p.h)).map((p) => `${p.h} ${p.que}`)}`);
    for (let i = 1; i < a.length; i++) { const q = V.senda(a[i - 1], a[i]), k = `${a[i - 1].en}>${a[i].en}`; mayor = Math.max(mayor, q.largo); if (usadas.has(k)) continue; usadas.add(k); const d0 = a[i - 1].gesto ? 0 : 2.2, d1 = a[i].gesto ? 0 : 2.2;
      for (let j = 1; j < q.p.length; j++) { const [x, y] = q.p[j - 1], [u, w] = q.p[j], L = q.s[j] - q.s[j - 1]; for (let s = 0; s <= L; s += .3) { const S = q.s[j - 1] + s; if (S < d0 || S > q.largo - d1) continue; const X = x + (u - x) * s / (L || 1), Y = y + (w - y) * s / (L || 1); assert.ok(!m.contacto(X, Y, .24), `${v.d.id} ${k} toca muro en ${X.toFixed(1)},${Y.toFixed(1)}`); } } } }
  for (const [k] of Object.entries(D.lugares)) { const l = V.lugar(k); assert.ok(!m.contacto(l.x, l.y, .28), `${k} ocupado en ${l.x.toFixed(1)},${l.y.toFixed(1)}`); }
  console.log(`   ${mom}: ${usadas.size} trayectos, el mayor de ${mayor.toFixed(0)} m`);
});
for (const normal of [4, 8]) test(`a ${normal} minutos por hora llegan a su hora, sin correr ni saltar`, () => {
  const { V, reloj, vida, m } = crea('1808-mayo', { ...R, normal }, 3), c = new Carro(m, 430, -950, 0), ar = new Arriero(m); reloj.lento = false; for (let i = 0; i < 100; i++) reloj.paso(1); reloj.t = 3; V.situar();
  const DT = .1, antes = V.todos.map((v) => [v.f.x, v.f.y]), cita = V.todos.map((v) => v.cita); let peor = 0, hechas = 0;
  for (let t = 0; t < normal * 60 * 18.5; t += DT) { reloj.paso(DT); vida.paso(DT, c, ar); vida.ruidos.length = 0; V.paso(DT, 430, -950);
    V.todos.forEach((v, i) => { const d = Math.hypot(v.f.x - antes[i][0], v.f.y - antes[i][1]); assert.ok(d <= v.d.paso * DT + .02, `${v.d.id} salta ${d.toFixed(2)} m a las ${reloj.hora.toFixed(2)}`); antes[i] = [v.f.x, v.f.y]; if (v.cita !== cita[i]) { cita[i] = v.cita; hechas++; peor = Math.max(peor, Math.abs(reloj.t - v.cita.t) * 60); } }); }
  console.log(`   ${hechas} tareas; la que más se desvía, ${peor.toFixed(1)} min del juego`); assert.ok(hechas > 50 && peor < 2, `${hechas} ${peor}`);
});
test('saltar el tiempo deja a cada uno donde habría llegado andando', () => {
  const a = crea('1808-mayo', R, 6), b = crea('1808-mayo', R, 6), c = new Carro(a.m, 430, -950, 0), ar = new Arriero(a.m); for (const q of [a, b]) { q.reloj.lento = false; for (let i = 0; i < 100; i++) q.reloj.paso(1); q.reloj.t = 6; q.V.situar(); }
  for (let t = 0; t < 4 * 60 * 5.13; t += .1) { a.reloj.paso(.1); a.vida.paso(.1, c, ar); a.V.paso(.1, 430, -950); } b.reloj.t = a.reloj.t; b.V.situar();
  a.V.todos.forEach((v, i) => { const w = b.V.todos[i]; assert.ok(Math.hypot(v.f.x - w.f.x, v.f.y - w.f.y) < 1 && v.f.gesto === w.f.gesto, `${v.d.id}: ${a.V.ahora(v)} / ${b.V.ahora(w)}`); });
  b.reloj.t += 24 * 12 + 3; b.V.situar(); for (const v of b.V.todos) assert.ok(Number.isFinite(v.f.x));
});
test('si el día no da para tanto paseo, se quitan tareas y vuelven a casa', () => {
  const { V } = crea('1808-mayo', { ...R, normal: 1 }); let quitadas = 0; for (const v of V.todos) { const a = V.agenda(v.d, 1), p = v.d.dias.diario; quitadas += p.length - a.length; assert.equal(a[a.length - 1].en, p[p.length - 1].en); } assert.ok(quitadas > 0);
});
