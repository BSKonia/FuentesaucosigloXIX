import * as THREE from 'three';
/** Sombras de lo quieto, guardadas. Casas, árboles y corrales se dibujan en el mapa del sol solo cuando este se mueve de sitio; en cada cuadro se copia
 *  esa copia y encima se dibuja lo que anda: gente, animales y carros. */
export class SombrasFijas {
  /** Holgura en metros: el mapa no se mueve hasta que el centro pedido se aleja más que esto. */ holgura = 7;
  hechas = 0; private fb: WebGLFramebuffer | null = null; private rb: WebGLRenderbuffer | null = null; private lado = 0; private mapa: THREE.RenderTarget | null = null; private sucio = true; private sello = ''; private vez = 0;
  private readonly ancla = new THREE.Vector3(1e9, 0, 0); private readonly dir = new THREE.Vector3();
  private readonly R: THREE.WebGLRenderer; private readonly sol: THREE.DirectionalLight; private readonly quietos: THREE.Object3D[];
  constructor(R: THREE.WebGLRenderer, escena: THREE.Scene, sol: THREE.DirectionalLight, quietos: THREE.Object3D[]) {
    this.R = R; this.sol = sol; this.quietos = quietos; const M = R.shadowMap, pinta = M.render.bind(M) as (...a: unknown[]) => void, gl = R.getContext() as WebGL2RenderingContext;
    const sin = (l: THREE.Object3D[], f: () => void): void => { const v = l.map((o) => o.visible); for (const o of l) o.visible = false; f(); l.forEach((o, i) => { o.visible = v[i]; }); };
    (M as unknown as { render: (...a: unknown[]) => void }).render = (...a): void => {
      if (!M.enabled || !M.autoUpdate && !M.needsUpdate || a[1] !== escena || !sol.castShadow) { pinta(...a); return; }
      const s = sol.shadow, visto = quietos.map((o) => +o.visible).join(''); if (s.map !== this.mapa || !s.map || visto !== this.sello || ++this.vez > 240) this.sucio = true;
      if (this.sucio) {
        const q = new Set(quietos); sin(escena.children.filter((o) => !q.has(o)), () => pinta(...a)); this.mapa = s.map; this.sello = visto; this.sucio = false; this.vez = 0; this.hechas++; M.needsUpdate = true;
        if (this.lado !== s.map!.width) { this.lado = s.map!.width; this.fb ??= gl.createFramebuffer(); if (this.rb) gl.deleteRenderbuffer(this.rb); this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.lado, this.lado); gl.bindRenderbuffer(gl.RENDERBUFFER, null); R.state.bindFramebuffer(gl.FRAMEBUFFER, this.fb!); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rb); }
        this.copia(gl, this.del(s.map!), this.fb!);
      }
      const limpia = R.clear; R.clear = (): void => { this.copia(gl, this.fb!, this.del(this.mapa!)); R.state.bindFramebuffer(gl.FRAMEBUFFER, this.del(this.mapa!)); };
      try { sin(quietos, () => pinta(...a)); } finally { R.clear = limpia; }
    };
  }
  /** Si es de lo que no se mueve. */ es(o: THREE.Object3D): boolean { return this.quietos.includes(o); }
  private del(t: THREE.RenderTarget): WebGLFramebuffer { return (this.R.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer; }
  private copia(gl: WebGL2RenderingContext, de: WebGLFramebuffer, a: WebGLFramebuffer): void { const l = this.lado, e = this.R.state; e.bindFramebuffer(gl.READ_FRAMEBUFFER, de); e.bindFramebuffer(gl.DRAW_FRAMEBUFFER, a); gl.blitFramebuffer(0, 0, l, l, 0, 0, l, l, gl.DEPTH_BUFFER_BIT, gl.NEAREST); e.bindFramebuffer(gl.FRAMEBUFFER, null); }
  /** Lleva el mapa a donde se mira, pero solo si se ha alejado bastante o ha cambiado la luz. */
  centra(x: number, y: number, z: number, dir: THREE.Vector3): void {
    const p = this.sol.target.position; if (Math.hypot(x - this.ancla.x, z - this.ancla.z) < this.holgura && Math.abs(y - this.ancla.y) < 6 && this.dir.equals(dir)) return;
    this.ancla.set(x, y, z); this.dir.copy(dir); p.copy(this.ancla); this.sol.position.copy(p).addScaledVector(dir, 200); this.sucio = true;
  }
  rehaz(): void { this.sucio = true; }
}
/** Lo que nunca se mueve no recalcula su sitio en cada cuadro. */
export function quieto(o: THREE.Object3D): void { o.traverse((h) => { h.updateMatrix(); h.matrixAutoUpdate = false; }); o.updateMatrixWorld(true); o.updateMatrixWorld = (): void => undefined; }
/** Lo que está oculto tampoco. */
export function siSeVe(o: THREE.Object3D): void { const f = o.updateMatrixWorld.bind(o); o.updateMatrixWorld = (force?: boolean): void => { if (o.visible) f(force); }; }
