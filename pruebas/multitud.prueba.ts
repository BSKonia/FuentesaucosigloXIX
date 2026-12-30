import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, idx, nuevoMapa } from './comun.ts';
import { MOMENTOS, type Momento } from '../sim/campo.ts';
import { Reloj, type Ritmo } from '../sim/reloj.ts';
import { Arriero } from '../sim/arriero.ts';
import { Carro } from '../sim/carro.ts';
import { Vida, type DCorral, type Hito } from '../sim/vida.ts';
import { Multitud } from '../sim/multitud.ts';
import type { DCenso } from '../sim/censo.ts';
const lee = (f: string): unknown => JSON.parse(readFileSync(new URL(`../datos/${f}`, import.meta.url), 'utf8'));
const R = lee('ritmo.json') as Ritmo, H = (lee('vida.json') as { hitos: Hito[] }).hitos, D = lee('censo.json') as DCenso, K = (lee('corrales.json') as { corrales: DCorral[] }).corrales;
const crea = (mom: Momento, h?: number): { M: Multitud; r: Reloj; m: ReturnType<typeof nuevoMapa>; vida: Vida } => { const m = nuevoMapa(), c = campo(mom), r = new Reloj(R, mom); if (h !== undefined) { r.lento = false; for (let i = 0; i < 100; i++) r.paso(1); r.t = h; } const vida = new Vida(m, c, H); return { M: new Multitud(m, c, D, K, r, vida), r, m, vida }; };

