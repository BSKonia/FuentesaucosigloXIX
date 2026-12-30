/** Lo que se ve y se oye del trato: hablar, cargar, dormir, viajar y guardar. Las reglas están en sim/trato.ts. */
import type { Arriero } from '../sim/arriero.ts';
import type { Momento } from '../sim/campo.ts';
import type { Carro } from '../sim/carro.ts';
import type { Cuadra } from '../sim/cuadra.ts';
import type { CasasAbiertas } from '../sim/interiores.ts';
import type { Mapa } from '../sim/mapa.ts';
import type { Multitud } from '../sim/multitud.ts';
import { guardar, lee, restaurar, type Partida } from '../sim/partida.ts';
import type { Reloj } from '../sim/reloj.ts';
import { Trato, reparto, type DDialogos, type DPersona, type DTrato, type Dicho, type Opcion, type Paso, type Quien, type Salto } from '../sim/trato.ts';
import { Zurron, type DTiendas } from '../sim/zurron.ts';
import type { Vecinos } from '../sim/vecinos.ts';
import type { Figura, Gesto, Ruido, Vida } from '../sim/vida.ts';
import dialogos from '../datos/dialogos.json';
import datos from '../datos/trato.json';
import guerraDatos from '../datos/guerra.json';
import { Guerra, type DGuerra, type Efecto } from '../sim/alto.ts';
import type { Manada } from '../sim/manada.ts';
import type { Tropa } from '../sim/tropa.ts';
import type { Entrada } from './entrada.ts';
interface Mundo { momento: Momento; mapa: Mapa; reloj: Reloj; carro: Carro; arr: Arriero; cuadra: Cuadra; vida: Vida; vecinos: Vecinos; multitud: Multitud; abiertas: CasasAbiertas; manada: Manada; tropa: Tropa; /** Deja un carro nuevo cerca de quien juega. */ dejaCarro: () => void; di: (t: string, s?: number) => void; suena: (r: Ruido[]) => void; /** Tras un cambio de hora: recoloca a la gente. */ saltado: () => void; ponerCarro: (calle: string, s: number, sentido: number) => void; oscuro: () => void; /** Hacia dónde queda mirando quien juega. */ mira: (a: number) => void; /** Mesa a la que se está sentado, si sirven en ella. */ mesa: () => string | null; levanta: () => void }
const $ = (i: string): HTMLElement => document.getElementById(i)!, dif = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), D = dialogos as unknown as DDialogos, T = datos as unknown as DTrato;
/** Cómo se llama a quien despacha, si no tiene nombre propio. */
const TENDERO: Record<string, [string, string]> = { abacera: ['El tendero', 'La tendera'], carnicero: ['El carnicero', 'La carnicera'], panadera: ['El panadero', 'La panadera'], boticario: ['El boticario', 'La boticaria'], tabernero: ['El tabernero', 'La tabernera'], posada: ['El posadero', 'La posadera'] };
export class Charla {
  readonly zurron: Zurron; /** A quién se convida, mientras se espera el vaso. */ convidado: Figura | null = null;
  readonly trato: Trato; readonly guerra: Guerra; private militar = false; private veces = 0; private readonly w: Mundo; private readonly quienes: Map<number, DPersona>; private f: Figura | null = null; private antes: { gesto: Gesto; a: number } | null = null; private ops: Opcion[] = []; private sel = 0; private relato = false; private mirando = 0; private cerca: { f: Figura; q: Quien } | null = null; private cama = false; private cola: string[] = []; private espera = 0; private habla: { t: Ruido['t']; n: number; f: Figura | null }[] = []; private silaba = 0; private toca = -1;
  constructor(w: Mundo) {
    this.w = w; this.zurron = new Zurron(T as unknown as DTiendas, D, w.momento !== '1808-mayo'); this.trato = new Trato(D, T, w.reloj, w.momento, w.cuadra.mula, w.carro); this.quienes = reparto(D, w.multitud.gente); this.trato.lejos = (k) => { const l = T.cargas[k], p = l ? { x: l[0], y: l[1] } : w.vecinos.lugar(k); return Math.hypot(w.carro.x - p.x, w.carro.y - p.y); };
    const g = this.guerra = new Guerra(guerraDatos as unknown as DGuerra, this.trato, w.cuadra, w.manada, w.tropa, w.reloj, w.carro, w.momento), suelta = (): [number, number] => { const [x, y] = w.tropa.d.campamento.en; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 6 + i * 2, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (!w.mapa.contacto(X, Y, 1.4)) return [X, Y]; } return [x, y]; };
    this.trato.guerra = { raiz: (q) => g.raiz(q), vecino: (id, q) => g.vecino(id, q), paso: () => g.paso(suelta), noche: () => g.noche() }; const pide = w.cuadra.permiso; w.cuadra.permiso = (b) => { const r = g.permiso(b); return r === undefined ? pide(b) : r; };
    w.manada.ojos = (x, y) => w.vida.figuras.some((f) => (f.t === 'hombre' || f.t === 'mujer') && !f.fuera && Math.hypot(f.x - x, f.y - y) < (f.nacion ? 13 : 22) && (!f.nacion || f.gesto === 'firme') && !w.mapa.corta(x, y, f.x, f.y));
    $('opciones').addEventListener('pointerdown', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { e.preventDefault(); this.toca = Number(b.dataset.i); } }); $('relato').addEventListener('pointerdown', () => { this.toca = 0; });
  }
  /** Abre las tiendas del modo libre. */
  comercia(): void { const z = this.zurron; this.trato.tienda = { raiz: (q) => z.raiz(q), elige: (id, q) => z.elige(id, q), saludo: (q) => q.sirve ? z.frase(`tie-${q.sirve}`, q.nombre, q.semilla) : null }; }
  /** Qué despacha o sirve esta persona ahora mismo. */
  private oficio(f: Figura, id: string): string | undefined {
    if (!this.trato.tienda || f.nacion || f.bando || f.hito === 'mision') return undefined; const A = this.w.abiertas, a = A.activa; if (a && a.gente.some((g) => g.f === f)) return (a.d.que === 'posada' || a.d.id === 'meson') && (f.gesto === 'servir' || f.gesto === 'guisar' || f.dice === 'posada') ? 'posada' : undefined;
    if (id === 'teresa') return A.fijas[0].dentro(f.x, f.y) || Math.hypot(f.x - A.fijas[0].p.x, f.y - A.fijas[0].p.y) < 9 ? 'posada' : undefined; if (id === 'petra') return 'panadera'; const d = A.quien(f), p = d ?? this.w.multitud.gente.find((q) => q.f === f); return p && this.zurron.es(p.oficio) && (d || f.gesto === 'vender') ? p.oficio : undefined;
  }
  get ocupado(): boolean { return this.relato || this.ops.length > 0; }
  // ---- A quién tengo delante
  private identifica(f: Figura): Quien { const q = this.reconoce(f), s = this.oficio(f, q.id); return s ? { ...q, nombre: q.id ? q.nombre : TENDERO[s][q.sexo === 'm' ? 1 : 0], sirve: s } : q; }
  private reconoce(f: Figura): Quien {
    if (f.bando || f.hito === 'mision') return { id: '', nombre: f.nombre ?? (f.bando === 'miñon' ? 'Un miñón' : f.bando === 'milicia' ? 'Un miliciano' : 'Un bandolero'), sexo: 'h', nino: false, semilla: f.n };
    if (f.nacion) return { id: '', nombre: f.cuerpo === 'oficial' ? 'el oficial' : f.nacion === 'partida' ? 'el hombre armado' : 'el soldado', sexo: 'h', nino: false, semilla: f.n };
    const s = f.t === 'mujer' ? 'm' : 'h', v = this.w.vecinos.todos.find((q) => q.f === f); if (v) return { id: v.d.id, nombre: v.d.nombre, sexo: s, nino: false, semilla: v.d.id.length * 7 + v.d.id.charCodeAt(0) };
    const p = this.w.multitud.gente.find((q) => q.f === f) ?? this.w.abiertas.quien(f), d = p && this.quienes.get(p.id), e = p?.edad ?? 35, m = s === 'm'; if (d) return { id: d.id, nombre: d.nombre!, sexo: s, nino: false, semilla: p!.id };
    return { id: '', nombre: e < 14 ? m ? 'Una niña' : 'Un niño' : e < 20 ? m ? 'Una muchacha' : 'Un muchacho' : e > 58 ? m ? 'Una anciana' : 'Un anciano' : m ? 'Una mujer' : 'Un hombre', sexo: s, nino: e < 14, semilla: p?.id ?? f.n };
  }
  private busca(): void {
    const { arr: a, vida, mapa } = this.w; this.cerca = null; this.cama = false; if (a.enCarro || a.montado) return; let g = 9, mejor: Figura | null = null;
    for (const f of vida.figuras) { if (f.t !== 'hombre' && f.t !== 'mujer' || f.fuera || f.gesto === 'monta' || f.gesto === 'caido' || f.gesto === 'rendido' || f.mosquete === 'apunta') continue; const dx = f.x - a.x, dy = f.y - a.y, d = Math.hypot(dx, dy); if (d > 2.7) continue; const r = Math.abs(dif(Math.atan2(dy, dx) - a.a)); if (r > 1.1 && d > .9) continue; const k = d + r * 1.3 - (f.hito === 'mision' && !f.bando ? 2.5 : 0); if (k < g && !mapa.corta(a.x, a.y, f.x, f.y)) { g = k; mejor = f; } }
    // Con un animal del ronzal, si se mira más a él que a la persona, la E es para montar
    const ll = this.w.cuadra.lleva; if (mejor && ll && 'energia' in ll && this.w.cuadra.lejos(ll) < 1.7) for (const u of [.9, 0, -.6]) { const [x, y] = ll.punto(u, 0), d = Math.hypot(x - a.x, y - a.y); if (d < 1.9 && d + Math.abs(dif(Math.atan2(y - a.y, x - a.x) - a.a)) * 1.3 < g) mejor = null; }
    if (mejor) this.cerca = { f: mejor, q: this.identifica(mejor) }; const m = this.w.abiertas.fijas[0]; if (!this.trato.libre && this.w.abiertas.activa === m) for (const c of m.d.muebles) if (c.que === 'cama') { const [x, y] = m.xy(c.en[0], c.en[1]); if (Math.hypot(x - a.x, y - a.y) < 1.7) this.cama = true; }
  }
  /** Lo que se puede hacer aquí, para enseñarlo abajo. */
  pista(tactil: boolean): string {
    if (this.ocupado) return ''; if (this.w.mesa()) return tactil ? 'Pedir o levantarse' : 'E: pedir o levantarse'; const k = (c: string, t: string): string => tactil ? t[0].toUpperCase() + t.slice(1) : `${c}: ${t}`, l: string[] = []; if (this.cerca) l.push(k('E', this.cerca.f.nacion ? `hablar con ${this.cerca.q.nombre}` : this.cerca.q.id ? `hablar con ${this.cerca.q.nombre}` : 'hablar')); else if (this.cama) l.push(k('E', 'acostarse'));
    const c = this.trato.libre ? null : this.trato.carga(), a = this.w.arr; if (c) { if (a.enCarro && Math.abs(this.w.carro.v) < .4) l.push(`Baja para ${c.texto}`); else if (this.junto()) l.push(k('C', c.texto)); } else if (!this.trato.libre && !a.enCarro && !a.montado) { const b = this.w.cuadra.aMano(), e = this.trato.e; if (b?.tipo === 'mula' && e.mala !== null && e.cosas.remedio) l.push(k('C', 'curarle la mano')); else if (b && e.cosas.pienso && b.energia < .85) l.push(k('C', 'darle cebada')); } return l.join('   ·   ');
  }
  private junto(): boolean { const { arr: a, carro: c } = this.w; return !a.enCarro && !a.montado && Math.hypot(a.x - c.x, a.y - c.y) < 4.5; }
  // ---- Panel
  private pinta(p: Paso): void {
    const c = $('charla'), l = $('lineas'), o = $('opciones'); if (p.dice.length) { l.replaceChildren(...p.dice.map((d) => { const e = document.createElement('p'); if (d.quien) { const b = document.createElement('b'); b.textContent = d.quien; e.append(b, ` ${d.texto}`); } else { e.textContent = d.texto; e.className = 'aparte'; } return e; })); this.dice(p.dice); } else if (!this.ops.length) l.replaceChildren();
    this.ops = p.opciones; this.sel = 0; o.replaceChildren(...p.opciones.map((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = String(i); b.textContent = `${(i + 1) % 10}  ${q.texto}`; return b; })); this.marca(); c.hidden = !p.opciones.length; document.body.classList.toggle('hablando', !c.hidden);
  }
  private marca(): void { [...$('opciones').children].forEach((b, i) => b.classList.toggle('sel', i === this.sel)); }
  /** Con archivo, la voz grabada; sin él, un murmullo de tantas sílabas como palabras. */
  private dice(l: Dicho[]): void { this.habla = []; for (const d of l) { if (!d.quien) continue; if (d.audio) { { const a = new Audio(`${import.meta.env.BASE_URL}voces/${d.audio}`), v = Number(($('volumen') as HTMLInputElement).value) / 100; a.volume = v * v; void a.play().catch(() => undefined); } continue; } const mio = d.quien === 'Tú', q = this.trato.hablando(); this.habla.push({ t: mio ? 'hombre' : q?.nino ? 'niño' : q?.sexo === 'm' ? 'mujer' : 'hombre', n: Math.min(14, d.texto.split(' ').length), f: mio ? null : this.f }); } }
  private empieza(f: Figura | null, p: Paso): void { this.f = f; if (f) { this.antes = { gesto: f.gesto, a: f.a }; f.habla = true; f.v = 0; f.saludo = 0; } this.pinta(p); }
  private cierra(): void { const f = this.f; if (f) { f.habla = false; if (this.antes) { f.gesto = this.antes.gesto; f.a = this.antes.a; } } this.f = null; this.antes = null; this.trato.deja(); this.ops = []; $('charla').hidden = true; document.body.classList.remove('hablando'); }
  private escoge(i: number): void {
    const o = this.ops[i]; if (!o) return; if (/^[sz]:/.test(o.id)) { this.enMesa(o.id.slice(2), o.id[0] === 'z'); return; }
    if (this.militar) { const f = this.f, r = this.guerra.elige(o.id); if (r.opciones.length) { this.pinta(r); return; } const u = r.dice; this.dice(u); this.cierra(); this.militar = false; if (f) for (const h of this.habla) h.f = h.f && f; if (r.salto) this.cuenta(r.salto, ''); else this.remata(r.efecto ?? 'sigue', u); return; }
    const f = this.f, r = this.trato.elige(o.id); if (r.cuadra !== undefined) this.encuadra(r.cuadra); if (r.opciones.length) { this.pinta(r); return; }
    const u = r.dice.at(-1); if (u) { this.dice(r.dice); if (!r.salto) this.w.di(`${u.quien}: «${u.texto}»`, 2.2); } this.cierra(); if (f) for (const h of this.habla) h.f = h.f && f; if (r.salto?.hecho) this.cuenta(r.salto.hecho, ''); else if (r.salto?.dias) this.duerme(r.salto.dias, u); else if (r.salto?.viaje) this.viaja(r.salto.viaje);
  }
  /** Sentado a la mesa, o mirando el zurrón. */
  private enMesa(k: string, deZurron: boolean): void {
    const z = this.zurron, c = this.cerca; if (!deZurron && k === 'zurron') { this.pinta(z.abre()); return; } this.cierra(); if (deZurron) { const s = z.usa(k); if (s) this.w.di(s, 3); return; }
    if (k === 'arriba') this.w.levanta(); else if (k === 'habla') { if (c) this.empieza(c.f, this.trato.abre(c.q)); } else { if (!z.cobra(k === 'convida' ? 'vino' : k)) { this.w.di('No te llega.', 2); return; } this.convidado = k === 'convida' ? this.alLado() : null; z.lleva = k === 'convida' ? 'vino' : k; this.w.di(`«${z.linea('tie-va-1', '').texto}»`, 1.6); }
  }
  /** Quién está sentado cerca, para convidarlo. */
  private alLado(): Figura | null { const a = this.w.arr; let g = 2, r: Figura | null = null; for (const f of this.w.vida.figuras) { if (f.t !== 'hombre' && f.t !== 'mujer' || f.fuera || !f.vive || !f.descansa || f.nacion || (f.talla ?? 1) < .84) continue; const d = Math.hypot(f.x - a.x, f.y - a.y); if (d < g) { g = d; r = f; } } return r; }
  /** Llega el vaso: bebe y cuenta algo. */
  convida(): void { const f = this.convidado; this.convidado = null; if (!f || !f.vive) return; const q = this.identifica(f), l = this.zurron.frase('tie-convida', q.nombre, q.semilla); f.mirada = Math.max(-1.2, Math.min(1.2, dif(Math.atan2(this.w.arr.y - f.y, this.w.arr.x - f.x) - f.a))); if (f.gesto === 'sentado' || f.gesto === 'hablar') f.gesto = 'beber'; this.habla.push({ t: q.sexo === 'm' ? 'mujer' : 'hombre', n: 9, f }); this.w.di(`${q.nombre}: «${l.texto}»`, 4.5); if (q.id) this.trato.recordar(q.id, 'me convidó', .7); }
  /** El zurrón, con la tecla I. */
  miraZurron(): void { if (this.ocupado) return; const p = this.zurron.abre(); if (p.opciones.length) this.empieza(null, p); else this.w.di(p.dice[0].texto, 2); }
  /** Hay alguien delante con quien hablar. */ get alguien(): boolean { return !!this.cerca; } /** A cuánto está. */ get distancia(): number { const c = this.cerca, a = this.w.arr; return c ? Math.hypot(c.f.x - a.x, c.f.y - a.y) : 9; }
  /** Lo que pasa al acabar de hablar con los soldados. */
  private remata(e: Efecto, dice: Dicho[]): void {
    const l = dice.map((d) => d.quien ? `${d.quien}: «${d.texto}»` : d.texto), g = this.guerra, w = this.w; if (e === 'sigue') { w.tropa.pasa(10); if (l.length) w.di(l.join(' '), 2 + l.join(' ').length / 16); return; }
    if (e === 'requisa') { w.tropa.pasa(16); l.push(g.requisa()); if (g.e.recibo) l.push('Tienes un recibo.'); this.relata(l); } else if (e === 'bagaje') { w.tropa.pasa(16); const s = g.bagaje(this.bestias()); s.textos.unshift(...l); this.cuenta(s, ''); } else this.prende(l);
  }
  private prende(l: string[]): void { const w = this.w, a = w.arr; w.tropa.pasa(16); w.suena([{ t: 'tiro', x: a.x + 12, y: a.y, z: a.z }]); a.enCarro = false; a.montado = null; w.cuadra.lleva = null; const s = this.guerra.preso(this.bestias()); [a.x, a.y] = [660, 498]; a.z = w.mapa.pie(a.x, a.y); a.vx = a.vy = a.v = 0; s.textos.unshift(...l); this.cuenta(s, ''); }
  /** Habla con alguien en concreto. */ con(f: Figura): void { if (this.trato.ocho) this.trato.ocho.con = f; this.empieza(f, this.trato.abre(this.identifica(f))); }
  /** Cuenta algo sin que cambie la hora. */
  relata(l: string[]): void { this.relato = true; $('relato-texto').replaceChildren(...l.map((t) => { const e = document.createElement('p'); e.textContent = t; return e; })); $('relato').hidden = false; document.body.classList.add('hablando'); this.guarda(); }
  /** Lo que se dice cuando cojo, devuelvo o pierdo animales ajenos. */
  private ajenos(): void {
    for (const { que, f } of this.w.manada.novedades.splice(0)) { const el = /^El /.test(f.nombre) || f.t === 'caballo', d = f.dueno; if (this.trato.libre) continue;
      if (d === 'tropa') { if (que === 'visto') { if (Math.random() < .4) { this.prende(['«Qui vive?» No te da tiempo a contestar.']); return; } this.w.suena([{ t: 'tiro', x: this.w.arr.x + 9, y: this.w.arr.y + 9, z: this.w.arr.z }]); this.cola.unshift('«Qui vive?» Un tiro al aire. Sigue andando.'); } continue; }
      if (que === 'visto') { this.cola.unshift(`«¡Eh! ¡Es${el ? 'e' : 'a'} no es tuy${el ? 'o' : 'a'}!» Te han visto.`); if (d) this.trato.recordar(d, 'se llevó un animal suyo', -1.4); } else if (que === 'devuelto' && f.hasta >= 0) { this.cola.push('Lo dejas donde estaba.'); if (d) this.trato.recordar(d, 'devolvió lo prestado', .6); }
      else if (que === 'recogido') { this.cola.push(`${f.nombre} ha vuelto con su dueño.`); if (d) this.trato.recordar(d, 'dejó suelto su animal', -.6); } else if (que === 'tarde') { this.cola.push(`Tenías que haber devuelto ${el ? 'el animal' : 'la bestia'}: ${f.nombre}.`); if (d) this.trato.recordar(d, 'no devolvió a tiempo', -.8); } }
  }
  // ---- Animales, sueño y viaje
  private encuadra(si: boolean): void { const { cuadra: c, abiertas } = this.w, m = abiertas.fijas[0]; if (si) c.guardar([-1.2, .9].map((u): [number, number, number, number] => { const [x, y] = m.xy(u, 10.7); return [x, y, m.z, m.rumbo([u, 10.7], [u, 12.5])]; })); else c.colocar(); this.trato.guardados = c.guardados; this.w.oscuro(); }
  private bestias(): Cuadra['mula'][] { const c = this.w.cuadra; return [...(c.sin.mula ? [] : [c.mula]), ...(c.sin.caballo ? [] : [c.caballo])]; }
  private fecha(): string { const r = this.w.reloj, h = Math.floor(r.hora), m = Math.floor((r.hora - h) * 60), s = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(r.fecha); return `${s[0].toUpperCase()}${s.slice(1)}. ${h}:${String(m).padStart(2, '0')}`; }
  private cuenta(s: Salto, si: string): void { this.w.saltado(); this.relato = true; const l = [this.fecha(), ...(s.textos.length ? s.textos : [si])]; $('relato-texto').replaceChildren(...l.map((t, i) => { const e = document.createElement('p'); e.textContent = t; if (!i) e.className = 'fecha'; return e; })); $('relato').hidden = false; document.body.classList.add('hablando'); this.cola = []; this.guarda(); }
  private duerme(n: number, dicho?: Dicho): void {
    const { arr: a, abiertas } = this.w, m = abiertas.fijas[0], s = this.trato.quedarse(n, this.bestias()); a.enCarro = false; a.montado = null; [a.x, a.y] = m.xy(0, 3.6); a.z = m.z; a.vx = a.vy = a.v = 0; const r = m.rumbo([0, 3.6], [0, 0]); a.a = r; this.w.mira(r);
    if (dicho) s.textos.unshift(`${dicho.quien}: «${dicho.texto}»`); this.cuenta(s, n > 1 ? 'Pasan los días sin novedad.' : 'Duermes hasta que canta el gallo.');
  }
  private viaja(a: string): void { const q = T.salidas[a], s = this.trato.viaje(a, this.bestias()); this.w.ponerCarro(q.calle, q.s, q.sentido); const r = this.w.arr; r.montado = null; r.enCarro = !this.w.cuadra.sin.carro; this.cuenta(s, 'Vuelves sin novedad.'); }
  // ---- Cada cuadro. Devuelve si está ocupado: entonces no se anda ni corre el reloj
  paso(dt: number, ent: Entrada, dicho: boolean): boolean {
    this.murmura(dt); const t = this.toca; this.toca = -1; const si = ent.pulsada('KeyE', 'Enter', 'Space', 'KeyF');
    if (this.relato) { if (si || t >= 0) { this.relato = false; $('relato').hidden = true; document.body.classList.remove('hablando'); this.w.oscuro(); } ent.calla(); return true; }
    if (this.ops.length) {
      const f = this.f, a = this.w.arr; if (f && f.vive === false) { this.cierra(); this.militar = false; return false; } if (f) { const r = Math.atan2(a.y - f.y, a.x - f.x); if (f.descansa || this.antes!.gesto === 'sentado') f.mirada = Math.max(-1.2, Math.min(1.2, dif(r - f.a))); else { f.a += dif(r - f.a) * Math.min(1, dt * 5); f.gesto = 'hablar'; f.mirada *= Math.max(0, 1 - dt * 4); } }
      let n = t; for (let i = 0; i < 10; i++) if (ent.pulsada(`Digit${(i + 1) % 10}`, `Numpad${(i + 1) % 10}`)) n = i; const m = +ent.pulsada('KeyS', 'ArrowDown', 'Menos') - +ent.pulsada('KeyW', 'ArrowUp', 'Mas'); if (m) { this.sel = (this.sel + m + this.ops.length) % this.ops.length; this.marca(); } if (n < 0 && si) n = this.sel; ent.calla(); if (n >= 0) this.escoge(n); return this.ocupado;
    }
    this.trato.mula = this.w.cuadra.mula; const T2 = this.w.tropa; this.ajenos(); if (this.relato) return true; if (this.guerra.nuevoCarro) { this.guerra.nuevoCarro = false; this.w.dejaCarro(); }
    if (T2.huida) { T2.huida = null; const h = this.guerra.huir(); if (h.preso) { this.prende([h.texto]); return true; } this.w.suena([{ t: 'tiro', x: this.w.arr.x - 15, y: this.w.arr.y, z: this.w.arr.z }]); this.cola.unshift(h.texto); }
    if (T2.alto && T2.listo(this.w.carro, this.w.arr)) { ent.calla(); this.militar = true; this.empieza(T2.alto.f, this.guerra.abre(T2.alto.g)); return true; } for (const d of T2.dichos.splice(0)) this.w.di(d.texto, d.s);
    if ((this.mirando -= dt) <= 0) { this.mirando = .12; this.busca(); } this.cola.push(...this.trato.paso()); if (this.cola.length && !dicho && (this.espera -= dt) <= 0) { const s = this.cola.shift()!; this.w.di(s, 2 + s.length / 15); this.espera = .4; }
    { const m = this.w.mesa(); if (m && ent.pulsada('KeyE')) { ent.calla(); this.busca(); const c = this.cerca, v = this.alLado(); this.empieza(null, this.zurron.mesa(m, v ? 'alguien' : null, c ? c.q.nombre.replace(/^(El|La|Un|Una) /, (s) => s.toLowerCase()) : null)); return true; } }
    if (ent.pulsada('KeyE') && (this.cerca || this.cama)) { ent.calla(); if (this.cerca && this.trato.ocho) { this.con(this.cerca.f); return true; } if (this.cerca?.f.dice && !this.cerca.q.sirve) { const f = this.cerca.f, g = this.w.momento !== '1808-mayo', L = Object.entries(D.lineas as Record<string, { texto: string; audio: string | null }>).filter(([k]) => k.startsWith(`${f.dice}-${g ? 'g' : ''}`) && (g || !/-g\d$/.test(k))), l = L[this.veces++ % Math.max(1, L.length)]?.[1]; if (l) { this.w.di(`«${l.texto}»`, 2.2 + l.texto.length / 18); if (l.audio) void new Audio(`${import.meta.env.BASE_URL}voces/${l.audio}`).play().catch(() => undefined); else this.w.suena([{ t: f.t === 'mujer' ? 'mujer' : 'hombre', x: f.x, y: f.y, z: f.z }]); return false; } } if (this.cerca?.f.nacion) { const f = this.cerca.f; if (f.cuerpo === 'oficial' && this.guerra.falta()) { this.militar = true; this.empieza(f, this.guerra.oficial()); return true; } const d = this.guerra.frase(f, this.veces++); this.dice([d]); this.w.di(`${d.quien}: «${d.texto}»`, 3.5); return false; } if (this.cerca) this.empieza(this.cerca.f, this.trato.abre(this.cerca.q)); else this.empieza(null, this.trato.cama()); return true; }
    if (ent.pulsada('KeyC') && !this.trato.libre) this.usa(); return false;
  }
  private usa(): void {
    const tr = this.trato, c = tr.carga(), w = this.w, b = w.cuadra.aMano(); if (c && this.junto()) { w.reloj.t += .2; w.saltado(); w.oscuro(); w.di(c.que === 'cargar' ? tr.cargar() : tr.descargar(), 3.5); return; }
    const s = b && !w.arr.enCarro ? (b.tipo === 'mula' && tr.curar()) || tr.darPienso(b) : ''; if (s) { w.di(s, 2.5); return; } const e = tr.encargo(); w.di(`${this.guerra.falta()} ${tr.llevo()}${e && tr.e.encargo!.estado === 'aceptado' ? ` ${this.nombre(e.de)}: «${T.lineas[e.pide].texto}»` : ''}`, e ? 8 : 4.5);
  }
  private nombre(id: string): string { return D.personas.find((p) => p.id === id)?.nombre ?? this.w.vecinos.todos.find((v) => v.d.id === id)?.d.nombre ?? ''; }
  /** Un golpe del carro, por si la carga es de barro. */
  golpe(fuerte: boolean): void { const s = this.trato.golpe(fuerte); if (s) this.cola.unshift(s); }
  private murmura(dt: number): void { const h = this.habla[0]; if (!h || (this.silaba -= dt) > 0) return; this.silaba = .13 + Math.random() * .09; const o = h.f ?? this.w.arr; this.w.suena([{ t: h.t, x: o.x, y: o.y, z: o.z }]); if (--h.n <= 0) { this.habla.shift(); this.silaba = .45; } }
  // ---- Guardar
  private clave(m: Momento = this.w.momento): string { return `partida-${m}`; }
  empezada = false;
  guarda(): boolean { if (this.trato.libre || !this.empezada) return false; try { localStorage.setItem(this.clave(), this.texto()); return true; } catch { return false; } }
  guardada(): Partida | null { try { const p = lee(localStorage.getItem(this.clave())); return p?.momento === this.w.momento ? p : null; } catch { return null; } }
  recupera(p: Partida): void { restaurar(p, { ...this.w, trato: this.trato, guerra: this.guerra }); const c = this.w.vida.figuras.find((f) => f.t === 'perro' && f.hito === p.perro); if (c) c.conmigo = true; if (p.guardados) this.encuadra(true); this.w.saltado(); }
  texto(): string { return JSON.stringify({ ...guardar({ ...this.w, trato: this.trato, guerra: this.guerra }), perro: this.w.vida.figuras.find((f) => f.t === 'perro' && f.conmigo)?.hito }); }
  /** Deja una partida venida de un archivo como la guardada. Devuelve su momento, o null si no vale. */
  mete(s: string): Momento | null { const p = lee(s); if (!p) return null; try { localStorage.setItem(this.clave(p.momento), JSON.stringify(p)); return p.momento; } catch { return null; } }
}
