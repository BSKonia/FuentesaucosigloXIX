/** Comprar, pedir, comer y regalar en el modo libre. No sabe nada de la pantalla. En 1808 y 1812 no se cobra. */
import { azar } from './campo.ts';
import type { DDialogos, Dicho, Opcion, Paso, Quien } from './trato.ts';
export interface Genero { nombre: string; uso: 'come' | 'bebe' | 'casa'; bocados: number; /** Solo se toma sentado: es de plato o de jícara. */ mesa?: boolean }
export interface DTiendas { generos: Record<string, Genero>; tiendas: Record<string, { paz: string[]; guerra: string[] }> }
/** Lo que se está tomando. `t`, segundos de este bocado; `quedan`, los que faltan. */
export interface Toma { que: string; g: Genero; quedan: number; t: number; mesa: boolean }
const su = (a: number, b: number, x: number): number => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, mayus = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** Lo que dura un bocado o un trago, con su pausa. */
export const DURA = { come: 2.6, bebe: 3.6 };
export class Zurron {
  readonly cosas: Record<string, number> = {}; toma: Toma | null = null; /** Pedido que espera a que quien juega se siente. */ espera: string | null = null; /** Pedido que hay que llevar a la mesa: lo recoge quien sirve. */ lleva: string | null = null;
  /** Solo en 1800 se paga. */ caja: { hay: () => number; precio: (k: string) => number; paga: (n: number) => void } | null = null;
  private readonly d: DTiendas; private readonly l: DDialogos; private readonly guerra: boolean; private n = 0;
  constructor(d: DTiendas, l: DDialogos, guerra: boolean) { this.d = d; this.l = l; this.guerra = guerra; }
  vende(tienda: string): string[] { const t = this.d.tiendas[tienda]; return t ? this.guerra ? t.guerra : t.paz : []; }
  es(tienda: string): boolean { return tienda in this.d.tiendas; }
  nombre(k: string): string { return this.d.generos[k].nombre; }
  linea(id: string, quien: string): Dicho { return { quien, ...this.l.lineas[id] }; }
  /** Una de las frases que empiezan así; en guerra, las suyas. */
  frase(raiz: string, quien: string, semilla = 0): Dicho { const L = Object.keys(this.l.lineas).filter((k) => k.startsWith(`${raiz}-`)), g = L.filter((k) => /-g\d+$/.test(k)), l = this.guerra && g.length ? g : L.filter((k) => !g.includes(k)); return this.linea(l[Math.floor(azar(this.n++ * 7 + semilla, 951) * l.length)], quien); }
  private mia(k: string): string { return this.l.lineas[this.l.mias[k]].texto; }
  /** Lo que se le puede pedir a esta persona, además de hablar. */
  raiz(q: Quien): Opcion[] {
    const o: Opcion[] = [], s = q.sirve; if (s) o.push(s === 'posada' || s === 'tabernero' ? { id: 't:pide', texto: this.mia('pide') } : { id: 't:compra', texto: this.mia('compra') });
    if (Object.keys(this.cosas).length) o.push({ id: 't:dar', texto: this.mia('dar') }); return o;
  }
  private rotulo(k: string): string { const p = this.caja?.precio(k); return `${mayus(this.nombre(k))}${p === undefined ? '' : p === .5 ? ': medio real' : p === 1 ? ': un real' : `: ${p} reales`}`; }
  /** Paga, si hay que pagar. */ cobra(k: string): boolean { const c = this.caja; if (!c) return true; const p = c.precio(k); if (c.hay() < p) return false; c.paga(p); return true; }
  private lista(q: Quien, que: 'c' | 'p'): Opcion[] { return [...this.vende(q.sirve!).map((k) => ({ id: `t:${que}:${k}`, texto: this.rotulo(k) })), { id: 'otra', texto: 'Nada más' }]; }
  private regalos(): Opcion[] { return [...Object.keys(this.cosas).slice(0, 8).map((k) => ({ id: `t:d:${k}`, texto: mayus(this.nombre(k)) })), { id: 'otra', texto: 'Mejor no' }]; }
  elige(id: string, q: Quien): Paso {
    const [, a, k] = id.split(':'); if (a === 'compra') return { dice: [], opciones: this.lista(q, 'c') }; if (a === 'pide') return { dice: [], opciones: this.lista(q, 'p') }; if (a === 'dar') return { dice: [], opciones: this.regalos() };
    if ((a === 'c' || a === 'p') && !this.cobra(k)) return { dice: [{ quien: '', texto: 'No te llega.', audio: null }], opciones: this.lista(q, a) };
    if (a === 'c') { this.mete(k); return { dice: [this.frase('tie-toma', q.nombre, q.semilla)], opciones: this.lista(q, 'c') }; }
    if (a === 'd') { if (!this.saca(k)) return { dice: [], opciones: [] }; const l = this.l.comunes.gracias as string[]; return { dice: [this.linea(l[this.n++ % l.length], q.nombre)], opciones: [] }; }
    // Pedido de pie: lo de plato espera a que te sientes; lo demás se da en la mano
    if (this.d.generos[k].mesa) { this.espera = k; return { dice: [this.linea('tie-sienta-1', q.nombre)], opciones: [] }; } this.empieza(k, false); return { dice: [this.frase('tie-toma', q.nombre, q.semilla)], opciones: [] };
  }
  mete(k: string): void { this.cosas[k] = (this.cosas[k] ?? 0) + 1; }
  saca(k: string): boolean { if (!this.cosas[k]) return false; if (--this.cosas[k] <= 0) delete this.cosas[k]; return true; }
  /** Lo que hay en el zurrón, con lo que se puede hacer. */
  abre(): Paso { const L = Object.entries(this.cosas); if (!L.length) return { dice: [{ quien: '', texto: 'El zurrón está vacío.', audio: null }], opciones: [] }; return { dice: [{ quien: '', texto: 'En el zurrón llevas:', audio: null }], opciones: [...L.slice(0, 9).map(([k, n]) => { const g = this.d.generos[k]; return { id: `z:${k}`, texto: `${mayus(g.nombre)}${n > 1 ? ` (${n})` : ''}${g.uso === 'casa' ? '' : g.uso === 'come' ? '. Comer' : '. Beber'}` }; }), { id: 'nada', texto: 'Cerrar' }] }; }
  /** Usa algo del zurrón. Devuelve lo que se avisa. */
  usa(k: string): string { const g = this.d.generos[k]; if (!g || !this.cosas[k]) return ''; if (g.uso === 'casa') return `${mayus(g.nombre)}: para tomar así, no. Puedes regalarlo.`; if (this.toma) return 'Acaba antes lo que tienes en la mano.'; this.saca(k); this.empieza(k, false); return ''; }
  /** Lo que se puede hacer sentado a una mesa. */
  mesa(local: string, alguien: string | null, charla: string | null): Paso { const o: Opcion[] = this.toma || this.lleva ? [] : this.vende(local).map((k) => ({ id: `s:${k}`, texto: this.rotulo(k) })); if (alguien && !this.lleva && this.vende(local).includes('vino')) o.push({ id: 's:convida', texto: this.mia('convida') }); if (charla) o.push({ id: 's:habla', texto: `Hablar con ${charla}` }); if (Object.keys(this.cosas).length && !this.toma) o.push({ id: 's:zurron', texto: 'Mirar el zurrón' }); o.push({ id: 's:arriba', texto: 'Levantarse' }, { id: 'nada', texto: 'Seguir sentado' }); return { dice: [], opciones: o }; }
  empieza(k: string, mesa: boolean): void { const g = this.d.generos[k]; this.toma = { que: k, g, quedan: g.bocados, t: 0, mesa }; }
  /** Avanza el bocado. Devuelve algo solo al acabar o al dejarlo. */
  paso(dt: number, sentado: boolean, ocupado: boolean): string {
    const c = this.toma; if (sentado && this.espera) { this.lleva = this.espera; this.espera = null; } if (!sentado && this.lleva) this.lleva = null; if (!c) return '';
    if (ocupado || c.mesa && !sentado) { this.toma = null; if (!ocupado || c.quedan < c.g.bocados) return 'Lo dejas a medias.'; this.mete(c.que); return ''; }
    const D = DURA[c.g.uso as 'come' | 'bebe'], antes = c.t; c.t += dt; if (antes < D * .45 && c.t >= D * .45) c.quedan--; if (c.t < D) return ''; c.t = 0; if (c.quedan > 0) return ''; this.toma = null; return c.g.uso === 'bebe' ? 'No queda ni una gota.' : 'No queda ni una miga.';
  }
  /** De 0, en la mesa o ante el pecho, a 1, en la boca. */
  alza(): number { const c = this.toma; if (!c) return 0; const k = c.t / DURA[c.g.uso as 'come' | 'bebe']; return su(.12, .36, k) * (1 - su(.54, .78, k)); }
  /** Cuánto queda, de 1 a 0. */
  resto(): number { const c = this.toma; return c ? c.quedan / c.g.bocados : 0; }
}
