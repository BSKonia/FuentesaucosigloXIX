import * as THREE from 'three';
import { GLSL_CAPAS, type Texturas } from './materiales.ts';
/** Muros, madera y tejados de toda la villa con los materiales del trozo final: revoco que se cae con su grueso, adobe con paja, piedra y madera gastada.
 *  Usa las mismas mallas que el material sencillo (materiales.ts); solo se pone en las calidades con acabado. */
export function murosRicos(tx: Texturas, U: Record<string, { value: unknown }>, glsl: string): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide });
  m.onBeforeCompile = (h) => {
    Object.assign(h.uniforms, tx, U);
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mat;attribute vec2 metros;flat varying vec3 vMat;varying float vAlt;varying vec2 vMet;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=mat.xyz;vAlt=mat.w/20.;vMet=metros;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\nflat varying vec3 vMat;varying float vAlt;varying vec2 vMet;${GLSL_CAPAS}${glsl}
      float somb=1.,ao=1.,bordeR=0.,cerR=0.,faltaR=0.;vec3 nLoc=vec3(0.,0.,1.);
      // Cuánto revoco queda: menos de .5, se ha caído
      float queda(vec2 p,float des){float u=des*.62+.34*exp(-vAlt*1.5);return .5+(1.-u-(fC(p*.45+vMat.z)*.86+.07)-(fC(p*3.1)-.5)*.34-(fC(p*15.)-.5)*.09)*1.5;}
      vec3 rel(int k,vec2 p,vec3 med){return cC(k,p)/med;}`)
      .replace('#include <color_fragment>', `gx=dFdx(vMet);gy=dFdy(vMet);int kA=int(vMat.x+.5),kB=int(vMat.y+.5);float des=vMat.z/255.,lejos=length(vViewPosition),cer=1.-smoothstep(18.,60.,lejos),muyC=1.-smoothstep(4.,11.,lejos),pan=fC(vMet*.55+2.+vMat.z),pie=exp(-vAlt/.5);cerR=cer;vec3 col;vec2 p=vMet;
        float paja=0.;if(muyC>0.)paja=clamp(smoothstep(.70,.80,fC(vec2(dot(p,vec2(.82,.57))*16.,dot(p,vec2(-.57,.82))*170.)))+smoothstep(.72,.82,fC(vec2(dot(p,vec2(.5,-.87))*16.,dot(p,vec2(.87,.5))*170.)+7.)),0.,1.)*muyC;
        if(kA==0||kA==1){
          int rv=kA==0?0:1;vec3 nb=nC(rv,p+3.7),b=rel(rv,p+3.7,rv==0?vec3(.715,.661,.535):vec3(.514,.384,.238))*vColor.rgb;b*=.95+.10*pan;b=mix(b,b*vec3(.92,.86,.76),smoothstep(.60,.68,fC(p*.8+31.))*.6);if(rv==0)b=mix(vec3(dot(b,vec3(.33)))*vec3(1.10,1.,.82),b,.55)*1.14;if(rv==0)b=mix(vColor.rgb*vec3(1.02,1.,.95),b,.45);if(rv==1)b=mix(b,vec3(.50,.41,.26),paja*.45);
          // Chorretones y mugre que bajan del alero y del vierteaguas
          float cho=fC(vec2(p.x*5.,p.y*.32));b*=1.-.20*smoothstep(.52,.86,cho)*(.35+pan);
          float d0=kA==0?des:.34+.3*des,q0=queda(p,d0)-(kA==0?.9*smoothstep(.70,.80,fC(p*4.3+3.))*(.25+exp(-vAlt/.9)):0.);if(kB==7)q0=1.;float ed=max(fwidth(q0),.012),q=smoothstep(.5-ed,.5+ed,q0);col=b;nLoc=vec3(nb.xy*1.1,1.);float hn=nb.z;
          if(q<1.||abs(q0-.5)<.3){vec3 a,na;int f=kA==1?3:kB==1?3:kB==2?9:4;
            if(f==9){a=capaC(2,p,gx,gy)*vec3(.36,.2,.12);vec2 t=capaN(2,p,gx,gy);na=vec3(t,.6);}else{a=cC(f,p);na=nC(f,p);if(f==3)a=mix(a,vec3(.52,.42,.25),paja*.55);else a=mix(a,vec3(dot(a,vec3(.33)))*vec3(1.12,.98,.78),.5);}
            a*=.84+.34*pan;vec2 e=vec2(.014,0.),gr=vec2(queda(p+e.xy,d0)-q0,queda(p+e.yx,d0)-q0);float canto=(1.-smoothstep(0.,.06,abs(q0-.5)))*cer;
            col=mix(a,b,q);nLoc=vec3(mix(na.xy*1.35,nb.xy*1.1,q),1.);nLoc.xy-=normalize(gr+1e-5)*canto*.8;col=mix(col,b*1.06,canto*q*.2);somb=1.-.5*(1.-q)*smoothstep(.36,.5,q0)*cer;hn=mix(na.z,nb.z,q);bordeR=(1.-q)*cer;faltaR=d0;}
          float gri=smoothstep(.011,.002,abs(fC(p*1.15+vec2(rC(p*3.)*.2,0.)+vMat.z)-.5))*smoothstep(.60,.78,fC(p*.5+17.));col*=1.-.20*gri*cer*(kA==0?1.:.5);ao=mix(1.,.62+.76*hn,cer);
        }else if(kA==4){gx*=1.45;gy*=1.45;vec2 pp=p*1.45+vec2(rC(p*.5),rC(p*.5+4.))*.07+vec2(vMat.z*.37,0.);vec3 c=cC(4,pp),n=nC(4,pp);col=mix(c,c/vec3(.553,.456,.311)*vColor.rgb,.75)*(.82+.32*pan);nLoc=vec3(n.xy*.55,1.);ao=mix(1.,.74+.4*n.z,cer);float jun=smoothstep(.56,.38,n.z);col=mix(col,vec3(.47,.37,.24)*(.8+.4*fC(p*9.)),jun*.75);nLoc.xy*=1.-.5*jun;{float rq=smoothstep(.55,.60,fC(p*.38+vMat.z+7.)*.8+fC(p*2.7)*.2+.10*smoothstep(1.2,3.,vAlt)+.05*(fC(p*13.)-.5));vec3 nb=nC(1,p+2.);col=mix(col,rel(1,p+2.,vec3(.514,.384,.238))*vec3(.50,.405,.27)*(.85+.3*pan),rq);nLoc=mix(nLoc,vec3(nb.xy,1.),rq);ao=mix(ao,1.,rq);}
        }else if(kA==6){vec3 c=cC(5,p),n=nC(5,p);col=mix(c*vec3(1.25,1.1,.95)*1.15,c/vec3(.181,.122,.072)*vColor.rgb,.5);col=mix(col,vec3(dot(col,vec3(.34)))*vec3(1.14,1.05,.93),.35+.4*pan);nLoc=vec3(n.xy*1.35,1.);ao=.5+.75*n.z;if(max(vColor.r,vColor.g)<.05){col=mix(vec3(.030,.027,.025),vec3(.14,.062,.028),smoothstep(.45,.75,fC(p*22.))*.75);nLoc=vec3(0.,0.,1.);ao=1.;}
        }else{col=capaC(kA,p,gx,gy)*vColor.rgb;nLoc=vec3(capaN(kA,p,gx,gy)*1.35,1.);
          if(kA==5){float li=fC(p*.7),mu=fC(p*5.+9.);col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.12,1.,.8),.30+.45*li);col*=.74+.5*li;col=mix(col,vec3(.30,.27,.12),smoothstep(.62,.78,mu)*.45*cer);col=mix(col,vec3(.52,.48,.38),smoothstep(.66,.8,fC(p*9.+3.))*.35*cer);}
          else if(kA==3){vec2 bl=vec2(p.x,(p.y+.075*sin(p.y*3.1+vMat.z))/.40);float fi=floor(bl.y),an=.62+.34*fract(sin(fi*12.99)*437.5);bl.x=(p.x+fract(sin(fi*7.13)*91.7))/an;vec2 id=vec2(floor(bl.x),fi);float to=fract(sin(dot(id,vec2(127.1,311.7)))*4375.5),to2=fract(to*17.3);vec2 bo=min(fract(bl),1.-fract(bl))*vec2(an,.40);float torc=.010*(fC(p*7.)-.5),jb=min(bo.x,bo.y)+torc;float jn=1.-smoothstep(.004,.014+.5*fwidth(p.y),jb);vec3 cg=cC(0,p*.9+to*9.),ng=nC(0,p*.9+to*9.);col=vColor.rgb*mix(vec3(1.),cg/vec3(.715,.661,.535),.55)*(.80+.34*to)*mix(vec3(1.),vec3(1.05,.95,.80),to2*.8);col=mix(col,vec3(.52,.46,.36),jn*.45);col*=1.-.22*jn*cer;vec2 sg=(fract(bl)-.5);float ca=(1.-smoothstep(.0,.035,jb))*cer;nLoc=vec3(ng.xy*.9+(bo.x<bo.y?vec2(sign(sg.x),0.):vec2(0.,sign(sg.y)))*ca*.35+(vec2(to,to2)-.5)*.05,1.);float cho=fC(vec2(p.x*4.,p.y*.3));col*=(.82+.30*pan)*(1.-.16*smoothstep(.55,.85,cho)*smoothstep(.4,.7,fC(vec2(p.x*.6,3.)+vMat.z)));col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.05,1.,.9),.35*smoothstep(.4,.7,fC(p*1.7+5.)));float pi=smoothstep(.70,.82,fC(p*26.));col*=1.-.3*pi*cer;float hu=smoothstep(.10,.55,exp(-vAlt/1.7)+.45*(fC(p*.9+vMat.z)-.5)+.2*(fC(p*5.)-.5));col=mix(col,col*vec3(.60,.56,.50),hu*.8);float li=smoothstep(.46,.62,fC(p*vec2(.55,.22)+vMat.z+13.));col*=1.-.26*li;}
          else if(kA==2){float gr=fC(p*.23+vMat.z);col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.16,.98,.80),.42)*(.62+.55*gr);float rq=smoothstep(.555,.60,fC(p*.31+vMat.z+3.)*.8+fC(p*2.9)*.2+.05*(fC(p*13.)-.5));vec3 nb=nC(0,p+1.3);col=mix(col,rel(0,p+1.3,vec3(.715,.661,.535))*vec3(.52,.45,.33)*(.85+.3*pan),rq);nLoc=mix(nLoc,vec3(nb.xy,1.),rq);}
          else col*=(.84+.30*pan);}
        // Barro salpicado y humedad al pie
        if(kA!=5&&kA!=6){float su=clamp(pie*(.55+.9*fC(p*2.1+5.)),0.,.92);col=mix(col,col*vec3(.70,.61,.50),su);col=mix(col,vec3(.34,.265,.175),smoothstep(.55,.95,pie+.35*(fC(p*6.)-.5))*.5);}
        diffuseColor.rgb=col;`)
      .replace('#include <normal_fragment_maps>', `{mat3 tb=baseT(-vViewPosition,vMet,normal);vec3 nn=tb*vec3(nLoc.xy*mix(.35,1.,cerR),1.);if(dot(nn,nn)>1e-6&&!any(isnan(nn)))normal=normalize(nn);
        #if NUM_DIR_LIGHTS>0
        if(bordeR>.01){vec3 l=directionalLights[0].direction*tb;float d=.022/max(l.z,.25);somb*=1.-.75*bordeR*smoothstep(.49,.53,queda(vMet+l.xy*d*.6,faltaR));}
        #endif
        }`)
      .replace('#include <opaque_fragment>', 'outgoingLight=reflectedLight.directDiffuse*somb+reflectedLight.indirectDiffuse*ao+reflectedLight.directSpecular*somb*.6;\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'muros-ricos'; return m;
}