test('el censo: 2.200 personas en familias, siempre las mismas, con oficios y corrales etiquetados', () => {
  const a = crea('1808-mayo').M.gente, b = crea('1808-mayo').M.gente; assert.equal(a.length, D.personas); assert.deepEqual(a.map((p) => [p.edad, p.oficio, p.hogar.id]), b.map((p) => [p.edad, p.oficio, p.hogar.id]));
  assert.ok(new Set(a.map((p) => p.hogar.id)).size > 450); const crios = a.filter((p) => p.edad < 14).length / a.length; assert.ok(crios > .25 && crios < .42, `niños ${crios}`);
  for (const [k, o] of Object.entries(D.oficios)) { assert.ok(['DOC', 'VER', 'INV'].includes(o.clase) && o.nota.length > 8, k); assert.equal(a.filter((p) => p.oficio === k).length, o.n, k); } for (const c of K) assert.equal(c.clase, 'INV');
});
for (const mom of MOMENTOS) test(`${mom}: a toda hora hay vida, y nadie está ni anda dentro de un muro`, () => {
  const { M, r, m } = crea(mom, 6); let mal = 0, vistos = 0; const ej: string[] = [];
  for (const h of [6.2, 9, 11, 13, 15.5, 17.5, 19.6, 24 * 5 + 11.8]) { r.t = h; M.situar(); let casco = 0; const sitio = new Map<string, number>();
    for (const p of M.gente) { if (!p.fuera) continue; vistos++; if (p.x > 440 && p.x < 950 && p.y > 200 && p.y < 720) casco++; const L = p.va?.L ?? 0, e = p.va?.en ?? 9; if (!(p.va && (e < 2.6 || e > L - 2.6)) && !(!p.va && p.poyo && p.x === p.poyo.x && p.y === p.poyo.y) && m.contacto(p.x, p.y, .2)) { mal++; if (ej.length < 5) ej.push(`${h} ${p.va ? 'andando' : p.cita.que} ${p.x.toFixed(1)},${p.y.toFixed(1)}`); } if (!p.va) { const k = `${p.x.toFixed(1)},${p.y.toFixed(1)}`; sitio.set(k, (sitio.get(k) ?? 0) + 1); } }
    const rep = [...sitio.values()].reduce((a, b) => a + b - 1, 0); assert.ok(rep < 25, `${h}: ${rep} personas encima de otra`); assert.ok(casco > 60, `${h}: solo ${casco} en las calles`); }
  assert.ok(mal / vistos < .004, `${mal} de ${vistos} en muros: ${ej.join('; ')}`); console.log(`   ${mom}: ${mal} de ${vistos} rozan un muro`);
});
test('los martes hay mercado y se recoge; los domingos, no', () => {
  const { M, r, m } = crea('1808-mayo', 9.8), p = M.puestos[0]; assert.ok(M.mercado && M.puestos.length >= 10); assert.ok(m.contacto(p.x + .4, p.y, .6) || m.contacto(p.x, p.y + .4, .6)); r.t = 15; M.situar(); assert.ok(!M.mercado && !m.contacto(p.x, p.y, .9)); r.t = 24 * 5 + 9.8; M.situar(); assert.ok(!M.mercado);
});
test('entran y salen por el hueco de la puerta, no por la pared', () => {
  const { M, r, m } = crea('1808-mayo', 7); let pasan = 0, mal = 0; for (let i = 0; i < 30 * 100; i++) { r.paso(1 / 30); M.paso(1 / 30, 655, 505); for (const p of M.gente) { if (!p.f || !p.va || p.f.aparte > 0) continue; const e = p.va.en, d = e < 1.2 && p.cita.dentro ? p.cita.en?.puerta ?? (p.cita.en ? undefined : p.hogar.puerta) : e > p.va.L - 1.2 && p.sig.dentro ? p.sig.en?.puerta ?? (p.sig.en ? undefined : p.hogar.puerta) : undefined; if (!d) continue; pasan++; if (Math.abs((p.f.x - d.x) * -d.ny + (p.f.y - d.y) * d.nx) > Math.max(.4, d.an / 2)) mal++; } } void m;
  console.log(`   ${mal} de ${pasan} cuadros fuera del hueco`); assert.ok(pasan > 500 && mal / pasan < .02);
});
test('sin saltos: al pasar las horas cada cual sigue su camino, y el gasto es pequeño', () => {
  const { M, r } = crea('1808-mayo', 7), antes = new Map<number, [number, number]>(); let salto = 0; const t0 = performance.now(); let n = 0;
  for (let i = 0; i < 60 * 30 * 3; i++) { r.paso(1 / 30); M.paso(1 / 30, 655, 505); n++; for (const p of M.gente) if (p.f) { const a = antes.get(p.id); if (a) { const d = Math.hypot(p.f.x - a[0], p.f.y - a[1]); if (d > .5) salto++; } antes.set(p.id, [p.f.x, p.f.y]); } else antes.delete(p.id); }
  assert.ok(salto < 6, `${salto} saltos`); const ms = (performance.now() - t0) / n; console.log(`   ${ms.toFixed(2)} ms por paso, ${salto} saltos`); assert.ok(ms < 4);
});
for (const mom of MOMENTOS) test(`${mom}: la llegada con las calles llenas, a su tiempo y sin nadie bajo las ruedas`, () => {
  const { M, r, m, vida } = crea(mom), n = idx('camino-salamanca'), SALIDA = 1020, [x, y] = m.puntoEn(n, SALIDA), [u, v] = m.puntoEn(n, SALIDA + 3), c = new Carro(m, x, y, Math.atan2(v - y, u - x)), ar = new Arriero(m), meta = m.puntoEn(idx('plaza-mayor'), 5), DT = 1 / 40;
  let t = 0, arre = 0, parado = 0, cerca = 0, max = 0, vacio = 0, peorVacio = 0, enVilla = 0, tv = 0; c.paso(DT, { giro: 0, marcha: 1 });
  for (; t < 700 && Math.hypot(c.x - meta[0], c.y - meta[1]) > 9; t += DT) {
    const o = { giro: 0, animo: false }; if (c.atascado) { parado += DT; if ((arre -= DT) <= 0) { o.animo = true; arre = 3.2; } } r.paso(DT); c.paso(DT, o); c.avisos.length = 0; ar.paso(DT, 0, 0, false, c); vida.paso(DT, c, ar); M.paso(DT, c.x, c.y); vida.ruidos.length = 0; let q = 0;
    for (const f of vida.figuras) { if (f.fuera || !f.vive) continue; const dx = f.x - c.x, dy = f.y - c.y, d = Math.hypot(dx, dy); if (d > 30) continue; if (f.t === 'hombre' || f.t === 'mujer') q++; const a = dx * Math.cos(c.a) + dy * Math.sin(c.a), w = Math.abs(-dx * Math.sin(c.a) + dy * Math.cos(c.a)); if (f.t !== 'fragua' && f.t !== 'aves' && f.t !== 'perro') assert.ok(t < 1.5 || !(a > -1.1 && a < 3.8 && w < .5), `${mom} ${t.toFixed(0)} s: ${f.hito}/${f.t}/${f.gesto} bajo el carro (${a.toFixed(1)}, ${w.toFixed(2)}) en ${f.x.toFixed(0)},${f.y.toFixed(0)}`); }
    cerca += q; if (c.y > 200) { enVilla += q; tv++; } max = Math.max(max, q); vacio = q ? 0 : vacio + DT; if (c.y > 200) peorVacio = Math.max(peorVacio, vacio); }
  console.log(`   ${mom}: ${((t - parado) / 60).toFixed(1)} min; a menos de 30 m, ${(cerca / t * DT).toFixed(1)} personas de media (${(enVilla / tv).toFixed(1)} ya en la villa) y ${max} como mucho; sin nadie, ${peorVacio.toFixed(0)} s seguidos`); assert.ok(t - parado > 300 && t - parado < 372, `${t} s`); assert.ok(peorVacio < 15);
});
for (const mom of ['1808-mayo', '1812-junio'] as Momento[]) test(`${mom}: a los corros se llega andando, y ningún trayecto cruza paredes, mesas ni puestos`, () => {
  const { M, r, m } = crea(mom, 9), raiz = M.red.nudo([663, 495]), D = M.red.arbol(raiz).D, mal: string[] = []; let n = 0; const ya = new Set<string>();
  for (const h of [7.2, 9, 10.5, 12, 16, 19.5, 24 * 5 + 9.5, 24 * 5 + 11.6]) { r.t = h; M.situar();
    for (const p of M.gente) { if (!p.va) { if (p.pl && !p.cita.dentro && !p.pl.mesa && p.pl.nudo !== undefined && !(D[p.pl.nudo] < Infinity && M.red.libre([p.pl.x, p.pl.y], M.red.n[p.pl.nudo], .25))) mal.push(`${h} encerrado ${p.cita.que} ${p.x.toFixed(1)},${p.y.toFixed(1)}`); continue; }
      const P = p.va.p; for (let i = 1; i < P.length; i++) { if (i === 1 || i === P.length - 1) continue; const k = `${P[i - 1]}|${P[i]}`; if (ya.has(k)) continue; ya.add(k); n++; if (m.corta(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1])) mal.push(`${h} ${p.cita.que} > ${p.sig.que}: ${P[i - 1].map((v) => v.toFixed(1))} a ${P[i].map((v) => v.toFixed(1))}`); } } }
  console.log(`   ${mom}: ${mal.length} de ${n} tramos`); assert.deepEqual(mal.slice(0, 12), []); });

