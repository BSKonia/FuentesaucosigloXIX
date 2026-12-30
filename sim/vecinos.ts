/** Vecinos con nombre y rutina. Cada tarea dice a qué hora hay que estar en un sitio; la salida se calcula con la ruta, el paso y el ritmo del reloj. */
import { C, type Campo } from './campo.ts';
import { Caminos, enSenda, senda, type Senda } from './caminos.ts';
import type { Mapa, P2 } from './mapa.ts';
import { puertaCerca, type Puerta } from './puertas.ts';
import type { Reloj } from './reloj.ts';
import type { Figura, Gesto, Vida } from './vida.ts';
export type Lleva = 'cantaro' | 'cesta' | 'azada';
export interface DLugar { clase: string; nota: string; puerta?: P2; sitio?: P2; mira?: number; pozo?: P2; campo?: P2; busca?: string[] }
export interface DTarea { h: number; en: string; que: string; gesto?: Gesto | 'labor'; lleva?: Lleva }
export type ClaseDia = 'diario' | 'martes' | 'domingo';
export interface DVecino { id: string; nombre: string; oficio: string; clase: string; nota: string; cuerpo: 'hombre' | 'jornalero' | 'viejo' | 'mujer' | 'vieja' | 'moza'; ropa: string; paso: number; saludo: { id: string; texto: string; audio: string | null }; burro?: boolean; dias: { diario: DTarea[] } & Partial<Record<ClaseDia, DTarea[]>> }
export interface DVecinos { nota: string; lugares: Record<string, DLugar>; vecinos: DVecino[] }
interface Lugar { x: number; y: number; a: number; puerta?: Puerta }
interface Cita extends DTarea { t: number; gesto?: Gesto }
export interface Vecino { d: DVecino; f: Figura; burro?: Figura; cita: Cita; va: { q: Senda; s: number; a: Cita } | null; dx: number; dy: number; px: number; py: number; saludado: number }
const DENTRO = 1.1, FUERA = 1;
export class Vecinos {
  readonly todos: Vecino[] = []; readonly abiertas = new Map<Puerta, number>(); private readonly d: DVecinos; private readonly m: Mapa; private readonly r: Reloj; private readonly caminos: Caminos; private readonly campo: Campo; private readonly sendas = new Map<string, Senda>(); private readonly sitios = new Map<string, Lugar>(); private seg = 0;
  /** Quién acaba de saludar. Quien dibuja lo lee y lo vacía. */
  readonly dichos: Vecino[] = [];
  constructor(m: Mapa, campo: Campo, d: DVecinos, r: Reloj, vida: Vida) {
    this.m = m; this.d = d; this.r = r; this.campo = campo; this.caminos = new Caminos(m); vida.forja = false;
    for (const v of d.vecinos) { const f = vida.vecino(v.cuerpo === 'mujer' || v.cuerpo === 'vieja' || v.cuerpo === 'moza' ? 'mujer' : 'hombre', v.id); f.cuerpo = v.cuerpo; f.ropa = parseInt(v.ropa.slice(1), 16); const u: Vecino = { d: v, f, cita: this.agenda(v, r.dia)[0], va: null, dx: 0, dy: 0, px: 0, py: 0, saludado: -99 }; if (v.burro) u.burro = vida.vecino('burro', v.id); this.todos.push(u); }
    this.situar();
  }
  claseDia(dia: number): ClaseDia { const w = this.r.fechaDe(dia).getUTCDay(); return w === 0 ? 'domingo' : w === 2 ? 'martes' : 'diario'; }
  private readonly hechas = new Map<string, Cita[]>();
  /** Las tareas de un día. Si no da tiempo a llegar andando al ritmo normal, la tarea se quita; la última, volver a casa, se queda. */
  agenda(v: DVecino, dia: number): Cita[] {
    const cl = `${v.id}${dia}`; let o = this.hechas.get(cl); if (o) return o; o = []; const min = this.r.normal, todas = (v.dias[this.claseDia(dia)] ?? v.dias.diario).map((c): Cita => ({ ...c, t: dia * 24 + c.h, gesto: c.gesto === 'labor' ? this.labor(c.en) : c.gesto }));
    const cabe = (a: Cita, b: Cita): boolean => b.t - this.tarda(v, this.senda(a, b), min) >= a.t + .05;
    todas.forEach((c, i) => { if (i === todas.length - 1) while (o!.length > 1 && !cabe(o![o!.length - 1], c)) o!.pop(); if (!o!.length || i === todas.length - 1 || cabe(o![o!.length - 1], c)) o!.push(c); });
    if (this.hechas.size > 90) this.hechas.clear(); this.hechas.set(cl, o); return o;
  }
  /** Se siega si la mies está en pie y ya no es mayo; si no, se cava. */
  private labor(en: string): Gesto { const l = this.lugar(en), k = this.campo.cubierta(l.x, l.y); return this.campo.momento !== '1808-mayo' && (k === C.trigo || k === C.cebada) ? 'segar' : 'cavar'; }
  private citas(v: DVecino): Cita[] { const d = this.r.dia; return [d - 1, d, d + 1].flatMap((k) => this.agenda(v, k)); }
  /** Sitio visible dentro de una casa abierta: se entra hasta él en vez de desaparecer tras la puerta. */
  readonly puestos = new Map<string, { senda: P2[]; x: number; y: number; a: number; gesto: Gesto }>();
  dentroDe(id: string, p: { senda: P2[]; x: number; y: number; a: number; gesto: Gesto }): void { this.puestos.set(id, p); this.sendas.clear(); this.situar(); }
  lugar(id: string): Lugar {
    let l = this.sitios.get(id); if (l) return l; const d = this.d.lugares[id], m = this.m; if (!d) throw new Error(`lugar desconocido: ${id}`);
    if (d.puerta) { const p = puertaCerca(m, d.puerta), lado = [1.15, -1.15, 1.6, -1.6, .8, -.8].find((e) => !m.contacto(p.x + p.nx * .75 - p.ny * e * (p.an / 1.2), p.y + p.ny * .75 + p.nx * e * (p.an / 1.2), .35)) ?? 0; l = { x: p.x + p.nx * .75 - p.ny * lado * (p.an / 1.2), y: p.y + p.ny * .75 + p.nx * lado * (p.an / 1.2), a: Math.atan2(p.ny, p.nx), puerta: p }; }
    else if (d.pozo) { const [x, y] = d.pozo, c = m.cercaCalle(x, y, 14), b = c ? Math.atan2(c.y - y, c.x - x) : 0; let a = b; for (let k = 0; k < 16; k++) { a = b + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .4; if (!m.contacto(x + Math.cos(a) * 1.3, y + Math.sin(a) * 1.3, .4)) break; } l = { x: x + Math.cos(a) * 1.3, y: y + Math.sin(a) * 1.3, a: a + Math.PI }; }
    else if (d.campo) { const cod = (d.busca ?? []).map((b) => C[b as 'trigo']); let g = 1e9; l = { x: d.campo[0], y: d.campo[1], a: 0 }; for (let u = -80; u <= 80; u += 2) for (let w = -80; w <= 80; w += 2) { const x = d.campo[0] + u, y = d.campo[1] + w, k = cod.indexOf(this.campo.cubierta(x, y) as 1); if (k < 0 || cod[k] !== this.campo.cubierta(x + 2, y + 2) || m.contacto(x, y, 2)) continue; const p = k * 30 + Math.hypot(u, w); if (p < g) { g = p; l = { x, y, a: this.campo.giro(x, y) }; } } }
    else l = { x: d.sitio![0], y: d.sitio![1], a: (d.mira ?? 0) * Math.PI / 180 };
    this.sitios.set(id, l); return l;
  }
  /** Dónde se ponen, para no plantar nada encima. */
  ocupados(): P2[] { return Object.keys(this.d.lugares).map((k) => { const l = this.lugar(k); return [l.x, l.y]; }); }
  private donde(c: DTarea): { p: P2[]; dentro: boolean } { const l = this.lugar(c.en), p = l.puerta; const o = c.gesto ? undefined : this.puestos.get(c.en); return p && o ? { p: [[p.x + p.nx * FUERA, p.y + p.ny * FUERA], ...o.senda, [o.x, o.y]], dentro: true } : p && !c.gesto ? { p: [[p.x + p.nx * FUERA, p.y + p.ny * FUERA], [p.x - p.nx * DENTRO, p.y - p.ny * DENTRO]], dentro: true } : { p: [[l.x, l.y]], dentro: false }; }
  /** Ruta entera, de dentro de una casa a dentro de otra si hace falta. */
  senda(a: DTarea, b: DTarea): Senda {
    const k = `${a.en}${a.gesto ? '' : '*'}>${b.en}${b.gesto ? '' : '*'}`; let q = this.sendas.get(k); if (q) return q; const A = this.donde(a), B = this.donde(b);
    const r = a.en === b.en && A.dentro === B.dentro ? [A.p[0]] : this.caminos.ruta(A.p[0], B.p[0]); if (!r) throw new Error(`no hay camino de ${a.en} a ${b.en}`);
    q = a.en === b.en && A.dentro === B.dentro ? senda([A.p[A.p.length - 1]]) : senda([...(A.dentro ? A.p.slice(1).reverse() : []), ...r, ...(B.dentro ? B.p.slice(1) : [])]); this.sendas.set(k, q); return q;
  }
  /** Horas del juego que se tarda, al ritmo dado en minutos reales por hora. */
  tarda(v: DVecino, q: Senda, min = this.r.minutosHora): number { return q.largo / v.paso / 60 / min; }
  /** Pone a cada uno donde debe estar a esta hora. Se usa al empezar y al saltar el tiempo. */
  situar(): void {
    const t = this.r.t; this.abiertas.clear(); for (const v of this.todos) { const c = this.citas(v.d); let i = c.length - 2; while (i > 0 && c[i].t > t) i--; const n = c[i + 1], q = this.senda(c[i], n), sale = n.t - this.tarda(v.d, q); v.cita = c[i]; v.dx = v.dy = 0; v.va = t >= sale ? { q, s: Math.min(q.largo, (t - sale) * this.r.minutosHora * 60 * v.d.paso), a: n } : null; this.poner(v, 0); v.px = v.f.x; v.py = v.f.y; }
  }
  private siguiente(v: Vecino): Cita { const c = this.citas(v.d); return c.find((x) => x.t > v.cita.t + 1e-6)!; }
  paso(dt: number, jx: number, jy: number): void {
    this.seg += dt; for (const v of this.todos) { if (v.f.habla) continue;
      const f = v.f; if (!f.fuera) { v.dx += f.x - v.px; v.dy += f.y - v.py; }   // lo que se haya apartado del carro
      if (!v.va) { const n = this.siguiente(v), q = this.senda(v.cita, n); if (this.r.t >= n.t - this.tarda(v.d, q)) v.va = { q, s: 0, a: n }; }
      if (v.va) { v.va.s += v.d.paso * dt; if (v.va.s >= v.va.q.largo) { v.cita = v.va.a; v.va = null; } }
      this.poner(v, dt); v.px = f.x; v.py = f.y;
      const d = Math.hypot(f.x - jx, f.y - jy); f.saludo = Math.max(0, (f.saludo ?? 0) - dt); if (!f.fuera && d < 5.5 && this.seg - v.saludado > 150 && ['andar', 'guisar', 'quieto', 'hablar', 'sentado', 'vender', 'pregonar'].includes(f.gesto) && Math.abs(Math.atan2(Math.sin(Math.atan2(jy - f.y, jx - f.x) - f.a), Math.cos(Math.atan2(jy - f.y, jx - f.x) - f.a))) < 1.3) { v.saludado = this.seg; f.saludo = 1.8; this.dichos.push(v); }
    }
    for (const [p, q] of this.abiertas) { const cerca = this.todos.some((v) => v.va && !v.f.fuera && Math.hypot(v.f.x - p.x, v.f.y - p.y) < 1.7 && this.usa(v, p)), z = Math.max(0, Math.min(1, q + (cerca ? 1 : -1) * dt * 2.2)); if (z <= 0 && !cerca) this.abiertas.delete(p); else this.abiertas.set(p, z); }
  }
  private usa(v: Vecino, p: Puerta): boolean { return !!v.va && (!v.cita.gesto && this.lugar(v.cita.en).puerta === p && v.va.s < 4 || !v.va.a.gesto && this.lugar(v.va.a.en).puerta === p && v.va.s > v.va.q.largo - 4); }
  private poner(v: Vecino, dt: number): void {
    const f = v.f, m = this.m, b = v.burro; let x: number, y: number, a: number;
    if (v.va) {
      const { q, s } = v.va, o = enSenda(q, s), e = enSenda(q, Math.min(q.largo, s + .9)); x = o.x; y = o.y; a = Math.hypot(e.x - x, e.y - y) > .05 ? Math.atan2(e.y - y, e.x - x) : o.a; f.gesto = 'andar'; f.v = v.d.paso; f.fase += f.v * dt / 1.4; const c = v.va.a; f.lleva = c.lleva; f.fuera = false;
      for (const w of [v.cita, c]) { const p = !w.gesto && !this.puestos.has(w.en) && this.lugar(w.en).puerta; if (p && Math.hypot(x - p.x, y - p.y) < 1.7 && this.usa(v, p) && !this.abiertas.has(p)) this.abiertas.set(p, .01); }
      // Bajo el dintel no se desvía
      if (!v.cita.gesto && s < 2.4 && this.lugar(v.cita.en).puerta || !c.gesto && s > q.largo - 2.4 && this.lugar(c.en).puerta) v.dx = v.dy = 0;
    } else if (!v.cita.gesto && this.puestos.has(v.cita.en)) { const o = this.puestos.get(v.cita.en)!; f.fuera = false; f.gesto = o.gesto; f.v = 0; f.lleva = undefined; ({ x, y, a } = o); v.dx = v.dy = 0; } else { const l = this.lugar(v.cita.en); f.fuera = !v.cita.gesto; f.gesto = v.cita.gesto ?? 'quieto'; f.v = 0; f.lleva = undefined; x = f.fuera && l.puerta ? l.puerta.x - l.puerta.nx * DENTRO : l.x; y = f.fuera && l.puerta ? l.puerta.y - l.puerta.ny * DENTRO : l.y; a = l.a; if (f.fuera) v.dx = v.dy = 0; }
    if (f.aparte <= 0 && !f.toca) { const d = Math.hypot(v.dx, v.dy), k = d > 0 ? Math.max(0, 1 - dt * .9 / d) : 0; if (!m.contacto(x + v.dx * k, y + v.dy * k, .2)) { v.dx *= k; v.dy *= k; } }
    f.x = x + v.dx; f.y = y + v.dy; f.a += Math.atan2(Math.sin(a - f.a), Math.cos(a - f.a)) * (dt ? Math.min(1, dt * 5) : 1); f.z = m.pie(f.x, f.y);
    if (b) { b.fuera = f.fuera; b.v = f.v; b.gesto = 'quieto'; const o = v.va ? enSenda(v.va.q, Math.max(0, v.va.s - 2.3)) : null; if (v.va && v.va.s < 2.3 && !v.cita.gesto) b.fuera = true;
      if (o) { b.x = o.x + v.dx; b.y = o.y + v.dy; b.a += Math.atan2(Math.sin(o.a - b.a), Math.cos(o.a - b.a)) * (dt ? Math.min(1, dt * 4) : 1); b.fase += f.v * dt / 1.4; } else if (!dt && !f.fuera) { b.x = x - Math.cos(a) * .2 + Math.sin(a) * 1.4; b.y = y - Math.sin(a) * .2 - Math.cos(a) * 1.4; b.a = a; } b.z = m.altura(b.x, b.y); }
  }
  /** Qué hace ahora, en una frase. */
  ahora(v: Vecino): string { return v.va ? `va: ${v.va.a.que}` : v.cita.que; }
}
