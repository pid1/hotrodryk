// Turns the shared asphalt into a packed red dirt track: ruts, tyre prints, gravel, blown sand, slickrock and basalt stretches. The road is cut away over the lava.
import { litPatch, rockTextures } from './rock.js';
/** slick / ash / sand: lists of [from, to] in metres where that surface shows; cuts: [from, to] where the road is missing */
export function dirtRoad(road, bake, uT, { slick, ash, sand, cuts }) {
  const T = rockTextures(), f = x => x.toFixed(1), zone = l => l.length ? l.map(([a, b]) => `smoothstep(${f(a - 14)},${f(a + 14)},w)*(1.-smoothstep(${f(b - 14)},${f(b + 14)},w))`).join('+') : '0.', m = road.userData.roadMaterial, key = JSON.stringify([slick, ash, sand, cuts]);
  m.customProgramCacheKey = () => 'moabdirt' + key;
  m.userData.extend = s => {
    litPatch(s, bake, '1.', '.12', '1.'); Object.assign(s.uniforms, { tNz: { value: T.noise }, tSd: { value: T.sand }, tGr: { value: T.gravel }, tRk: { value: T.rock }, uT });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tNz,tSd,tGr,tRk; uniform float uT; vec2 gN;
float rut(float d,float c,float w){ float x=(d-c)/w; return exp(-x*x); }`).replace('#include <map_fragment>', `
 { vec3 P=vBk; float cd=length(cameraPosition-P), S=vMapUv.y*24., d=(vMapUv.x-.5)*17., e=abs(d); ${cuts.map(([a, b]) => `if(S>${f(a)}&&S<${f(b)}) discard;`).join(' ')}
  vec4 a=texture2D(tNz,P.xz*.013), b=texture2D(tNz,P.xz*.052+.4), g=texture2D(tGr,P.xz*.235), sd=texture2D(tSd,P.xz*.105); float k1=1.-smoothstep(60.,190.,cd), w=S+(a.g-.5)*46.+(b.r-.5)*14.;
  float slk=clamp(${zone(slick)},0.,1.), as=clamp(${zone(ash)},0.,1.), snd=clamp(${zone(sand)},0.,1.);
  // packed earth, wetter-looking and darker where it is compressed
  vec3 c=mix(vec3(.315,.140,.080),vec3(.43,.215,.125),smoothstep(.25,.75,a.r*.5+b.a*.5)); c=mix(c,vec3(.285,.120,.070),smoothstep(.5,.7,b.g)*.5); gN=vec2(0.);
  // lines cars like to drive: two wandering pairs of ruts plus loose tread prints
  float wa=(texture2D(tNz,vec2(S*.0021,.13)).r-.5)*5.2, wb=(texture2D(tNz,vec2(S*.0027,.57)).a-.5)*6., r=0.,dr=0.; vec4 rc=vec4(-3.9+wa,-2.15+wa,2.2+wb,3.95+wb); for(int i=0;i<4;i++){ float q=rut(d,rc[i],.42); r+=q; dr+=q*(d-rc[i])*4.; } r=min(r,1.);
  float ridge=rut(d,-3.05+wa,.36)+rut(d,3.1+wb,.36); float hard=1.-slk*.85; c*=1.-.36*r*hard; c=mix(c,vec3(.52,.27,.15),ridge*.35*hard*b.b); gN.x+=dr*.34*hard;
  for(int i=0;i<3;i++){ float fi=float(i), o=(texture2D(tNz,vec2(S*(.0011+.00025*fi),.21+.27*fi)).g-.5)*11.+(fi-1.)*2.6, x=d-o, on=smoothstep(.46,.60,texture2D(tNz,vec2(S*.0061,.7+.13*fi)).r)*k1*hard*(1.-as*.4); for(int j=0;j<2;j++){ float y=x-(float(j)*2.-1.)*.86, t=step(abs(y),.17); float tr=smoothstep(.25,.45,abs(fract(S*3.1+abs(y)*4.)-.5)*2.); c*=1.-t*on*(.08+.17*tr); gN.y+=t*on*(tr-.5)*.35; } }
  // loose stones, thicker between the ruts and at the edges
  float gm=clamp(smoothstep(.45,.75,b.r)*.6+smoothstep(5.4,8.,e)*.55+as*.35,0.,1.)*(1.-r*.85)*(1.-slk*.8), id=g.a, t=smoothstep(.34,.6,gm*.8+g.b*.42-.14)*k1; vec3 st=mix(vec3(.33,.17,.115),vec3(.62,.42,.30),fract(id*5.3)); c=mix(c,mix(c*(.75+.6*g.b),st*(.5+.75*g.b),smoothstep(.1,.22,id)),t*.9); gN+=(g.xy*2.-1.)*(.25+.95*t)*k1; c*=.88+.24*sd.b;
  // black cinders near the volcanoes
  float cl=dot(c,vec3(.4)); c=mix(c,vec3(.058,.047,.047)*(.5+3.2*cl)+vec3(.05,.016,.008)*b.a,as*.93*(1.-.35*r));
  // bare slickrock: pale, cross-bedded, polished by tyres
  if(slk>.01){ vec4 rk=texture2D(tRk,P.xz*.083), r2=texture2D(tRk,P.xz*.31+.3); float bd=texture2D(tNz,vec2((P.x*.6+P.z*.8+a.r*9.)*.16,.31)).r; vec3 n=mix(vec3(.45,.245,.14),vec3(.55,.335,.205),smoothstep(.3,.7,bd)*.6+.3*a.a); n*=(.62+.76*rk.b)*(.75+.5*r2.b)*(.72+.28*rk.a); n=mix(n,vec3(.13,.08,.07),r*.30*smoothstep(.4,.7,b.r)); float hd=smoothstep(.35,.6,slk*1.25-.2+(rk.b-.5)*.8); c=mix(c,n,hd); gN=mix(gN,(rk.xy*2.-1.)*.55+(r2.xy*2.-1.)*.4*k1,hd); }
  // sand lapping in from both sides, thin streamers crossing
  vec3 sc=mix(vec3(.41,.18,.082),vec3(.53,.28,.14),smoothstep(.3,.72,a.r*.55+a.a*.45)); sc=mix(sc,vec3(.075,.062,.060),as*.95)*(.72+.5*sd.b);
  float dk=smoothstep(8.7-3.*smoothstep(.35,.8,a.r)-snd*3.2,8.8-snd*1.2,e+(b.g-.5)*2.2); vec2 q=vec2(dot(P.xz,vec2(.93,.36)),dot(P.xz,vec2(-.36,.93))); float n1=texture2D(tNz,vec2(q.x*.011-uT*.075,q.y*.07)).r, n2=texture2D(tNz,vec2(q.x*.031-uT*.17,q.y*.19+.3)).a; float sm=smoothstep(.54,.86,n1*.62+n2*.42)*smoothstep(.45,.65,a.a)*.34*(1.-smoothstep(90.,240.,cd))*(1.-as);
  float sa=clamp(max(dk*.94,sm)+snd*.3*(1.-r),0.,1.); c=mix(c,sc,sa); gN=mix(gN,(sd.xy*2.-1.)*.4*k1,sa*.8); diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.97;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(tbn*vec3(gN,1.));')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
 { vec3 n=normalize((vec4(normal,0.)*viewMatrix).xyz), am=(bkSky(n)*vec3(.92,.90,.86)+bkBounce(n)*2.)*RECIPROCAL_PI; reflectedLight.indirectDiffuse=am*(material.diffuseColor*1.15+.010)*(1.+.9*bkO); reflectedLight.indirectSpecular*=.12;
  vec3 V=vBk-cameraPosition; float cd=length(V), gz=-V.y/cd, w=(texture2D(tNz,vec2(vBk.x+vBk.z,vBk.x-vBk.z)*.004+vec2(0.,uT*.05)).g-.5)*.012; float mr=smoothstep(.018,.008,gz+w)*smoothstep(170.,300.,cd)*(1.-bkO); reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,vec3(.55,.46,.46),mr*.6); }`);
  };
}
