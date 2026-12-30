import * as THREE from 'three';
import type { Mapa } from '../sim/mapa.ts';
/** Cámara por detrás de quien maneja. Se acerca de golpe si hay un muro y se aleja despacio. */
export class Seguimiento {
  yaw = 0; cabeceo = -.26; lejos = 1; /** Altura que no se pasa: el techo, si se está dentro. */ techo = 1e9; /** Pasos con un madero encima: portillos de corral. Al cruzarlos se agacha. */ dinteles: { en: [number, number] }[] = []; /** Puerta de la casa abierta: en el umbral, la cámara baja del dintel. */ umbral: { x: number; y: number; z: number; al: number } | null = null; private dist = 3; private quieto = 9; mapa: Mapa;
  constructor(mapa: Mapa) { this.mapa = mapa; }
  raton(mx: number, my: number): void { if (mx || my) this.quieto = 0; this.yaw -= mx * .0024; this.cabeceo = Math.max(-1.2, Math.min(.42, this.cabeceo - my * .002)); }
  /** Se vuelve sola hacia delante cuando el ratón lleva un rato quieto y se avanza. */
  centrar(dt: number, a: number, v: number, giraA: number): void { this.yaw += giraA; if ((this.quieto += dt) < 2.2 || v < .4) return; let d = a - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const k = Math.min(1, dt * 1.6); this.yaw += d * k; this.cabeceo += (-.26 - this.cabeceo) * k * .5; }
  /** x, y, z: punto que se mira; d: distancia deseada. */
  poner(cam: THREE.PerspectiveCamera, dt: number, x: number, y: number, z: number, d: number, hombro: number): void {
    const M = this.mapa, c = Math.cos(this.yaw), s = Math.sin(this.yaw), cc = Math.cos(this.cabeceo), sc = Math.sin(this.cabeceo); let px = x + s * hombro, py = y - c * hombro; if (hombro && (M.contacto(px, py, .3) || M.corta(x, y, px, py))) { px = x; py = y; }
    const q = d * this.lejos; let libre = q; for (let r = .3; r <= q; r += .2) { const u = px - c * cc * r, w = py - s * cc * r; if (M.contacto(u, w, .24)) { libre = Math.max(.35, r - .25); break; } }
    this.dist = libre < this.dist ? libre : this.dist + (libre - this.dist) * Math.min(1, dt * 3); const r = this.dist, u = px - c * cc * r, w = py - s * cc * r;
    let top = this.techo; if (M.altura) for (const { en } of this.dinteles) { const e = Math.hypot(en[0] - u, en[1] - w); if (e < 3) top = Math.min(top, M.altura(...en) + 1.8 + Math.max(0, e - 1.1) * 1.2); }
    { const q = this.umbral; if (q) { const e = Math.hypot(q.x - u, q.y - w); if (e < 2.6) top = Math.min(top, q.z + q.al - .2 + Math.max(0, e - .9) * 1.3); } }
    cam.position.set(u, Math.min(top, Math.max(z - sc * r, M.pie(u, w) + .35)), -w); cam.lookAt(px, z, -py);
  }
}
