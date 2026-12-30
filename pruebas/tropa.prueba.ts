import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapa, campo, idx, nuevoMapa } from './comun.ts';
import { Vecinos } from '../sim/vecinos.ts';
import { Reloj } from '../sim/reloj.ts';
import { Vida } from '../sim/vida.ts';
import { Carro } from '../sim/carro.ts';
import { Arriero } from '../sim/arriero.ts';
import { Cuadra } from '../sim/cuadra.ts';
import { Manada } from '../sim/manada.ts';
import { Trafico } from '../sim/trafico.ts';
import { Tropa, type DTropa } from '../sim/tropa.ts';
import { Guerra } from '../sim/alto.ts';
import { Trato } from '../sim/trato.ts';
import type { Momento } from '../sim/campo.ts';
const J = (f: string): any => JSON.parse(readFileSync(new URL(`../datos/${f}.json`, import.meta.url), 'utf8')), A = J('animales'), T = J('trafico'), S = J('tropa') as DTropa, G = J('guerra');
function mundo(mo: Momento = '1812-junio'): any {
  const r = new Reloj(J('ritmo'), mo), vida = new Vida(mapa, campo(mo), []), [x, y] = mapa.puntoEn(idx('camino-salamanca'), 1040), [u, v] = mapa.puntoEn(idx('camino-salamanca'), 1041), c = new Carro(mapa, x, y, Math.atan2(v - y, u - x)), ar = new Arriero(mapa), q = new Cuadra(mapa, c, ar), ma = new Manada(mapa, q, A, mo), tp = new Tropa(mapa, vida, r, S, T, mo), tr = new Trato(J('dialogos'), J('trato'), r, mo, q.mula, c), g = new Guerra(G, tr, q, ma, tp, r, c, mo); ar.enCarro = true; r.lento = false; tr.lejos = () => 1e3; return { r, vida, c, ar, q, ma, tp, tr, g };
}
test('animales: coger uno ajeno pide confirmarlo, y con permiso no', () => {
  const { q, ma, ar } = mundo('1808-mayo'), b = q.otras.find((k: any) => k.tipo === 'burro'); ar.enCarro = false; [ar.x, ar.y] = b.punto(0, .9);
  assert.match(q.ronzal(), /no es tuy/); assert.equal(q.lleva, null); q.ronzal(); assert.equal(q.lleva, b); assert.ok(ma.ficha(b).hurto >= 0);
  const o = mundo('1808-mayo'), k = o.q.otras.find((e: any) => e.tipo === 'caballo'); o.ma.presta(k, 99); o.ar.enCarro = false; [o.ar.x, o.ar.y] = k.punto(0, .9); assert.equal(o.q.montar(), ''); assert.equal(o.ar.montado, k);
});
test('animales: otra mula sirve para el carro y un burro no', () => {
  const { q, ma, ar, c } = mundo('1808-mayo'), m = ma.mio('x', 'mula', 2, 'Otra', ...c.punto(3.2, 1.6), 0); q.pierde(q.mula); assert.equal(c.enganchada, false); ar.enCarro = false; [ar.x, ar.y] = c.punto(2.6, 1.2); q.lleva = m; q.enganche(); for (let i = 0; i < 300; i++) q.paso(1 / 60, 0, { giro: 0 }); assert.ok(c.enganchada); assert.equal(q.mula, m);
  c.enganchada = false; const b = ma.mio('y', 'burro', 0, 'B', ...c.punto(2.8, 1), 0); q.lleva = b; assert.match(q.enganche(), /poca bestia/);
});
test('tráfico: los carros andan una hora sin meterse en las paredes ni parar para siempre', () => {
  const { c, ar, vida } = mundo('1808-mayo'), t = new Trafico(mapa, vida, T, '1808-mayo'); c.x = -900; c.y = -1900; let andado = 0, roces = 0; for (let i = 0; i < 60 * 60 * 10; i++) { t.paso(1 / 10, c, ar, 10); for (const k of t.carros) if (!k.fuera) { andado += Math.abs(k.v) / 10; if (i % 10 === 0 && mapa.contacto(k.x, k.y, .7)) roces++; } } assert.ok(t.carros.length >= 4); assert.ok(andado > 4000, `${andado}`); assert.ok(roces < 60, `roces ${roces}`); assert.ok(t.parados.length >= 4);
});
test('tropa: en 1808 no hay; en junio de 1812 llega, acampa y se va el 20', () => {
  assert.equal(mundo('1808-mayo').tp.presente(30), null); const { tp } = mundo(), h = (d: string, k: number): number => tp.t([d, k]);
  assert.equal(tp.campamento(h('1812-06-14', 10)), null); assert.ok(tp.campamento(h('1812-06-16', 12))); assert.equal(tp.campamento(h('1812-06-21', 12)), null); assert.ok(tp.presente(h('1812-06-28', 14.5)));
});
test('tropa: la columna cruza la villa por las calles, sin pisar muros', () => {
  const { tp, r, c, ar } = mundo(); r.t = tp.t(['1812-06-14', 17.6]); tp.situar(); [c.x, c.y] = mapa.puntoEn(idx('derecha-toro'), 60); c.x += 0; ar.x = c.x; ar.y = c.y; let max = 0, muro = 0, n = 0, alarma = 0; for (let i = 0; i < 9000; i++) { r.t += .1 / 60 / 4; tp.paso(.1, c, { ...ar, enCarro: false }, false); if (i % 20) continue; const l = tp.grupos.flatMap((g: any) => g.gente).filter((s: any) => s.f); max = Math.max(max, l.length); if (tp.vida.alarma) alarma++; for (const s of l) { n++; if (mapa.contacto(s.f.x, s.f.y, .05)) muro++; } } assert.ok(max > 60, `a la vista ${max}`); assert.ok(muro / n < .02, `en muros ${muro} de ${n}`); assert.ok(alarma > 5); assert.equal(tp.tension > 0, true);
});
test('alto: el puesto me para, y el papel se resuelve hablando', () => {
  const { tp, r, c, ar, g } = mundo(); r.t = tp.t(['1812-06-13', 7]); tp.situar(); const p = tp.grupos.find((k: any) => k.d.id === 'puesto-entrada-0'); assert.ok(p); c.x = p.cx - 12 * Math.cos(1.1); const i = idx('camino-salamanca'), L = mapa.largos[i]; [c.x, c.y] = mapa.puntoEn(i, L - 6); c.a = Math.atan2(p.cy - c.y, p.cx - c.x); c.asentar(1); ar.x = c.x; ar.y = c.y;
  for (let k = 0; k < 100 && !tp.alto; k++) tp.paso(.05, c, ar, false); assert.ok(tp.alto, 'no me paran'); for (let k = 0; k < 400 && !tp.listo(c, ar); k++) tp.paso(.05, c, ar, false); assert.ok(tp.listo(c, ar), 'nadie llega a hablarme');
  let d = g.abre(tp.alto.g); assert.ok(d.opciones.length >= 3); d = g.elige('papel'); d = g.elige('obedece'); assert.equal(d.efecto, 'sigue', 'la primera vez solo miran'); tp.pasa(10); for (let k = 0; k < 60; k++) tp.paso(.05, c, ar, false); assert.equal(tp.alto, null);
});
test('alto: el resultado cambia con lo que hago', () => {
  const cuenta = (ops: string[], d0: number): Record<string, number> => { const o: Record<string, number> = {}; for (let k = 0; k < 60; k++) { const { tp, r, g, tr, ar, c } = mundo(); r.t = tp.t(['1812-06-15', 8]) + k * 1.7 + (k % 5) * 24 * d0; tp.situar(); ar.x = c.x; ar.y = c.y; g.e.altos = 1 + k; tr.e.bolsa = 60; tr.e.cosas = { vino: 1, pan: 1 }; let q = g.abre(tp.grupos.find((x: any) => x.d.que === 'puesto') ?? { d: S.presencias['1812-junio'][0] }); for (const op of ops) { if (q.efecto) break; if (q.opciones.some((x: any) => x.id === op)) q = g.elige(op); } if (!q.efecto && q.opciones.some((x: any) => x.id === 'recibo')) q = g.elige('recibo'); o[q.efecto] = (o[q.efecto] ?? 0) + 1; } return o; };
  const bien = cuenta(['ofrece-vino', 'papel', 'dinero', 'obedece'], 0), mal = cuenta(['no-entiendo', 'protesta', 'obedece'], 0), corre = cuenta(['huye'], 0); console.log('  ', bien, mal, corre); assert.ok((bien.requisa ?? 0) < (mal.requisa ?? 0)); assert.ok(mal.sigue > 5); assert.ok(corre.preso > 5 && corre.sigue > 5);
});
test('requisa: pierdo la mula, sigo jugando y en unos días aparece otra', () => {
  const { tp, r, g, q, c, tr, ma } = mundo(); r.t = tp.t(['1812-06-16', 9]); tp.situar(); g.e.altos = 2; g.requisa(['mula', 'carro']); assert.ok(q.sin.mula && q.sin.carro); assert.ok(ma.por('tropa-mula')); assert.match(g.falta(), /campamento/); assert.ok(Math.hypot(c.x - 528, c.y - 62) < 2);
  tr.guerra = { raiz: (x: any) => g.raiz(x), vecino: (i: string, x: any) => g.vecino(i, x), paso: () => g.paso(() => [506, 20]), noche: () => '' }; const dicho: string[] = []; for (let k = 0; k < 24 * 12; k++) { r.t += 1; dicho.push(...g.paso(() => [506, 20])); } assert.equal(g.e.carro.sitio, 'roto'); const s = q.otras.find((b: any) => b.id.startsWith('suelta-')); assert.ok(s, dicho.join(' | ')); assert.ok(ma.ficha(s).mio);
  tr.e.bolsa = 100; const h = { id: 'hilario', nombre: 'Hilario', sexo: 'h', nino: false, semilla: 3 }; assert.ok(g.raiz(h).some((o: any) => o.id === 'g:carro')); g.vecino('g:carro', h); assert.equal(q.sin.carro, false);
});
test('requisa: del campamento se puede recuperar, y se guarda con la partida', () => {
  const { tp, r, g, q, ma } = mundo(); r.t = tp.t(['1812-06-16', 9]); tp.situar(); g.requisa(['mula']); const b = ma.por('tropa-mula'); assert.match(g.permiso(b), /centinela/); r.t += 14.5; assert.match(g.permiso(b), /nudo/); assert.equal(g.permiso(b), null);
  const o = mundo(); o.r.t = r.t; o.tp.situar(); o.ma.restaura(JSON.parse(JSON.stringify(ma.guarda()))); o.g.restaura(JSON.parse(JSON.stringify(g.guarda()))); assert.ok(o.ma.por('tropa-mula')); assert.match(g.devuelve(), /mula/); assert.equal(q.sin.mula, false);
});
test('todas las líneas de los soldados existen y son cortas', () => { const { tp, g, tr } = mundo(); for (const n of ['francia', 'aliados', 'portugal'] as const) for (const k of ['papel', 'mira', 'huele', 'vino', 'pan', 'ofendido', 'calla', 'orden', 'pasa', 'requisa-carro', 'requisa-mula', 'requisa-caballo', 'ablanda', 'recibo', 'sin-recibo', 'bagaje']) { g.g = { d: { nacion: n } }; assert.ok(G.lineas[g.nac(k)], `${n} ${k}`); } for (const [k, l] of Object.entries(G.lineas) as any) { assert.ok(l.texto.length <= 90, k); assert.ok('audio' in l); } void tp; void tr; });
test('los carros parados dejan sitio a los que circulan', () => {
  for (const mo of ['1808-mayo', '1812-junio', '1812-julio'] as Momento[]) { const m = nuevoMapa(), t = new Trafico(m, new Vida(m, campo(mo), J('vida').hitos), T, mo), C = [...new Set(Object.values(T.rutas as Record<string, [string, number][]>).flat().map(([k]) => k))].flatMap((k) => { const P = m.villa.calles.find((c) => c.id === k)!.puntos; return P.slice(1).map((p, i) => [P[i], p] as const); });
    for (const k of t.parados) { let d = 99; const { del, tras, medio: w } = k.med; for (let u = tras; u <= (k.enganchada ? del : 1.3); u += .4) for (const s of [-w, w]) { const [x, y] = k.punto(u, s); for (const [a, b] of C) { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(x - a[0] - dx * q, y - a[1] - dy * q)); } } assert.ok(d > 2.6, `${mo}: carro parado en ${k.x.toFixed()},${k.y.toFixed()} a ${d.toFixed(2)} m del paso`); } }
});
test('los carros parados no tapan ninguna puerta ni dejan a un vecino sin camino', () => {
  for (const mo of ['1808-mayo', '1812-junio', '1812-julio'] as Momento[]) { const m = nuevoMapa(), c = campo(mo), r = new Reloj(J('ritmo'), mo), v = new Vida(m, c, J('vida').hitos), V = new Vecinos(m, c, J('vecinos'), r, v), t = new Trafico(m, v, T, mo); assert.equal(t.parados.length, T.parados.filter((p: any) => p.momentos.includes(mo)).length);
    for (const w of V.todos) for (const d of [0, 1, 2]) { const a = [...V.agenda(w.d, d), V.agenda(w.d, d + 1)[0]]; for (let i = 1; i < a.length; i++) V.senda(a[i - 1], a[i]); } }
});
