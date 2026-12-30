import * as THREE from 'three';
/** Luz de los interiores: la calle entra solo por la puerta y las ventanas, y dentro alumbran la lumbre y los candiles.
 *  Va dentro de los materiales, sin luces de Three.js, para no encarecer el resto del mundo. Solo hay un interior activo: el más cercano. */
export const U_LUMBRE = { uLum: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uIn: { value: new THREE.Vector4(0, 0, 1, 0) }, uInR: { value: new THREE.Vector4(1, -1, 0, 0) }, uInZ: { value: new THREE.Vector4() }, uInT: { value: new THREE.Vector4() }, /** Medio ancho, alto y si está abierta la puerta. */ uPta: { value: new THREE.Vector4() }, /** Iglesia: ancho de la nave a cada lado, hasta dónde llega, y si lo es. */ uTem: { value: new THREE.Vector4() }, uCup: { value: new THREE.Vector4() }, uVid: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uVih: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] }, uInV: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] } };
const COMUN = `uniform vec4 uLum[4],uIn,uInR,uInZ,uInT,uPta,uTem,uCup,uVid[3];uniform vec4 uInV[3];uniform vec2 uVih[3];
vec3 mundoI(){return cameraPosition+(-vViewPosition)*mat3(viewMatrix);}
vec2 uvI(vec3 p){vec2 d=vec2(p.x-uIn.x,-p.z-uIn.y);return vec2(-d.x*uIn.w+d.y*uIn.z,-d.x*uIn.z-d.y*uIn.w);}
bool cabeI(vec2 q){return q.x>uInR.x&&q.x<uInR.y&&q.y<uInR.w&&(uTem.w<.5||q.y>uTem.z||(q.x>uTem.x&&q.x<uTem.y));}
bool enI(vec2 q,float y){return cabeI(q)&&q.y>uInR.z&&y>uInZ.x-1.2&&y<uInZ.y+(uTem.w>.5?6.:.05);}
// Lo de fuera que asomaría dentro de la iglesia: tejados y muros del volumen
bool vaciaI(vec3 w,vec2 q){return uTem.w>.5&&q.y>uInR.z+.01&&w.y>uInZ.x-1.5&&(cabeI(q)&&w.y<uInZ.y||distance(q,uCup.xy)<uCup.z&&w.y<uInZ.x+uCup.w);}`;
const LUZ = `{vec3 wI=mundoI();vec2 qI=uvI(wI);if(enI(qI,wI.y)){vec3 nI=inverseTransformDirection(normal,viewMatrix);
  // Claridad de la calle: por el portón, y un poco por cada ventana
  float por=step(uInT.x,qI.x)*exp(-max(0.,qI.y-uInR.z)/3.4)*(qI.y<uInT.y?1.:.35),cla=.035+.62*por;for(int i=0;i<3;i++){vec2 dv=qI-uInV[i].xy;bool mis=(qI.x<uInT.x)==(uInV[i].x<uInT.x)&&(qI.y<uInT.y)==(uInV[i].y<uInT.y);if(mis)cla+=uInV[i].z*.55/(1.+dot(dv,dv)*.45);}
  if(uTem.w>.5){cla=.21+.45*por;for(int i=0;i<3;i++){vec2 dv=qI-uVid[i].xy;cla+=.42/(1.+dot(dv,dv)*.02);}
    #if NUM_DIR_LIGHTS>0
    {vec3 sW=inverseTransformDirection(directionalLights[0].direction,viewMatrix);vec3 sI=vec3(-sW.x*uIn.w-sW.z*uIn.z,-sW.x*uIn.z+sW.z*uIn.w,sW.y);float hI=wI.y-uInZ.x,sol=0.;
    for(int i=0;i<3;i++){vec4 V=uVid[i];float de=uVih[i].y<.5?sI.x:sI.y,t=(uVih[i].y<.5?V.x-qI.x:V.y-qI.y)/(abs(de)<1e-3?1e-3:de);if(t<.15)continue;vec3 h=vec3(qI,hI)+sI*t;float l=abs(uVih[i].y<.5?h.y-V.y:h.x-V.x),pe=.05+t*.006;if(qI.y<uTem.z&&abs(V.x)>uTem.y+.4){float tt=((V.x>0.?uTem.y:uTem.x)-qI.x)/sI.x;if(qI.y+sI.y*tt<uTem.z)continue;}sol+=(1.-smoothstep(V.w-pe,V.w+pe,l))*(1.-smoothstep(uVih[i].x-pe,uVih[i].x+pe,abs(h.z-V.z)));}
    reflectedLight.directDiffuse*=step(qI.y,4.)*uInZ.z*uInT.z;reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*max(0.,dot(nI,sW))*min(sol,1.)*.27*uInZ.z;}
    #endif
  }
  float solI=uTem.w>.5?1.:qI.x>uInT.x&&qI.y<4.?uInZ.z*uInT.z:0.;reflectedLight.directDiffuse*=solI;reflectedLight.directSpecular*=solI;cla*=mix(.4,1.,uInZ.z);reflectedLight.indirectDiffuse*=cla;reflectedLight.indirectSpecular*=cla;
  for(int i=0;i<4;i++){vec3 L=uLum[i].xyz-wI;float r2=dot(L,L),nl=max(0.,dot(nI,L*inversesqrt(r2))*.8+.2);vec2 qL=uvI(uLum[i].xyz);bool mis=(qI.x<uInT.x)==(qL.x<uInT.x)&&(qI.y<uInT.y)==(qL.y<uInT.y);
    reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.47,.17)*uLum[i].w*(nl/(r2+.22+.4*uInT.w)+.035*mix(1.,exp(-r2*.12),uInT.w))*(mis?1.:.10);}}}`;
