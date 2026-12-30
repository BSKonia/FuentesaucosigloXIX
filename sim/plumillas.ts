/** Lo que enseñan los dibujos firmados «Lozano» y el de Carrevenialbo (V-61 a V-65): dónde se pone y qué estorba al andar. Formas, VER; sitio exacto y medidas, INV. */
import type { Mapa, P2 } from './mapa.ts';
/** Recta con marco: s a lo largo, e hacia fuera. */
export interface Lado { x: number; y: number; tx: number; ty: number; nx: number; ny: number }
export const en = (l: Lado, s: number, e: number): P2 => [l.x + l.tx * s + l.nx * e, l.y + l.ty * s + l.ny * e];
const lado = (a: P2, b: P2): Lado & { l: number } => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l; return { x: a[0], y: a[1], tx, ty, nx: ty, ny: -tx, l }; };
/** Tejadillo de postes torcidos arrimado a Santa María, y lo que hay tirado delante. */
export const TEJADILLO = { ...lado([837.1, 402], [851.3, 399.8]), fondo: 2.7, postes: 8 };
export const MADEROS: { s: number; e: number; g: number; l: number; r: number; alto: number }[] = [{ s: 2.6, e: 5.6, g: .55, l: 1.7, r: .17, alto: .17 }, { s: 2.9, e: 6.2, g: .5, l: 1.7, r: .17, alto: .17 }, { s: 2.6, e: 5.8, g: -.5, l: 1.35, r: .19, alto: .53 }];
/** Casa con portal abierto sobre un poste. `casa` y `lado`, del parcelario; s, desde la primera esquina. */
export const PORTAL = { casa: 270, lado: 2, s: 5.2, an: 3.6, al: 2.4, f: 1.7, balcon: 16.1 };
/** Cuadras bajas, con una puerta tras otra. */
export const CUADRAS = [252, 253];
/** Carrevenialbo: a la derecha del camino del norte, 150 m después de la bifurcación. */
export interface Choza { c: P2; g: number; a: number; b: number; muro: number; alto: number; que: 'tablas' | 'encalada' | 'cobertizo' }
export const CARREVENIALBO = { x: 918, y: 1377, /** Camino del norte: la red de calles no llega tan lejos. */ acceso: [[690, 815], [760, 1100], [800, 1280], [884, 1379]] as P2[], chozas: [{ c: [912, 1384], g: .85, a: 3.1, b: 2.1, muro: 1.25, alto: 4.1, que: 'tablas' }, { c: [927, 1371], g: .62, a: 4.2, b: 2.5, muro: 1.55, alto: 4.6, que: 'encalada' }, { c: [922, 1384.5], g: .75, a: 2.6, b: 1.5, muro: 1.8, alto: 2.7, que: 'cobertizo' }] as Choza[],
  cerca: [[[905.2, 1380.6], [908.4, 1376.4], [912.2, 1372.4]], [[914.4, 1370.2], [918.2, 1366.4], [923.2, 1363.6]]] as P2[][],
  /** Porte, x, y y tamaño: grandes detrás, matas delante. */ arboles: [[0, 919, 1391, 1.25], [1, 924.5, 1392.5, 1.15], [0, 905, 1391.5, .95], [2, 900.5, 1386, .8], [2, 934.5, 1377.5, 1.1], [3, 931, 1383.5, .9], [3, 936, 1370, .5], [3, 903.4, 1377, .38], [3, 916.8, 1376.4, .36], [3, 933.5, 1364.2, .45],
    // Arboleda cerrada detrás y a los lados, como en el dibujo
    [1, 912, 1392.5, 1.2], [1, 899, 1391, 1.05], [2, 908, 1396, 1.35], [1, 916, 1397, 1.35], [2, 922, 1398, 1.4], [1, 930, 1391, 1.25], [2, 936.5, 1386, 1.25], [1, 940, 1379, 1.1], [2, 929.5, 1396.5, 1.2], [2, 902, 1398, 1.1], [3, 896.5, 1381, .85], [2, 941, 1371, .85], [3, 939, 1364.5, .7],
    // Matas pegadas a la cerca y entre las chozas
    [3, 906.6, 1383, .42], [3, 910.8, 1378.4, .36], [3, 919.9, 1370.4, .4], [3, 925.8, 1365.6, .46], [3, 929.6, 1363.2, .4], [3, 899.6, 1382.6, .5], [3, 917.5, 1380.6, .4], [3, 929.4, 1378.4, .55], [3, 934.6, 1366.8, .42]] as [number, number, number, number][] };
/** Portada de San Juan: centro, dirección y las dos jambas que salen del muro. */
export const PORTADA = (() => { const a: P2 = [571.6, 393.6], b: P2 = [570.1, 416.8], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: 570.9, y: 405.2, nx: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l, r: 3.05, vuelo: .85, ancho: 4.5 }; })();
/** Cierra el paso donde hay obra. Se llama antes de repartir a la gente. */
export function estorba(m: Mapa): void {
  const caja = (l: Lado, s0: number, s1: number, e0: number, e1: number): void => { m.cerrar([en(l, s0, e0), en(l, s1, e0), en(l, s1, e1), en(l, s0, e1)]); }, bloque = (c: P2, g: number, a: number, b: number): void => { const x = Math.cos(g), y = Math.sin(g); m.cerrar([[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]): P2 => [c[0] + u * x - v * y, c[1] + u * y + v * x])); };
  { const p = PORTADA, l: Lado = { x: p.x, y: p.y, tx: -p.ny, ty: p.nx, nx: p.nx, ny: p.ny }; for (const s of [-1, 1]) { const [a, b] = s < 0 ? [-p.ancho, -1.3] : [1.3, p.ancho]; caja(l, a, b, 0, p.vuelo + .12); } }
  { const t = TEJADILLO; for (let i = 0; i < t.postes; i++) { const [x, y] = en(t, t.l * (i + .5) / t.postes, t.fondo - .15); bloque([x, y], 0, .11, .11); } for (const k of MADEROS) bloque(en(t, k.s, k.e), Math.atan2(t.ty, t.tx) + k.g, k.l, k.r); }
  { const c = m.villa.casas[PORTAL.casa]; if (c) { const l = lado(c.p[PORTAL.lado], c.p[(PORTAL.lado + 1) % c.p.length]), h = PORTAL.an / 2, s = PORTAL.s; if (m.partir(en(l, s, 0), PORTAL.an)) { m.cerrar([en(l, s - h, 0), en(l, s - h, -PORTAL.f), en(l, s - h, 0)]); m.cerrar([en(l, s + h, 0), en(l, s + h, -PORTAL.f), en(l, s + h, 0)]); m.cerrar([en(l, s - h, -PORTAL.f), en(l, s + h, -PORTAL.f), en(l, s - h, -PORTAL.f)]); bloque(en(l, s + .35, -.12), 0, .09, .09); } } }
  for (const c of CARREVENIALBO.chozas) if (c.que === 'cobertizo') for (const u of [-1, 0, 1]) for (const v of [-1, 1]) bloque([c.c[0] + Math.cos(c.g) * u * c.a * .92 - Math.sin(c.g) * v * c.b * .9, c.c[1] + Math.sin(c.g) * u * c.a * .92 + Math.cos(c.g) * v * c.b * .9], c.g, .08, .08); else bloque(c.c, c.g, c.a, c.b);
  for (const q of CARREVENIALBO.cerca) for (let i = 1; i < q.length; i++) m.cerrar([q[i - 1], q[i], q[i - 1]]);
}
