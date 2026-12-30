// The one material every solid uses, the ground, and the road's changing surface.
import * as THREE from 'three'; import { LI } from './kit.js';
const L = n => LI[n].toFixed(1);
const PARS = `precision highp sampler2DArray;\nuniform sampler2DArray uTex;\n#ifdef HASNOR\nuniform sampler2DArray uNor;\n#endif\n`;
/** nudge the normal by a texture-array normal map, without tangents. a = strength */
const BUMP = `vec3 bumpN(vec3 N,vec3 P,vec2 uv,vec2 t,float a){ vec3 p0=dFdx(P),p1=dFdy(P); vec2 a0=dFdx(uv),a1=dFdy(uv); vec3 q1=cross(p1,N),q0=cross(N,p0); vec3 T=q1*a0.x+q0*a1.x,B=q1*a0.y+q0*a1.y; float d=max(dot(T,T),dot(B,B)); if(d<=0.)return N; float s=inversesqrt(d); return normalize(N+(T*s*t.x+B*s*t.y)*a*(gl_FrontFacing?1.:-1.)); }`;
export function solidMaterial(T, time, low) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMapIntensity: 1 }); if (T.nor) m.defines = { ...m.defines, HASNOR: 1 };
  m.onBeforeCompile = s => { s.uniforms.uTex = { value: T.map }; s.uniforms.uNor = { value: T.nor }; s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aC,aM; varying vec4 sC; varying vec3 sM; flat varying float sL; varying vec2 sU; uniform float uTime;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n sC=aC; sM=aM.yzw; sL=floor(aM.x*255.+.5); sU=uv; if(sL==${L('shoe')}) sU.y-=aM.w>.004?uTime*4.*aM.w*10.:0.; if(sL==${L('lamp')}){ float ph=fract(sin(dot(floor(position.xz*.5),vec2(12.99,78.2)))*437.5); sM.z*=.12+.88*smoothstep(.25,.6,sin(uTime*6.+ph*6.28)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `${PARS}\n#include <common>\nvarying vec4 sC; varying vec3 sM; flat varying float sL; varying vec2 sU;\n${BUMP}`)
      .replace('#include <map_fragment>', `vec4 tx=texture(uTex,vec3(sU,sL)); diffuseColor.rgb=tx.rgb*sC.rgb;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(sM.x*tx.a+(1.-dot(tx.rgb,vec3(.333)))*.12,.06,1.);`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=sM.y;`)
      .replace('#include <normal_fragment_maps>', T.nor ? `if(sL>1.5){ normal=bumpN(normal,-vViewPosition,sU,texture(uNor,vec3(sU,sL)).xy*2.-1.,1.); }` : '')
      .replace('#include <emissivemap_fragment>', `if(sL!=${L('shoe')}) totalEmissiveRadiance+=diffuseColor.rgb*sM.z*4.;`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=sC.a; reflectedLight.indirectSpecular*=sC.a; reflectedLight.directDiffuse*=mix(1.,sC.a,.35);`); };
  m.customProgramCacheKey = () => 'site-solid' + (T.nor ? 1 : 0); return m;
}
/** ground: aW = gravel, clay cutting, concrete, tyre-track amounts; aG = tint and shade */
export function groundMaterial(T) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); if (T.nor) m.defines = { ...m.defines, HASNOR: 1 };
  m.onBeforeCompile = s => { s.uniforms.uTex = { value: T.map }; s.uniforms.uNor = { value: T.nor };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aW,aG; varying vec4 sW,sG; varying vec3 sP;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n sW=aW; sG=aG; sP=position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `${PARS}\n#include <common>\nvarying vec4 sW,sG; varying vec3 sP; float gW; vec2 gN;\n${BUMP}`)
      .replace('#include <map_fragment>', `vec2 q=sP.xz; vec3 a=texture(uTex,vec3(q/7.,${L('dirt')})).rgb, big=texture(uTex,vec3(q/61.,${L('dirt')})).rgb; a*=.55+.62*big.g/.62*.75; float mm=big.r-.75;
 vec3 tr=texture(uTex,vec3(q/22.,${L('tracks')})).rgb; a=mix(a,tr,sW.w*.8); vec3 gv=texture(uTex,vec3(q/3.1,${L('gravel')})).rgb; vec2 sq=vec2((q.x+q.y)*.09,sP.y/9.); vec3 st=texture(uTex,vec3(sq,${L('strata')})).rgb; vec3 cn=texture(uTex,vec3(q/6.,${L('concrete')})).rgb*.86;
 float g1=smoothstep(.25,.75,sW.x+mm*.8+(gv.r-.5)*.25), g2=smoothstep(.2,.8,sW.y+mm*.5), g3=smoothstep(.45,.55,sW.z+mm*.25); vec3 c=mix(a,gv*vec3(.92,.9,.88),g1); c=mix(c,st,g2); c=mix(c,cn,g3); diffuseColor.rgb=c*sG.rgb; gW=g2;`)
      .replace('#include <normal_fragment_maps>', T.nor ? `{ vec2 n0=texture(uNor,vec3(q/7.,${L('dirt')})).xy*2.-1.; vec2 n1=texture(uNor,vec3(q/3.1,${L('gravel')})).xy*2.-1.; vec2 n2=texture(uNor,vec3(sq,${L('strata')})).xy*2.-1.; normal=bumpN(normal,-vViewPosition,gW>.5?sq:q,gW>.5?n2:mix(n0,n1,g1)*(1.-g3),1.); }` : '')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=sG.a; reflectedLight.directDiffuse*=mix(1.,sG.a,.4);`); };
  m.customProgramCacheKey = () => 'site-ground' + (T.nor ? 1 : 0); return m;
}
/** the road changes with the job: concrete, packed dirt, yard slabs, gravel, steel deck, new concrete, steaming black asphalt. zones in metres. */
export function roadSkin(road, T, z) {
  const m = road.userData.roadMaterial, f = v => v.toFixed(1); if (T.nor) m.defines = { ...m.defines, HASNOR: 1 };
  m.userData.extend = s => { s.uniforms.uTex = { value: T.map }; s.uniforms.uNor = { value: T.nor };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `${PARS}\n#include <common>\n float rR,rM; vec2 rN,rUV; float rB;\n${BUMP}`).replace('#include <map_fragment>', `
 float sm=vMapUv.y*24.,dm=(vMapUv.x-.5)*17.,ed=abs(dm); vec2 q=vec2(dm,sm); vec3 big=texture(uTex,vec3(q/47.,${L('dirt')})).rgb; float mm=(big.r-.75)*22.; float S=sm+mm;
 #define IN(a,b) (smoothstep(a-.6,a+.6,S)*smoothstep(b+.6,b-.6,S))
 float dirt=IN(${f(z.dirt0)},${f(z.dirt1)})+IN(${f(z.grav0)},${f(z.grav1)}), stl=step(${f(z.steel0)},sm)*step(sm,${f(z.steel1)}), fresh=step(${f(z.steel1)},sm)*smoothstep(${f(z.asph0)}+.6,${f(z.asph0)}-.6,S), asp=smoothstep(${f(z.asph0)}-.6,${f(z.asph0)}+.6,S)*step(sm,${f(z.asph1)});
 float wheel=smoothstep(1.5,.3,abs(ed-3.1));
 // slabs
 vec3 cn=texture(uTex,vec3(q/6.,${L('concrete')})).rgb; cn=mix(vec3(dot(cn,vec3(.33))),cn,.6)*(.70+.22*big.g); vec2 jt=abs(vec2(fract((dm+8.5)/5.667)-.5,fract(sm/8.)-.5)); float joint=max(smoothstep(.492,.497,jt.x),smoothstep(.4935,.497,jt.y)); cn*=1.-joint*.6; cn*=1.-wheel*.13; cn*=1.-.18*smoothstep(.75,.9,big.r);
 vec3 c=cn; rR=.82; rM=0.; rN=vec2(0.); rUV=q/6.; rB=.0;
 #ifdef HASNOR
 vec2 nd=texture(uNor,vec3(q/5.,${L('dirt')})).xy*2.-1.;
 #endif
 // packed dirt: pale, polished wheel lines and a soft loose edge
 { vec3 d=texture(uTex,vec3(q/5.,${L('dirt')})).rgb*vec3(1.02,.98,.92); vec3 g=texture(uTex,vec3(q/2.6,${L('gravel')})).rgb; float e=smoothstep(5.6,8.4,ed+(big.g-.6)*5.); d=mix(d,g*vec3(1.,.86,.68),e*.7+.03); d*=mix(1.,1.17,wheel); float tr=step(.5,fract(sm*1.6+abs(fract(dm*1.4)-.5)))*wheel; d*=1.-tr*.10; c=mix(c,d,dirt); rR=mix(rR,.95,dirt);
 #ifdef HASNOR
 rN=mix(rN,nd,dirt); rUV=mix(rUV,q/5.,dirt); rB=mix(rB,.45,dirt);
 #endif
 }
 // steel road plates, bolted down
 { vec2 pu=vec2(dm+8.5,sm)/vec2(4.25,6.); vec2 id=floor(pu),pf=abs(fract(pu)-.5); float h=fract(sin(dot(id,vec2(12.9,78.2)))*4375.5); vec3 p=texture(uTex,vec3(q/1.6,${L('plate')})).rgb; p=mix(vec3(.80),p,.55)*mix(vec3(.50,.54,.60),vec3(.62,.60,.58),h)*(.8+.25*big.g); float seam=max(smoothstep(.488,.494,pf.x),smoothstep(.491,.496,pf.y)); vec2 bl=(.5-pf)*vec2(4.25,6.)-.22; float bolt=smoothstep(.085,.06,length(bl)); p=mix(p,vec3(.03),seam); p=mix(p,vec3(.75),bolt*.8); p*=1.-wheel*.12; c=mix(c,p,stl); rR=mix(rR,.46+.2*h,stl); rM=.55*stl;
 #ifdef HASNOR
 rN=mix(rN,texture(uNor,vec3(q/1.6,${L('plate')})).xy*2.-1.,stl); rUV=mix(rUV,q/1.6,stl); rB=mix(rB,.5,stl);
 #endif
 }
 c=mix(c,cn*vec3(1.10,1.10,1.07),fresh);
 // brand-new blacktop: dark, a little glossy, crisp paint
 { vec3 a=texture(uTex,vec3(q/2.2,${L('asphalt')})).rgb*vec3(.085,.088,.098); a*=1.+.25*(big.g-.6); a+=.012*smoothstep(.03,.0,abs(ed-2.83)); c=mix(c,a,asp); rR=mix(rR,.62,asp); }
 // edges: white lines on hard ground, orange spray dashes on dirt
 float hard=1.-dirt, wear=smoothstep(.2,.45,texture(uTex,vec3(q/3.3,${L('gravel')})).r+.25*asp+.2*fresh); float line=smoothstep(.15,.11,abs(ed-7.75)); vec3 lc=mix(vec3(.92,.90,.84),vec3(1.,.72,.02),stl); c=mix(c,lc,line*hard*mix(wear,1.,asp)); c=mix(c,vec3(1.,.30,.03),line*dirt*.8*step(.35,fract(sm/6.))*wear);
 float dash=smoothstep(.09,.06,abs(ed-2.83))*step(fract(sm/12.),.38); c=mix(c,vec3(.93),dash*(asp+fresh*.7)); 
 diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rR,.08,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=rM;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n#ifdef HASNOR\n normal=bumpN(normal,-vViewPosition,rUV,rN,rB);\n#endif`); };
  m.normalScale.setScalar(.22); m.needsUpdate = true;
}
