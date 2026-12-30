/** Los sitios que se pueden buscar en el plano: qué son, cómo se llaman, dónde ponerse y hacia dónde se mira al llegar. */
import type { Interior } from './interiores.ts';
import type { Mapa, P2 } from './mapa.ts';
import type { Multitud } from './multitud.ts';
import { CARREVENIALBO } from './plumillas.ts';
import { puertaCerca, type Puerta } from './puertas.ts';
import type { Boca } from './subsuelo.ts';
export const CLASES = { meson: 'Mesón y posadas', taberna: 'Tabernas', tienda: 'Tiendas', taller: 'Talleres', mercado: 'Mercado', matadero: 'Matadero', iglesia: 'Iglesias y convento', agua: 'Pozos, fuente y lavadero', molino: 'Molino y tahona', escuela: 'Escuela', bodega: 'Bodegas', tunel: 'Túneles', paraje: 'Fuera de la villa' } as const;
export type Clase = keyof typeof CLASES;
export interface Lugar { id: string; que: Clase; nombre: string; nota?: string; x: number; y: number; /** Hacia dónde se mira al llegar. */ a: number; /** Punto exacto, para pintarlo. */ px: number; py: number; boca?: Boca }
const OFICIO: Record<string, [Clase, string]> = { abacera: ['tienda', 'Abacería (ultramarinos)'], carnicero: ['tienda', 'Carnicería'], panadera: ['tienda', 'Venta de pan'], boticario: ['tienda', 'Botica'], cirujano: ['tienda', 'Cirujano y barbero'], tabernero: ['taberna', 'Taberna'], herrero: ['taller', 'Fragua'], carpintero: ['taller', 'Carpintería'], zapatero: ['taller', 'Zapatero'], sastre: ['taller', 'Sastre'], tejedor: ['taller', 'Tejedor'], cestero: ['taller', 'Cestero'], maestro: ['escuela', 'Escuela'] };
const CASA: Record<string, Clase> = { meson: 'meson', convento: 'iglesia', molino: 'molino', matadero: 'matadero' };
/** `calle`: nombre de la calle de un punto, para distinguir dos sitios iguales. */
export function lugares(m: Mapa, mu: Multitud, casas: Interior[], bocas: Boca[], ajenas: Record<string, P2>, calle: (x: number, y: number) => string): Lugar[] {
  const o: Lugar[] = [], libre = (x: number, y: number): boolean => !m.contacto(x, y, .32);
  /** Delante de una puerta, a paso y medio; si hay algo, un poco más allá o al lado. */
  const ante = (que: Clase, id: string, nombre: string, p: Puerta, nota?: string): void => { for (const [d, w] of [[1.6, 0], [1.2, 0], [2.2, 0], [1.6, .8], [1.6, -.8], [2.6, 0], [.8, 0]]) { const x = p.x + p.nx * d - p.ny * w, y = p.y + p.ny * d + p.nx * w; if (libre(x, y) && !m.corta(p.x + p.nx * .5, p.y + p.ny * .5, x, y)) { o.push({ id, que, nombre, nota, x, y, a: Math.atan2(-p.ny, -p.nx), px: p.x, py: p.y }); return; } } };
  /** Junto a algo que no tiene puerta. */
  const junto = (que: Clase, id: string, nombre: string, X: number, Y: number, r: number, nota?: string): void => { for (let q = r; q < r + 6; q += .5) for (let k = 0; k < 16; k++) { const g = k * .3927, x = X + Math.cos(g) * q, y = Y + Math.sin(g) * q; if (libre(x, y) && mu.red.nudo([x, y], 320) >= 0) { o.push({ id, que, nombre, nota, x, y, a: Math.atan2(Y - y, X - x), px: X, py: Y }); return; } } };
  for (const i of casas) ante(i.d.templo ? 'iglesia' : i.d.que === 'posada' ? 'meson' : CASA[i.d.id] ?? 'meson', i.d.id, i.d.nombre, puertaCerca(m, i.d.puerta), i.d.que === 'posada' || i.d.id === 'meson' ? 'Se puede entrar, comer y beber.' : 'Se puede entrar.');
  const vistas = new Set<Puerta>(), n = new Map<string, number>(); for (const p of mu.gente) { const q = OFICIO[p.oficio], d = p.hogar.puerta; if (!q || vistas.has(d)) continue; vistas.add(d); const k = n.get(p.oficio) ?? 0; n.set(p.oficio, k + 1); const c = calle(d.x, d.y); ante(q[0], `${p.oficio}-${k}`, q[1] + (c ? `, ${c}` : ''), d, q[0] === 'taberna' ? 'Tiene un ramo a la puerta. Dentro sirven vino.' : p.oficio === 'abacera' ? 'Aceite, sal, bacalao, chocolate. Tabla y toldo a la puerta.' : ['carnicero', 'panadera', 'boticario'].includes(p.oficio) ? 'Se puede comprar.' : undefined); }
  if (ajenas['casa-fragua']) ante('taller', 'fragua', 'La fragua de Marcos', puertaCerca(m, ajenas['casa-fragua'])); if (ajenas.tahona) ante('molino', 'tahona', 'La tahona', puertaCerca(m, ajenas.tahona));
  { const l = mu.puestos; if (l.length) { const x = l.reduce((s, p) => s + p.x, 0) / l.length, y = l.reduce((s, p) => s + p.y, 0) / l.length; junto('mercado', 'mercado', 'Mercado', x, y, 0, 'Los martes, de siete a una y media.'); } }
  (m.villa.pozos ?? []).forEach(([x, y], i) => junto('agua', `pozo-${i}`, `Pozo${calle(x, y) ? `, ${calle(x, y)}` : ''}`, x, y, 1.8)); (m.villa.fuentes ?? []).forEach(([x, y], i) => junto('agua', `fuente-${i}`, 'Fuentes Cohahices', x, y, 2.6)); junto('agua', 'lavadero', 'Lavadero del arroyo', mu.lavadero.x, mu.lavadero.y, .5);
  for (const b of bocas) { if (b.casa) continue; const d = b.que === 'trampilla' ? 0 : 1.6; let x = b.arriba.x + b.m.nx * d, y = b.arriba.y + b.m.ny * d; if (!libre(x, y)) { x = b.arriba.x; y = b.arriba.y; } o.push({ id: `boca-${b.id}`, que: b.que === 'portezuela' ? 'bodega' : 'tunel', nombre: b.que === 'trampilla' ? `Trampilla de ${b.nombre}` : b.nombre, nota: b.que === 'portezuela' ? 'Se baja por la portezuela, con E.' : 'Por aquí se baja, con E.', x, y, a: Math.atan2(-b.m.ny, -b.m.nx), px: b.arriba.x, py: b.arriba.y, boca: b }); }
  { const c = CARREVENIALBO; o.push({ id: 'carrevenialbo', que: 'paraje', nombre: 'Carrevenialbo', nota: 'Casetas de paja, junto al camino del norte.', x: c.x - 8, y: c.y - 7, a: Math.atan2(7, 8), px: c.x, py: c.y }); }
  return o;
}
