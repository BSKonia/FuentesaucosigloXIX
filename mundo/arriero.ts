import * as THREE from 'three';
import { zancada } from '../sim/arriero.ts';
import { V } from './modelos.ts';
import { baja, pie, TOBILLO } from '../sim/ademanes.ts';
import { SOBRE, Cuerpo, type Molde, type Talla } from './gente.ts';
/** El arriero. Se le dice dónde van cadera, manos y pies; codos y rodillas se calculan. Adelante +X, izquierda −Z. */
const ABAJO = V(0, -1, 0), PALMA = .075;   // del canto de la muñeca al centro de la mano
export type Postura = 'pie' | 'carro' | 'empuja' | 'monta' | 'ronzal' | 'sentado';
export interface Pose { postura: Postura; v: number; fase: number; giro?: number; balanceo?: number; manos?: [THREE.Vector3, THREE.Vector3]; /** Estribo derecho, visto desde el asiento. */ estribo?: THREE.Vector3 | null; /** Come o bebe con la derecha: de 0, abajo, a 1, en la boca. */ toma?: number | null; /** Visto por sus ojos: sin cabeza, y con el puño derecho aquí. */ ojos?: THREE.Vector3 | null; /** Lleva un arma larga: de 0, terciada, a 1, apuntando; `sube`, hacia dónde apunta; `recarga`, de 0 a 1. */ arma?: { alza: number; sube: number; recarga: number; corta: boolean } | null }
class Miembro {
  readonly a = new THREE.Group(); readonly b = new THREE.Group(); private readonly l1: number; private readonly l2: number;
  constructor(en: THREE.Object3D, l1: number, l2: number) { this.l1 = l1; this.l2 = l2; en.add(this.a, this.b); }
  /** Lleva la punta de `o` a `t`, doblando hacia `polo`. */
  lleva(o: THREE.Vector3, t: THREE.Vector3, polo: THREE.Vector3): void {
    const u = t.clone().sub(o), d = Math.min(this.l1 + this.l2 - .003, Math.max(.12, u.length())); u.normalize();
    const k = Math.acos(Math.max(-1, Math.min(1, (this.l1 ** 2 + d * d - this.l2 ** 2) / (2 * this.l1 * d)))), p = polo.clone().addScaledVector(u, -polo.dot(u)).normalize(), s = u.clone().multiplyScalar(Math.cos(k)).addScaledVector(p, Math.sin(k));
    this.a.position.copy(o); this.a.quaternion.setFromUnitVectors(ABAJO, s); const c = o.clone().addScaledVector(s, this.l1); this.b.position.copy(c); this.b.quaternion.setFromUnitVectors(ABAJO, o.clone().addScaledVector(u, d).sub(c).normalize());
  }
}
export class ArrieroModelo {
  readonly g = new THREE.Group(); readonly manos = [new THREE.Object3D(), new THREE.Object3D()];
  private readonly torso = new THREE.Group(); private readonly cabeza = new THREE.Group(); private readonly brazos: Miembro[] = []; private readonly piernas: Miembro[] = []; private readonly pies: THREE.Group[] = []; private readonly dedos: THREE.Group[] = [];
  private readonly cad = V(0, .985, 0); private inc = 0; private readonly m = [V(0, .85, -.25), V(0, .85, .25)]; private readonly p = [V(0, .08, -.1), V(0, .08, .1)]; private antes: Postura = 'pie'; private t = 0;
  private readonly h: Talla;
  constructor(molde: Molde) {
    const h = this.h = molde.talla; this.g.add(this.torso); this.torso.add(this.cabeza); this.cabeza.position.copy(h.cabeza);
    for (let i = 0; i < 2; i++) { const b = new Miembro(this.torso, h.brazo, h.ante + PALMA), l = new Miembro(this.g, h.muslo, h.pierna), f = new THREE.Group(); this.manos[i].position.set(h.puno[i].x, h.puno[i].y, h.puno[i].z); const de = new THREE.Group(); de.position.copy(h.nudo[i]); b.b.add(de); this.dedos.push(de); b.b.add(this.manos[i]); this.g.add(f); this.brazos.push(b); this.piernas.push(l); this.pies.push(f); }
    const [bi, bd] = this.brazos, [li, ld] = this.piernas, c = new Cuerpo(molde, new THREE.Color(0x6b563f), [this.torso, this.cabeza, bi.a, bi.b, bd.a, bd.b, li.a, li.b, this.pies[0], ld.a, ld.b, this.pies[1], ...this.dedos]); this.g.add(c.m); this.cuerpo = c;
  }
  readonly cuerpo: Cuerpo;
  actualizar(dt: number, o: Pose): void {
    this.t += dt; const q = o.postura, giro = o.giro ?? 0, w = o.fase * Math.PI * 2, corre = Math.max(0, Math.min(1, (o.v - 2.3) / 1.4)), amp = Math.min(1, o.v / .7), resp = Math.sin(this.t * 1.5) * .006;
    const cad = V(0, .985, 0), m = [V(0, 0, 0), V(0, 0, 0)], p = [V(0, 0, 0), V(0, 0, 0)]; let inc = 0, cab = 0, mece = 0, gira = 0, anda = 0; const planta = [0, 0];
    if (q === 'carro' || q === 'monta') {
      const c = q === 'carro'; cad.y = 0; inc = c ? -.13 : -.05 - Math.min(.35, o.v * .045); if (!c) cad.y += Math.abs(Math.sin(w)) * Math.min(.07, Math.max(0, o.v - 1.8) * .03);
      // Al paso la cadera sigue al animal; al galope el cuerpo se cierra y se abre en cada tranco, y las manos van con el cuello
      const anda = c ? 0 : Math.min(1, o.v / .7), gal = c ? 0 : Math.max(0, Math.min(1, (o.v - 4.5) / 2)), va = Math.cos(w * (gal > .5 ? 1 : 2) - 1.4) * anda; inc += va * (.035 + .05 * gal); mece = Math.sin(w) * .055 * anda * (1 - gal); if (!c) cad.x = -va * .018;
      for (const s of [-1, 1]) { const i = (s + 1) / 2; p[i].set(c ? .5 : .1, c ? -.4 : -.72, s * (c ? .13 : .34)); if (!c && o.estribo) p[i].set(o.estribo.x - .05, o.estribo.y - .035, s * o.estribo.z); m[i].copy(o.manos ? o.manos[i] : V(.38 + (c ? 0 : Math.sin(Math.max(0, inc)) * .42) - giro * s * -.09 + va * .025, .27 - va * .012, s * .12)); }
    } else if (q === 'sentado') {
      cad.y = .575; inc = .06 + Math.sin(this.t * .23) * .02; for (const s of [-1, 1]) { const i = (s + 1) / 2; p[i].set(.43 + i * .05, .085, s * .15); m[i].set(.33, .66, s * .15); }
    } else {
      const ap = .62 - corre * .27, zan = Math.min(.55, zancada(o.v) * ap / 2) * amp;   // lo que el pie retrocede apoyado es lo que avanza el cuerpo
      for (const s of [-1, 1]) {
        const i = (s + 1) / 2, f = ((o.fase + (i ? .5 : 0)) % 1 + 1) % 1; let x: number, y = 0;
        if (f < ap) x = zan * (1 - 2 * f / ap); else { const u = (f - ap) / (1 - ap), e = u * u * (3 - 2 * u); x = zan * (-1 + 2 * e); y = Math.sin(u * Math.PI) * (.09 + corre * .22) * amp; }
        p[i].set(x, .085 + y, s * .095); { const e = (1 - corre) * amp; if (e > 0) { const h = pie(f, zancada(o.v), 1), y1 = .085 + y, x1 = x; p[i].x = x1 + (h.x * amp - x1) * (1 - corre); p[i].y = y1 + (.085 + (h.y - TOBILLO) * amp - y1) * (1 - corre); planta[i] = h.g * e; } } const b = Math.cos((f - ap / 2) * Math.PI * 2) * amp; m[i].set(.05 + b * (.24 + corre * .12) + corre * .12, .9 + corre * .24 + Math.abs(b) * .05, s * (.27 - corre * .04));
      }
      anda = amp * (1 - corre); gira = Math.cos(w) * amp; cad.y -= anda * baja(o.fase, zancada(o.v)) + corre * ((Math.abs(Math.sin(w)) * .025 + .01) * amp + .04); cad.z = Math.cos((o.fase - .31) * Math.PI * 2) * -.018 * anda; inc = -.045 * amp - corre * (.1 + Math.min(.1, o.v * .015));
      if (q === 'empuja') { inc = -.72; cad.y = .8; cad.x = -.28; for (const s of [-1, 1]) { const i = (s + 1) / 2; m[i].set(.52, 1.08, s * .24); p[i].x = p[i].x * .8 - .42 + (i ? .16 : 0); } cab = .5; }
      if (q === 'ronzal') m[1].set(.02, 1.04, .33);
    }
    const ar = q === 'pie' && o.toma == null ? o.arma : null; if (ar) { const k = ar.alza, s = Math.sin(ar.sube) * k, c = Math.cos(ar.sube * k), eje = V(.0, 1.43, .13), T = (x: number, y: number, z: number): THREE.Vector3 => V(eje.x + x * c - y * s, eje.y + x * s + y * c, eje.z + z), bota = Math.sin(w * 2) * .015 * amp; const d0 = V(.17, .93 + bota, .2), i0 = V(.31, 1.24 + bota, -.1), d1 = ar.corta ? T(.52, -.02, -.02) : T(.24, -.02, .03), i1 = ar.corta ? T(.5, -.06, -.07) : T(.6, -.015, -.05), re = ar.recarga * (1 - k); m[1].copy(d0).lerp(d1, k); m[0].copy(i0).lerp(i1, k); if (re > 0) { m[1].lerp(V(.27, .8, .1), re); m[0].lerp(V(.36, 1.17 + Math.sin(this.t * 6) * .02, -.04), re); } inc -= .05 * k; gira *= 1 - k; }
    const come = o.toma ?? null, comiendo = come !== null && (q === 'sentado' || q === 'pie' || q === 'ronzal'); if (come !== null && comiendo) { const h = this.h, boca = V(h.cabeza.x + .15, h.cabeza.y + .015, .02).applyMatrix4(this.torso.matrix); m[1].copy(q === 'sentado' ? V(.4, .84, .13) : V(.3, 1.14, .17)).lerp(boca, come); m[1].x += Math.sin(come * Math.PI) * .04; if (q === 'sentado') m[0].set(.36, .79, -.16); if (o.ojos) m[1].copy(o.ojos); }
    this.cabeza.scale.setScalar(o.ojos ? 1e-4 : 1);
    const k = q !== this.antes ? .25 : Math.min(1, dt * 14); this.antes = q; this.cad.lerp(cad, k); this.inc += (inc - this.inc) * k; this.torso.position.copy(this.cad); this.torso.rotation.set((o.balanceo ?? 0) * -.6 + mece + this.cad.z * 1.6, -giro * .1 - gira * .08, this.inc); this.torso.updateMatrix();
    for (const i of [0, 1]) this.dedos[i].quaternion.setFromAxisAngle(this.h.eje[i], i && come !== null || ar ? .8 : q === 'pie' ? .05 : q === 'sentado' ? .2 : q === 'empuja' ? -.35 : q === 'ronzal' && !i ? .05 : .75);
    const inv = this.torso.matrix.clone().invert();
    for (const s of [-1, 1]) { const i = (s + 1) / 2; this.m[i].lerp(m[i], k); this.p[i].lerp(p[i], anda > .9 && k > .1 ? Math.min(1, k * 4) : k);
      this.brazos[i].lleva(V(this.h.hombro.x, this.h.hombro.y + resp, s * this.h.hombro.z), this.m[i].clone().applyMatrix4(inv), come === null || !comiendo || !i ? V(-.7, -.6, s * .45) : V(-.3 + come * .35, -.75 + come * .2, .6 + come * .7)); /* al comer, el codo abajo y afuera: hacia atrás se metía por la espalda */ this.piernas[i].lleva(this.cad.clone().add(V(0, -SOBRE, s * this.h.cadera)), this.p[i], V(1, q === 'carro' ? .7 : .1, s * (q === 'monta' ? .5 : .06)));
      this.pies[i].position.copy(this.p[i]); this.pies[i].rotation.z = q === 'carro' ? .15 : q === 'monta' ? (o.estribo ? .13 : -.25) : anda > .05 ? planta[i] : Math.max(-.7, -(this.p[i].y - .085) * 3.4); }
    this.cabeza.rotation.set(0, -giro * .35 + Math.sin(this.t * .37) * .08 * (1 - amp), -this.inc * .75 + cab * 0 + Math.sin(this.t * .7) * .015);
  }
}
