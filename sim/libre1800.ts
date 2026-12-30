/** Junio de 1800 por libre, sin escenas: robar, disparar, trabajar o prender, y lo que eso trae. No sabe nada de la pantalla.
 * Un delito cuenta si alguien lo ve o lo denuncia. Entonces los miñones buscan a quien juega, con tres grados: dar el alto, ir armados e ir todos.
 * A los vecinos no se les puede herir. Importes, plazos y sitios: INV. */
import { azar } from './campo.ts';
import type { Peleador } from './combate.ts';
import type { P2 } from './mapa.ts';
import { Mision, type DMision, type Guardado, type MundoMision, type Quienes } from './mision.ts';
import type { Quien } from './trato.ts';
import type { Figura } from './vida.ts';
type Conv = ReturnType<Mision['vecino']>;
const CUANTOS = [0, 2, 4, 6], /** Segundos sin que lo vean para que lo dejen. */ PIERDE = [0, 25, 45, 70], INFIERNO: P2 = [712, 385], CHOZAS: P2 = [918, 1377];
interface Accion { x: number; y: number; r: number; texto: string; hace: () => void }
export class Libre extends Mision {
  override readonly suelta = true; /** 0, nadie lo busca; 1, le dan el alto; 2, van armados; 3, van todos. */ nivel = 0; /** Un miñón al que han echado. */ renegado = false; presos = 0; dia = 0;
  private sinVer = 0; private corriendo = 0; private pegado = 0; private alto = false; private nace = 0; private turno = 0; private mandaT = 0; private denuncias: number[] = []; private readonly buscan: Peleador[] = []; private readonly mios: Peleador[] = []; private readonly acciones: Accion[] = [];
  /** Dónde para la banda: se busca una vez. */ private corro: P2[] | null = null; private antes = ''; private asalto: { B: Peleador[]; x: number; y: number; t: number } | null = null; private proximo = 45; private campo: Peleador[] = []; private arriero: Figura | null = null; private jefe: Peleador | null = null; private aviso = 0; private tajoG = 0; private tajoU = 0; private tajoP: P2 | null = null; private azul: () => number;
  constructor(d: DMision, quien: Quienes, w: MundoMision, az: () => number = Math.random) { super(d, quien, w, az); this.azul = az; this.combate.aire = true; }
  override get atada(): boolean { return false; } override get rotulo(): string { return `Por libre${this.nivel ? `. Te buscan: ${'●'.repeat(this.nivel)}${'○'.repeat(3 - this.nivel)}` : ''}`; }
  /** De los que persiguen. */ private get ley(): boolean { return this.quien === 'miñon' && !this.renegado; }
  override empieza(_i: number, g?: Guardado): void {
    if (g) { this.dinero = g.dinero; this.botin = g.botin; } this.escena = 0; this.acabada = false; this.renegado = false; this.w.luz('dia'); const [x, y] = this.quien === 'bandolero' ? this.libre(700, 380, 1, .45, 2) : this.quien === 'miñon' ? this.libre(672, 500, 1, .45, 3) : this.libre(690, 480, 1, .45, 2); this.w.coloca(x, y, .8); this.w.caballo(...this.libre(x, y, 5, 1.2), 0); this.monta(); this.w.relata([this.t(`li-${this.quien}`)]); this.anota();
  }
  private anota(): void { this.w.guarda({ escena: 0, dinero: this.dinero, botin: this.botin }); }
  /** Pone a cada uno en su sitio al empezar el día. */
  private monta(): void {
    this.recogeTodo(); const Y = this.combate.yo; Y.salud = 1; Y.carga = 0; Y.bando = this.quien === 'miñon' ? 'miñon' : this.quien === 'bandolero' ? 'banda' : 'milicia'; Y.oculto = !this.ley; this.quieta = false; for (const k of Object.keys(this.hechos)) delete this.hechos[k]; this.nivel = this.sinVer = this.corriendo = this.pegado = this.nace = 0; this.alto = false; this.denuncias = []; this.buscan.length = this.mios.length = this.acciones.length = this.ronda.length = 0; this.asalto = null; this.arriero = null; this.proximo = 45; this.aviso = 0; this.tajoG = this.tajoU = 0; this.robo = 0;
    for (let k = 0; k < 3; k++) this.ronda.push(this.pon('miñon', k, this.libre(800 + k, 440, k), 0, { manso: true }, k ? undefined : 'Gochicoa')); this.jefe = this.ronda[0]; this.tratos.set(this.jefe.f, () => this.conGochicoa());
    if (this.quien !== 'miñon') { const Q = this.corro ??= [0, 1, 4, 5].map((r) => this.libre(INFIERNO[0], INFIERNO[1], r, .45, 1.2)), J = ['El Periquillo', 'El Chafandín'].map((n, k) => this.pon('banda', k * 3, Q[k], 1.6, { manso: true, quedo: true, escapa: true, sale: [898, 670] }, n)); this.campo = [...J, ...[1, 2].map((k) => this.pon('banda', k, Q[k + 1], 1.6, { manso: true, quedo: true, sale: [898, 670] }))]; if (this.quien === 'bandolero') this.tratos.set(J[0].f, () => this.conPeriquillo()); this.w.infierno.pon(this.paisano('manta', this.w.infierno.abajo, 0, 'El encubridor', () => this.botin ? { dice: ['encub-saludo'], ops: [['yo-vende', () => { const n = Math.ceil(this.botin / 2); this.dinero += n; this.botin = 0; this.anota(); this.w.di(`Cobras ${n} reales.`, 3); return { dice: ['encub-paga'], ops: [] }; }]] } : { dice: ['encub-saludo'], ops: [] })); }
    else this.campo = ([[909, 1375], [917, 1373], [925, 1378], [915, 1389]] as P2[]).map((p, k) => this.pon('banda', k, this.suelto(p), 4, { manso: true, quedo: true, sale: [800, 1280] }));
    if (this.quien === 'miliciano') this.jornales(); this.sitúa();
  }
  /** El primero de la ronda. */ ronda0(): Peleador { return this.ronda[0]; }
  // ---- Delitos
  /** Lo ve un miñón, o un vecino que no es la víctima. */
  private testigo(salvo: Figura | null): boolean { const Y = this.combate.yo, C = this.combate; if (C.gente.some((p) => p.bando === 'miñon' && C.enPie(p) && Math.hypot(p.f.x - Y.x, p.f.y - Y.y) < 60 && C.ve(p.f.x, p.f.y, Y.x, Y.y))) return true; let n = 0; for (const f of this.w.vida.figuras) { if (f === salvo || f.bando || f.hito === 'mision' || f.fuera || !f.vive || f.t !== 'hombre' && f.t !== 'mujer') continue; if (Math.hypot(f.x - Y.x, f.y - Y.y) > 24) continue; if (C.ve(f.x, f.y, Y.x, Y.y)) return true; if (++n > 12) break; } return false; }
  /** `callan`: lo que tarda la víctima en dar parte si nadie más lo ha visto. */
  delito(grado: number, salvo: Figura | null = null, callan = 0): void {
    if (this.ley) { if (!this.testigo(salvo)) return; if (this.hechos.falta) { this.renegado = true; this.combate.yo.bando = 'banda'; this.dice('li-echan', 'Gochicoa'); this.sube(2); } else { this.hechos.falta = 1; this.dinero = Math.max(0, this.dinero - this.d.pagos.multa); this.dice('li-falta', 'Gochicoa'); } return; }
    if (this.testigo(salvo)) this.sube(grado); else if (callan) this.denuncias.push(callan);
  }
  private sube(n: number): void { const a = this.nivel; this.nivel = Math.min(3, Math.max(n, a && n >= a ? a + 1 : a)); this.sinVer = 0; if (this.nivel === a) return; this.nace = Math.min(this.nace, .5); if (this.nivel > 1) this.bravos(); else { this.alto = false; this.corriendo = 0; } this.sitúa(); }
  /** Dejan de dar el alto y tiran. */
  private bravos(): void { this.combate.yo.oculto = false; for (const p of [...this.ronda, ...this.buscan, ...this.mios]) if (this.combate.enPie(p) && p.manso) { p.manso = false; p.quedo = false; p.ruta = null; p.piensa = 0; p.prisa = undefined; } }
  override asusta(f: Figura): void { const k = `robado-${f.n}`; if (!this.hechos[k] && !this.ley) { this.hechos[k] = 1; const P = this.d.pagos.calle; this.botin += P[1]; this.w.di(`Suelta la bolsa y corre. Botín: ${this.botin} reales.`, 2.5); } }
  private olvida(): void { this.nivel = 0; this.sinVer = 0; this.alto = false; this.combate.yo.oculto = !this.ley; for (const p of this.ronda) if (this.combate.enPie(p)) { p.manso = true; p.prisa = undefined; p.ruta = null; p.hace = 'espera'; } for (const p of this.buscan) if (this.combate.enPie(p)) { p.manso = true; p.prisa = undefined; p.ruta = null; } for (const p of this.mios) if (this.combate.enPie(p)) { p.manso = true; p.hace = 'espera'; p.ruta = null; } this.w.di(this.t('li-perdido'), 3); this.sitúa(); }
  private preso(): void { this.w.relata(this.varias('li-preso').map((k) => this.t(k))); this.botin = 0; this.dinero = Math.max(0, this.dinero - this.d.pagos.multa * Math.max(1, this.nivel)); this.renegado = false; this.otroDia(); }
  override repite(): void { this.combate.tino = Math.max(.4, this.combate.tino * .85); this.w.relata(this.varias('li-caes').map((k) => this.t(k))); this.botin = 0; this.dinero = Math.floor(this.dinero / 2); this.renegado = false; this.otroDia(); }
  private otroDia(): void { this.dia++; this.w.luz('dia'); const [x, y] = this.libre(672, 500, 1, .45, 2); this.w.coloca(x, y, .6); this.monta(); this.anota(); }
  /** Se ha hecho de día durmiendo o con el reloj: gente nueva y golpes nuevos, sin mover a quien juega. */
  override amanece(): void { if (this.nivel) return; const s = this.combate.yo.salud, r = this.renegado; this.dia++; this.monta(); this.combate.yo.salud = s; if (r) this.combate.yo.bando = 'banda'; this.anota(); }
  // ---- Conversaciones
  private conGochicoa(): Conv { if (this.quien === 'miliciano') return { dice: ['li-goch-m'], ops: [['yo-chivo', () => { if (this.hechos.chivo) return { dice: ['li-goch-ya'], ops: [] }; this.hechos.chivo = 1; this.dinero += this.d.pagos.delata; this.anota(); this.w.di(`Cobras ${this.d.pagos.delata} reales.`, 3); for (const p of this.ronda) if (this.combate.enPie(p)) { p.manso = false; p.piensa = 0; p.ruta = null; } for (const p of this.campo) if (this.combate.enPie(p)) { p.manso = false; p.quedo = false; } return { dice: ['li-goch-paga'], ops: [] }; }]] }; return { dice: [this.quien === 'miñon' ? 'li-goch' : 'miedo-minon-1'], ops: [] }; }
  private conPeriquillo(): Conv {
    return { dice: ['li-jefe'], ops: [['yo-soplo', () => { if (this.hechos.soplo) return { dice: ['li-peri-ya'], ops: [] }; this.hechos.soplo = 1; this.ponArriero(); return { dice: ['li-peri-soplo'], ops: [] }; }], ['yo-gente', () => { const L = this.campo.filter((p) => !p.escapa && this.combate.enPie(p) && !this.mios.includes(p)); if (!L.length) return { dice: ['li-peri-nadie'], ops: [] }; for (const p of L) { p.quedo = false; this.mios.push(p); if (this.nivel > 1) p.manso = false; } return { dice: ['li-peri-van'], ops: [] }; }]] };
  }
  private ponArriero(): void { const R = this.w.red, n = Math.max(0, R.nudo([905, 860], 320)), p = this.suelto(R.n[n]); const A = this.arriero = this.paisano('labrador', p, -1.6, 'El arriero', () => ({ dice: ['miedo-saludo-2'], ops: [['yo-bolsa', () => { this.tratos.delete(A); this.arriero = null; A.gesto = 'rendido'; this.botin += this.d.pagos.arriero; this.w.di(`Botín: ${this.botin} reales.`, 2.5); this.delito(2, A, 14); this.sitúa(); return { dice: ['li-arriero'], ops: [] }; }]] })); this.sitúa(); }
  private jornales(): void {
    const T = this.tajoP ??= this.tajo(), i = this.w.interior('posada-derecha'), P = i.p, s = this.hueco(i), c = this.paisano('labrador', this.suelto([T[0] + 6, T[1]]), Math.PI, 'El capataz', () => this.hechos.jornal || this.tajoG < 5 ? { dice: [this.tajoG && !this.hechos.jornal ? 'capataz-falta' : 'capataz'], ops: [] } : { dice: [], ops: [['yo-cobro', () => { this.hechos.jornal = 1; this.dinero += this.d.pagos.jornal; this.anota(); return { dice: ['capataz-paga'], ops: [] }; }]] }); void c;
    for (let k = 0; k < 3; k++) this.paisano(k % 2 ? 'jornalero' : 'hombre', this.suelto([T[0] - 3 - k * 1.9, T[1] + 2 + k % 2]), 1.2, 'Un segador', () => ({ dice: [this.elige('siega-dice', k + this.dia)], ops: [] }), 'segar');
    this.acciones.push({ x: T[0], y: T[1] - 1.5, r: 4, texto: 'segar', hace: () => { if (this.tajoU > 0 || this.tajoG >= 5) { if (this.tajoG >= 5) this.w.di('Ya está tu parte. Cobra al capataz.', 2); return; } this.tajoU = 1.6; this.w.vida.ruidos.push({ t: 'hoz', x: T[0], y: T[1], z: 0 }); } });
    this.paisano('bandolero', s, Math.atan2(P.y - s[1], P.x - s[0]), 'El hombre de la faja roja', () => this.hechos.chivo ? { dice: ['li-hombre-no'], ops: [] } : this.aviso === 0 ? { dice: ['li-hombre'], ops: [['yo-voy', () => { this.aviso = 1; this.sitúa(); return null; }]] } : this.aviso === 2 ? { dice: ['li-hombre'], ops: [['yo-ronda', () => { this.aviso = 0; this.dinero += this.d.pagos.soplo; this.anota(); this.w.di(`Cobras ${this.d.pagos.soplo} reales.`, 3); this.sitúa(); return { dice: ['li-hombre-ya'], ops: [] }; }]] } : { dice: ['li-hombre'], ops: [] });
  }
  protected override vecino(q: Quien): Conv { const c = super.vecino(q), f = this.con!; if (q.nino) return c; c.ops = c.ops.filter(([k]) => k !== 'yo-bolsa' && k !== 'yo-sabes'); c.ops.push(['yo-bolsa', () => this.quita(f, q)]); return c; }
  private quita(f: Figura, q: Quien): Conv {
    const P = this.d.pagos, casa = this.w.enCasa(f), que = q.sirve ? 'tienda' : casa ? 'casa' : 'calle', k = `robado-${q.id || f.n}`; if (this.hechos[k]) return { dice: ['robo-ya'], ops: [] }; this.hechos[k] = 1; const n = que === 'tienda' ? P.tienda : que === 'casa' ? P.casa : P.calle[0] + Math.floor(azar(q.semilla, 961) * (P.calle[1] - P.calle[0] + 1)), grita = que === 'calle' && this.azul() < .35; this.botin += n; this.hechos[que] = (this.hechos[que] ?? 0) + 1; this.w.di(`Botín: ${this.botin} reales.`, 2.5);
    if (grita && !this.ley) this.sube(1); else this.delito(1, f, que === 'calle' ? 30 : 18); return { dice: [grita ? 'robo-grita' : que === 'tienda' ? 'robo-tienda' : que === 'casa' ? 'robo-casa' : this.elige('robo-da', q.semilla)], ops: [] };
  }
  // ---- Lo que se puede hacer con la E
  override accion(): { texto: string; hace: () => void } | null {
    const p = this.w.yo(), Y = this.combate.yo; if (!p.pie || this.w.sala()) return null; let g = 1e9, r: Accion | null = null; for (const a of this.acciones) { const d = Math.hypot(p.x - a.x, p.y - a.y); if (d < a.r && d < g) { g = d; r = a; } } if (r) return r;
    if (this.ley) { const s = this.combate.gente.find((q) => q.bando === 'banda' && q.hace === 'rendido' && !q.ido && Math.hypot(q.f.x - p.x, q.f.y - p.y) < 2.2); return s ? { texto: 'atarle las manos', hace: () => { this.presos++; this.dinero += this.d.pagos.preso; this.anota(); this.combate.quita(s); this.w.di(`Otro preso. Cobras ${this.d.pagos.preso} reales.`, 3); } } : null; }
    return this.nivel && p.v < .2 && this.combate.gente.some((q) => q.bando === 'miñon' && this.combate.enPie(q) && Math.hypot(q.f.x - Y.x, q.f.y - Y.y) < 7) ? { texto: 'entregarte', hace: () => this.preso() } : null;
  }
  // ---- Cada cuadro
  override paso(dt: number): boolean {
    for (const s of this.combate.sucesos) if (s.mio) { if (s.t === 'tiro' && !this.ley) this.delito(this.nivel > 1 ? 1 : 2); if ((s.t === 'sangre' || s.t === 'golpe') && !this.ley) this.sube(3); }
    if (super.paso(dt)) return true; if (this.w.ocupado()) return false; const Y = this.combate.yo, C = this.combate, sala = !!this.w.sala();
    for (let i = this.denuncias.length - 1; i >= 0; i--) if ((this.denuncias[i] -= dt) <= 0) { this.denuncias.splice(i, 1); if (!this.nivel) { this.w.di(this.t('li-denuncia'), 3); this.sube(1); } }
    if (this.tajoU > 0 && (this.tajoU -= dt) <= 0) { this.tajoG++; this.w.di(this.tajoG < 5 ? `Atas la gavilla. ${this.tajoG} de 5.` : 'La última gavilla. Cobra al capataz.', 2); }
    if (this.nivel) this.persiguen(dt, sala); else { if (!sala) this.patrulla(); this.despeja(); if (this.ley) this.robos(dt); }
    if (this.aviso === 1 && this.ronda.some((p) => C.enPie(p) && Math.hypot(p.f.x - Y.x, p.f.y - Y.y) < 28)) { this.aviso = 2; this.sitúa(); }
    if (this.mios.length && !sala && (this.mandaT -= dt) <= 0) { this.mandaT = .7; const p = this.mios[this.turno++ % this.mios.length]; if (C.enPie(p) && (p.manso || p.hace === 'espera')) { const d = Math.hypot(p.f.x - Y.x, p.f.y - Y.y); if (d > 5) { C.manda(p, this.junto(Y.x, Y.y, 2.4)); p.prisa = d > 12 || Y.v > 2 ? 3.4 : undefined; } } }
    return false;
  }
  /** Un sitio al lado, sin buscar en toda la villa. */ private junto(x: number, y: number, r: number): P2 { for (let k = 0; k < 8; k++) { const a = this.azul() * 6.283, p: P2 = [x + Math.cos(a) * r, y + Math.sin(a) * r]; if (!this.w.mapa.contacto(...p, .4) && !this.w.mapa.corta(x, y, ...p)) return p; } return [x, y]; }
  /** Un punto de la calle a cierta distancia y que no se vea desde donde está quien juega. Pocas tiradas por vez. */
  private lejano(de: number, a: number, tapado = true): P2 | null { const Y = this.combate.yo, N = this.w.red.n; for (let k = 0; k < 60; k++) { const p = N[Math.floor(this.azul() * N.length)], d = Math.hypot(p[0] - Y.x, p[1] - Y.y); if (d < de || d > a || this.w.mapa.contacto(p[0], p[1], .4) || tapado && this.combate.ve(Y.x, Y.y, p[0], p[1])) continue; return [p[0], p[1]]; } return null; }
  private persiguen(dt: number, sala: boolean): void {
    const C = this.combate, Y = C.yo, L = [...this.ronda, ...this.buscan].filter((p) => C.enPie(p)); if ((this.nace -= dt) <= 0 && !sala) { this.nace = .8; if (L.length < CUANTOS[this.nivel] + 1) { const q = this.lejano(38, 85); if (q) { const p = this.pon('miñon', 3 + this.buscan.length, q, 0, { manso: this.nivel < 2 }); this.buscan.push(p); L.push(p); } } }
    const p = L.length ? L[this.turno++ % L.length] : null; if (p && !sala && Math.hypot(p.f.x - Y.x, p.f.y - Y.y) < 75 && C.ve(p.f.x, p.f.y, Y.x, Y.y)) this.sinVer = 0; else this.sinVer += dt * (sala ? 1.6 : 1); if (this.sinVer > PIERDE[this.nivel]) { this.olvida(); return; } if (sala || !Y.x) return;
    let cerca = 1e9; for (const q of L) cerca = Math.min(cerca, Math.hypot(q.f.x - Y.x, q.f.y - Y.y));
    if (this.nivel === 1) {
      if ((this.mandaT -= dt) <= 0 && p?.manso) { this.mandaT = .3; if (Math.hypot(p.f.x - Y.x, p.f.y - Y.y) > 1.8) { C.manda(p, [Y.x, Y.y]); p.prisa = 3.3; } else p.ruta = null; } if (!this.alto && cerca < 22 && this.sinVer < 1) { this.alto = true; this.corriendo = 0; this.dice('li-alto', 'Un miñón'); }
      if (this.alto && Y.v > 1 && (this.corriendo += dt) > 9 && this.sinVer < 3) { this.dice('li-corre', 'Un miñón'); this.nivel = 2; this.bravos(); this.sitúa(); return; }
    }
    this.pegado = cerca < 2.3 && Y.v < 1.2 && this.sinVer < 2 ? this.pegado + dt : 0; if (this.pegado > 1.3) this.preso();
  }
  /** Los que sobran se van cuando ya no se les ve. */
  private despeja(): void { const Y = this.combate.yo; if (this.buscan.length) { const i = this.turno++ % this.buscan.length, p = this.buscan[i], d = Math.hypot(p.f.x - Y.x, p.f.y - Y.y); if (p.ido) this.buscan.splice(i, 1); else if (this.combate.enPie(p) && (d > 90 || d > 30 && !this.combate.ve(p.f.x, p.f.y, Y.x, Y.y))) { this.combate.quita(p); this.buscan.splice(i, 1); } } }
  /** Para quien es miñón: de vez en cuando, ladrones en alguna calle. Y los de las chozas. */
  private robos(dt: number): void {
    const C = this.combate, Y = C.yo, A = this.asalto; if (this.campo.some((p) => p.manso) && Math.hypot(Y.x - CHOZAS[0], Y.y - CHOZAS[1]) < 58) for (const p of this.campo) { p.manso = false; p.quedo = false; }
    if (!A) { if ((this.proximo -= dt) > 0) return; const q = this.lejano(60, 150); if (!q || Y.y > 800 || Y.y < 160) { this.proximo = 8; return; } const n = 2 + Math.floor(this.azul() * 3), B = Array.from({ length: n }, (_, k) => this.pon('banda', k + this.dia, k ? this.junto(q[0], q[1], 1.2 + k * .5) : q, 0, { manso: true, sale: [898, 670] })); this.asalto = { B, x: q[0], y: q[1], t: 0 }; this.dice('li-ladrones', 'Una voz'); this.sitúa(); for (const p of this.ronda) if (C.enPie(p)) { C.manda(p, q); p.prisa = 2.6; } return; }
    A.t += dt; const V = A.B.filter((p) => C.enPie(p)); if (V.some((p) => p.manso) && (Math.hypot(Y.x - A.x, Y.y - A.y) < 32 || this.ronda.some((p) => C.enPie(p) && Math.hypot(p.f.x - A.x, p.f.y - A.y) < 26))) for (const p of [...V, ...this.ronda]) if (C.enPie(p)) { p.manso = false; p.prisa = undefined; p.ruta = null; p.piensa = 0; }
    if (A.t > 150) for (const p of V) C.huye(p); if (!V.length) { this.asalto = null; this.proximo = 45 + this.azul() * 50; const presos = A.B.some((p) => p.hace === 'rendido' && !p.ido); if (!presos && A.t > 150) this.w.di(this.t('li-huyen'), 3); for (const p of this.ronda) if (C.enPie(p)) { p.manso = true; p.prisa = undefined; p.ruta = null; } this.sitúa(); }
  }
  /** Lo que se lee y a dónde señala la flecha. */
  private sitúa(): void {
    const antes = this.antes, de = `${this.nivel}|${!!this.asalto}|${this.arriero?.n}|${this.aviso}|${this.ley}`; if (antes === de && this.objetivo) return; this.antes = de; const i = this.quien === 'miliciano' ? this.w.interior('posada-derecha').p : null; if (this.nivel) this.meta(`li-${this.nivel}`, null); else if (this.asalto) this.meta('li-asalto', { x: this.asalto.x, y: this.asalto.y, nombre: 'Los ladrones' }); else if (this.arriero) this.meta('li-soplo', { x: this.arriero.x, y: this.arriero.y, nombre: 'El arriero' }); else if (this.aviso === 1) this.meta('li-mira', null); else if (this.aviso === 2 && i) this.meta('li-mira-ya', { x: i.x + i.nx, y: i.y + i.ny, nombre: 'Posada' }); else this.meta(this.ley ? 'li-calma-miñon' : 'li-calma', null);
  }
}
