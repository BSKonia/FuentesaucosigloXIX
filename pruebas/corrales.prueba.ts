import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { nuevoMapa } from './comun.ts'; import { ANCHO_PORTILLO } from '../sim/pastoreo.ts';
const D = JSON.parse(readFileSync(new URL('../datos/corrales.json', import.meta.url), 'utf8')).corrales as { id: string; portillo: [number, number]; fuera: [number, number]; centro: [number, number] }[];
/** ¿Se llega andando de dentro a fuera? Hasta 67 m a la redonda. Casillas de 15 cm y el ancho de una oveja. */
const sale = (m: ReturnType<typeof nuevoMapa>, c: (typeof D)[0], fx: number, fy: number): boolean => {
  const G = .15, N = 900, k = (i: number, j: number): number => i * N + j, v = new Uint8Array(N * N), q = [k(450, 450)], gi = Math.round((fx - c.centro[0]) / G) + 450, gj = Math.round((fy - c.centro[1]) / G) + 450; v[q[0]] = 1;
  while (q.length) { const u = q.pop()!, i = Math.floor(u / N), j = u % N; if (Math.abs(i - gi) + Math.abs(j - gj) < 3) return true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= N || J >= N || v[k(I, J)]) continue; v[k(I, J)] = 1; if (!m.contacto(c.centro[0] + (I - 450) * G, c.centro[1] + (J - 450) * G, .2)) q.push(k(I, J)); } }
  return false;
};
test('los corrales cierran de verdad: con el portillo echado no se sale, y abierto sí', () => {
  const m = nuevoMapa(), P = m.portillos(D, ANCHO_PORTILLO), mal: string[] = [];
  const echa = (g: (typeof P)[0]): number[] => { const h = ANCHO_PORTILLO / 2; return m.cerrar([[g.en[0] - g.ny * h, g.en[1] + g.nx * h], [g.en[0] + g.ny * h, g.en[1] - g.nx * h]]); }, hojas = P.map(echa);
  P.forEach((g, i) => { const fx = g.en[0] + g.nx * .8, fy = g.en[1] + g.ny * .8; if (sale(m, g.c, fx, fy)) mal.push(`${g.c.id} se escapa`); m.abrir(hojas[i]); if (!sale(m, g.c, fx, fy)) mal.push(`${g.c.id} no deja salir abierto`); echa(g); });
  console.log(P.length, 'corrales'); assert.deepEqual(mal, []);
});
