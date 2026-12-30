/** De qué es cada casa. El reparto es INV; que fueran de adobe o piedra y casi ninguna de ladrillo, testimonio local (V-59). */
import type { Mapa, P2 } from './mapa.ts';
import { az } from './puertas.ts';
export type Fabrica = 'silleria' | 'mamposteria' | 'adobe' | 'barro' | 'cal';
/** `bajo`: lo que asoma donde se cae la cal o el barro. `desgaste`, de 0 a 255. */
export interface Muro { fabrica: Fabrica; bajo?: Fabrica; desgaste?: number; marco: boolean; plaza: boolean }
const seg = (p: P2, a: P2, b: P2): number => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); };
/** Distancia a la Plaza Mayor, que queda entre las dos hileras de soportales. */
export function aLaPlaza(m: Mapa, p: P2): number {
  const s = m.villa.soportales ?? []; if (s.length < 2) return 1e9; const q = [...s[0], ...s[1]] as P2[]; let d = 1e9, dentro = false;
  for (let i = 0, j = 3; i < 4; j = i++) { d = Math.min(d, seg(p, q[j], q[i])); if ((q[i][1] > p[1]) !== (q[j][1] > p[1]) && p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) dentro = !dentro; } return dentro ? 0 : d;
}
export function muroDe(m: Mapa, c: { p: P2[]; id?: string }): Muro {
  const r0 = az(c.p[0][0], c.p[0][1]), r1 = az(c.p[0][1], c.p[0][0] * 1.7), marco = r1 > .86;
  if (c.id && c.id !== 'molino') return { fabrica: 'silleria', marco: true, plaza: false };
  if (c.p.some((a, i) => { const b = c.p[(i + 1) % c.p.length]; return aLaPlaza(m, a) < 14.5 || aLaPlaza(m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) < 14.5; })) return { fabrica: r1 < .8 ? 'silleria' : 'mamposteria', marco: true, plaza: true };
  if (r0 < .56 || c.id === 'molino') return { fabrica: 'cal', bajo: r1 < .68 ? 'adobe' : 'mamposteria', desgaste: 35 + Math.floor(az(r1 * 77, 5) * 165), marco, plaza: false };
  if (r0 < .72) return { fabrica: 'barro', bajo: 'adobe', desgaste: 90 + Math.floor(r1 * 110), marco, plaza: false };
  if (r0 < .86) return { fabrica: 'adobe', marco, plaza: false };
  return r0 < .94 ? { fabrica: 'mamposteria', marco, plaza: false } : { fabrica: 'barro', bajo: 'mamposteria', desgaste: 60, marco, plaza: false };
}
