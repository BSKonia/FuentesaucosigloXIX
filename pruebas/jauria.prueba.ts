/** Perros y gatos: que las patas pisen sin resbalar, que nadie atraviese un muro y que haya de todo un poco. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { campo, nuevoMapa } from './comun.ts';
import { Jauria, PORTE, zancada, type Camada, type Casta, type Porte } from '../mundo/jauria.ts';
import { Vida, type Hito } from '../sim/vida.ts';
import { Carro } from '../sim/carro.ts';
import { Arriero } from '../sim/arriero.ts';
const lee = (f: string): Buffer => readFileSync(new URL(`../${f}`, import.meta.url)), b = gunzipSync(lee('publico/jauria/jauria.gzb')), info = JSON.parse(lee('publico/jauria/jauria.json').toString()) as Camada['info'];
const J = new Jauria({ info, b: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, tx: { perro: null, gato: null } as never, n: null }), R = (J as unknown as { r: Record<Casta, { posa(p: Porte, f: number, t: number, n: number): Float32Array[]; J: Record<string, number[]>; H: number }> }).r;
const ap = (m: Float32Array, p: number[]): number[] => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7]], PATAS = [['manoI', 'dedoI', 14], ['manoD', 'dedoD', 18], ['pieI', 'puntaI', 22], ['pieD', 'puntaD', 26]] as const;
test('las patas que apoyan no resbalan ni se hunden', () => {
  for (const [c, vs, e] of [['careo', [.9, 1.2, 2.4, 5.5], .60], ['mastin', [.9, 1.2, 2.6], .86], ['galgo', [1.1, 2.5, 7], .74], ['ratero', [.8, 1.8, 4], .42], ['gato', [.6, .8, 4.5], 1.05]] as [Casta, number[], number][]) for (const v of vs) {
    const p = PORTE(); p.v = v; const r = R[c], S = zancada(c, v) / e, N = 120; let hondo = 0, apoyos = 0; const mal: number[] = []; for (const [, punta, h] of PATAS) { let ant: number[] | null = null; for (let i = 0; i <= N; i++) { const q = ap(r.posa(p, i / N, 1, 1)[h], r.J[punta]); hondo = Math.min(hondo, q[1] / r.H); if (ant && q[1] < .035 * r.H && ant[1] < .035 * r.H && Math.abs(q[1] - ant[1]) < .004 * r.H) { mal.push(Math.abs((q[0] - ant[0]) + S / N) / (S / N)); apoyos++; } ant = q; } }
    mal.sort((x, y) => x - y); const medio = mal[mal.length >> 1], casi = mal[Math.floor(mal.length * .7)]; assert.ok(medio < .12, `${c} a ${v} resbala`); console.log(c, v, 'm/s · resbala', medio.toFixed(2), casi.toFixed(2), '· se hunde', (-hondo * r.H * e * 100).toFixed(1), 'cm · apoyos', apoyos); assert.ok(hondo * r.H * e > -.03, `${c} a ${v} se hunde`); assert.ok(apoyos > 20, `${c} a ${v} no pisa`);
  }
});
test('ninguna postura da números imposibles', () => { for (const c of Object.keys(R) as Casta[]) for (let i = 0; i < 400; i++) { const p = PORTE(); for (const k in p) if (Math.sin(i * 7.1 + k.length * 3 + k.charCodeAt(0)) > .4) p[k as keyof Porte] = Math.abs(Math.sin(i * 3.3 + k.length)); p.v *= 8; for (const m of R[c].posa(p, i / 400, i * .3, i)) for (const x of m) assert.ok(Number.isFinite(x) && Math.abs(x) < 9, `${c} ${x} ${JSON.stringify(p)}`); } });
test('perros y gatos hacen de todo, sin meterse en los muros ni salir de su barrio', () => {
  const m = nuevoMapa(), vida = new Vida(m, campo('1808-mayo'), (JSON.parse(lee('datos/vida.json').toString()) as { hitos: Hito[] }).hitos), d = JSON.parse(lee('datos/animales.json').toString()); vida.perros(d.perros); vida.gatos(d.gatos); const c = new Carro(m, 10, 10, 0), a = new Arriero(m), hace = new Map<string, number>(), l = vida.figuras.filter((f) => (f.t === 'perro' || f.t === 'gato') && f.nombre); a.enCarro = false; assert.ok(l.filter((f) => f.t === 'gato').length >= 20); let malos = 0, n = 0, lejos = 0, vueltas = 0;
  for (const f0 of l.filter((_, i) => i % 3 === 0)) { a.x = f0.x0 + 12; a.y = f0.y0; const cerca = l.filter((f) => Math.hypot(f.x0 - f0.x0, f.y0 - f0.y0) < 60); for (let i = 0; i < 20 * 100; i++) { const antes = cerca.map((f) => f.a); vida.paso(.05, c, a); vida.ruidos.length = 0; cerca.forEach((f, k) => { const g = Math.abs(Math.atan2(Math.sin(f.a - antes[k]), Math.cos(f.a - antes[k]))) / .05; vueltas = Math.max(vueltas, g); }); if (i % 20) continue; for (const f of cerca) { n++; const q = `${f.t} ${f.v > 3 ? 'corre' : f.v > .1 ? 'anda' : f.hace ?? 'de pie'}`; hace.set(q, (hace.get(q) ?? 0) + 1); if (!f.sobre && m.contacto(f.x, f.y, .08)) malos++; if (Math.hypot(f.x - f.x0, f.y - f.y0) > 45) lejos++; } } }
  console.log(n, 'vistos ·', malos, 'en un muro ·', lejos, 'perdidos · giro máximo', vueltas.toFixed(1), 'rad/s ·', [...hace].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', ')); assert.equal(malos, 0); assert.ok(lejos < n * .01); for (const k of ['perro anda', 'perro echa', 'perro sienta', 'perro olfatea', 'perro ovillo', 'gato sienta', 'gato ovillo', 'gato lame', 'gato anda']) assert.ok(hace.get(k), `nadie: ${k}`);
});
