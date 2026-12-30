import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, nuevoMapa } from './comun.ts';
import { CasasAbiertas, type DInterior } from '../sim/interiores.ts';
import { Multitud } from '../sim/multitud.ts';
import { Reloj } from '../sim/reloj.ts';
import { Vida, type Figura } from '../sim/vida.ts';
import { escaparates } from '../sim/escaparate.ts';
import { Servicio } from '../sim/servicio.ts';
import { Zurron, type DTiendas } from '../sim/zurron.ts';
import type { DDialogos, Quien } from '../sim/trato.ts';
const lee = <T>(f: string): T => JSON.parse(readFileSync(new URL(`../datos/${f}.json`, import.meta.url)).toString()) as T, D = lee<DDialogos>('dialogos'), T = lee<DTiendas>('trato');
const crea = (mom: '1808-mayo' | '1812-junio') => { const m = nuevoMapa(), ca = campo(mom), r = new Reloj(lee('ritmo'), mom, true), v = new Vida(m, ca, lee<{ hitos: never[] }>('vida').hitos), I = lee<{ interiores: DInterior[] }>('interiores').interiores, L = I.filter((i) => i.id === 'meson' || i.que === 'posada').map((i) => ({ id: i.id, puerta: i.puerta })), mu = new Multitud(m, ca, lee('censo'), lee<{ corrales: never[] }>('corrales').corrales, r, v, [], L), A = new CasasAbiertas(m, I, mu, v, [120, 9, 151], mom), E = escaparates(m, mu, L); return { m, r, v, mu, A, E, L }; };
const g = crea('1808-mayo'), q = (sirve: string): Quien => ({ id: '', nombre: 'La tendera', sexo: 'm', nino: false, semilla: 3, sirve });
test('las tres abacerías se abren, tienen tabla y despachan', () => {
  const ab = g.mu.gente.filter((p) => p.oficio === 'abacera'); assert.equal(ab.length, 3); for (const p of ab) { const i = g.A.de(p.hogar); assert.ok(i, `no se abre ${p.hogar.puerta.x}`); assert.ok(i.d.muebles.some((x) => x.que === 'mostrador')); assert.ok(i.d.muebles.some((x) => x.que === 'estante')); assert.ok(g.E.some((e) => e.puerta === p.hogar.puerta && e.rotulo === 'ABACERÍA')); }
  console.log(g.E.map((e) => `${e.rotulo} ${e.genero !== null ? 'con género' : 'solo tabla'}`).join(', ')); assert.ok(g.E.filter((e) => e.que === 'abacera' && e.genero !== null).length >= 2);
});
test('lo que sacan las tiendas no tapa puertas ni corta el paso', () => {
  for (const e of g.E) { const p = e.puerta; assert.ok(!g.m.contacto(p.x + p.nx * .9, p.y + p.ny * .9, .33), e.rotulo); assert.ok(g.mu.red.nudo([p.x + p.nx * 1.4, p.y + p.ny * 1.4], 45) >= 0, `${e.rotulo} sin salida`); }
  const c = g.mu.red.nudo([663, 498], 45), t = g.mu.red.arbol(c); for (const e of g.E) assert.ok(t.D[g.mu.red.nudo([e.puerta.x + e.puerta.nx * 1.4, e.puerta.y + e.puerta.ny * 1.4], 45)] < 1e4, e.rotulo);
});
test('se compra, se come a bocados y se gasta; en 1812 falta género; nunca se cobra', () => {
  for (const guerra of [false, true]) { const z = new Zurron(T, D, guerra); for (const k of Object.keys(T.tiendas)) { for (const c of z.vende(k)) assert.ok(T.generos[c], c); assert.ok(z.vende(k).length); } const l = z.elige('t:compra', q('abacera')); assert.ok(!l.opciones.some((o) => /real/.test(o.texto))); assert.equal(l.opciones.some((o) => o.id === 't:c:aceite'), !guerra); assert.ok(l.opciones.length <= 10); }
  const z = new Zurron(T, D, false); z.elige('t:c:queso', q('abacera')); z.elige('t:c:queso', q('abacera')); z.elige('t:c:aceite', q('abacera')); assert.deepEqual(z.cosas, { queso: 2, aceite: 1 }); assert.match(z.usa('aceite'), /no/); assert.equal(z.usa('queso'), ''); assert.equal(z.cosas.queso, 1);
  let n = 0, s = '', max = 0; while (z.toma && n++ < 3000) { s = z.paso(1 / 60, false, false); max = Math.max(max, z.alza()); } assert.match(s, /migaja|miga/); assert.ok(max > .99); assert.ok(n > 400 && n < 900, `${n / 60} s`); const d = z.elige('t:d:aceite', q('abacera')); assert.ok(d.dice.length); assert.equal(z.cosas.aceite, undefined);
  for (const k of Object.keys(D.lineas).filter((x) => x.startsWith('tie-'))) assert.equal(D.lineas[k].audio, null);
});
test('en la posada, el plato espera a que uno se siente y se deja si se levanta', () => {
  const z = new Zurron(T, D, false); assert.ok(z.raiz(q('posada')).some((o) => o.id === 't:pide')); z.elige('t:p:cocido', q('posada')); assert.equal(z.toma, null); z.paso(.1, false, false); assert.equal(z.lleva, null); z.paso(.1, true, false); assert.equal(z.lleva, 'cocido'); z.lleva = null; z.empieza('cocido', true); z.paso(2, true, false); assert.equal(z.toma!.quedan, 7); assert.match(z.paso(.1, false, false), /medias/); assert.equal(z.toma, null); z.elige('t:p:vino', q('posada')); assert.equal(z.toma!.que, 'vino');
});
test('quien sirve llega a la mesa sin atravesar nada y vuelve a su sitio', () => {
  for (const mom of ['1808-mayo', '1812-junio'] as const) { const w = mom === '1808-mayo' ? g : crea(mom); for (const i of w.A.fijas.filter((k) => k.d.id === 'meson' || k.d.que === 'posada')) {
    const [x, y] = i.xy(0, 2); for (let k = 0; k < 4; k++) w.A.paso(.5, x, y, 16.5); assert.equal(w.A.activa, i); const f = (i.gente.find((k) => !k.f.fuera && k.f.gesto === 'servir') ?? i.gente.find((k) => !k.f.fuera && k.f.dice === 'posada') ?? i.gente.find((k) => !k.f.fuera && k.f.gesto === 'guisar'))?.f as Figura; assert.ok(f, `nadie sirve en ${i.d.id}`); const S = new Servicio(w.m, w.v, w.mu.red), x0 = f.x, y0 = f.y;
    for (const t of i.d.muebles.filter((q) => q.que === 'mesa')) { const a = i.xy(t.en[0] + .4, t.en[1] + .1); let ya = false, cerca = 9, T = 0; S.dentro(f, i, a, 'vino', () => { ya = true; cerca = Math.hypot(f.x - a[0], f.y - a[1]); }); while (S.quien && T < 60) { S.paso(1 / 30, true); T += 1 / 30; assert.ok(!w.m.contacto(f.x, f.y, .1), `${i.d.id}: atraviesa en ${i.uv(f.x, f.y)}`); } console.log(mom, i.d.id, `${T.toFixed(1)} s, a ${cerca.toFixed(2)} m`); assert.ok(ya && cerca < 1.9 && T < 40); assert.ok(Math.hypot(f.x - x0, f.y - y0) < .05); assert.equal(f.gesto !== 'andar', true); }
    for (let k = 0; k < 3; k++) w.A.paso(.5, 0, 0, 16.5); } }
});
test('en las mesas de la calle, la moza sale por la puerta y llega', () => {
  const S = new Servicio(g.m, g.v, g.mu.red); let n = 0; for (const q of g.mu.mesas) { const P = [...g.L.map((l) => g.E.find((e) => e.que === 'posada' && Math.hypot(e.puerta.x - l.puerta[0], e.puerta.y - l.puerta[1]) < 3)!.puerta), ...g.mu.ramos].sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0]; let ya = false, T = 0, t1 = 0; if (!S.fuera(P, q, [q.x, q.y], 'vino', () => { ya = true; t1 = T; })) continue; while (S.quien && T < 200) { S.paso(1 / 20, true); T += 1 / 20; } assert.ok(ya); console.log(q.de, `${t1.toFixed(0)} s`); assert.ok(t1 < 60); n++; } assert.ok(n >= g.mu.mesas.length * .8, `${n}`);
});