/** Quita la hierba del umbral y de dentro de la casa abierta. */
export function sinUmbral(m: THREE.Material): void { const antes = m.onBeforeCompile, clave = m.customProgramCacheKey.call(m); m.onBeforeCompile = (h, r) => { antes.call(m, h, r); Object.assign(h.uniforms, U_LUMBRE); h.fragmentShader = h.fragmentShader.replace('void main() {', `${COMUN}\nvoid main() {vec2 qH=uvI(mundoI());if(uPta.z>.5&&cabeI(qH)&&qH.y>(abs(qH.x)<1.25?-1.1:.02))discard;`); }; m.customProgramCacheKey = () => `${clave}|umbral`; }
/** Añade la luz de dentro a un material. Con 'suelo' no se dibuja dentro de la casa: es el terreno. Con 'puerta' se abre el hueco de la puerta en el muro. */
export function conLumbre<M extends THREE.Material>(m: M, modo: 'dentro' | 'suelo' | 'puerta' = 'dentro'): M {
  const antes = m.onBeforeCompile, clave = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (h, r) => { antes.call(m, h, r); Object.assign(h.uniforms, U_LUMBRE);
    h.fragmentShader = h.fragmentShader.replace('void main() {', `${COMUN}\nvoid main() {${modo === 'dentro' ? '' : `if(uPta.z>.5){vec3 wH=mundoI();vec2 qH=uvI(wH);if(${modo === 'suelo' ? 'cabeI(qH)&&qH.y>.02' : 'abs(qH.x)<uPta.x-.012&&qH.y>-.07&&qH.y<(uTem.w>.5?.8:.4)&&wH.y>uInZ.x-.3&&wH.y<uInZ.x+uPta.y||vaciaI(wH,qH)'})discard;}`}`);
    if (modo === 'dentro') h.fragmentShader = h.fragmentShader.replace('#include <lights_physical_fragment>', `{vec3 wV=mundoI();if(diffuseColor.g>diffuseColor.r*1.02&&enI(uvI(wV),wV.y))diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(1.05,.95,.8);}\n#include <lights_physical_fragment>`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LUZ}`); };
  m.customProgramCacheKey = () => `${clave}|lumbre${modo === 'dentro' ? '' : `if(uPta.z>.5){vec3 wH=mundoI();vec2 qH=uvI(wH);if(${modo === 'suelo' ? 'cabeI(qH)&&qH.y>.02' : 'abs(qH.x)<uPta.x-.012&&qH.y>-.07&&qH.y<(uTem.w>.5?.8:.4)&&wH.y>uInZ.x-.3&&wH.y<uInZ.x+uPta.y||vaciaI(wH,qH)'})discard;}`}`; m.needsUpdate = true; return m;
}
