/** Los animales de los demás: de quién es cada uno, qué pasa si lo cojo sin permiso, y los que llegan a ser míos. */
import { Bestia, type TipoBestia } from './bestia.ts';
import type { Momento } from './campo.ts';
import type { Cuadra } from './cuadra.ts';
import type { Mapa } from './mapa.ts';
export interface DBestia { id: string; t: TipoBestia; capa: number; nombre: string; dueno: string; x: number; y: number; a: number; pelada?: boolean; /** Los potros, menos de 1. */ talla?: number; /** En un corral o en el prado, no en la calle. */ cerrada?: boolean; momentos: Momento[]; clase: string }
export interface DPerro { id: string; nombre: string; raza: 'mastin' | 'careo' | 'galgo' | 'ratero'; capa: number; x: number; y: number; de: string; clase: string }
export interface DAnimales { nota: string; bestias: DBestia[]; perros: DPerro[]; gatos: { id: string; nombre: string; capa: number; x: number; y: number; tapia?: boolean; a?: number }[] }
/** De quién es, desde cuándo lo tengo y con qué permiso. */
export interface Ficha { id: string; t: TipoBestia; capa: number; nombre: string; dueno: string; x0: number; y0: number; a0: number; mio: boolean; /** Hora hasta la que me lo han dejado. */ hasta: number; /** Hora en que lo cogí sin permiso, o -1. */ hurto: number; dicho: boolean; pelada: boolean }
export interface EstadoManada { [id: string]: { x: number; y: number; a: number; mio?: boolean; hasta?: number; hurto?: number; t?: TipoBestia; capa?: number; nombre?: string; fuera?: boolean; tiro?: boolean; monta?: boolean; pelada?: boolean } }
export type Novedad = { que: 'hurto' | 'visto' | 'devuelto' | 'recogido' | 'tarde'; f: Ficha };
export class Manada {
  readonly fichas = new Map<Bestia, Ficha>(); /** En el paseo todo se presta. */ libre = false; readonly novedades: Novedad[] = []; private readonly m: Mapa; private readonly q: Cuadra; private aviso: Bestia | null = null; private avisoT = 0; private readonly fuera = new Set<string>();
  /** ¿Hay quien me vea aquí? Lo dice quien conoce a la gente. */ ojos: (x: number, y: number) => boolean = () => false;
  constructor(m: Mapa, q: Cuadra, d: DAnimales, momento: Momento) {
    this.m = m; this.q = q; for (const k of d.bestias) if (k.momentos.includes(momento)) this.pon(k); q.permiso = (b) => this.pide(b);
  }
  pon(k: DBestia): Bestia { const b = new Bestia(this.m, k.t); b.id = k.id; b.capa = k.capa; b.pelada = !!k.pelada; b.talla = k.talla ?? 1; b.pienso = true; b.poner(k.x, k.y, k.a); this.fichas.set(b, { id: k.id, t: k.t, capa: k.capa, nombre: k.nombre, dueno: k.dueno, x0: k.x, y0: k.y, a0: k.a, mio: false, hasta: -1, hurto: -1, dicho: false, pelada: !!k.pelada }); this.q.otras.push(b); return b; }
  ficha(b: Bestia): Ficha | undefined { return this.fichas.get(b); }
  por(id: string): Bestia | undefined { for (const [b, f] of this.fichas) if (f.id === id) return b; return undefined; }
  /** Los que solo están un tiempo, como los del campamento: se van sin dejar rastro, salvo el que tenga yo. */
  retira(b: Bestia): boolean { if (this.q.lleva === b || this.q.ar.montado === b) return false; this.fichas.delete(b); this.q.pierde(b); return true; }
  /** Un animal nuevo que ya es mío: comprado, regalado o encontrado. */
  mio(id: string, t: TipoBestia, capa: number, nombre: string, x: number, y: number, a: number): Bestia { const b = this.pon({ id, t, capa, nombre, dueno: '', x, y, a, pelada: true, momentos: [], clase: 'INV' }); this.fichas.get(b)!.mio = true; b.confianza = .3; return b; }
  compra(b: Bestia): void { const f = this.fichas.get(b)!; f.mio = true; f.hurto = f.hasta = -1; }
  presta(b: Bestia, hasta: number): void { const f = this.fichas.get(b)!; f.hasta = hasta; f.hurto = -1; }
  /** Los que tiene alguien para prestar o vender. */
  de(dueno: string): Bestia[] { return [...this.fichas].filter(([, f]) => f.dueno === dueno && !f.mio && f.hurto < 0 && f.hasta < 0).map(([b]) => b); }
  quita(b: Bestia): void { const f = this.fichas.get(b); if (f) this.fuera.add(f.id); this.fichas.delete(b); this.q.pierde(b); }
  private pide(b: Bestia): string | null {
    const f = this.fichas.get(b); if (!f || this.libre || f.mio || f.hasta > 0 || f.hurto >= 0) return null;
    if (this.aviso === b && this.avisoT > 0) { f.hurto = this.hora; f.dicho = false; this.aviso = null; this.novedades.push({ que: 'hurto', f }); return null; }
    this.aviso = b; this.avisoT = 6; return `${f.nombre} no es tuy${f.t === 'caballo' || f.nombre.startsWith('El ') ? 'o' : 'a'}. Otra vez, si te l${f.t === 'caballo' || f.nombre.startsWith('El ') ? 'o' : 'a'} llevas igual.`;
  }
  private hora = 0;
  /** `t`: hora del juego. */
  paso(dt: number, t: number): void {
    this.hora = t; if (this.avisoT > 0) this.avisoT -= dt;
    for (const [b, f] of this.fichas) { if (f.mio || f.hurto < 0 && f.hasta < 0) continue; const suelto = this.q.lleva !== b && this.q.ar.montado !== b && !(b === this.q.mula && this.q.c.enganchada), casa = Math.hypot(b.x - f.x0, b.y - f.y0) < 9;
      if (f.hurto >= 0 && !f.dicho && !suelto && Math.hypot(b.x - f.x0, b.y - f.y0) > 6 && this.ojos(b.x, b.y)) { f.dicho = true; this.novedades.push({ que: 'visto', f }); }
      if (suelto && casa && (f.hasta >= 0 || t - f.hurto > .05)) { this.novedades.push({ que: 'devuelto', f: { ...f } }); this.vuelve(b, f); }
      else if (suelto && !casa && (f.hurto >= 0 ? t - f.hurto > 6 : t > f.hasta + 3) && Math.hypot(b.x - this.q.ar.x, b.y - this.q.ar.y) > 60) { this.novedades.push({ que: 'recogido', f: { ...f } }); this.vuelve(b, f); }
      else if (f.hasta >= 0 && t > f.hasta && !f.dicho) { f.dicho = true; this.novedades.push({ que: 'tarde', f }); }
    }
  }
  private vuelve(b: Bestia, f: Ficha): void { if (b === this.q.mula) { this.q.sin.mula = true; this.q.c.enganchada = false; this.q.otras.push(b); } else if (b === this.q.caballo) { this.q.sin.caballo = true; this.q.atado = false; this.q.otras.push(b); } f.hasta = f.hurto = -1; f.dicho = false; b.poner(f.x0, f.y0, f.a0); }
  /** Lo que ha cambiado desde el principio. */
  guarda(): EstadoManada {
    const o: EstadoManada = {}; for (const id of this.fuera) o[id] = { x: 0, y: 0, a: 0, fuera: true };
    for (const [b, f] of this.fichas) if (f.mio || f.hasta >= 0 || f.hurto >= 0) o[f.id] = { x: b.x, y: b.y, a: b.a, mio: f.mio, hasta: f.hasta, hurto: f.hurto, t: f.t, capa: f.capa, nombre: f.nombre, tiro: b === this.q.mula && !this.q.sin.mula, monta: b === this.q.caballo && !this.q.sin.caballo, pelada: b.pelada }; return o;
  }
  restaura(e: EstadoManada): void {
    for (const [id, s] of Object.entries(e)) { let b = this.por(id); if (s.fuera) { if (b) this.quita(b); else this.fuera.add(id); continue; } b ??= this.mio(id, s.t!, s.capa!, s.nombre!, s.x, s.y, s.a); const f = this.fichas.get(b)!; f.mio = !!s.mio; f.hasta = s.hasta ?? -1; f.hurto = s.hurto ?? -1; b.pelada = !!s.pelada; b.poner(s.x, s.y, s.a); if (s.tiro) { this.q.sin.mula = true; this.q.cambiaTiro(b); } if (s.monta) { this.q.caballo = b; this.q.sin.caballo = false; const i = this.q.otras.indexOf(b); if (i >= 0) this.q.otras.splice(i, 1); } }
  }
}