test('a misa se entra en fila: a la puerta de las iglesias no se amontona la gente', () => {
  const { M, r } = crea('1808-mayo', 9.4); while (r.fechaDe(Math.floor(r.t / 24)).getUTCDay() !== 0) r.t += 24; const I = (M as unknown as { iglesias: { puerta: { x: number; y: number; nx: number; ny: number } }[] }).iglesias; let entran = 0;
  for (const { puerta: p } of I) for (const h of [9.4, 11]) { r.t = Math.floor(r.t / 24) * 24 + h; M.situar(); let suma = 0, n = 0; for (let i = 0; i < 1500; i++) { r.paso(.2); M.paso(.2, p.x + p.nx * 6, p.y + p.ny * 6); if (i % 15) continue; const l = M.gente.filter((g) => g.f && !g.f.fuera && Math.hypot(g.f.x - p.x, g.f.y - p.y) < 22); let c = 0; for (let a = 0; a < l.length; a++) for (let b = 0; b < a; b++) if (Math.hypot(l[a].f!.x - l[b].f!.x, l[a].f!.y - l[b].f!.y) < .35) c++; suma += c; n++; } entran = Math.max(entran, M.gente.filter((g) => !g.va && g.cita.dentro && g.cita.en?.id === 'iglesia').length); assert.ok(suma / n < 5, `${(suma / n).toFixed(1)} encimados a las ${h}`); }
  assert.ok(entran > 300, `solo entran ${entran}`);
});
