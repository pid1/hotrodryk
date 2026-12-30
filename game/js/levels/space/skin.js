// Road surface (dark panels, glowing edges, chevrons that light up ahead of the car), the colour table along the lap, and the see-through force fields and glass.
import * as THREE from 'three'; import { C } from './kit.js';
/** stretches of the lap: from, to, edge colour, sunlight 0-1, lamp light on the road */
export const ZONES = [[.949, 1.055, C.amber, .04, [1.25, .95, .62]], [.055, .1175, C.orange, 1, [.05, .05, .06]], [.1175, .226, C.mint, .9, [.16, .20, .19]], [.226, .352, C.violet, 1, [.10, .06, .14]], [.352, .553, C.orange, 1, [.10, .06, .04]], [.553, .618, C.green, .85, [.30, .30, .18]], [.618, .765, C.gold, 1, [.06, .05, .04]], [.765, .8005, C.pink, 1, [.08, .04, .06]], [.8005, .829, C.pink, .02, [.62, .26, .42]], [.829, .949, C.coral, 1, [.07, .05, .05]]];
export const GAPS = [[.0785, .0985], [.4, .421], [.7005, .722]]; // stretches under the jumps where the deck is a force-field bridge
export function table() { const n = 1024, D = new Uint16Array(n * 2 * 4), f = THREE.DataUtils.toHalfFloat; for (let i = 0; i < n; i++) { const q = (i + .5) / n, z = ZONES.find(z => (q >= z[0] && q < z[1]) || (q + 1 >= z[0] && q + 1 < z[1])) ?? ZONES[1]; D.set([...z[2], z[3]].map(f), i * 4); D.set([...z[4], 0].map(f), (n + i) * 4); } const t = new THREE.DataTexture(D, n, 2, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
export const edgeAt = f => (ZONES.find(z => (f >= z[0] && f < z[1]) || (f + 1 >= z[0] && f + 1 < z[1])) ?? ZONES[1])[2];
export const HEX = `float hx(vec2 p,out float id){ const vec2 r=vec2(1.,1.7320508),h=vec2(.5,.8660254); vec2 a=mod(p,r)-h,b=mod(p-h,r)-h,g=dot(a,a)<dot(b,b)?a:b,c=floor((p-g)*2.+.5); id=fract(sin(dot(c,vec2(12.99,78.23)))*4375.5); g=abs(g); return 2.*max(dot(g,vec2(.5,.8660254)),g.x); }`;
export function skinRoad(road, track, lut, U) {
  const m = road.userData.roadMaterial, L = track.length; m.normalScale.set(.10, .10); m.userData.extend = s => {
    s.uniforms.tLut = { value: lut }; s.uniforms.uPS = U.uPS; s.uniforms.uT = U.uT; s.uniforms.uHero = U.uHero; s.uniforms.uHeroC = U.uHeroC;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLut; uniform float uPS,uT; uniform vec4 uHero; uniform vec3 uHeroC; varying vec3 vWp; vec4 zA,zB; float gE;')
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=.42; { float S=vMapUv.y*24.,dm=(vMapUv.x-.5)*17.,f=S/${L.toFixed(2)}; zA=texture2D(tLut,vec2(f,.25)); zB=texture2D(tLut,vec2(f,.75)); vec2 fw=vec2(fwidth(dm),fwidth(S)); vec3 old=diffuseColor.rgb; float lum=dot(old,vec3(.33));
 vec2 pc=vec2((dm+8.5)/2.8334,S/6.), id=floor(pc), q=abs(fract(pc)-.5); float r=fract(sin(dot(id,vec2(12.99,78.23)))*4375.5); vec2 dj=(.5-q)*vec2(2.8334,6.); vec2 sm=smoothstep(vec2(.02),vec2(.05)+fw,dj); float seam=mix(1.,min(sm.x,sm.y),1./(1.+fw.y*1.5)); float mark=smoothstep(.16,.30,lum);
 vec3 pn=vec3(.074,.080,.098)*(.72+.56*r)*(.8+.5*lum/.03*.35); pn*=.45+.55*seam; roughnessFactor=mix(.30,.50,fract(r*7.3))+.12*(1.-seam); diffuseColor.rgb=mix(pn,vec3(.86,.84,.80),mark*.9); roughnessFactor=mix(roughnessFactor,.6,mark);
 float e=abs(abs(dm)-7.82), ed=smoothstep(.17+fw.x,.10,e); float ah=mod(S-uPS+${L.toFixed(2)},${L.toFixed(2)}); float cy=fract((S+abs(dm)*1.05)/12.), ch=smoothstep(2.35+fw.x,2.25,abs(dm))*smoothstep(.0,.02+fw.y/12.,cy)*smoothstep(.20+fw.y/12.,.18,cy); float wv=smoothstep(150.,60.,ah)*smoothstep(1.,9.,ah)*(.35+.65*pow(.5+.5*cos((ah-uT*62.)*.0785),4.)); gE=ed*1.9+smoothstep(1.5,.0,e)*.10+ch*(.05+1.25*wv); diffuseColor.rgb*=1.-ed*.8; }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=zA.rgb*gE;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n reflectedLight.directDiffuse*=zA.a; reflectedLight.directSpecular*=zA.a*.16; { vec3 h=uHero.xyz-vWp; float d=dot(h,h); reflectedLight.indirectDiffuse+=diffuseColor.rgb*(zB.rgb*1.6+vec3(.30,.34,.46)*(.25+.75*zA.a)+uHeroC*uHero.w*2.4*900./(900.+d)); } float oc=.35+.65*zA.a; reflectedLight.indirectSpecular*=oc;`);
  };
  for (const c of road.userData.roadMeshes) { const uv = c.geometry.attributes.uv, ix = c.geometry.index.array, o = []; for (let i = 0; i < ix.length; i += 3) { const f = (uv.getY(ix[i]) + uv.getY(ix[i + 1]) + uv.getY(ix[i + 2])) / 3 * 24 / L; if (!GAPS.some(g => f > g[0] && f < g[1])) o.push(ix[i], ix[i + 1], ix[i + 2]); } if (o.length < ix.length) c.geometry.setIndex(o); } // the deck really is missing under the jumps
}
/** modes in the texture-layer slot: 0 edge field, 1 bridge, 2 glass, 3 door curtain, 4 soft beam (v 0 = bright end) */
export const F = { edge: 0, bridge: 1, glass: 2, door: 3, beam: 4 };
export function fieldMaterial(U, low) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U, vertexShader: `attribute vec4 aC,aN; varying vec3 vU,vW,vN; varying vec4 vC; void main(){ vU=vec3(uv,floor(aN.w*127.+.5)); vC=vec4(aC.rgb,aC.a*10.2); vW=position; vN=aN.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vU,vW,vN; varying vec4 vC; uniform float uT; uniform vec3 uSun,uPl; ${HEX}
 void main(){ vec3 V=cameraPosition-vW; float D=length(V); V/=D; float nv=abs(dot(normalize(vN),V)), id=0.; vec3 c=vC.rgb; float m=vU.z; vec4 o=vec4(0.); vec2 u=vU.xy;
 if(m<.5){ ${low ? 'float x=0.;' : 'float x=smoothstep(.86,1.,hx(u*.9,id))*smoothstep(90.,30.,D);'} float v=u.y/2.1; o.rgb=c*(.05+.36*x*(1.-v)+.42*pow(1.-v,4.)+.5*smoothstep(.95,1.,v))*(.8+.4*sin(u.x*.26-uT*5.))*vC.a; }
 else if(m<1.5){ float h=hx(u*.55,id), e=smoothstep(.80,.97,h)*mix(.3,1.,smoothstep(120.,30.,D)); float p=pow(.5+.5*sin(uT*3.+id*6.28),3.), ed=smoothstep(.45,.12,abs(abs(u.x)-7.82)); o.rgb=c*(.10+.95*e+.35*p*(1.-e)+2.2*ed)+vec3(1.)*ed*.2; o.a=.62; o.rgb+=vec3(.02,.022,.03); }
 else if(m<2.5){ vec3 r=reflect(-V,normalize(vN)); float f=pow(1.-nv,3.); float st=smoothstep(.75,1.,sin(u.x*.9+u.y*1.7)*.5+.5)*.05; o.rgb=c*(.012+.20*f+st*(.3+f))+vec3(.35,.55,.95)*f*.22*max(0.,dot(r,uPl))+vec3(1.,.9,.75)*pow(max(0.,abs(dot(r,uSun))),60.)*.13; o.a=.05+.12*f; }
 else if(m<3.5){ float w=sin(u.x*.7+uT*1.3)+sin(u.y*.9-uT*2.1+u.x*.3); o.rgb=c*(.035+.05*w*w*.25+.55*pow(abs(u.y*2.-1.),24.))*vC.a; ${low ? '' : 'o.rgb+=c*.07*pow(.5+.5*sin(u.y*90.-uT*3.+sin(u.x*.5+uT)*.8),8.);'} }
 else { float a=1.-u.y; o.rgb=c*a*a*pow(nv,1.5)*.34*vC.a; }
 gl_FragColor=o; }` });
}
