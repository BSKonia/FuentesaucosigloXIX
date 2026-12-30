/** Cómo anda y gesticula la gente: curvas del paso y secuencias de ademanes. Solo cuentas; no sabe nada de la pantalla. */
import { azar } from './campo.ts';
import type { Figura } from './vida.ts';
/** Del tobillo a la punta y al talón, en metros. */
export const PUNTA = .135, TALON = .055, TOBILLO = .0715;
/** Parte del ciclo que cada pie pasa en el suelo. */
export const APOYO = .62;
/** Metros de un ciclo (dos pasos) según la velocidad; `s`, la estatura; `corto`, falda larga o años. */
export const ciclo = (v: number, s = 1, corto = 1): number => s * corto * Math.min(1.75, .64 + .5 * Math.max(0, v));
const suave = (a: number, b: number, x: number): number => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export interface Pie { /** Tobillo, adelante y sobre el suelo. */ x: number; y: number; /** Giro de la planta: más, punta arriba. */ g: number }
/** Dónde está un pie en el momento `f` (0 a 1) del ciclo de `C` metros. Apoyado, retrocede justo lo que avanza el cuerpo: primero gira sobre el talón y al final sobre la punta. */
export function pie(f: number, C: number, alza = 1, o: Pie = { x: 0, y: 0, g: 0 }): Pie {
  f -= Math.floor(f); const A = APOYO, L = C * A, x0 = L * .45, talon = .26 * alza, punta = .72 * alza;
  if (f < A) {
    const c = x0 - C * f, u = f / A, t = 1 - suave(0, .16, u), p = suave(.58, 1, u);
    if (t > 0) { const g = talon * t; o.g = g; o.x = c - TALON + Math.cos(g) * TALON - Math.sin(g) * TOBILLO + 0; o.y = Math.sin(g) * TALON + Math.cos(g) * TOBILLO; }
    else { const g = punta * p; o.g = -g; o.x = c + PUNTA - Math.cos(g) * PUNTA + Math.sin(g) * TOBILLO; o.y = Math.sin(g) * PUNTA + Math.cos(g) * TOBILLO; }
    return o;
  }
  const u = (f - A) / (1 - A), a = { x: x0 - L + PUNTA - Math.cos(punta) * PUNTA + Math.sin(punta) * TOBILLO, y: Math.sin(punta) * PUNTA + Math.cos(punta) * TOBILLO }, b = { x: x0 - TALON + Math.cos(talon) * TALON - Math.sin(talon) * TOBILLO, y: Math.sin(talon) * TALON + Math.cos(talon) * TOBILLO }, k = suave(-.12, 1.08, u) , q = (k - suave(-.12, 1.08, 0)) / (suave(-.12, 1.08, 1) - suave(-.12, 1.08, 0));
  o.x = a.x + (b.x - a.x) * q; o.y = a.y + (b.y - a.y) * suave(0, .8, u) + Math.sin(Math.PI * Math.min(1, u * 1.05)) * .035 * alza; o.g = -punta * (1 - suave(0, .55, u)) + talon * suave(.5, .95, u); return o;
}
/** Cuánto baja la cadera en el momento `f`: más con los dos pies en el suelo, menos sobre la pierna de apoyo. */
export const baja = (f: number, C: number): number => .012 + C * C * .03 * (.5 + .5 * Math.cos((f - .06) * Math.PI * 4));
/** Muslo y rodilla para llevar el tobillo a `x` adelante y `y` abajo desde la cadera. */
export function pierna(x: number, y: number, muslo: number, espinilla: number): [number, number] {
  const d = Math.max(.2, Math.min(muslo + espinilla - .0015, Math.hypot(x, y))), k = Math.acos(Math.max(-1, Math.min(1, (muslo * muslo + d * d - espinilla * espinilla) / (2 * muslo * d)))), r = Math.PI - Math.acos(Math.max(-1, Math.min(1, (muslo * muslo + espinilla * espinilla - d * d) / (2 * muslo * espinilla)))); return [Math.atan2(x, y) + k, r];
}
// ---- Secuencias: actos de duración desigual, sin repetir dos veces seguidas el mismo
export interface Acto { que: string; /** 0 a 1 dentro del acto. */ u: number; /** Cuánto está hecho el ademán: sube, se mantiene y baja. */ k: number }
/** `actos`: nombre y peso. Lo que hace la persona `n` en el segundo `t`. */
export function secuencia(t: number, n: number, actos: readonly (readonly [string, number])[], dura = 4): Acto {
  const D = dura * (.8 + azar(n, 901) * .4), T = t + azar(n, 902) * 97, de = (b: number): string => { const total = actos.reduce((s, a) => s + a[1], 0); let r = azar(n * 7 + b, 903) * total; for (const a of actos) if ((r -= a[1]) < 0) return a[0]; return actos[0][0]; };
  const b = Math.floor(T / D), jun = (i: number): number => (i + (azar(n * 3 + i, 904) - .5) * .5) * D; let i = b; if (T < jun(b)) i--; else if (T >= jun(b + 1)) i++;
  let que = de(i); if (que === de(i - 1) && actos.length > 1) { const j = actos.findIndex((a) => a[0] === que); que = actos[(j + 1 + Math.floor(azar(n + i, 905) * (actos.length - 1))) % actos.length][0]; }
  const a = jun(i), z = jun(i + 1), u = (T - a) / (z - a); return { que, u, k: suave(0, .22, u) * (1 - suave(.74, .97, u)) };
}
export const VENDE = [['espera', 4], ['ordena', 3], ['enseña', 2], ['pesa', 2], ['cobra', 1.5]] as const, HILA = [['estira', 5], ['enrolla', 2], ['para', 2.5]] as const, HABLA = [['palma', 3], ['señala', 1.6], ['cuenta', 1.4], ['dos', 1.6], ['pecho', 1.2], ['nada', 3.4]] as const;
/** Quién habla en cada corro. Los demás lo miran y escuchan. */
export interface Corro { quienes: Figura[]; id: number }
/** El que tiene la palabra en el segundo `t`, o null si callan. */
export function palabra(c: Corro, t: number): Figura | null { const n = c.quienes.length; if (n < 2) return null; const b = Math.floor((t + c.id * 1.7) / 5.5); if (azar(b, c.id + 911) < .14) return null; return c.quienes[Math.floor(azar(b * 3 + c.id, 912) * n)]; }
export class Corros {
  private t = 0; private readonly de = new WeakMap<Figura, Corro>();
  corro(f: Figura): Corro | undefined { return this.de.get(f); }
  /** Agrupa a quienes hablan de pie o sentados a menos de dos metros y medio. Basta con mirarlo dos veces por segundo. */
  paso(dt: number, F: readonly Figura[], x: number, y: number): void {
    if ((this.t -= dt) > 0) return; this.t = .5; const L = F.filter((f) => !f.fuera && f.gesto === 'hablar' && Math.abs(f.x - x) < 70 && Math.abs(f.y - y) < 70), libre = new Set(L);
    for (const f of L) { if (!libre.has(f)) continue; libre.delete(f); const q = [f]; for (const g of F) if (g !== f && !g.fuera && (libre.has(g) || (g.gesto === 'sentado' || g.gesto === 'coser') && (g.t === 'hombre' || g.t === 'mujer')) && Math.hypot(g.x - f.x, g.y - f.y) < 2.5 && q.length < 6) { q.push(g); libre.delete(g); } const c: Corro = { quienes: q.sort((a, b) => a.n - b.n), id: q[0].n % 997 }; for (const g of q) this.de.set(g, c); }
  }
}
