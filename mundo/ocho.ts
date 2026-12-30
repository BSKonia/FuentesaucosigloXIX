/** Junio de 1800 en pantalla: apuntar, disparar, el objetivo, el dinero y las heridas. La historia está en sim/mision.ts. */
import * as THREE from 'three';
import datos from '../datos/mision1800.json';
import { ARMAS, type Arma } from '../sim/combate.ts';
import { Mision, type DMision, type Guardado, type MundoMision, type Quienes } from '../sim/mision.ts';
import { Libre } from '../sim/libre1800.ts';
import { Armas } from './armas.ts';
import type { Entrada } from './entrada.ts';
export const DATOS1800 = datos as unknown as DMision;
/** En la dirección, sin eñe. */
export const quienDe = (s: string | null): Quienes => s === 'bandolero' || s === 'miliciano' ? s : 'miñon';
const $ = (i: string): HTMLElement => document.getElementById(i)!, clave = (q: Quienes, libre = false): string => `${libre ? 'libre' : 'mision'}-1800-${q}`;
export const guardada = (q: Quienes): Guardado | null => { try { const g = JSON.parse(localStorage.getItem(clave(q)) ?? 'null') as Guardado | null; /* las guardadas antes de que hubiera una escena más */ if (g && !g.v && q !== 'miñon' && g.escena > 1) g.escena++; return g && Number.isInteger(g.escena) && g.escena > 0 && g.escena < DATOS1800.escenas[q].length && Number.isFinite(g.dinero) && Number.isFinite(g.botin) ? g : null; } catch { return null; } };
export const guardadaLibre = (q: Quienes): Guardado | null => { try { const g = JSON.parse(localStorage.getItem(clave(q, true)) ?? 'null') as Guardado | null; return g && Number.isFinite(g.dinero) && Number.isFinite(g.botin) ? { escena: 0, dinero: g.dinero, botin: g.botin } : null; } catch { return null; } };
export class Ocho {
  readonly m: Mision; readonly armas: Armas; private apunta = false; private readonly dir = new THREE.Vector3(); private hud = ''; private ultimo = -99; private t = 0; private fov = 68; private alarmaT = 0; private readonly w: MundoMision; /** Lleva el arma en la mano. */ lleva = false; private cierra = false;
  constructor(q: Quienes, w: Omit<MundoMision, 'guarda'>, suelta = false) { this.w = { ...w, guarda: (g) => { try { if (g.escena < 0) localStorage.removeItem(clave(q, suelta)); else localStorage.setItem(clave(q, suelta), JSON.stringify({ ...g, v: 2 })); } catch { /* sin memoria */ } } }; this.m = new (suelta ? Libre : Mision)(DATOS1800, q, this.w); this.armas = new Armas(DATOS1800.personajes[q].arma); $('mision').hidden = false; document.body.classList.add('ocho'); /* en el móvil, el botón de la carga cambia de arma */ const b = document.querySelector<HTMLElement>('#botones [data-k=KeyC]'); if (b && DATOS1800.personajes[q].arma.length > 1) { b.textContent = 'Otra arma'; b.hidden = false; b.style.display = ''; } }
  /** En el modo libre, si lo están buscando. */ get buscado(): boolean { return this.m instanceof Libre && this.m.nivel > 0; }
  get arma(): Arma { return this.m.combate.yo.arma; }
  private rayo(cam: THREE.PerspectiveCamera): [[number, number, number], [number, number, number]] { const d = cam.getWorldDirection(this.dir), p = cam.position; return [[p.x, -p.z, p.y], [d.x, -d.z, d.y]]; }
  /** Teclas y ratón. Devuelve si la E ya está usada. */
  manda(ent: Entrada, cam: THREE.PerspectiveCamera, pie: boolean, mira: number): boolean {
    const Y = this.m.combate.yo, libre = pie && !this.m.acabada && !this.w.sala(); this.lleva = libre; if (!libre) { this.apunta = false; return false; } if (ent.tactil) { if (ent.pulsada('Boton2')) this.apunta = !this.apunta; } else this.apunta = ent.t.has('Boton2');
    if (ent.pulsada('KeyC')) { const l = DATOS1800.personajes[this.m.quien].arma; if (l.length > 1) { Y.arma = l[(l.indexOf(Y.arma) + 1) % l.length]; Y.carga = Math.max(Y.carga, 1.2); this.w.di(ARMAS[Y.arma].nombre, 1.2); } }
    if (ent.pulsada('Boton0')) { if (this.m.combate.golpea(mira)) this.w.di(`Con la ${ARMAS[Y.arma].filo}.`, 1); else if (this.apunta) { if (this.m.quieta) this.w.di(this.m.t('no-todavia'), 1.2); else { const [o, d] = this.rayo(cam), r = this.m.combate.dispara(o, d, ent.tactil ? .6 : .34); if (r.susto) this.m.asusta(r.susto); if (!r.ok && r.por !== 'vacia') this.w.di(this.m.t(r.por === 'niño' ? 'no-niño' : r.por === 'amigo' ? 'no-amigo' : r.por === 'rendido' ? 'no-rendido' : 'no-gente'), 1.8); } } }
    const a = this.m.accion(); if (a && ent.pulsada('KeyE')) { a.hace(); return true; } return false;
  }
  /** Avanza la historia. */
  corre(dt: number, pie: (x: number, y: number) => number): void {
    this.t += dt; if (this.m.paso(dt)) { this.armas.limpia(); this.m.repite(); } for (const s of this.m.combate.sucesos.splice(0)) { this.armas.suceso(s, pie(s.x, s.y)); if (s.t === 'tiro') { this.alarmaT = 9; this.w.vida.alarma = { x: s.x, y: s.y }; if (this.t - this.ultimo > 15) { this.ultimo = this.t; this.w.recoge(); } } if (s.t === 'rinde' && s.p && Math.hypot(s.x - this.m.combate.yo.x, s.y - this.m.combate.yo.y) < 30) this.w.di(this.m.t('no-rendido'), 1.6); }
    /* bajo tierra no se pasa por `ver` */ if (this.w.sala()) this.letras(false);
    if (this.alarmaT > 0 && (this.alarmaT -= dt) <= 0) this.w.vida.alarma = null;
  }
  /** Lo que se ve de quien juega: arma, mira, objetivo y heridas. `manos`, si se le ve desde fuera. */
  ver(dt: number, cam: THREE.PerspectiveCamera, manos: [THREE.Vector3, THREE.Vector3] | null, alto: number, noche: number, tapado: boolean): void {
    const A = this.armas, Y = this.m.combate.yo, si = this.lleva && !tapado; A.alza += ((this.apunta && si ? 1 : 0) - A.alza) * Math.min(1, dt * 9); if (A.alza < .004) A.alza = 0; const f = 68 - 20 * A.alza; if (Math.abs(f - this.fov) > .02) { this.fov = f; cam.fov = f; cam.updateProjectionMatrix(); }
    A.enMano(si ? Y.arma : null, manos?.[1] ?? null, manos?.[0] ?? null, cam, dt, this.recarga); A.actualizar(dt, alto, 1 - noche * .82);
    this.letras(si);
    const q = A.alza > .4 && si; if (q === this.cierra) { this.cierra = !q; $('mira').hidden = !q; } $('herida').style.opacity = String(Math.max(0, Math.min(1, (1 - Y.salud) * 1.05)));
  }
  private letras(si: boolean): void {
    const M = this.m, Y = M.combate.yo, h = `${M.objetivo}|${M.dinero}|${M.botin}|${Y.arma}|${Y.carga > 0 ? Math.ceil(Y.carga) : 0}|${si}|${M.rotulo}`; if (h !== this.hud) { this.hud = h; $('mision-que').textContent = M.objetivo; $('mision-escena').textContent = M.rotulo; $('mision-dinero').textContent = `${M.dinero} reales${M.botin ? `, y botín por ${M.botin}` : ''}`; $('arma').textContent = si ? `${ARMAS[Y.arma].nombre}: ${Y.carga > 0 ? `recargando, ${Math.ceil(Y.carga)} s` : 'cargado'}`.replace(/^((?:Pistola|Escopeta): )cargado/, '$1cargada') : ''; }
  }
  /** De 1, recién disparada, a 0, cargada. Ocupa la mitad del tiempo en alzar las manos y bajarlas. */
  get recarga(): number { const Y = this.m.combate.yo, k = Y.carga / ARMAS[Y.arma].recarga; return Y.carga <= 0 ? 0 : Math.min(1, k * 6, (1 - k) * 6); }
}
