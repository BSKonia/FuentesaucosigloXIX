/** El encuentro con los soldados y lo que viene después: papel, registro, requisa, y cómo recuperar o reponer lo perdido. Todo INV, sobre A-21 a A-27. */
import { Bestia, type TipoBestia } from './bestia.ts';
import { azar, type Momento } from './campo.ts';
import type { Carro } from './carro.ts';
import type { Cuadra } from './cuadra.ts';
import type { Manada } from './manada.ts';
import type { Reloj } from './reloj.ts';
import { Trato, type Dicho, type Opcion, type Paso, type Quien, type Salto } from './trato.ts';
import type { Grupo, Tropa } from './tropa.ts';
export interface Linea { texto: string; audio: string | null }
export interface DGuerra { nota: string; precios: Record<Momento, Record<TipoBestia | 'carro' | 'rueda' | 'jornal', number>>; lineas: Record<string, Linea>; ganaderos: Record<string, TipoBestia[]>; jornaleros: string[] }
/** Lo que se guarda. */
export interface EstadoGuerra { recibo: boolean; /** Lo que tiene la tropa y desde cuándo. */ mula: { t: number; capa: number; nombre: string; sitio: 'campo' | 'lejos' } | null; caballo: { t: number; capa: number; sitio: 'campo' | 'lejos' } | null; carro: { t: number; sitio: 'campo' | 'lejos' | 'roto' } | null; altos: number; suelta: number; deuda: number; vence: number; interceden: number; acreedor?: string; visto: [string, number][]; pedido: number }
export type Efecto = 'requisa' | 'bagaje' | 'preso' | 'sigue';
type Dialogo = Paso & { efecto?: Efecto; salto?: Salto };
const mayus = (s: string): string => s[0].toUpperCase() + s.slice(1);
export class Guerra {
  e: EstadoGuerra = { recibo: false, mula: null, caballo: null, carro: null, altos: 0, suelta: -1, deuda: 0, vence: 0, interceden: -1, visto: [], pedido: -99 };
  readonly d: DGuerra; readonly tr: Trato; readonly q: Cuadra; readonly ma: Manada; readonly tp: Tropa; private readonly r: Reloj; private readonly c: Carro; private readonly momento: Momento;
  private g: Grupo | null = null; private fase: 'papel' | 'mira' | 'fallo' | 'oficial' = 'papel'; private animo = 0; private quien = ''; private pide: ('mula' | 'caballo' | 'carro')[] = []; private hecho = new Set<string>();
  constructor(d: DGuerra, tr: Trato, q: Cuadra, ma: Manada, tp: Tropa, r: Reloj, c: Carro, momento: Momento) { this.d = d; this.tr = tr; this.q = q; this.ma = ma; this.tp = tp; this.r = r; this.c = c; this.momento = momento; }
  private l(id: string, quien = this.quien): Dicho { const l = this.d.lineas[id]; if (!l) throw new Error(`línea desconocida: ${id}`); return { quien, ...l }; }
  private op(id: string, texto = this.d.lineas[`yo-${id}`]?.texto ?? id): Opcion { return { id, texto }; }
  private az(k: number): number { return azar(this.r.dia * 31 + this.e.altos * 7, 1400 + k); }
  // ---- El control
  abre(g: Grupo): Dialogo {
    this.g = g; this.e.altos++; this.fase = 'papel'; this.hecho.clear(); this.quien = g.d.nacion === 'francia' ? 'Un soldado francés' : g.d.nacion === 'aliados' ? 'Un soldado inglés' : 'Un soldado portugués'; this.animo = .14 + this.az(1) * .36;
    return { dice: [this.l(g.d.nacion === 'francia' ? this.az(2) < .5 ? 'fr-papel' : 'fr-papel2' : g.d.nacion === 'aliados' ? 'in-papel' : 'pt-papel')], opciones: this.opciones() };
  }
  private opciones(): Opcion[] {
    const o: Opcion[] = [], c = this.tr.e.cosas, si = (k: string): boolean => !this.hecho.has(k);
    if (this.fase === 'papel') { o.push(this.op('papel'), this.op('no-entiendo')); if (c.vino && si('vino')) o.push(this.op('ofrece-vino')); else if (c.pan && si('pan')) o.push(this.op('ofrece-pan')); o.push(this.op('huye')); }
    else if (this.fase === 'mira') { o.push(this.op('obedece')); if (si('dinero') && this.tr.e.bolsa >= 10) o.push(this.op('dinero')); if (c.vino && si('vino')) o.push(this.op('ofrece-vino')); else if (c.pan && si('pan')) o.push(this.op('ofrece-pan')); if (si('protesta')) o.push(this.op('protesta')); }
    else if (this.fase === 'fallo') { o.push(this.op('recibo')); if (this.pide.includes('carro')) o.push(this.op('bagaje')); if (si('suplica')) o.push(this.op('suplica')); if (si('dinero') && this.tr.e.bolsa >= 25) o.push(this.op('dinero-mucho')); o.push(this.op('huye')); }
    else { if (this.e.recibo && si('reclama')) o.push(this.op('reclama')); if (si('trabaja')) o.push(this.op('trabaja')); if (si('paga') && this.tr.e.bolsa >= 40) o.push(this.op('paga')); o.push(this.op('deja')); }
    return o;
  }
  /** Lleva algo que comer en el carro. */
  private comida(): boolean { const k = this.tr.encargo(); return !!k && this.tr.e.encargo!.estado === 'cargado' && /harina|vino|verdura/.test(k.id); }
  elige(id: string): Dialogo {
    const e = this.tr.e, sigue = (...dice: Dicho[]): Dialogo => ({ dice, opciones: this.opciones() }), aparte = (t: string): Dicho => ({ quien: '', texto: t, audio: null }), fin = (ef: Efecto, ...dice: Dicho[]): Dialogo => { this.g = null; return { dice, opciones: [], efecto: ef }; };
    if (this.fase === 'oficial') return this.conOficial(id, sigue, fin, aparte);
    if (id === 'huye') { const h = this.huir(); return fin(h.preso ? 'preso' : 'sigue', aparte(h.texto)); }
    if (id === 'ofrece-vino') { e.cosas.vino!--; this.hecho.add('vino'); this.animo -= .2; return sigue(this.l(this.nac('vino'))); }
    if (id === 'ofrece-pan') { e.cosas.pan!--; this.hecho.add('pan'); this.animo -= .22; return sigue(this.l(this.nac('pan'))); }
    if (id === 'papel' || id === 'no-entiendo') { if (id === 'papel') this.animo -= .08; else this.animo += .1; this.fase = 'mira'; const reves = this.az(3) < .3; return sigue(...(id === 'papel' && reves ? [aparte('Lo mira del revés. Hace como que lee.')] : []), this.l(this.nac('mira')), ...(this.comida() ? [this.l(this.nac('huele'))] : [])); }
    if (id === 'dinero') { e.bolsa -= 10; this.hecho.add('dinero'); this.animo -= this.az(4) < .75 ? .24 : -.06; return sigue(this.az(4) < .75 ? aparte('Se guarda las monedas sin mirarte.') : this.l(this.nac('ofendido'))); }
    if (id === 'protesta') { this.hecho.add('protesta'); this.animo += this.az(5) < .5 ? .15 : -.1; return sigue(this.l(this.nac(this.az(5) < .5 ? 'calla' : 'orden'))); }
    if (id === 'obedece') {
      const dice: Dicho[] = []; if (this.comida()) { const k = this.tr.e.encargo!; if (this.az(6) < .55 + this.animo * .4) { k.roto = Math.min(1, k.roto + .5); dice.push(aparte('Bajan la mitad de la carga. Uno te sostiene la mirada; el otro no.')); } }
      else if (e.cosas.queso && this.az(6) < .5) { e.cosas.queso--; dice.push(aparte('El queso ya no está en la alforja.')); }
      const p = this.quiere(); if (!p.length) { return fin('sigue', ...dice, this.l(this.nac('pasa'))); } this.pide = p; this.fase = 'fallo'; return sigue(...dice, this.l(this.nac(p.includes('carro') ? 'requisa-carro' : p[0] === 'mula' ? 'requisa-mula' : 'requisa-caballo')));
    }
    if (id === 'suplica') { this.hecho.add('suplica'); if (this.az(7) < .3 && this.pide.length > 1) { this.pide = ['caballo'].filter(() => !this.q.sin.caballo) as 'caballo'[]; if (!this.pide.length) this.pide = ['mula']; return sigue(this.l(this.nac('ablanda'))); } return sigue(this.l(this.nac('calla'))); }
    if (id === 'dinero-mucho') { e.bolsa -= 25; this.hecho.add('dinero'); if (this.az(8) < .5) return fin('sigue', aparte('Cuenta las monedas. Mira a los lados. Hace un gesto con la barbilla: fuera.')); return sigue(aparte('Se guarda el dinero. Y no suelta la rienda.')); }
    if (id === 'recibo') { this.e.recibo = this.g?.d.nacion !== 'francia' || this.az(9) < .65; return fin('requisa', this.e.recibo ? this.l(this.nac('recibo')) : this.l(this.nac('sin-recibo'))); }
    if (id === 'bagaje') return fin('bagaje', this.l(this.nac('bagaje')));
    throw new Error(`opción desconocida: ${id}`);
  }
  private nac(k: string): string { const n = this.g?.d.nacion ?? 'francia', p = n === 'francia' ? 'fr' : n === 'aliados' ? 'in' : 'pt'; return this.d.lineas[`${p}-${k}`] ? `${p}-${k}` : this.d.lineas[`in-${k}`] && p === 'pt' ? `in-${k}` : `fr-${k}`; }
  /** Qué quieren quedarse. La primera vez solo miran: el arriero aprende cómo va esto. */
  private quiere(): ('mula' | 'caballo' | 'carro')[] {
    const q = this.q; if (this.e.altos <= 1 || q.sin.mula && q.sin.caballo) return []; const fuerte = this.tp.campamento() ? .12 : -.08, n = this.g!.d.nacion === 'francia' ? .05 : -.15, x = this.animo + fuerte + n, u = this.az(10), coja = this.tr.e.mala !== null; if (u > x) return [];
    const conCarro = q.c.enganchada && !q.sin.carro && !coja; if (conCarro && u < x * .55) return ['mula', 'carro']; if (!q.sin.caballo && this.cerca(q.caballo) && u < x * .85) return ['caballo']; if (!q.sin.mula && !coja && this.cerca(q.mula)) return ['mula']; return !q.sin.caballo && this.cerca(q.caballo) ? ['caballo'] : [];
  }
  private cerca(b: Bestia): boolean { return !this.q.guardados && Math.hypot(b.x - this.q.ar.x, b.y - this.q.ar.y) < 25; }
  /** Salir corriendo. A caballo hay más suerte que en carro. */
  huir(): { preso: boolean; texto: string } { const a = this.q.ar, s = a.montado ? .68 : a.enCarro ? .2 : .45, u = azar(Math.floor(this.r.t * 10), 1450); if (u < s) { this.tr.recordar('lucas', 'huyó de la tropa', -.3); return { preso: false, texto: 'Un tiro. Otro. Pasan altos. Nadie corre detrás: hace demasiado calor.' }; } return { preso: true, texto: 'Te alcanzan en la primera esquina. El primer culatazo no lo ves venir.' }; }
  /** Una noche encerrado. Se llevan la mitad del dinero y, si quieren, un animal. */
  preso(bestias: Bestia[]): Salto {
    const t = this.r.t, h = this.r.hora < 5 ? 7 - this.r.hora : 31 - this.r.hora, textos = ['Pasas la noche en la panera del concejo, con otros tres. Uno reza.']; const n = Math.floor(this.tr.e.bolsa / 2); this.tr.e.bolsa -= n; while (this.r.t < t + h - 1e-6) { this.r.t = Math.min(t + h, this.r.t + 1); for (const b of bestias) b.vivir(1, 60, 0, 1); textos.push(...this.tr.paso()); }
    textos.push(n ? `Por la mañana te echan a la calle. Te faltan ${Trato.reales(n)} y te duele todo.` : 'Por la mañana te echan a la calle. Te duele todo.'); if (!this.q.sin.mula && !this.q.guardados && this.az(12) < .6) { this.requisa(['mula']); textos.push('La mula no está donde la dejaste.'); } return { horas: h, cortado: false, textos };
  }
  /** Se quedan con ello. Si hay campamento, allí va; si no, se lo llevan. */
  requisa(que: ('mula' | 'caballo' | 'carro')[] = this.pide): string {
    const q = this.q, campo = this.tp.campamento(), sitio = campo ? 'campo' : 'lejos', t = this.r.t, l: string[] = [];
    if (que.includes('mula') && !q.sin.mula) { const m = q.mula, f = this.ma.ficha(m); this.e.mula = { t, capa: m.capa, nombre: f?.nombre ?? 'Tu mula', sitio }; if (f) this.ma.quita(m); else q.pierde(m); l.push('la mula'); }
    if (que.includes('caballo') && !q.sin.caballo) { const m = q.caballo; this.e.caballo = { t, capa: m.capa, sitio }; if (this.ma.ficha(m)) this.ma.quita(m); else q.pierde(m); l.push('el caballo'); }
    if (que.includes('carro') && !q.sin.carro) { this.e.carro = { t, sitio }; q.sin.carro = true; q.c.enganchada = false; q.atado = false; q.ar.enCarro = false; const k = this.tr.encargo(); if (k && this.tr.e.encargo!.estado === 'cargado') { this.tr.recordar(k.de, 'se lo quitó la tropa', this.e.recibo ? -.1 : -.5); this.tr.e.encargo = null; this.tr.e.hechos[k.id] = t; this.c.carga = Math.max(0, this.c.carga - k.kg); } l.push('el carro'); }
    this.coloca(); this.e.suelta = -1; return `Se llevan ${l.join(' y ')}.${campo ? ' Van hacia las eras, al campamento.' : ''}`;
  }
  /** Pone en el campamento lo que tienen allí. */
  coloca(): void {
    const e = this.e, [x, y] = this.tp.d.campamento.caballos, [u, v] = this.tp.d.campamento.bagaje; for (const [k, n] of [['mula', 0], ['caballo', 1]] as const) { const s = e[k], id = `tropa-${k}`, ya = this.ma.por(id); if (s?.sitio !== 'campo') { if (ya && this.ma.ficha(ya)!.dueno === 'tropa') this.ma.quita(ya); continue; } if (ya) { this.ma.ficha(ya)!.dueno = 'tropa'; continue; } const b = this.ma.mio(id, k, s.capa, k === 'mula' ? 'Tu mula' : 'Tu caballo', x + 1.5 + n * 2.4, y - 5, 1.2), f = this.ma.ficha(b)!; f.mio = false; f.dueno = 'tropa'; b.confianza = .6; }
    if (this.q.sin.carro && e.carro) { const [X, Y] = e.carro.sitio === 'lejos' ? [-930, -1930] : [u, v], c = this.c; c.x = X; c.y = Y; c.a = .4; c.v = c.w = 0; c.marcha = 0; c.enganchada = false; c.asentar(1); }
  }
  /** Ir con ellos de bagaje: dos días, y casi siempre se vuelve con todo. */
  bagaje(bestias: Bestia[]): Salto {
    const t = this.r.t, fin = (this.r.dia + 2) * 24 + 12, textos = ['Te cargan sacos de galleta y dos enfermos. Vas en medio de la columna, comiendo su polvo.']; const pas: string[] = []; while (this.r.t < fin - 1e-6) { this.r.t = Math.min(fin, this.r.t + 1); for (const b of bestias) b.vivir(1, 60, .6, 1); pas.push(...this.tr.paso()); } for (const b of bestias) { b.energia = .25; b.sed = .5; }
    if (this.az(13) < .22 && !this.q.sin.caballo) { const m = this.q.caballo; if (this.ma.ficha(m)) this.ma.quita(m); else this.q.pierde(m); textos.push('La segunda noche te falta el caballo. Nadie ha visto nada.'); } else textos.push('Al segundo día uno dice «va-t’en» y señala el camino. Vuelves con todo.'); if (this.g?.d.nacion !== 'francia') { this.tr.e.bolsa += 12; textos.push('Te dan un vale por doce reales. Nicasio lo coge sin preguntar.'); } textos.push(...pas.map((p) => `Mientras tanto, en la villa: ${p}`)); return { horas: this.r.t - t, cortado: false, textos };
  }
  // ---- En el campamento
  /** ¿Puedo hablar aquí con el oficial? */
  oficial(): Dialogo { this.fase = 'oficial'; this.hecho.clear(); this.quien = 'El oficial'; return { dice: [this.l(this.e.mula || this.e.caballo || this.e.carro ? 'of-que' : 'of-nada')], opciones: this.e.mula || this.e.caballo || this.e.carro ? this.opciones() : [this.op('deja')] }; }
  private conOficial(id: string, sigue: (...d: Dicho[]) => Dialogo, fin: (e: Efecto, ...d: Dicho[]) => Dialogo, aparte: (t: string) => Dicho): Dialogo {
    this.hecho.add(id); if (id === 'deja') return fin('sigue'); if (id === 'reclama') { if (azar(this.r.dia, 1460) < .45) { this.e.recibo = false; return fin('sigue', this.l('of-si'), aparte(this.devuelve())); } return sigue(this.l('of-manana')); }
    if (id === 'paga') { this.tr.e.bolsa -= 40; if (azar(this.r.dia, 1461) < .7) return fin('sigue', this.l('of-cuarenta'), aparte(this.devuelve())); return sigue(aparte('Se guarda los cuarenta reales. «Demain», dice. Mañana.')); }
    if (id === 'trabaja') { const t = this.r.t; this.r.t = Math.max(t + 5, (this.r.dia + (this.r.hora > 15 ? 1 : 0)) * 24 + 20); const s: Salto = { horas: this.r.t - t, cortado: false, textos: ['Acarreas agua y leña hasta que se pone el sol. No te dan de comer.'] }; if (azar(this.r.dia, 1462) < .6) s.textos.push(this.devuelve(this.e.mula ? 'mula' : undefined)); else s.textos.push('El oficial ha salido. Que vuelvas.'); return { dice: [], opciones: [], salto: s }; } throw new Error(id);
  }
  /** Me devuelven lo que tienen en el campamento, todo o una cosa. */
  devuelve(solo?: 'mula'): string {
    const e = this.e, l: string[] = [], [u, v] = this.tp.d.campamento.bagaje; for (const k of ['mula', 'caballo'] as const) { const s = e[k]; if (!s || s.sitio !== 'campo' || solo && k !== solo) continue; const b = this.ma.por(`tropa-${k}`); if (b) { this.recobra(b, k); l.push(k === 'mula' ? 'la mula, con una matadura en el lomo' : 'el caballo, más flaco'); b.energia = .3; } }
    if (!solo && e.carro?.sitio === 'campo') { this.q.sin.carro = false; e.carro = null; this.c.x = u; this.c.y = v; l.push('el carro'); } return l.length ? `Te devuelven ${l.join(' y ')}.` : 'Allí ya no queda nada tuyo.';
  }
  private recobra(b: Bestia, k: 'mula' | 'caballo'): void { const f = this.ma.ficha(b)!; f.mio = true; f.dueno = ''; f.hurto = f.hasta = -1; f.id = `mia-${k}-${Math.round(this.r.t)}`; this.e[k] = null; if (k === 'mula' && this.q.sin.mula) { this.q.cambiaTiro(b); this.q.c.enganchada = false; } else if (k === 'caballo' && this.q.sin.caballo) { const i = this.q.otras.indexOf(b); if (i >= 0) this.q.otras.splice(i, 1); this.q.caballo = b; this.q.sin.caballo = false; } }
  /** Coger del campamento lo que es mío. De día no; de noche, según los centinelas. */
  permiso(b: Bestia): string | null | undefined { const f = this.ma.ficha(b); if (f?.dueno !== 'tropa') return undefined; if (this.r.hora > 4.4 && this.r.hora < 21.6) return 'Un centinela no te quita ojo. De día, ni pensarlo.'; if (f.hurto < 0) { f.hurto = this.r.t; return 'Está atada corta. Suelta el nudo despacio. Otra vez, y nos vamos.'; } return null; }
  /** Lo que dice un soldado cualquiera si le hablo. */
  frase(f: { nacion?: string; n: number; gesto: string; cuerpo?: string }, vez: number): Dicho { const n = f.gesto === 'cojea' ? 'herido' : f.nacion ?? 'francia', l = Object.keys(this.d.lineas).filter((k) => k.startsWith(`sol-${n}-`)), quien = n === 'herido' ? 'Un herido' : n === 'partida' ? 'Un hombre armado' : n === 'aliados' ? 'Un soldado inglés' : n === 'portugal' ? 'Un soldado portugués' : f.cuerpo === 'oficial' ? 'Un oficial francés' : 'Un soldado francés'; return this.l(l[(f.n + vez) % l.length], quien); }
  // ---- Con los vecinos
  private tiene(id: string): { b: Bestia; precio: number }[] { return this.ma.de(id).map((b) => ({ b, precio: this.d.precios[this.momento][b.tipo] })).slice(0, 2); }
  /** Lo que se puede tratar con esta persona sobre animales, carro o jornal. */
  raiz(q: Quien): Opcion[] {
    if (!q.id || this.tr.libre) return []; const o: Opcion[] = [], n = this.tr.nivel(q.id), e = this.e; if (n === 'rechazo') return []; if (this.tiene(q.id).length) o.push(this.op('g:animales')); if (q.id === 'hilario' && (this.q.sin.carro && e.carro?.sitio !== 'campo' || e.carro?.sitio === 'roto')) o.push(this.op('g:carro', `${this.d.lineas['yo-g:carro'].texto} (${Trato.reales(this.precioCarro())})`));
    if (e.deuda && q.id === e.acreedor && this.tr.e.bolsa >= 10) o.push(this.op('g:paga', `Vengo a pagarte. (Debes ${Trato.reales(e.deuda)})`)); if (this.d.jornaleros.includes(q.id) && this.r.hora > 5 && this.r.hora < 11 && this.r.fecha.getUTCDay() !== 0) o.push(this.op('g:jornal')); if ((q.id === 'lucas' || q.id === 'don-ramon') && (e.mula?.sitio === 'campo' || e.carro?.sitio === 'campo') && e.interceden < 0) o.push(this.op('g:intercede')); return o;
  }
  private precioCarro(): number { return this.d.precios[this.momento][this.e.carro?.sitio === 'roto' ? 'rueda' : 'carro']; }
  private trata: Bestia | null = null;
  /** Devuelve null si la opción no es suya. */
  vecino(id: string, q: Quien): (Paso & { salto?: Salto }) | null {
    if (!id.startsWith('g:')) return null; const e = this.e, tr = this.tr, a = (k: string): Dicho => this.l(k, q.nombre), sub = (dice: Dicho[], o: Opcion[]): Paso => ({ dice, opciones: [...o, { id: 'otra', texto: this.d.lineas['yo-otra'].texto }] }), T = this.tiene(q.id), n = tr.nivel(q.id);
    if (id === 'g:animales') return sub([a('ve-animales')], T.map(({ b }, i) => ({ id: `g:a${i}`, texto: this.ma.ficha(b)!.nombre })));
    if (/^g:a\d$/.test(id)) { const k = T[Number(id[3])]; this.trata = k.b; const o: Opcion[] = [{ id: 'g:presta', texto: this.d.lineas['yo-g:presta'].texto }, { id: 'g:compra', texto: `${this.d.lineas['yo-g:compra'].texto} (${Trato.reales(k.precio)})` }]; if (n === 'confianza' && !e.deuda) o.push({ id: 'g:fia', texto: `${this.d.lineas['yo-g:fia'].texto} (${Trato.reales(Math.ceil(k.precio / 5))} ahora)` }); return sub([], o); }
    const b = this.trata, f = b && this.ma.ficha(b), precio = b ? this.d.precios[this.momento][b.tipo] : 0;
    if (id === 'g:presta') { if (!b || n === 'desconfianza' && b.tipo !== 'burro' || n === 'desconfianza' && this.r.t - e.pedido < 24) return sub([a('ve-no-presta')], []); e.pedido = this.r.t; if (n === 'desconfianza' && !this.q.sin.mula) return sub([a('ve-no-presta')], []); this.ma.presta(b, (this.r.dia + 1) * 24 + 21); return sub([a('ve-presta')], []); }
    if (id === 'g:compra') { if (!b) return null; if (tr.e.bolsa < precio) return sub([a('ve-caro')], []); tr.e.bolsa -= precio; this.adquiere(b); tr.recordar(q.id, 'trato de animal', .8); return sub([a('ve-trato')], []); }
    if (id === 'g:fia') { const p = Math.ceil(precio / 5); if (!b || !f) return null; if (tr.e.bolsa < p) return sub([a('ve-caro')], []); tr.e.bolsa -= p; e.deuda = precio - p; e.vence = this.r.t + 24 * 20; e.acreedor = q.id; this.adquiere(b); return sub([a('ve-fia')], []); }
    if (id === 'g:paga') { const p = Math.min(e.deuda, Math.floor(tr.e.bolsa)); tr.e.bolsa -= p; e.deuda -= p; if (!e.deuda) tr.recordar(q.id, 'pagó lo que debía', 1); return sub([a(e.deuda ? 've-a-cuenta' : 've-pagado')], []); }
    if (id === 'g:carro') { const p = this.precioCarro(), roto = e.carro?.sitio === 'roto'; if (tr.e.bolsa < p) { if (n === 'desconfianza' || e.deuda) return sub([a('ve-caro')], []); e.deuda = p; e.vence = this.r.t + 24 * 20; e.acreedor = q.id; } else tr.e.bolsa -= p; e.carro = null; this.q.sin.carro = false; this.q.c.enganchada = false; if (!roto) this.nuevoCarro = true; return sub([a(roto ? 've-rueda' : 've-carro')], []); }
    if (id === 'g:jornal') { const t = this.r.t, h = 19 - this.r.hora, textos = [this.momento === '1808-mayo' ? 'Escardas trigo hasta que se pone el sol.' : 'Siegas hasta que no ves la hoz.']; while (this.r.t < t + h - 1e-6) { this.r.t = Math.min(t + h, this.r.t + 1); textos.push(...tr.paso()); } const p = this.d.precios[this.momento].jornal; tr.e.bolsa += p; tr.e.cosas.pan = (tr.e.cosas.pan ?? 0) + 1; tr.recordar(q.id, 'echó un jornal', .7); textos.push(`Te pagan ${Trato.reales(p)} y un pan.`); return { dice: [], opciones: [], salto: { horas: h, cortado: false, textos } }; }
    if (id === 'g:intercede') { e.interceden = this.r.t + 16; return sub([a('ve-intercede')], []); } return null;
  }
  /** Hay carro nuevo y hay que ponerlo en su sitio. */ nuevoCarro = false;
  private adquiere(b: Bestia): void { this.ma.compra(b); if (b.tipo === 'mula' && this.q.sin.mula) { this.q.cambiaTiro(b); this.q.c.enganchada = false; } else if (b.tipo === 'caballo' && this.q.sin.caballo) { const i = this.q.otras.indexOf(b); if (i >= 0) this.q.otras.splice(i, 1); this.q.caballo = b; this.q.sin.caballo = false; } }
  // ---- El paso de los días
  /** Se llama a menudo y en cada hora de un salto. Devuelve lo que hay que decir. */
  paso(sitioSuelta: () => [number, number]): string[] {
    if (this.tr.libre) return []; const e = this.e, t = this.r.t, o: string[] = [], hay = this.tp.campamento(t); e.visto = [...this.tp.visto];
    if (e.interceden >= 0 && t > e.interceden) { e.interceden = -1; if (hay && azar(this.r.dia, 1470) < .5) o.push(`Han hablado por ti. ${this.devuelve()}`); else if (hay) o.push('Lucas ha hablado con el oficial. Que no hay nada que hacer.'); }
    if (!hay) { // Se han ido: los animales, con ellos; el carro, tirado y con la rueda partida
      for (const k of ['mula', 'caballo'] as const) if (e[k]?.sitio === 'campo') { e[k]!.sitio = 'lejos'; e[k]!.t = t; const b = this.ma.por(`tropa-${k}`); if (b) { if (this.ma.ficha(b)!.hurto >= 0 && Math.hypot(b.x - this.tp.d.campamento.en[0], b.y - this.tp.d.campamento.en[1]) > 45) this.recobra(b, k); else { this.ma.quita(b); o.push(k === 'mula' ? 'Se han ido, y la mula con ellos.' : 'Se han ido, y el caballo con ellos.'); } } }
      if (e.carro?.sitio === 'campo') { e.carro.sitio = 'roto'; o.push('En las eras ha quedado tu carro, con una rueda partida. Hilario podría arreglarlo.'); }
    } else for (const k of ['mula', 'caballo'] as const) { const b = e[k]?.sitio === 'campo' ? this.ma.por(`tropa-${k}`) : undefined; if (b && this.ma.ficha(b)!.hurto >= 0 && Math.hypot(b.x - this.tp.d.campamento.en[0], b.y - this.tp.d.campamento.en[1]) > 75) { this.recobra(b, k); o.push('Nadie os sigue. Ya es otra vez tuya, si no te ven con ella.'); this.tp.visto.clear(); } }
    // Con el tiempo aparece siempre un animal suelto
    if (this.q.sin.mula && e.mula?.sitio === 'lejos' && e.suelta < 0 && t - e.mula.t > 72) { e.suelta = t; const [x, y] = sitioSuelta(), b = this.ma.mio(`suelta-${Math.round(t)}`, 'mula', 3, 'Una mula con hierro de tropa', x, y, 1); b.energia = .35; b.sed = .6; b.confianza = .15; o.push('Dicen que anda una mula suelta por las eras, con hierro de tropa y sin nadie.'); }
    if (e.deuda && t > e.vence) { e.vence = t + 24 * 15; this.tr.recordar(e.acreedor!, 'no paga lo que debe', -1.6); o.push('Ha vencido lo que debes. En la plaza se comenta.'); }
    return o;
  }
  /** Una noche de cuadra con tropa en la villa: a veces falta un animal por la mañana. */
  noche(): string { if (this.tr.libre || !this.tp.campamento() || azar(this.r.dia, 1480) > .16) return ''; if (this.q.sin.mula) return ''; this.requisa(['mula']); return 'Golpes en el portón. Entran tres con un farol y sacan la mula. Teresa no ha podido hacer nada.'; }
  guarda(): EstadoGuerra { return structuredClone(this.e); }
  restaura(e: EstadoGuerra | undefined): void { if (!e) return; this.e = { ...this.e, ...structuredClone(e) }; for (const [k, v] of this.e.visto) this.tp.visto.set(k, v); this.q.sin.carro = !!this.e.carro; const c = this.c, antes = [c.x, c.y, c.a]; this.coloca(); if (!this.e.carro) [c.x, c.y, c.a] = antes; }
  /** Lo que he perdido y dónde está, en una frase. */
  falta(): string { const e = this.e, l: string[] = []; for (const k of ['mula', 'caballo', 'carro'] as const) { const s = e[k]; if (s) l.push(`${k === 'mula' ? 'La mula' : k === 'caballo' ? 'El caballo' : 'El carro'} ${s.sitio === 'campo' ? 'está en el campamento' : s.sitio === 'roto' ? 'está en las eras, roto' : 'se lo llevaron'}`); } return l.length ? `${mayus(l.join('. '))}.${e.recibo ? ' Tienes un recibo.' : ''}` : ''; }
}
