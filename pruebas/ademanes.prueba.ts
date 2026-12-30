import test from 'node:test';
import assert from 'node:assert/strict';
import { APOYO, baja, ciclo, Corros, HABLA, HILA, palabra, pie, pierna, PUNTA, secuencia, TALON, TOBILLO, VENDE } from '../sim/ademanes.ts';
import type { Figura } from '../sim/vida.ts';
test('el pie apoyado no patina: talón o punta quedan quietos en el suelo', () => {
  for (const v of [.6, 1, 1.3, 1.8]) { const C = ciclo(v), n = 400; let antes: { t: number; p: number } | null = null, peor = 0;
    for (let i = 0; i < n * APOYO - 1; i++) { const f = i / n, q = pie(f, C), s = Math.sin(q.g), c = Math.cos(q.g), talon = q.x + -TALON * c + TOBILLO * s + C * f, punta = q.x + PUNTA * c + TOBILLO * s + C * f, bajo = Math.min(q.y - TALON * s - TOBILLO * c, q.y + PUNTA * s - TOBILLO * c); assert.ok(bajo > -.002 && bajo < .002, `despegado ${bajo}`); if (antes) peor = Math.max(peor, Math.min(Math.abs(talon - antes.t), Math.abs(punta - antes.p))); antes = { t: talon, p: punta }; }
    assert.ok(peor < .0006, `patina ${peor} a ${v}`); }
});
test('el paso no da saltos y la pierna llega al suelo', () => {
  for (const v of [.6, 1.25, 1.8]) { const C = ciclo(v); let a = pie(-.0025, C); a = { ...a }; let corto = 0; for (let i = 0; i < 400; i++) { const f = i / 400, q = pie(f, C); assert.ok(Math.hypot(q.x - a.x, q.y - a.y) < .02 && Math.abs(q.g - a.g) < .12, `salto en ${f}`); a = { ...q }; const alt = .935 - baja(f, C), [m, r] = pierna(q.x, alt - q.y, .4226, .4409), x = Math.sin(m) * .4226 + Math.sin(m - r) * .4409, y = Math.cos(m) * .4226 + Math.cos(m - r) * .4409; assert.ok(r >= 0 && r < 1.5, `rodilla ${r}`); if (f < APOYO) corto = Math.max(corto, Math.hypot(x - q.x, y - (alt - q.y))); } assert.ok(corto < .02, `no llega por ${corto.toFixed(3)} a ${v}`); }
});
test('los ademanes cambian, no se repiten seguidos y tienen pausas', () => {
  for (const L of [VENDE, HILA, HABLA]) for (let n = 0; n < 30; n++) { let antes = '', quieto = 0; const d: number[] = []; let desde = 0; for (let i = 0; i < 3000; i++) { const q = secuencia(i * .1, n, L); if (q.que !== antes) { if (antes) d.push(i - desde); desde = i; antes = q.que; } if (q.k < .05) quieto++; } assert.ok(quieto > 60, 'sin pausas'); assert.ok(new Set(d).size > 5, 'todos duran lo mismo'); }
});
test('en un corro habla uno y los demás callan', () => {
  const F = [0, 1, 2, 3].map((i) => ({ t: 'mujer', gesto: 'hablar', n: i + 5, x: i * .8, y: 0, a: 0, fuera: false })) as unknown as Figura[], solo = { ...F[0], x: 40 } as Figura, c = new Corros(); c.paso(1, [...F, solo], 0, 0); const q = c.corro(F[0])!; assert.equal(q.quienes.length, 4); assert.ok(F.every((f) => c.corro(f) === q)); const v = new Set<unknown>(); for (let t = 0; t < 300; t++) v.add(palabra(q, t)); assert.ok(v.has(null) && v.size === 5); assert.equal(palabra(c.corro(solo)!, 3), null);
});
