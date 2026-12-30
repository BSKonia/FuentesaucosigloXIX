/** Mesas en la calle, quién se sienta, y las idas y venidas del matadero y las posadas. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, nuevoMapa } from './comun.ts';
import { Ambiente, MATADERO } from '../sim/ambiente.ts';
import { Reloj, type Ritmo } from '../sim/reloj.ts';
import { Vida, type DCorral, type Hito } from '../sim/vida.ts';
import { Multitud } from '../sim/multitud.ts';
import { fachadas } from '../sim/puertas.ts';
import { Vecinos, type DVecinos } from '../sim/vecinos.ts';
import type { DCenso } from '../sim/censo.ts';
import type { DInterior } from '../sim/interiores.ts';
import type { P2 } from '../sim/mapa.ts';
type Mo = '1808-mayo' | '1812-junio';
const lee = <T>(f: string): T => JSON.parse(readFileSync(new URL(`../datos/${f}`, import.meta.url), 'utf8')) as T, LOC = lee<{ interiores: DInterior[] }>('interiores.json').interiores.filter((i) => i.id === 'meson' || i.que === 'posada').map((i) => ({ id: i.id, puerta: i.puerta })), aj = Object.values(lee<{ lugares: Record<string, { puerta?: P2 }> }>('vecinos.json').lugares).flatMap((l) => l.puerta ? [l.puerta] : []);
const crea = (mo: Mo): { m: ReturnType<typeof nuevoMapa>; r: Reloj; vida: Vida; V: Vecinos; mu: Multitud } => { const m = nuevoMapa(), c = campo(mo), r = new Reloj(lee<Ritmo>('ritmo.json'), mo, true), vida = new Vida(m, c, lee<{ hitos: Hito[] }>('vida.json').hitos); for (const [x, y] of m.villa.pozos ?? []) vida.pozo(x, y); const V = new Vecinos(m, c, lee<DVecinos>('vecinos.json'), r, vida); return { m, r, vida, V, mu: new Multitud(m, c, lee<DCenso>('censo.json'), lee<{ corrales: DCorral[] }>('corrales.json').corrales, r, vida, aj, LOC, V.ocupados()) }; };
const M = crea('1808-mayo'), G = crea('1812-junio');
test('en 1808 hay muchas mesas y en 1812 pocas, y ninguna tapa una puerta ni el paso', () => {
  console.log(M.mu.mesas.length, 'mesas en 1808:', M.mu.mesas.map((q) => `${q.de}${q.doble ? '' : '*'}`).join(' '), '|', G.mu.mesas.length, 'en 1812:', G.mu.mesas.map((q) => q.de).join(' ')); assert.ok(M.mu.mesas.length >= 12 && M.mu.mesas.length <= 17); assert.ok(G.mu.mesas.length >= 3 && G.mu.mesas.length <= 8);
  for (const { m, mu } of [M, G]) { const raiz = mu.red.nudo([663, 495]), { D } = mu.red.arbol(raiz); for (const p of fachadas(m).p) for (const q of mu.mesas) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 1.35, `${q.de} ante una puerta`); for (const q of mu.mesas) { assert.ok(q.sirve, `${q.de}: no se puede servir`); const k = mu.red.nudo(q.sirve!, 90); assert.ok(k >= 0 && Number.isFinite(D[k]), q.de); for (const n of mu.red.n) assert.ok(Math.hypot(n[0] - q.x, n[1] - q.y) > .8, `${q.de} en medio de la calle`); } }
});
test('a cualquier hora del día se sientan entre 45 y 95 en 1808, y muy pocos en 1812', () => { const n = ({ r, mu }: typeof M, h: number): number => { r.t = Math.floor(r.t / 24) * 24 + h; mu.situar(); return mu.gente.filter((p) => !p.va && p.pl?.mesa).length; }, a = [9.3, 11, 13.5, 16.5, 18.5].map((h) => n(M, h)), b = [11, 16.5].map((h) => n(G, h)); console.log('sentados', a, 'en 1812', b); for (const k of a) assert.ok(k >= 40 && k <= 100, String(k)); for (const k of b) assert.ok(k < 20); });
test('reses, carne, mozas y viajeros van y vienen sin meterse en los muros', () => {
  const { m, vida, mu } = M, A = new Ambiente(m, vida, mu, LOC, false), sitios: P2[] = [[MATADERO.corral[0] + 30, MATADERO.corral[1] + 22], ...LOC.map((l): P2 => [l.puerta[0] + 45, l.puerta[1]])]; let mal = 0, n = 0; const casos = new Map<string, number>();
  for (const [x, y] of sitios) for (let k = 0; k < 20 * 420; k++) { A.paso(.05, 11, x, y); vida.ruidos.length = 0; if (k % 10) continue; for (const f of vida.figuras) if (f.hito === 'gente' && !f.fuera && f.v > 0 && f.t !== 'oveja') { n++; if (m.contacto(f.x, f.y, .1) && !fachadas(m).p.some((p) => Math.hypot(p.x - f.x, p.y - f.y) < 1.9)) { mal++; const q = `${f.t} ${f.x.toFixed()},${f.y.toFixed()}`; casos.set(q, (casos.get(q) ?? 0) + 1); } } }
  console.log(A.hechos, `${mal} de ${n} pasos contra un muro`, [...casos].slice(0, 6)); for (const k of ['res', 'tirón', 'carne', 'moza', 'viajero']) assert.ok(A.hechos[k] >= 1, `falta ${k}`); assert.ok(mal < n * .01);
});
test('las mesas no dejan sin camino a los vecinos con nombre', () => { for (const { V, mu } of [M, G]) { for (const w of V.todos) for (const d of [0, 1, 2, 5]) { const a = [...V.agenda(w.d, d), V.agenda(w.d, d + 1)[0]]; for (let i = 1; i < a.length; i++) V.senda(a[i - 1], a[i]); } for (const [x, y] of V.ocupados()) for (const q of mu.mesas) assert.ok(Math.hypot(q.x - x, q.y - y) > 1.5, q.de); } });
