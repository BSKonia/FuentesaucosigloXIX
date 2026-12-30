/** Los sitios del plano: están todos, tienen dónde ponerse y se llega andando desde la plaza. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, nuevoMapa } from './comun.ts';
import { Reloj, type Ritmo } from '../sim/reloj.ts';
import { Vida, type DCorral, type Hito } from '../sim/vida.ts';
import { Multitud } from '../sim/multitud.ts';
import type { DCenso } from '../sim/censo.ts';
import { Interior, type DInterior } from '../sim/interiores.ts';
import { Subsuelo, type DSubsuelo } from '../sim/subsuelo.ts';
import { CLASES, lugares } from '../sim/lugares.ts';
import { CARREVENIALBO } from '../sim/plumillas.ts';
import { rotulo } from '../sim/rotulo.ts';
import type { P2 } from '../sim/mapa.ts';
const lee = <T>(f: string): T => JSON.parse(readFileSync(new URL(`../datos/${f}`, import.meta.url), 'utf8')) as T;
const m = nuevoMapa(), c = campo('1808-mayo'), r = new Reloj(lee<Ritmo>('ritmo.json'), '1808-mayo', true), vida = new Vida(m, c, lee<{ hitos: Hito[] }>('vida.json').hitos); for (const [x, y] of m.villa.pozos ?? []) vida.pozo(x, y);
const LOC = lee<{ interiores: DInterior[] }>('interiores.json').interiores.filter((i) => i.id === 'meson' || i.que === 'posada').map((i) => ({ id: i.id, puerta: i.puerta }));
const V = lee<{ lugares: Record<string, { puerta?: P2 }> }>('vecinos.json').lugares, aj = Object.fromEntries(Object.entries(V).flatMap(([k, l]) => l.puerta ? [[k, l.puerta]] : [])), mu = new Multitud(m, c, lee<DCenso>('censo.json'), lee<{ corrales: DCorral[] }>('corrales.json').corrales, r, vida, Object.values(aj), LOC), I = lee<{ interiores: DInterior[] }>('interiores.json').interiores.map((d, i) => new Interior(m, d, i)), sub = new Subsuelo(m, lee<DSubsuelo>('subsuelo.json'), I, false);
const L = lugares(m, mu, I, sub.bocas, aj, (x, y) => { const k = m.cercaCalle(x, y, 14); return k ? rotulo(m.villa.calles[k.calle].nombre) : ''; });
test('hay de todo, sin repetir identificador, y cada cosa con nombre', () => { assert.equal(new Set(L.map((l) => l.id)).size, L.length); for (const k of Object.keys(CLASES)) assert.ok(L.some((l) => l.que === k), `falta ${k}`); for (const i of I) assert.ok(L.some((l) => l.id === i.d.id), i.d.id); assert.equal(L.filter((l) => l.boca).length, sub.bocas.length); assert.equal(L.filter((l) => l.id.startsWith('pozo')).length, m.villa.pozos!.length); assert.ok(L.every((l) => l.nombre.length > 3)); });
test('en todos se puede estar de pie, y a todos se llega por la calle', () => { const raiz = mu.red.nudo([663, 495]), { D } = mu.red.arbol(raiz); for (const l of L) { if (l.boca?.que === 'trampilla') { assert.ok(L.some((i) => i.id === l.boca!.id)); continue; } assert.equal(m.contacto(l.x, l.y, .28), null, `${l.id}: dentro de un muro`); const k = mu.red.nudo(l.que === 'paraje' ? CARREVENIALBO.acceso[0] : [l.x, l.y], 320); assert.ok(k >= 0 && D[k] < 3000, `${l.id} (${l.x.toFixed()},${l.y.toFixed()}): no se llega`); } });
test('en mayo de 1808 el mercado está puesto al entrar', () => { assert.equal(mu.mercado, true); assert.ok(mu.puestos.length >= 10); });
test('siguiendo la flecha se llega a todos los sitios, sin dar vueltas', () => {
  const S: P2[] = [[653, 510], [535, 165], [640, 508], [732, 672], [565, 130], [618, 527], [767, 440]], mal: string[] = []; let n = 0;
  for (const l of L) { if (l.boca?.que === 'trampilla') continue; let k = mu.red.nudo([l.x, l.y], 320); if (l.que === 'paraje') k = mu.red.nudo(CARREVENIALBO.acceso[0], 320); if (k < 0) { mal.push(`${l.id}: sin nudo`); continue; } const A = mu.red.arbol(k);
    for (const [q, s] of S.entries()) { if (l.que !== 'paraje' && q !== n % S.length && q !== (n + 3) % S.length) continue; let [x, y] = s, R: P2[] = [], i = 0, T: P2 = s; const tope = 1.6 * (A.D[mu.red.entrada(s, A.D)] + 60 + Math.hypot(mu.red.n[k][0] - l.x, mu.red.n[k][1] - l.y));
      for (; i * .3 < tope && Math.hypot(l.x - x, l.y - y) > 3.5; i++) { if (i % 4 === 0) { R = mu.red.camino([x, y], k, A, l.que === 'paraje' ? [...CARREVENIALBO.acceso, [l.x, l.y]] : [[l.x, l.y]]) ?? R; T = Math.hypot(l.x - x, l.y - y) < 30 && mu.red.libre([x, y], [l.x, l.y], .3) || R.length < 3 ? [l.x, l.y] : mu.red.rumbo([x, y], R); }
        const d = Math.hypot(T[0] - x, T[1] - y) || 1, u = (T[0] - x) / d * Math.min(.3, d), v = (T[1] - y) / d * Math.min(.3, d); if (!m.contacto(x + u, y + v, .25)) { x += u; y += v; } else if (!m.contacto(x + u, y, .25)) x += u; else if (!m.contacto(x, y + v, .25)) y += v; }
      if (Math.hypot(l.x - x, l.y - y) > 3.5) mal.push(`${s} a ${l.id}: parado en ${x.toFixed(1)},${y.toFixed(1)}`); } n++; }
  assert.deepEqual(mal, []); });
