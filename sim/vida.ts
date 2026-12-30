/** Gente y animales del camino: dónde están, qué hacen y qué se oye. Nadie se queda delante del carro. */
import { C, azar, type Campo } from './campo.ts';
import type { Mapa } from './mapa.ts';
import type { Carro } from './carro.ts';
import type { Arriero } from './arriero.ts';
import { Compania, type Hace } from './compania.ts';
export type Gesto = 'cavar' | 'segar' | 'barrer' | 'sacar' | 'sentado' | 'hablar' | 'quieto' | 'andar' | 'pastor' | 'martillar' | 'hilar' | 'vender' | 'pregonar' | 'serrar' | 'coser' | 'devanar' | 'lavar' | 'jugar' | 'guisar' | 'firme' | 'alto' | 'monta' | 'suelo' | 'cojea' | 'comer' | 'beber' | 'naipes' | 'servir' | 'cortar' | 'caido' | 'rendido';
export type Tipo = 'hombre' | 'mujer' | 'burro' | 'mula' | 'caballo' | 'perro' | 'gato' | 'oveja' | 'gallina' | 'vaca' | 'cerdo' | 'cabra' | 'pozo' | 'cruz' | 'fragua' | 'aves';
interface DFigura { t: string; gesto?: Gesto; dx?: number; dy?: number; mira?: number; n?: number; hasta?: number; v?: number; atras?: number; cantaro?: boolean }
export interface Hito { id: string; que: string; calle: string; s: number; lado: number; d: number; busca?: string[]; pared?: boolean; momentos?: string[]; figuras: DFigura[] }
export interface Figura { /** Junio de 1800: qué arma lleva, de qué lado está y, si ha caído, cuánto, de 0 a 1. */ arma?: 'fusil' | 'trabuco' | 'escopeta' | 'pistola'; bando?: 'miñon' | 'banda' | 'milicia'; cae?: number; /** Buey: más grande que la vaca. */ buey?: boolean; /** De 0 a 1: el buey se planta, o el hombre tira de él con todo el cuerpo. */ forceja?: number; /** Cuánto tuerce la cabeza el animal que se lleva, para que la soga le llegue. */ tuerce?: number; /** Pegado a otro: segundos en los que no vuelve a su sitio. */ toca?: number; /** Lo mueve el pastoreo. */ suelto?: boolean; /** Su corral se ha abierto: ya no lo saca el pastor. */ libre?: boolean; /** Perro: adónde lo manda el pastor. */ meta?: { x: number; y: number }; /** Un empellón: cuánto le queda, de 1 a 0, y hacia dónde lo lleva. */ empujon?: number; ex?: number; ey?: number; /** Sin sombrero, como en la iglesia. */ descubierto?: boolean; /** Está hablando conmigo: no se mueve. */ habla?: boolean; /** En la cuadra, sin carga; o en un asiento o banco de la casa. */ descansa?: boolean; t: Tipo; gesto: Gesto; hito: string; x: number; y: number; z: number; a: number; v: number; fase: number; reloj: number; n: number; mirada: number; cantaro: boolean; x0: number; y0: number; a0: number; vive: boolean; ruta?: { calle: number; s: number; s0: number; hasta: number; v: number; d: number; atras: number }; grupo?: { x: number; y: number; r?: number }; llamado: number; aparte: number; fuera?: boolean; /** Perros: raza, pelo, nombre, y si va conmigo. */ raza?: string; capa?: number; nombre?: string; conmigo?: boolean; /** Perros y gatos: qué hacen, si están alerta, y a qué altura (sobre una tapia). */ hace?: Hace; tenso?: number; sobre?: number; ladra?: number; pausa?: number; huye?: number; caza?: number; presa?: Figura; nacion?: string; /** El animal que monta. */ montura?: Figura; /** Soldado: qué hace y de qué va. */ mosquete?: 'hombro' | 'terciado' | 'apunta' | 'suelto' | null; /** Lo mueve vecinos.ts. */ guiado?: boolean; cuerpo?: string; ropa?: number; lleva?: 'cantaro' | 'cesta' | 'azada' | 'saco' | 'leña' | 'carretilla' | 'jarra'; /** Mesa a la que se sienta: los de una misma brindan a la vez. */ mesa?: number; /** Animal que lleva del ronzal. */ tira?: Figura; /** De qué habla, si es de una casa: principio del identificador de sus frases. */ dice?: string; saludo?: number; /** 1, persona mayor de edad; menos, niños. */ talla?: number; mercancia?: number }
export interface DCorral { id: string; que: string; clase: string; portillo: [number, number]; fuera: [number, number]; centro: [number, number]; radio: number; calle: string; ganado: { t: Tipo; n: number }[] }
export interface Ruido { t: 'azada' | 'hoz' | 'escoba' | 'garrucha' | 'esquila' | 'balido' | 'ladrido' | 'maullido' | 'ronroneo' | 'gallina' | 'gallo' | 'martillo' | 'casco' | 'alondra' | 'mugido' | 'gruñido' | 'cabra' | 'sierra' | 'hombre' | 'mujer' | 'niño' | 'ropa' | 'botas' | 'tambor' | 'tiro' | 'risa' | 'jarras' | 'guitarra' | 'porton' | 'sordo'; x: number; y: number; z: number }

