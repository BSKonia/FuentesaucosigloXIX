import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, idx, nuevoMapa } from './comun.ts';
import { Arriero } from '../sim/arriero.ts';
import { Carro } from '../sim/carro.ts';
import { Choques } from '../sim/choques.ts';
import { Cuadra } from '../sim/cuadra.ts';
import { Manada, type DAnimales } from '../sim/manada.ts';
import { Multitud } from '../sim/multitud.ts';
import { ANCHO_PORTILLO, Pastoreo, type DHato } from '../sim/pastoreo.ts';
import { Reloj, type Ritmo } from '../sim/reloj.ts';
import { Trafico, type DTrafico } from '../sim/trafico.ts';
import { Tropa, type DTropa } from '../sim/tropa.ts';
import { Vecinos, type DVecinos } from '../sim/vecinos.ts';
import { Vida, type DCorral, type Figura, type Hito } from '../sim/vida.ts';
import type { Momento } from '../sim/campo.ts';
import type { DCenso } from '../sim/censo.ts';
const lee = <T>(f: string): T => JSON.parse(readFileSync(new URL(`../datos/${f}.json`, import.meta.url), 'utf8')) as T, DT = 1 / 30;
/** La villa entera sin pantalla, con todo lo que se mueve. */
function mundo(momento: Momento, hora: number) {
  const m = nuevoMapa(), ca = campo(momento), r = new Reloj(lee<Ritmo>('ritmo'), momento, true); r.t = hora; const vida = new Vida(m, ca, lee<{ hitos: Hito[] }>('vida').hitos), D = lee<DVecinos>('vecinos'), vec = new Vecinos(m, ca, D, r, vida), cor = lee<{ corrales: DCorral[] }>('corrales').corrales;
  const mul = new Multitud(m, ca, lee<DCenso>('censo'), cor, r, vida, Object.values(D.lugares).flatMap((l) => 'puerta' in l && l.puerta ? [l.puerta as [number, number]] : [])), huecos = m.portillos(cor, ANCHO_PORTILLO), i = idx('camino-salamanca'), [x, y] = m.puntoEn(i, 1020), [u, v] = m.puntoEn(i, 1024), c = new Carro(m, x, y, Math.atan2(v - y, u - x)), a = new Arriero(m), q = new Cuadra(m, c, a), an = lee<DAnimales>('animales'), ma = new Manada(m, q, an, momento), tr = new Trafico(m, vida, lee<DTrafico>('trafico'), momento), tp = new Tropa(m, vida, r, lee<DTropa>('tropa'), lee<DTrafico>('trafico'), momento); ma.libre = true; Object.assign(tp, { libre: true }); vida.perros(an.perros);
  const pa = new Pastoreo(m, vida, a, c, lee<{ rebanos: DHato[] }>('rebanos').rebanos, huecos, momento), ch = new Choques(m, vida, q, tr, c, a); vida.deDia = true; vida.situar(); vec.situar(); mul.situar();
  const paso = (ade = 0, corre = false, mont: { giro: number; marcha?: -1 | 1; so?: boolean } = { giro: 0 }, dt = DT): void => { ch.antes(); const n = 4, h = dt / n; for (let k = 0; k < n; k++) { a.paso(h, a.enCarro || a.montado ? 0 : ade, 0, corre, c); c.paso(h, { giro: 0 }); q.paso(h, 0, k ? { giro: mont.giro } : mont); } const jx = a.enCarro ? c.x : a.x, jy = a.enCarro ? c.y : a.y; tr.paso(dt, c, a, r.hora); tp.paso(dt, c, a, false); vida.paso(dt, c, a); vec.paso(dt, jx, jy); mul.paso(dt, jx, jy); pa.paso(dt); ch.paso(dt); vida.ruidos.length = 0; };
  const planta = (X: number, Y: number): void => { a.enCarro = false; a.montado = null; a.x = X; a.y = Y; a.vx = a.vy = 0; };
  const uno = (X: number, Y: number): Figura => { const f = vida.vecino('hombre', 'prueba'); f.x = f.x0 = X; f.y = f.y0 = Y; f.guiado = true; return f; };
  return { m, vida, c, a, q, ma, tr, pa, ch, paso, planta, uno, r };
}
test('nadie se queda metido en nadie, con mercado y todo', () => {
  for (const mo of ['1808-mayo', '1812-junio'] as const) { const w = mundo(mo, mo === '1808-mayo' ? 9.8 : 10), i = idx('plaza-mayor'), [x, y] = w.m.puntoEn(i, 20); w.planta(x, y); let malos = 0, n = 0, peor = 0, quien = ''; const dura = new Map<string, number>(); let larga = 0;
    for (let t = 0, k = 0; t < 240; t += DT, k++) { w.paso(); if (k % 30) continue; const l = w.ch.solapes(); n++; malos += l.length; const ya = new Set(l.map((s) => s.a + '|' + s.b)); for (const q of dura.keys()) if (!ya.has(q)) dura.delete(q); for (const s of l) { const q = s.a + '|' + s.b, d = (dura.get(q) ?? 0) + 1; dura.set(q, d); if (d > larga) { larga = d; quien = `${q} ${s.h.toFixed(2)}`; } peor = Math.max(peor, s.h); } }
    console.log(mo, 'de media', (malos / n).toFixed(2), 'peor', peor.toFixed(2), 'más larga', larga, 's', quien); assert.ok(malos / n < 1.2 && larga < 25, `${malos / n} de media, ${larga} s`); }
});
test('a pie, corriendo, a caballo o en el carro no se atraviesa a nadie', () => {
  const w = mundo('1808-mayo', 14), i = w.pa.hatos.find((h) => h.id === 'hato-camino')!; void i; const X = 800, Y = 30; for (const corre of [false, true]) { w.planta(X, Y); w.a.a = 0; const f = w.uno(X + 6, Y); let h = 0, dx = 0; for (let t = 0; t < 5; t += DT) { w.paso(1, corre); h = Math.max(h, w.ch.dentro()); dx = w.a.x - X; } assert.ok(h < .08, `se mete ${h} (${corre ? 'corriendo' : 'andando'})`); assert.ok(dx > 5.5, `se queda atascado: ${dx}`); f.vive = false; }
  for (const [marchas, nombre] of [[1, 'paso'], [2, 'trote'], [3, 'galope']] as const) { const h = w.q.caballo; w.q.atado = false; w.planta(X - 40, Y); h.poner(X - 40, Y, 0); w.a.montado = h; for (let k = 0; k < marchas; k++) { w.paso(0, false, { giro: 0, marcha: 1 }); for (let t = 0; t < .5; t += DT) w.paso(); } const f = [0, .5, -.4].map((d, k) => w.uno(h.x + 28 + k * .8, h.y + d)); let peor = 0; for (let t = 0; t < 8 + 34 / Math.max(1.6, h.v); t += DT) { w.paso(); peor = Math.max(peor, w.ch.dentro()); } assert.ok(h.x > f[0].x0 + 3, `al ${nombre} no pasa: ${h.x - f[0].x0}`); assert.ok(peor < .12, `al ${nombre} se mete ${peor}`); for (const q of f) q.vive = false; w.a.montado = null; }
  // De sopetón y sin tiempo: hay empellón, el caballo frena y nadie queda debajo
  const h = w.q.caballo; h.poner(X - 40, Y, 0); w.a.montado = h; for (let k = 0; k < 3; k++) { w.paso(0, false, { giro: 0, marcha: 1 }); for (let t = 0; t < .4; t += DT) w.paso(); } for (let t = 0; t < 3; t += DT) w.paso(); const antes = w.ch.empujones, v = h.v, f = w.uno(h.x + 2, h.y); let peor = 0; for (let t = 0; t < 1.5; t += DT) { w.paso(); peor = Math.max(peor, w.ch.dentro()); } assert.ok(v > 6 && w.ch.empujones > antes, `v ${v}, empellones ${w.ch.empujones - antes}`); assert.ok(w.ch.quejas.some((q) => q.f === f)); assert.ok(peor < .3, `${peor}`);
});
test('mi carro se para ante otro carro y no lo atraviesa', () => {
  const w = mundo('1808-mayo', 10), i = idx('camino-salamanca'), o = w.tr.carros[0]; for (const c of w.tr.carros) c.fuera = true; const [x, y] = w.m.puntoEn(i, 1060), [u, v] = w.m.puntoEn(i, 1062); w.tr.paso = () => undefined; o.fuera = false; o.x = x; o.y = y; o.a = Math.atan2(v - y, u - x); o.v = 0; o.hombre!.fuera = true; w.c.paso(DT, { giro: 0, marcha: 1 }); for (let t = 0; t < 40; t += DT) { w.paso(); if (Math.hypot(w.c.x - x, w.c.y - y) < 8) break; } const d0 = Math.hypot(w.c.x - x, w.c.y - y); let min = 1e9; for (let t = 0; t < 5; t += DT) { w.paso(); min = Math.min(min, Math.hypot(w.c.x - x, w.c.y - y)); } assert.ok(d0 < 8.2, `no llegó: ${d0}`); assert.ok(min > 4.4, `se acerca a ${min}`);
});
test('un rebaño va del campo a un corral y se queda encerrado', () => {
  const w = mundo('1808-mayo', 10), g = w.pa.portillos.find((p) => p.c.id === 'corral-15')!, h = w.pa.hatos.find((q) => q.id === 'hato-camino')!; for (const f of w.vida.figuras) if (f.hito === 'corral-15') f.fuera = true;
  const [gx, gy] = g.en; h.l = h.l.slice(0, 12); h.l.forEach((f, k) => { f.x = gx + g.nx * (16 + k % 4) + g.ny * (k / 3 - 2); f.y = gy + g.ny * (16 + k % 4) - g.nx * (k / 3 - 2); }); console.log('libres', h.l.filter((f) => !w.m.contacto(f.x, f.y, .3)).length); h.x = gx + g.nx * 16; h.y = gy + g.ny * 16; w.planta(gx, gy + 1); w.a.x = gx + g.nx * 1.2; w.a.y = gy + g.ny * 1.2; assert.equal(w.pa.aMano(), g); assert.match(w.pa.portillo(g), /abierto/);
  const dentro = (): number => h.l.filter((f) => (f.x - gx) * g.nx + (f.y - gy) * g.ny < -.6).length; let t = 0; for (; t < 120 && dentro() < 12; t += DT) { let cx = 0, cy = 0, n = 0; for (const f of h.l) if ((f.x - gx) * g.nx + (f.y - gy) * g.ny > -.6) { cx += f.x; cy += f.y; n++; } cx /= n || 1; cy /= n || 1; const a = Math.atan2(gy - cy, gx - cx), X = cx - Math.cos(a) * 4.5, Y = cy - Math.sin(a) * 4.5; const d = Math.hypot(X - w.a.x, Y - w.a.y); w.a.a = d > .6 ? Math.atan2(Y - w.a.y, X - w.a.x) : a; w.paso(d > .6 ? 1 : 0); if (Math.floor(t / 5) !== Math.floor((t - DT) / 5)) { w.a.a = a; w.pa.arrea(); } }
  console.log('encerradas', dentro(), 'en', t.toFixed(0), 's'); assert.ok(dentro() >= 11, `solo ${dentro()}`);
});
test('una vaca va del ronzal y todos los caballos sin jinete se pueden coger', () => {
  const w = mundo('1808-mayo', 10), f = w.pa.hatos.find((h) => h.id === 'vacas-prado')!.l[0]; w.planta(f.x + Math.cos(f.a) * 1.3, f.y + Math.sin(f.a) * 1.3); assert.match(w.pa.ronzal()!, /Vamos/); w.a.a = f.a; const x0 = f.x, y0 = f.y; for (let t = 0; t < 12; t += DT) w.paso(1); assert.equal(w.pa.lleva, f); assert.ok(Math.hypot(f.x - x0, f.y - y0) > 6, `anduvo ${Math.hypot(f.x - x0, f.y - y0)}`); w.pa.ronzal(); assert.equal(w.pa.lleva, null);
  for (const mo of ['1808-mayo', '1812-junio'] as const) { const q = mundo(mo, 10); for (const b of [...q.q.otras]) { let ok = false; for (const [u, l] of [[.4, .85], [.4, -.85], [1.7, 0], [-1.3, 0], [.9, .8], [.9, -.8]] as const) { const [x, y] = b.punto(u, l); if (q.m.contacto(x, y, .2)) continue; q.planta(x, y); q.q.lleva = null; if (q.q.aMano() !== b) continue; q.q.ronzal(); ok = (q.q.lleva as unknown) === b; if (ok) break; } assert.ok(ok, `${mo}: ${b.id} no se puede coger`); } }
});
test('velocidades en llano, en km/h', () => {
  const R = lee<{ velocidades: Record<string, number | number[]> }>('ritmo').velocidades, w = mundo('1808-mayo', 14), X = 760, Y = 30; w.planta(X, Y); w.a.a = 0; for (let t = 0; t < 3; t += DT) w.paso(1); assert.ok(Math.abs(w.a.v * 3.6 - (R.andar as number) * .88) < 1, `${w.a.v * 3.6}`); const v = (R.caballo as number[]); assert.ok(v[0] < v[1] && v[1] < v[2] && v[2] >= 38);
});
test('al bajar junto a una pared nadie vuelve adonde montó', () => {
  const w = mundo('1808-mayo', 14); w.planta(800, 30); w.paso(); let n = 0;
  for (const b of w.q.presentes()) for (const [e, l] of [[1.2, .5], [1.2, -.5], [0, .5], [0, -.5], [-1, .5], [-1, -.5]]) { const [x, y] = b.punto(e, l); if (w.m.contacto(x, y, .28)) continue; w.planta(x, y); w.paso(); w.paso(); assert.ok(Math.hypot(w.a.x - x, w.a.y - y) < 2, `sale despedido ${Math.hypot(w.a.x - x, w.a.y - y).toFixed(0)} m`); n++; w.planta(800, 30); w.paso(); }
  assert.ok(n > 60, `solo ${n} sitios`);
});
