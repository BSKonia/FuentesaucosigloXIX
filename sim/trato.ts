/** El trato con los vecinos: hablar, comprar, llevar cargas, dormir y viajar. No sabe nada de la pantalla. Ningún vecino enseña números: solo cambia lo que dice. */
import { azar, type Momento } from './campo.ts';
import type { Bestia } from './bestia.ts';
import type { Carro } from './carro.ts';
import type { Reloj } from './reloj.ts';
export interface Linea { texto: string; audio: string | null }
export type Cosa = 'pan' | 'vino' | 'pienso' | 'queso' | 'velas' | 'remedio';
export type Nivel = 'rechazo' | 'desconfianza' | 'costumbre' | 'confianza';
export interface DPersona { id: string; nombre?: string; fijo?: boolean; clase: string; oficio?: string; sexo?: 'h' | 'm'; edad?: [number, number]; de: string; confia: string; vende?: Cosa[] }
type Comun = Exclude<string, 'saludo'>;
export interface DDialogos { nota: string; personas: DPersona[]; comunes: { saludo: Record<Nivel, string[]> } & Record<Comun, string[] | Record<Nivel, string[]>>; mias: Record<string, string>; lineas: Record<string, Linea> }
export interface DEncargo { id: string; clase: string; de: string; desde: string; hasta: string; que: string; kg: number; pago: number; horas: number; fragil: boolean; pide: string; bien: string; mal: string }
export interface DSuceso { id: string; fecha: string; hora: number; clase: string; fichas: string[]; importante: boolean; aviso?: string; noticia: { id: string; texto: string; falsa?: string } }
export interface DTrato { nota: string; bolsa: number; precios: Record<Momento, Record<Cosa | 'noche' | 'mula', number>>; cosas: Record<Cosa, string>; cargas: Record<string, [number, number]>; salidas: Record<string, { nombre: string; calle: string; s: number; sentido: 1 | -1 }>; encargos: DEncargo[]; sucesos: DSuceso[]; lineas: Record<string, Linea> }
/** Con quién se habla. `id` vacío: alguien de paso, que saluda y poco más. */
export interface Quien { id: string; nombre: string; sexo: 'h' | 'm'; nino: boolean; semilla: number; /** Lo que despacha o sirve, si es su oficio y está en ello: una de `tiendas`, en datos/trato.json. */ sirve?: string }
export interface Recuerdo { que: string; peso: number; t: number; /** Lo vio, o se lo contaron. */ visto: boolean; dicho?: boolean }
export interface Dicho { quien: string; texto: string; audio: string | null }
export interface Opcion { id: string; texto: string }
export interface Paso { dice: Dicho[]; opciones: Opcion[] }
export interface Encargo { id: string; estado: 'aceptado' | 'cargado'; hasta: number; roto: number }
export interface EstadoTrato { bolsa: number; cosas: Partial<Record<Cosa, number>>; recuerdos: Record<string, Recuerdo[]>; oidas: string[]; contadas: string[]; mentiras: { a: string; noticia: string; t: number }[]; encargo: Encargo | null; hechos: Record<string, number>; usado: Record<string, number>; mala: number | null; corre: number }
export interface Salto { horas: number; cortado: boolean; textos: string[]; vuelve?: string }
const MAX = 8, tope = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
/** A cada persona con nombre le toca el primero del censo con su oficio, sexo y edad. */
export function reparto(d: DDialogos, gente: { id: number; oficio: string; sexo: string; edad: number }[]): Map<number, DPersona> { const o = new Map<number, DPersona>(); for (const p of d.personas) { if (p.fijo) continue; const g = gente.find((q) => !o.has(q.id) && q.oficio === p.oficio && q.sexo === p.sexo && q.edad >= p.edad![0] && q.edad <= p.edad![1]); if (!g) throw new Error(`nadie para ${p.id}`); o.set(g.id, p); } return o; }
export class Trato {
  e: EstadoTrato; /** Modo libre: sin dinero, cargas ni sobresaltos. */ libre = false; readonly d: DDialogos; readonly t: DTrato; private readonly r: Reloj; private readonly momento: Momento; mula: Bestia; /** Lo que añade la guerra: animales, carro, jornal y lo que pasa cada hora. */ guerra: { raiz: (q: Quien) => Opcion[]; vecino: (id: string, q: Quien) => (Paso & { salto?: Salto }) | null; paso: () => string[]; noche: () => string } | null = null; private readonly carro: Carro; private readonly suc: { s: DSuceso; t: number }[]; private con: Quien | null = null; private menu = '';
  /** Compras, pedidos y regalos del modo libre (sim/zurron.ts). */ tienda: { raiz: (q: Quien) => Opcion[]; elige: (id: string, q: Quien) => Paso; saludo: (q: Quien) => Dicho | null } | null = null;
  /** Junio de 1800: la villa con miedo habla de otra cosa. */ ocho: { con: unknown; abre: (q: Quien) => Paso; escoge: (id: string) => Paso } | null = null;
  /** Los animales están en la cuadra del mesón. Lo mira y lo cambia quien los lleva. */ guardados = false;
  /** Metros del carro a un lugar. Lo da quien conoce el mapa. */ lejos: (lugar: string) => number = () => 1e9;
  constructor(d: DDialogos, t: DTrato, r: Reloj, momento: Momento, mula: Bestia, carro: Carro) {
    this.d = d; this.t = t; this.r = r; this.momento = momento; this.mula = mula; this.carro = carro; const dia0 = r.fechaDe(0).getTime(), fin = momento === '1808-mayo' ? '1809' : '1813';
    this.suc = t.sucesos.map((s) => ({ s, t: (Date.parse(s.fecha + 'T00:00:00Z') - dia0) / 36e5 + s.hora })).filter((q) => q.s.fecha < fin && q.t > -72).sort((a, b) => a.t - b.t); this.e = this.nuevo();
  }
  private nuevo(): EstadoTrato { return { bolsa: this.t.bolsa, cosas: {}, recuerdos: {}, oidas: [], contadas: [], mentiras: [], encargo: null, hechos: {}, usado: {}, mala: null, corre: this.r.t }; }
  private linea(id: string, quien: string): Dicho { const l = this.d.lineas[id] ?? this.t.lineas[id]; if (!l) throw new Error(`línea desconocida: ${id}`); return { quien, ...l }; }
  private una(k: string, q: Quien, z = 0): Dicho { const l = this.d.comunes[k] as string[]; return this.linea(l[Math.floor(azar(q.semilla + z, 900 + this.r.dia + Math.floor(this.r.hora / 3)) * l.length)], q.nombre); }
  // ---- Recuerdos
  /** Lo que queda de un recuerdo: los favores se apagan en semanas; los agravios, casi nada. */
  private queda(m: Recuerdo): number { return m.peso * .5 ** ((this.r.t - m.t) / 24 / (m.peso > 0 ? 25 : 300)); }
  recordar(id: string, que: string, peso: number, visto = true): void {
    if (!id || this.libre) return; const l = this.e.recuerdos[id] ??= [], ya = l.find((m) => m.que === que); if (ya) { ya.peso = tope(this.queda(ya) + peso * (peso > 0 ? .6 : 1), -3, 2.5); ya.t = this.r.t; ya.visto ||= visto; ya.dicho = false; } else l.push({ que, peso, t: this.r.t, visto });
    if (l.length > MAX) { l.sort((a, b) => Math.abs(this.queda(b)) - Math.abs(this.queda(a))); l.length = MAX; }
  }
  private suma(id: string): number { return (this.e.recuerdos[id] ?? []).reduce((a, m) => a + this.queda(m), 0); }
  nivel(id: string): Nivel { const s = this.suma(id); return s < -1 ? 'rechazo' : s < .55 ? 'desconfianza' : s < 1.9 ? 'costumbre' : 'confianza'; }
  /** Lo sonado corre: cada seis horas, quien lo vio se lo cuenta a otros. A veces llega torcido. */
  private correr(): void {
    while (this.r.t - this.e.corre >= 6) { this.e.corre += 6; const P = this.d.personas, k = Math.floor(this.e.corre / 6); for (const [id, l] of Object.entries(this.e.recuerdos)) for (const m of l) { if (!m.visto || Math.abs(m.peso) < .8 || this.e.corre - m.t > 72 || this.e.corre < m.t) continue; const o = P[Math.floor(azar(k * 7 + id.length, 910 + m.que.length) * P.length)].id; if (o === id || (this.e.recuerdos[o] ?? []).some((q) => q.que === m.que)) continue; const mal = m.peso > 0 && azar(k, 911 + m.que.length) < .15; this.recordar(o, m.que, mal ? -.5 : m.peso * (m.peso > 0 ? .5 : .7), false); } }
    for (const q of [...this.e.mentiras]) if (this.r.t - q.t > 48) { this.e.mentiras.splice(this.e.mentiras.indexOf(q), 1); this.recordar(q.a, 'mentira', -1.7); }
  }
  // ---- Noticias
  private pasados(): { s: DSuceso; t: number }[] { return this.suc.filter((q) => q.t <= this.r.t); }
  /** Lo último que sabe alguien. Cada uno se entera a su hora, y unos pocos, mal. */
  private sabe(q: Quien): { s: DSuceso; falsa: boolean } | null { const l = this.pasados().filter((x) => x.t + azar(q.semilla, x.s.id.length + 920) * 16 - 1 <= this.r.t).reverse(); const x = l.find((k) => !this.e.contadas.includes(`${q.id || q.semilla}<${k.s.id}`)); return x ? { s: x.s, falsa: !!x.s.noticia.falsa && azar(q.semilla * 3, x.s.id.length + 930) < .28 } : null; }
  /** Lo más reciente que sé yo y esta persona todavía no. */
  private porContar(q: Quien): DSuceso | null { for (const x of this.pasados().reverse()) if (this.e.oidas.includes(x.s.id) && !this.e.contadas.includes(`${q.id}<${x.s.id}`) && !this.e.contadas.includes(`${q.id}>${x.s.id}`) && this.r.t - x.t < 240) return x.s; return null; }
  // ---- Conversación
  private usado(k: string): boolean { return this.r.t - (this.e.usado[k] ?? -1e9) < 16; }
  /** Lo que se comenta donde está el jugador, si hay algo. */ local: (() => string[] | null) | null = null;
  private usa(k: string): void { this.e.usado[k] = this.r.t; }
  private persona(id: string): DPersona | undefined { return this.d.personas.find((p) => p.id === id); }
  precio(k: Cosa | 'noche' | 'mula'): number { return this.t.precios[this.momento][k]; }
  /** Cómo se dice una cantidad: reales y medios. */
  static reales(n: number): string { const e = Math.floor(n), m = n - e >= .5; return e ? `${e} ${e === 1 ? 'real' : 'reales'}${m ? ' y medio' : ''}` : m ? 'medio real' : 'nada'; }
  private suEncargo(id: string): DEncargo | undefined { return this.e.encargo || this.libre ? undefined : this.t.encargos.find((k) => k.de === id && this.r.t - (this.e.hechos[k.id] ?? -1e9) > 72); }
  private di(id: string, q: Quien): string { return this.d.lineas[this.d.mias[id]]?.texto ?? q.nombre; }
  hablando(): Quien | null { return this.con; }
  deja(): void { this.con = null; this.menu = ''; }
  abre(q: Quien): Paso {
    this.con = q; this.menu = ''; if (this.ocho) { const r = this.ocho.abre(q); return { dice: r.dice, opciones: this.deOcho(r, q) }; } if (q.nino) return { dice: [this.una('nino', q)], opciones: this.opciones() }; { const s = q.sirve && this.tienda?.saludo(q); if (s) return { dice: [s], opciones: this.opciones() }; } if (!q.id) { const l = this.local?.(); return { dice: [l ? this.linea(l[Math.floor(azar(q.semilla, 941 + this.r.dia) * l.length)], q.nombre) : this.una('otro', q)], opciones: this.opciones() }; }
    const n = this.nivel(q.id), S = this.d.comunes.saludo[n], dice = [this.linea(S[Math.floor(azar(q.semilla, 940 + this.r.dia) * S.length)], q.nombre)], R = this.e.recuerdos[q.id] ?? [], m = R.find((x) => !x.dicho && x.que === 'mentira') ?? R.find((x) => !x.dicho && !x.visto);
    if (m) { m.dicho = true; dice.push(this.una(m.que === 'mentira' ? 'mentira' : m.peso > 0 ? 'oido-bien' : 'oido-mal', q)); } if (!this.usado(`habla-${q.id}`)) { this.usa(`habla-${q.id}`); this.recordar(q.id, 'hablamos', .3); } return { dice, opciones: this.opciones() };
  }
  private deOcho(r: Paso, q: Quien): Opcion[] { return [...r.opciones, ...(q.sirve ? this.tienda?.raiz(q) ?? [] : []), { id: 'nada', texto: 'Queda con Dios.' }]; }
  /** Junto a una cama del mesón: dormir sin buscar a la mesonera. */
  cama(): Paso { this.con = { id: 'teresa', nombre: 'Teresa', sexo: 'm', nino: false, semilla: 3 }; this.menu = 'dormir'; return { dice: [], opciones: this.opciones().filter((o) => o.id !== 'otra').concat({ id: 'nada', texto: this.di('nada', this.con) }) }; }
  private opciones(): Opcion[] {
    const q = this.con!, o: Opcion[] = [], p = this.persona(q.id), e = this.e, pon = (id: string, texto = this.di(id, q)): void => { o.push({ id, texto }); }, uso = (k: string): boolean => this.usado(`${k}-${q.id || q.semilla}`);
    if (this.menu === 'compra') { for (const c of p!.vende!) pon(`c:${c}`, `${this.t.cosas[c][0].toUpperCase()}${this.t.cosas[c].slice(1)}: ${Trato.reales(this.precio(c))}`); pon('otra'); return o; }
    if (this.menu === 'posada') { pon('dormir'); if (this.guardados) pon('sacar'); else if (this.lejos('meson') < 60) { pon('cuadra'); if (this.carro.enganchada) pon('viaje'); } pon('otra'); return o; }
    if (this.menu === 'dormir') { const x = Trato.reales(this.precio('noche')); pon('d:1', `Hasta mañana. ${x[0].toUpperCase()}${x.slice(1)}, con cuadra y pienso`); pon('d:3', 'Tres noches'); pon('d:7', 'Una semana'); pon('otra'); return o; }
    if (this.menu === 'viaje') { for (const [k, s] of Object.entries(this.t.salidas)) pon(`v:${k}`, `A ${s.nombre}. Dos días, por lo menos`); pon('otra'); return o; }
    if (this.menu === 'encargo') { pon('acepto'); pon('ahora-no'); return o; }
    const ti = this.tienda?.raiz(q) ?? []; if (!q.id) { o.push(...ti); if (!q.nino && !uso('nueva') && this.sabe(q)) pon('noticias'); pon('adios'); return o; }
    if (this.nivel(q.id) === 'rechazo') { if (e.cosas.pan && !uso('perdon')) pon('perdon'); pon('adios'); return o; }
    if (!this.libre) {
      if (q.id === 'teresa') pon('posada');
      if (q.id === 'fermin' && e.mala !== null) pon('mula', `${this.di('mula', q)} Son ${Trato.reales(this.precio('mula'))}`);
      if (p?.vende) pon('compra'); if (this.suEncargo(q.id) && !uso('trabajo')) pon('trabajo');
    }
    const g = this.guerra?.raiz(q) ?? []; o.push(...ti, ...g);
    if (!uso('nueva')) pon('noticias'); const c = this.porContar(q); if (c && !uso('cuento')) { pon('cuento', 'Traigo noticias.'); if (c.noticia.falsa && this.nivel(q.id) !== 'desconfianza') pon('exagero', 'Traigo noticias. (Exagerar)'); }
    if (!uso('de')) pon('de'); if (!this.libre && e.cosas.pan && !uso('regalo') && ['blas', 'ines', 'rosalia', 'agustina', 'tia-ursula', 'tio-justo', 'mateo', 'catalina'].includes(q.id)) o.unshift({ id: 'regalo', texto: this.di('regalo', q) }); if (!this.libre && e.cosas.vino && !uso('vino') && q.sexo === 'h') pon('vino');
    o.length = Math.min(o.length, 4); pon('adios'); return o;
  }
  /** Lo que digo. Devuelve lo que pasa; sin opciones, se acabó la charla. `salto`: hay que dejar pasar el tiempo. */
  elige(id: string): Paso & { salto?: { dias?: number; viaje?: string; hecho?: Salto }; cuadra?: boolean } {
    const q = this.con; if (!q) return { dice: [], opciones: [] }; const p = this.persona(q.id), e = this.e, yo = (k: string): string => `${k}-${q.id || q.semilla}`, sigue = (...dice: Dicho[]): Paso => { this.menu = ''; return { dice, opciones: this.opciones() }; }, a = (k: string): Dicho => this.una(k, q);
    if (id.startsWith('g:')) { const r = this.guerra!.vecino(id, q)!; if (r.salto) { this.deja(); return { dice: r.dice, opciones: [], salto: { hecho: r.salto } }; } return { dice: r.dice, opciones: r.opciones }; }
    if (id.startsWith('m:')) { const r = this.ocho!.escoge(id); if (!r.opciones.length) this.deja(); return r.opciones.length ? { dice: r.dice, opciones: [...r.opciones, { id: 'nada', texto: 'Queda con Dios.' }] } : r; } if (this.ocho && id === 'otra') { this.deja(); return { dice: [], opciones: [] }; }
    if (id.startsWith('t:')) { const r = this.tienda!.elige(id, q); if (!r.opciones.length) this.deja(); return r; }
    if (id === 'nada') { this.deja(); return { dice: [], opciones: [] }; } if (id === 'adios') { const d = a('adios'); this.deja(); return { dice: [d], opciones: [] }; } if (id === 'otra') return sigue(); if (['compra', 'dormir', 'viaje', 'posada'].includes(id)) { this.menu = id; return { dice: [], opciones: this.opciones() }; }
    if (id === 'noticias') { const s = this.sabe(q); this.usa(yo('nueva')); if (!s) { const l = this.d.comunes[e.contadas.some((c) => c.startsWith(`${q.id || q.semilla}<`)) ? 'nadamas' : this.momento === '1808-mayo' ? 'nada' : 'nadaguerra'] as string[]; return sigue(this.linea(l[Math.floor(azar(q.semilla + this.r.dia, 903) * l.length)], q.nombre)); } e.contadas.push(`${q.id || q.semilla}<${s.s.id}`); if (e.contadas.length > 400) e.contadas.splice(0, 100); if (!e.oidas.includes(s.s.id)) e.oidas.push(s.s.id); return sigue(this.linea(s.falsa ? s.s.noticia.falsa! : s.s.noticia.texto, q.nombre)); }
    if (id === 'cuento' || id === 'exagero') { const s = this.porContar(q)!; this.usa(yo('cuento')); e.contadas.push(`${q.id}>${s.id}`); const mia = this.linea(id === 'exagero' ? s.noticia.falsa! : s.noticia.texto, 'Tú'); if (id === 'exagero') e.mentiras.push({ a: q.id, noticia: s.id, t: this.r.t }); this.recordar(q.id, 'noticias', .45); return sigue(mia, a(id === 'exagero' ? 'duda' : 'oye')); }
    if (id === 'de') { this.usa(yo('de')); const c = this.nivel(q.id) === 'confianza' || this.libre && this.usado(yo('ya')); this.usa(yo('ya')); if (c) this.recordar(q.id, 'confidencia', .2); return sigue(this.linea(c ? p!.confia : p!.de, q.nombre)); }
    if (id === 'regalo' || id === 'perdon') { e.cosas.pan!--; this.usa(yo(id)); this.recordar(q.id, id === 'regalo' ? 'me trajo pan' : 'pidió perdón', id === 'regalo' ? 1.1 : .9); return sigue(a(id === 'regalo' ? 'gracias' : 'perdon')); }
    if (id === 'vino') { e.cosas.vino!--; this.usa(yo('vino')); this.recordar(q.id, 'me convidó', .7); return sigue(a('gracias')); }
    if (id === 'trabajo') { this.usa(yo('trabajo')); this.menu = 'encargo'; return { dice: [this.linea(this.suEncargo(q.id)!.pide, q.nombre), { quien: '', texto: `Paga ${Trato.reales(this.suEncargo(q.id)!.pago)}.`, audio: null }], opciones: this.opciones() }; }
    if (id === 'acepto') { const k = this.suEncargo(q.id)!; e.encargo = { id: k.id, estado: 'aceptado', hasta: this.r.t + k.horas, roto: 0 }; return sigue(a('gracias')); } if (id === 'ahora-no') return sigue();
    if (id === 'cuadra' || id === 'sacar') return { ...sigue(this.linea(id === 'cuadra' ? 'teresa-cuadra' : 'teresa-saca', q.nombre)), cuadra: id === 'cuadra' };
    if (id === 'mula') { const c = this.precio('mula'); if (e.bolsa < c) return sigue(a('pobre')); e.bolsa -= c; e.mala = null; this.recordar(q.id, 'pagó el herraje', .3); return sigue(this.linea('fermin-herraje', q.nombre)); }
    if (id.startsWith('c:')) { const c = id.slice(2) as Cosa, v = this.precio(c); if (e.bolsa < v) return sigue(a('pobre')); e.bolsa -= v; e.cosas[c] = (e.cosas[c] ?? 0) + 1; if (!this.usado(yo('compró'))) { this.usa(yo('compró')); this.recordar(q.id, 'me compra', .3); } this.menu = 'compra'; return { dice: [a('compra')], opciones: this.opciones() }; }
    if (id.startsWith('d:')) { const n = Number(id.slice(2)); if (e.bolsa < this.precio('noche')) { this.recordar(q.id, 'durmió en la paja', .1); const d = this.linea('teresa-paja', q.nombre); this.deja(); return { dice: [d], opciones: [], salto: { dias: 1 } }; } this.deja(); return { dice: [], opciones: [], salto: { dias: n } }; }
    if (id.startsWith('v:')) { if (e.mala !== null) return sigue(this.linea('teresa-coja', q.nombre)); this.deja(); return { dice: [], opciones: [], salto: { viaje: id.slice(2) } }; }
    throw new Error(`opción desconocida: ${id}`);
  }
  // ---- Cargas
  encargo(): DEncargo | null { return this.e.encargo ? this.t.encargos.find((k) => k.id === this.e.encargo!.id)! : null; }
  /** Qué se puede hacer aquí con la carga, si hay algo. */
  carga(): { que: 'cargar' | 'descargar'; texto: string } | null { const k = this.encargo(); if (!k) return null; if (this.e.encargo!.estado === 'aceptado') return this.lejos(k.desde) < 16 ? { que: 'cargar', texto: `cargar ${k.que}` } : null; return !k.hasta.startsWith('viaje') && this.lejos(k.hasta) < 16 ? { que: 'descargar', texto: `descargar ${k.que}` } : null; }
  cargar(): string { const k = this.encargo()!, e = this.e.encargo!; e.estado = 'cargado'; this.carro.carga += k.kg; return `Cargas ${k.que}.${k.hasta === 'viaje:toro' ? ' Van a Toro.' : k.hasta === 'viaje:salamanca' ? ' Van a Salamanca.' : ''}`; }
  /** Un golpe con la carga puesta. Devuelve lo que se oye. */
  golpe(fuerte: boolean): string { const k = this.encargo(), e = this.e.encargo; if (!k?.fragil || e!.estado !== 'cargado' || e!.roto >= 1) return ''; e!.roto = Math.min(1, e!.roto + (fuerte ? .34 : .17)); return e!.roto >= 1 ? 'No queda un cántaro entero.' : 'Se ha roto alguno.'; }
  descargar(): string {
    const k = this.encargo()!, e = this.e.encargo!, tarde = this.r.t > e.hasta, bien = e.roto < .3 && !tarde, paga = Math.round(k.pago * (tarde ? .5 : 1) * (1 - e.roto) * 2) / 2; this.carro.carga -= k.kg; this.e.bolsa += paga; this.e.hechos[k.id] = this.r.t; this.e.encargo = null; this.recordar(k.de, bien ? k.bien : k.mal, bien ? 1.3 : e.roto >= 1 ? -1.2 : -.35);
    return `${bien ? 'Está todo.' : tarde && e.roto ? 'Tarde y roto.' : tarde ? 'Llega tarde.' : 'Falta género.'} ${paga ? `Te pagan ${Trato.reales(paga)}.` : 'No te pagan nada.'}`;
  }
  /** Ni entregada ni devuelta: a los dos días del plazo, es un robo. */
  private plazo(): string { const k = this.encargo(), e = this.e.encargo; if (!k || this.r.t < e!.hasta + (e!.estado === 'cargado' ? 48 : 0)) return ''; const robo = e!.estado === 'cargado'; if (robo) this.carro.carga -= k.kg; this.e.encargo = null; this.e.hechos[k.id] = this.r.t; this.recordar(k.de, k.mal, robo ? -2.4 : -.7); return robo ? `Vienen a por ${k.que}. Se lo llevan sin mirarte.` : `Ya es tarde para lo de ${k.que}. Lo ha llevado otro.`; }
  /** Usar algo de la alforja con la mula o el caballo. */
  darPienso(b: Bestia): string { if (!this.e.cosas.pienso) return ''; this.e.cosas.pienso--; b.energia = Math.min(1, b.energia + .3); b.confianza = Math.min(1, b.confianza + .05); b.come = 6; return b.tipo === 'mula' ? 'Come despacio, sin dejar de mirarte.' : 'Mete el morro hasta el fondo.'; }
  curar(): string { if (this.e.mala === null || !this.e.cosas.remedio) return ''; this.e.cosas.remedio--; this.e.mala = null; this.mula.confianza = Math.min(1, this.mula.confianza + .08); return 'Le das el ungüento. Mañana pisará mejor.'; }
  // ---- El tiempo
  private anterior = NaN;
  /** Se llama en cada cuadro y en cada hora de un salto. Devuelve lo que acaba de pasar. */
  paso(): string[] {
    const o: string[] = [], t = this.r.t; this.correr(); if (this.libre) { this.anterior = t; return o; } if (!Number.isNaN(this.anterior)) for (const s of this.suc) if (s.t > this.anterior && s.t <= t && s.s.aviso) { o.push(s.s.aviso); if (!this.e.oidas.includes(s.s.id)) this.e.oidas.push(s.s.id); } this.anterior = t; const p = this.plazo(); if (p) o.push(p); if (this.guerra) o.push(...this.guerra.paso());
    if (this.e.mala !== null) { this.mula.energia = Math.min(this.mula.energia, .3); if (t - this.e.mala > 96) this.e.mala = null; } return o;
  }
  /** Deja pasar el tiempo hora a hora, con las mismas reglas. Se corta si pasa algo importante. */
  private horas(hasta: number, bestias: Bestia[], cada: (h: number) => string): Salto {
    const ini = this.r.t, textos: string[] = []; while (this.r.t < hasta - 1e-6) { this.r.t = Math.min(hasta, this.r.t + 1); for (const b of bestias) { b.vivir(1, 60, 0, 1); if (this.r.hora < 8) { b.sed = Math.min(b.sed, .15); } } const l = this.paso(), c = cada(this.r.hora); if (c) l.push(c); if (l.length) { textos.push(...l); return { horas: this.r.t - ini, cortado: this.r.t < hasta - 1e-6, textos }; } } return { horas: this.r.t - ini, cortado: false, textos };
  }
  /** Quedarse en el mesón `n` noches, hasta las seis y media de la mañana. */
  quedarse(n: number, bestias: Bestia[]): Salto {
    const t = this.r.t, r = this.r; r.lento = false; let cob = -1; const h = r.hora < 4 ? 6.5 - r.hora : 30.5 - r.hora;
    return this.horas(t + h + (n - 1) * 24, bestias, (hora) => { const d = Math.floor((r.t + 6) / 24); if (hora >= 22 || hora < 4) { if (d !== cob) { cob = d; const c = this.precio('noche'); if (this.e.bolsa >= c) this.e.bolsa -= c; else if (n > 1 && r.t - t > 12) return 'Se te ha acabado el dinero. Teresa no dice nada, pero ha recogido la manta.'; for (const b of bestias) b.energia = Math.min(1, b.energia + .5); const g = this.guerra?.noche(); if (g) return g; } } if (this.e.mala === null && Math.floor(hora) === 5 && azar(r.dia, 951) < .06) { this.e.mala = r.t; return 'La mula apoya mal una mano. Está coja.'; } return ''; });
  }
  /** Ir y volver. Dos días como poco; con carga, barro o tropas, hasta cinco. */
  viaje(a: string, bestias: Bestia[]): Salto {
    const r = this.r, k = this.encargo(), lleva = this.e.encargo?.estado === 'cargado' && k?.hasta === `viaje:${a}`, dias = Math.min(5, 2 + (lleva && azar(r.dia, 961) < .5 ? 1 : 0) + (this.momento !== '1808-mayo' ? Math.floor(azar(r.dia, 962) * 2.6) : 0)), ini = r.t, n = this.t.salidas[a].nombre; r.lento = false;
    const pasado: string[] = [], fin = (r.dia + dias) * 24 + 17.5; while (r.t < fin - 1e-6) { r.t = Math.min(fin, r.t + 1); for (const b of bestias) b.vivir(1, 60, 0, 1); pasado.push(...this.paso()); }   // de viaje no se corta: lo que ocurre en la villa se sabe al volver
    this.e.bolsa = Math.max(0, this.e.bolsa - this.precio('noche') * (dias - 1)); for (const b of bestias) { b.energia = .45; b.sed = .6; } const textos = [`${['', '', 'Dos', 'Tres', 'Cuatro', 'Cinco'][dias]} días de camino, a ${n} y vuelta.`, ...(dias > 3 ? ['Os hicieron parar dos veces, a mirar el carro.'] : dias > 2 ? ['El barro os costó un día.'] : ['El camino estaba seco.'])];
    if (lleva) { const tarde = r.t - 20 > this.e.encargo!.hasta, paga = tarde ? k!.pago / 2 : k!.pago; this.carro.carga -= k!.kg; this.e.bolsa += paga; this.e.hechos[k!.id] = r.t; this.e.encargo = null; this.recordar(k!.de, tarde ? k!.mal : k!.bien, tarde ? -.4 : 1.5); textos.push(`Entregaste ${k!.que}. Te pagaron ${Trato.reales(paga)}.`); } else { this.e.bolsa += 5; textos.push('A la vuelta trajiste dos bultos. Cinco reales de porte.'); }
    for (const x of this.pasados()) if (x.t < ini + dias * 12 && x.t > ini - 200 && !this.e.oidas.includes(x.s.id)) this.e.oidas.push(x.s.id); textos.push(...pasado.map((p) => `Mientras tanto, en la villa: ${p}`)); return { horas: r.t - ini, cortado: false, textos, vuelve: a };
  }
  /** Lo que llevo encima, en palabras. */
  llevo(): string { const c = Object.entries(this.e.cosas).filter(([, n]) => n).map(([k, n]) => n === 1 ? this.t.cosas[k as Cosa] : `${this.t.cosas[k as Cosa].replace(/^(un|una|unas) /, '')} (${n})`), k = this.encargo(); return `Llevas ${Trato.reales(this.e.bolsa)}${c.length ? `, ${c.join(', ')}` : ''}.${k ? ` En el carro, ${this.e.encargo!.estado === 'cargado' ? k.que : 'sitio para ' + k.que}.` : ''}`; }
  // ---- Guardar
  guarda(): EstadoTrato { return structuredClone(this.e); }
  restaura(e: EstadoTrato): void { this.e = { ...this.nuevo(), ...structuredClone(e) }; this.anterior = this.r.t; }
}