const dif = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export class Vida {
  readonly figuras: Figura[] = []; readonly hitos: { id: string; que: string; x: number; y: number }[] = []; ruidos: Ruido[] = [];
  readonly mapa: Mapa; private readonly compania = new Compania(this as never); private readonly campo: Campo; private t = 0;
  /** Fuera de horas de trabajo la gente se recoge, pero nadie desaparece a la vista. */
  deDia = true;
  /** Carros de otros: también hay que apartarse de ellos. */ carros: { x: number; y: number; a: number; v: number; fuera: boolean }[] = [];
  /** Hay soldados cerca: los perros no callan. */ alarma: { x: number; y: number } | null = null; deNoche = false;
  constructor(mapa: Mapa, campo: Campo, hitos: Hito[]) {
    this.mapa = mapa; this.campo = campo;
    for (const h of hitos) if (!h.momentos || h.momentos.includes(campo.momento)) this.poner(h);
  }
  private poner(h: Hito): void {
    const m = this.mapa, n = m.villa.calles.findIndex((c) => c.id === h.calle), [px, py] = m.puntoEn(n, h.s), [qx, qy] = m.puntoEn(n, h.s + 1), a = Math.atan2(qy - py, qx - px), nx = -Math.sin(a) * h.lado, ny = Math.cos(a) * h.lado;
    let x = px + nx * h.d, y = py + ny * h.d, mira = Math.atan2(-ny, -nx);
    if (h.pared) { let d = 1.4; while (d < h.d && !m.contacto(px + nx * (d + .2), py + ny * (d + .2), .55)) d += .1; x = px + nx * d; y = py + ny * d; }
    if (h.busca) {
      const cod = h.busca.map((b) => C[b as 'trigo']); let mejor = 1e9;
      for (let u = -26; u <= 26; u += 2) for (let v = 8; v <= 44; v += 2) { const X = px + Math.cos(a) * u + nx * v, Y = py + Math.sin(a) * u + ny * v, k = cod.indexOf(this.campo.cubierta(X, Y) as 1); if (k < 0 || cod[k] !== this.campo.cubierta(X + 3, Y + 1.5) || m.contacto(X, Y, 3)) continue; const p = k * 5 + Math.abs(u) * .5 + Math.abs(v - h.d) * 1.6; if (p < mejor) { mejor = p; x = X; y = Y; } }
      mira = this.campo.giro(x, y);
    }
    this.hitos.push({ id: h.id, que: h.que, x, y });
    const cx = Math.cos(a), cy = Math.sin(a);
    for (const f of h.figuras) {
      const X = x + cx * (f.dx ?? 0) + nx * -(f.dy ?? 0), Y = y + cy * (f.dx ?? 0) + ny * -(f.dy ?? 0), cuantos = f.t === 'rebaño' || f.t === 'gallinas' ? f.n ?? 5 : 1, grupo = { x: X, y: Y };
      for (let i = 0; i < cuantos; i++) {
        const r = azar(this.figuras.length, 5), q = azar(this.figuras.length, 9), radio = f.t === 'rebaño' ? 7.5 : 1.1, ox = cuantos > 1 ? Math.cos(q * 6.28) * radio * Math.sqrt(r) : 0, oy = cuantos > 1 ? Math.sin(q * 6.28) * radio * Math.sqrt(r) * (f.t === 'rebaño' ? .7 : 1) : 0;
        const t = (f.t === 'rebaño' ? 'oveja' : f.t === 'gallinas' ? 'gallina' : f.t) as Tipo, u: Figura = { t, gesto: f.gesto === 'segar' && this.campo.momento === '1808-mayo' ? 'cavar' : f.gesto ?? 'quieto',   /* en mayo la mies se escarda */ hito: h.id, x: X + ox, y: Y + oy, z: 0, a: cuantos > 1 ? q * 6.28 : t === 'burro' && !f.hasta ? a : mira + (f.mira ?? 0), v: 0, fase: r, reloj: r * 6, n: this.figuras.length, mirada: 0, cantaro: !!f.cantaro, x0: 0, y0: 0, a0: 0, vive: true, llamado: 0, aparte: 0 };
        if (f.gesto === 'sacar' || f.gesto === 'hablar') u.a = Math.atan2(y - Y, x - X) || (f.gesto === 'hablar' ? a : u.a);
        if (f.hasta !== undefined) { u.ruta = { calle: n, s: h.s + (f.atras ?? 0), s0: h.s + (f.atras ?? 0), hasta: f.hasta, v: f.v ?? 1.1, d: h.d * h.lado, atras: f.atras ?? 0 }; }
        if (cuantos > 1) u.grupo = grupo;
        u.x0 = u.x; u.y0 = u.y; u.a0 = u.a; this.figuras.push(u);
        if (t === 'pozo' || t === 'cruz') { const l = t === 'pozo' ? .62 : .75; m.cerrar([[X - l, Y - l], [X + l, Y - l], [X + l, Y + l], [X - l, Y + l]]); }
      }
    }
  }
  /** Pozos de la villa, fuera del recorrido de llegada. */
  pozo(x: number, y: number): void { this.figuras.push({ t: 'pozo', gesto: 'quieto', hito: 'pozos', x, y, z: 0, a: azar(this.figuras.length, 4) * 6.28, v: 0, fase: 0, reloj: 0, n: this.figuras.length, mirada: 0, cantaro: false, x0: x, y0: y, a0: 0, vive: true, llamado: 0, aparte: 0 }); const l = .62; this.mapa.cerrar([[x - l, y - l], [x + l, y - l], [x + l, y + l], [x - l, y + l]]); }
  /** La fragua suena sola mientras no haya herrero con nombre. */
  forja = true;
  /** Tras un salto de hora: de noche no queda nadie faenando, ni siquiera cerca. */
  situar(): void { for (const f of this.figuras) if (!f.guiado && !['perro', 'gato', 'oveja', 'vaca', 'cerdo', 'cabra', 'burro', 'pozo', 'cruz'].includes(f.t)) f.fuera = !this.deDia; }
  vecino(t: Tipo, id: string): Figura { const f: Figura = { t, gesto: 'quieto', hito: id, x: 0, y: 0, z: 0, a: 0, v: 0, fase: 0, reloj: 0, n: this.figuras.length, mirada: 0, cantaro: false, x0: 0, y0: 0, a0: 0, vive: true, llamado: 0, aparte: 0, guiado: true }; this.figuras.push(f); return f; }
  /** Ganado de corral: se mueve poco, come y a ratos se oye. */
  private pace(f: Figura, dt: number, cada: (s: number) => boolean): void {
    const g = f.grupo!, c = (f.reloj * .045 + f.n * .37) % 1, V = f.t === 'cerdo' ? .55 : f.t === 'cabra' ? .6 : .4;
    if (c < (f.t === 'cerdo' ? .35 : .2)) { const d = Math.hypot(g.x - f.x, g.y - f.y), q = d > (g.r ?? 4) * .7 ? Math.atan2(g.y - f.y, g.x - f.x) : f.a + Math.sin(f.reloj * .4 + f.n) * .8; f.a += dif(q - f.a) * Math.min(1, dt * 1.2); f.v = V; const L = f.t === 'vaca' ? 1.3 : .6, x = f.x + Math.cos(f.a) * V * dt, y = f.y + Math.sin(f.a) * V * dt; if (this.mapa.contacto(x + Math.cos(f.a) * L, y + Math.sin(f.a) * L, .35) || this.figuras.length && this.choca(f, x + Math.cos(f.a) * L, y + Math.sin(f.a) * L)) { f.a += dt * 1.5; f.v = 0; } else { f.x = x; f.y = y; } f.fase += f.v * dt / (f.t === 'vaca' ? 1.3 : .6); } else f.v = 0;
    if (cada(f.t === 'vaca' ? 37 + f.n % 23 : f.t === 'cerdo' ? 6 + f.n % 9 : f.t === 'cabra' ? 19 + f.n % 17 : 999)) this.suena(f.t === 'vaca' ? 'mugido' : f.t === 'cerdo' ? 'gruñido' : 'cabra', f);
  }
  private choca(f: Figura, x: number, y: number): boolean { for (const o of this.corral.get(f.hito) ?? []) if (o !== f && Math.hypot(o.x - x, o.y - y) < (f.t === 'vaca' ? 1.3 : .6)) return true; return false; }
  private readonly corral = new Map<string, Figura[]>();
  /** Ganado y aves de un corral. */
  encorrala(c: DCorral): void { const l: Figura[] = []; this.corral.set(c.id, l); for (const { t, n } of c.ganado) for (let i = 0; i < n; i++) { const f = this.vecino(t, c.id); f.guiado = false; f.grupo = { x: c.centro[0], y: c.centro[1], r: c.radio }; for (let k = 0; k < 30; k++) { const a = azar(f.n, 80 + k) * 6.28, r = Math.sqrt(azar(f.n, 120 + k)) * c.radio * .85; f.x = c.centro[0] + Math.cos(a) * r; f.y = c.centro[1] + Math.sin(a) * r; if (!this.mapa.contacto(f.x, f.y, t === 'vaca' || t === 'burro' ? 1.4 : .5) && !this.choca(f, f.x, f.y)) break; } f.x0 = f.x; f.y0 = f.y; f.a = azar(f.n, 79) * 6.28; f.reloj = azar(f.n, 78) * 60; l.push(f); } }
  suena(t: Ruido['t'], f: Figura): void { if (this.ruidos.length < 24) this.ruidos.push({ t, x: f.x, y: f.y, z: f.z }); }
  /** Se queda a un lado del carro, con su espacio. */
  private apartarse(f: Figura, c: { x: number; y: number; a: number; v: number }, an: number, dt: number): void {
    const dx = f.x - c.x, dy = f.y - c.y, ca = Math.cos(c.a), sa = Math.sin(c.a), u = dx * ca + dy * sa, w = -dx * sa + dy * ca, del = 4.8 + Math.max(0, c.v) * 1.6; f.aparte = Math.max(0, f.aparte - dt);
    if (u < -1.7 || u > del || Math.abs(w) >= an) return;
    let l = Math.sign(w || 1); const paso = Math.min(an - Math.abs(w), dt * (2 + c.v)), libre = (k: number): boolean => !this.mapa.contacto(f.x - sa * k * .5, f.y + ca * k * .5, .22);
    if (!libre(l) && u > 4.4) l = -l;
    const X = f.x - sa * l * paso, Y = f.y + ca * l * paso; if (!this.mapa.contacto(X, Y, .2)) { f.x = X; f.y = Y; } else if (u > 0) { const K = f.x + ca * paso * 1.5, L = f.y + sa * paso * 1.5; if (!this.mapa.contacto(K, L, .2)) { f.x = K; f.y = L; } }
    f.aparte = .4; f.fase += paso / 1.4;
  }
  paso(dt: number, c: Carro, ar: Arriero): void {
    this.t += dt; const ox = ar.enCarro ? c.x : ar.x, oy = ar.enCarro ? c.y : ar.y, m = this.mapa; this.compania.mira(dt, ox, oy);
    for (const f of this.figuras) {
      const dJ = Math.hypot(f.x - ox, f.y - oy), rj = (f.reloj += dt); if (f.t === 'pozo' || f.t === 'cruz') { if (!f.z) f.z = m.altura(f.x, f.y); continue; }
      if (dJ > 260 && !f.ruta) { if (!f.z) f.z = m.pie(f.x, f.y) + (f.sobre ?? 0); continue; }
      if (f.habla) continue; if (f.guiado) { if (f.fuera) continue; } else if (f.t !== 'perro' && f.t !== 'gato' && f.t !== 'oveja' && !(f.grupo && f.t !== 'gallina')) { if (!!f.fuera === this.deDia && dJ > 70) f.fuera = !this.deDia; if (f.fuera) continue; }
      const cada = (s: number): boolean => Math.floor(rj / s) !== Math.floor((rj - dt) / s);
      if (f.ruta) this.andar(f, dt, dJ);
      else if (f.suelto && (f.t === 'vaca' || f.t === 'cerdo')) { if (cada(f.t === 'vaca' ? 37 + f.n % 23 : 6 + f.n % 9)) this.suena(f.t === 'vaca' ? 'mugido' : 'gruñido', f); if (f.t === 'vaca' && f.v > .3 && f.n % 4 === 0 && cada(1.4)) this.suena('esquila', f); }
      else if (f.guiado && (f.t === 'oveja' || f.t === 'cabra')) { if (f.n % 5 === 0 && cada(1.6 + (f.n % 7) * .3)) this.suena('esquila', f); if (cada(29 + f.n % 31)) this.suena(f.t === 'cabra' ? 'cabra' : 'balido', f); }
      else if (f.t === 'burro' && f.grupo || f.t === 'vaca' || f.t === 'cerdo' || f.t === 'cabra' && f.grupo) this.pace(f, dt, cada);
      else if (f.t === 'oveja' || f.t === 'gallina') {
        const ov = f.t === 'oveja', g = f.grupo!, ciclo = (rj * (ov ? .16 : .5) + f.n * .37) % 1; if (ciclo < (ov ? .4 : .3)) { const gx = g.x + (ov && !g.r ? Math.sin(this.t * .02) * 9 : 0), dg = Math.hypot(gx - f.x, g.y - f.y), quiere = dg > (g.r ?? (ov ? 9 : 1.7)) ? Math.atan2(g.y - f.y, gx - f.x) : f.a + Math.sin(rj * .7 + f.n) * .9; f.a += dif(quiere - f.a) * Math.min(1, dt * 2); f.v = ov ? .42 : .3; } else f.v = 0;
        if (Math.hypot(f.x - ox, f.y - oy) < (ov ? 4 : 2.2)) { f.a += dif(Math.atan2(f.y - oy, f.x - ox) - f.a) * Math.min(1, dt * 6); f.v = ov ? 1.6 : 1.4; if (!ov && cada(.7)) this.suena('gallina', f); }
        const X = f.x + Math.cos(f.a) * f.v * dt, Y = f.y + Math.sin(f.a) * f.v * dt; if (m.contacto(X, Y, .25)) f.a += 2; else { f.x = X; f.y = Y; } f.fase += f.v * dt / (ov ? .7 : .25);
        if (ov && f.n % 5 === 0 && cada(1.3 + (f.n % 7) * .35)) this.suena('esquila', f); if (ov && cada(23 + f.n % 19)) this.suena('balido', f); if (!ov && cada(7 + f.n % 5)) this.suena(f.n % 6 === 0 ? 'gallo' : 'gallina', f);
      } else if (f.t === 'perro') this.compania.perro(f, dt, c, dJ, ox, oy); else if (f.t === 'gato') this.compania.gato(f, dt, dJ, ox, oy);
      else if (f.t === 'aves') { if (dJ < 16) f.llamado = 1; f.fase += f.llamado * dt; if (cada(5.5)) this.suena('alondra', f); }
      else {
        const T = f.gesto === 'cavar' ? 1.9 : f.gesto === 'segar' ? 1.5 : f.gesto === 'barrer' ? 1.15 : f.gesto === 'martillar' ? .62 : f.gesto === 'serrar' ? 1.1 : f.gesto === 'lavar' ? 1.3 : 3.4; f.fase = f.gesto === 'andar' || f.aparte > 0 || f.guiado && f.t === 'burro' ? f.fase : rj / T;
        if (cada(T)) { if (f.gesto === 'cavar') this.suena('azada', f); if (f.gesto === 'segar') this.suena('hoz', f); if (f.gesto === 'barrer') this.suena('escoba', f); if (f.gesto === 'sacar') this.suena('garrucha', f); if (f.gesto === 'martillar' && Math.floor(rj / 6) % 2 === 0) this.suena('martillo', f); if (f.t === 'burro' && f.v) this.suena('casco', f); if (f.gesto === 'serrar' && Math.floor(rj / 8) % 3) this.suena('sierra', f); if (f.gesto === 'lavar') this.suena('ropa', f); }
        if (dJ < 32 && (f.gesto === 'hablar' || f.gesto === 'vender' || f.gesto === 'jugar') && cada(f.gesto === 'jugar' ? 2.7 + f.n % 5 : .9 + (f.n % 7) * .23) && azar(f.n, Math.floor(rj)) > .45) this.suena((f.talla ?? 1) < .85 ? 'niño' : f.t === 'mujer' ? 'mujer' : 'hombre', f);
        if (dJ < 34 && (f.gesto === 'comer' || f.gesto === 'beber' || f.gesto === 'naipes') && cada(2.6 + (f.n % 7) * .5)) { const r = azar(f.n, Math.floor(rj)); if (r > .9) this.suena('risa', f); else if (r > .45) this.suena(f.t === 'mujer' ? 'mujer' : 'hombre', f); else if (r < .08) this.suena('jarras', f); }
        if (f.t === 'fragua' && this.forja && cada(.62) && Math.floor(rj / 6) % 2 === 0) this.suena('martillo', f);
      }
      // Levantan la cabeza al pasar el carro
      if (f.t === 'hombre' || f.t === 'mujer') { const q = dJ < 17 ? Math.max(-1.2, Math.min(1.2, dif(Math.atan2(oy - f.y, ox - f.x) - f.a))) : 0; f.mirada += (q - f.mirada) * Math.min(1, dt * 3); }
      if (f.t !== 'fragua' && f.t !== 'aves' && !f.sobre) { this.apartarse(f, c, f.t === 'burro' ? 1.5 : f.t === 'gallina' || f.t === 'oveja' ? 1.15 : 1.25, dt); if (f.hito !== 'carretero') for (const o of this.carros) if (!o.fuera && Math.abs(o.x - f.x) < 9 && Math.abs(o.y - f.y) < 9) this.apartarse(f, o, 1.2, dt);
        if (!f.ruta && !f.grupo && !f.guiado && f.t !== 'perro' && f.t !== 'gato' && f.aparte <= 0 && !f.toca) { const d = Math.hypot(f.x0 - f.x, f.y0 - f.y); if (d > .05 && Math.hypot(c.x - f.x0, c.y - f.y0) > 6) { f.x += (f.x0 - f.x) / d * Math.min(d, dt); f.y += (f.y0 - f.y) / d * Math.min(d, dt); f.fase += dt; } } }
      f.z = m.pie(f.x, f.y) + (f.sobre ?? 0);
    }
  }
  /** Va por el camino hacia quien llega; empieza cuando se acerca y vuelve a su sitio cuando nadie lo ve. */
  private andar(f: Figura, dt: number, dJ: number): void {
    const r = f.ruta!, m = this.mapa; if (r.s > r.hasta && (dJ < 75 + r.atras || f.llamado)) { f.llamado = 1; r.s -= r.v * dt; f.v = r.v; f.fase += r.v * dt / 1.4; } else f.v = 0;
    f.vive = r.s > r.hasta; if ((!f.vive || r.s < r.s0) && dJ > 230) { r.s = r.s0; f.llamado = 0; f.vive = true; f.aparte = 0; }
    const s = Math.max(0, r.s), [x, y] = m.puntoEn(r.calle, s), [u, v] = m.puntoEn(r.calle, s + 1), a = Math.atan2(v - y, u - x), X = x - Math.sin(a) * r.d, Y = y + Math.cos(a) * r.d, k = f.aparte > 0 ? 0 : Math.min(1, dt * 1.5), lejos = Math.hypot(X - f.x, Y - f.y) > 8;
    if (lejos) { f.x = X; f.y = Y; } else { f.x += (X - f.x) * k; f.y += (Y - f.y) * k; if (k === 0 && f.v) { f.x -= Math.cos(a) * r.v * dt; f.y -= Math.sin(a) * r.v * dt; } }
    f.a = a + Math.PI; if (f.t === 'burro' && f.v && Math.floor(f.fase * 4) !== Math.floor((f.fase - r.v * dt / 1.4) * 4)) this.suena('casco', f);
  }
  /** Perros con nombre: cada uno en su puerta. */
  perros(l: { id: string; nombre: string; raza: string; capa: number; x: number; y: number }[]): void { for (const p of l) { const f = this.vecino('perro', p.id); f.guiado = false; f.x = f.x0 = p.x; f.y = f.y0 = p.y; f.a = azar(f.n, 31) * 6.28; for (let k = 0; k < 90 && this.mapa.contacto(f.x, f.y, 1); k++) { const h = k * 2.4, r = .25 + k * .035; f.x = p.x + Math.cos(h) * r; f.y = p.y + Math.sin(h) * r; } f.x0 = f.x; f.y0 = f.y; for (let k = 0; k < 16; k++, f.a += .39) if ([.75, -.75].every((e) => !this.mapa.contacto(f.x + Math.cos(f.a) * e, f.y + Math.sin(f.a) * e, .15))) break; f.a0 = f.a; f.reloj = azar(f.n, 32) * 60; f.raza = p.raza; f.capa = p.capa; f.nombre = p.nombre; f.hace = 'echa'; } }
  /** Altura del caballete de la tapia más cercana: va recto entre sus dos cabos, aunque el suelo no. */
  private lomo(x: number, y: number): number { let d0 = 9, z = this.mapa.altura(x, y); for (const t of this.mapa.tapias) for (let i = 1; i < t.length; i++) { const [ax, ay] = t[i - 1], [bx, by] = t[i], q = (bx - ax) ** 2 + (by - ay) ** 2 || 1, k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / q)), d = Math.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k); if (d < d0) { d0 = d; z = this.mapa.altura(ax, ay) * (1 - k) + this.mapa.altura(bx, by) * k; } } return z + 2.13; }
  gatos(l: { id: string; nombre: string; capa: number; x: number; y: number; tapia?: boolean; a?: number }[]): void { for (const p of l) { const f = this.vecino('gato', p.id); f.guiado = false; f.x = p.x; f.y = p.y; f.capa = p.capa; f.nombre = p.nombre; f.a = p.a ?? azar(f.n, 31) * 6.28; f.reloj = azar(f.n, 32) * 90; f.hace = 'sienta'; if (p.tapia) f.sobre = this.lomo(p.x, p.y) - this.mapa.pie(p.x, p.y); else for (let k = 0; k < 90 && this.mapa.contacto(f.x, f.y, .4); k++) { const h = k * 2.4, r = .25 + k * .035; f.x = p.x + Math.cos(h) * r; f.y = p.y + Math.sin(h) * r; } f.x0 = f.x; f.y0 = f.y; } }
  /** Acariciar: viene conmigo un rato, o para siempre si se queda sin que lo mande. */
  llama(x: number, y: number): Figura | null { let g = 1.9, m: Figura | null = null; for (const f of this.figuras) if ((f.t === 'perro' || f.t === 'gato') && !f.fuera) { const d = Math.hypot(f.x - x, f.y - y); if (d < g) { g = d; m = f; } } return m; }
}
