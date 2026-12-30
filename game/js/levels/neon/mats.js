// City materials: one self-lit "uber" shader for everything static (no PBR lights: street glow, moon, dragon light and a fake mirrored street are analytic),
// a very cheap variant for the wet-road mirror, and the sign shader.
import * as THREE from 'three'; import { rng } from '../../lib/noise.js'; import { dataTex } from '../../lib/tex.js'; import { fogUniforms } from '../../lib/atmosphere.js';
import { signAtlas } from './signs.js'; import { shopAtlas, roomAtlas, noiseTex } from './atlas.js';
function cellTex() { // one texel per room, 4 lighting moods; mips give the right far average
  const R = rng(9), D = new Float32Array(256 * 256 * 3), put = (q, x, y, c, k) => { const o = ((q >> 1) * 128 + y) * 256 + (q & 1) * 128 + x; for (let i = 0; i < 3; i++) D[o * 3 + i] = c[i] * k; };
  const cols = [[[.62, .8, 1], [.8, .9, 1], [1, .82, .6], [.5, .72, 1]], [[1, .58, .24], [1, .68, .38], [1, .5, .18], [.75, .5, 1]], [[.2, .62, 1], [.7, .85, 1], [1, .7, .42], [.55, .3, 1]], [[1, .6, .28], [1, .72, .44], [.7, .84, 1]]], dens = [.2, .3, .24, .13];
  for (let q = 0; q < 4; q++) for (let y = 0; y < 128; y++) { const rowD = q === 0 || q === 2 ? (R() < .1 ? .8 : R() < .45 ? .05 : dens[q]) : dens[q], rc = cols[q][R() * cols[q].length | 0]; let run = 0, c = rc, b = 0; for (let x = 0; x < 128; x++) { if (run-- <= 0) { run = R() * (q === 0 ? 5 : 2) | 0; b = R() < rowD ? .3 + .7 * R() ** 1.4 : .012; c = R() < .6 && q !== 1 ? rc : cols[q][R() * cols[q].length | 0]; } put(q, x, y, c, b * (.8 + .2 * R())); } }
  const t = dataTex(256, 256, (u, v, x, y) => { const o = (y * 256 + x) * 3; return [D[o], D[o + 1], D[o + 2], 1]; }, { aniso: 4 }); t.magFilter = THREE.NearestFilter; return t;
}
const DEC = `attribute vec4 aA; attribute vec3 aC; flat varying vec4 vA; varying vec3 vC,vWp,vWn; varying vec2 vF;
vec4 dec(vec4 a){ vec4 k=floor(a*255.+.5); return vec4(k.x,k.x<.5?k.y/255.:k.y/32.,k.z/255.,k.w/32.); }`;
const STYLE = `const vec4 SA[8]=vec4[8](vec4(1.5,3.8,.9,.76),vec4(3.2,3.9,.94,.5),vec4(3.2,3.2,.56,.6),vec4(1.2,3.6,.6,1.),vec4(2.9,3.3,.4,.56),vec4(4.2,4.2,.84,.8),vec4(3.5,4.6,.36,.6),vec4(1.1,1.1,.8,.8));
const vec4 SB[8]=vec4[8](vec4(4.,1.,0.,0.),vec4(3.,.6,0.,0.),vec4(1.,.25,1.,0.),vec4(5.,.8,2.,0.),vec4(1.,.3,1.,0.),vec4(1.,.6,2.,0.),vec4(1.,.3,3.,0.),vec4(1.,.3,0.,0.));
float pI(float x,float w){return floor(x)*w+clamp(fract(x)-(1.-w)*.5,0.,w);}
float pls(float x,float w,float fw){float h=max(fw*.5,1e-4);return (pI(x+h,w)-pI(x-h,w))/(2.*h);}
float hl(float x){return fract(sin(x*12.9898)*43758.5453);}
vec3 led(vec2 c,vec2 a,float seed){ // building-sized screens: falling light, swimming fish, a beating heart
 vec2 q=(floor(c)+.5)*a; float t=uTime;
 if(seed<.34){ float x=floor(q.x/3.3),h=hl(x),v=fract(q.y*.011+t*(.1+.05*h)+h); vec3 k=mix(vec3(.02,.42,1.),vec3(.6,.05,1.),clamp(q.y*.006+.25*sin(t*.4+x*.2),0.,1.)); return k*(.05+1.15*v*v*v*v)+vec3(.4,.5,.6)*smoothstep(.95,1.,v)*.5; }
 if(seed<.67){ vec2 g=vec2(q.x/64.,(q.y-t*7.)/76.); float id=floor(g.y); vec2 p=(fract(g)-.5)*vec2(64.,76.); p.x+=(hl(id)-.5)*16.; p.x+=sin(p.y*.11-t*2.6)*(3.-p.y*.09); vec2 b=p/vec2(8.5,19.); float body=smoothstep(1.05,.9,dot(b,b)), ty=-(p.y+17.), tail=step(0.,ty)*step(ty,17.)*smoothstep(1.,0.,abs(abs(p.x)-ty*.42)-(1.2+ty*.2)); vec2 f=vec2(abs(p.x)-9.,p.y-5.); float fin=smoothstep(1.,.8,length(f*vec2(.17,.24)+vec2(0.,.1*f.x))); float pt=step(.15,sin(p.y*.33+id*2.)+sin(p.x*.5+id)); vec3 w=vec3(.004,.05,.2)+vec3(.0,.22,.5)*pow(.5+.5*sin(q.x*.16+sin(q.y*.09+t)*2.2)*sin(q.y*.13-t*.8),3.); return mix(w,mix(vec3(1.,.2,.03),vec3(.95,.72,.55),pt)*.95,clamp(max(body,max(tail*.8,fin*.7)),0.,1.)); }
 vec2 g=vec2(fract(q.x/64.)-.5,fract(q.y/84.)-.5)*vec2(64.,84.); float bt=1.+.09*pow(.5+.5*sin(t*3.1),4.); vec2 p=g/(21.*bt); p.y-=.08; float hh=dot(p,p)-.62; float he=smoothstep(.03,-.03,hh*hh*hh-p.x*p.x*p.y*p.y*p.y*1.4); float r=.5+.5*sin(length(g)*.26-t*2.4); return mix(mix(vec3(.05,.02,.3),vec3(.5,.02,.6),r)*(.25+.5*r),vec3(1.,.04,.22),he);
}`;
export function materials(time, quality) {
  const hq = quality !== 'low', noise = noiseTex(), atlas = signAtlas(quality), shop = shopAtlas(quality), room = hq ? roomAtlas(quality) : null, cell = cellTex();
  const U = { tCell: { value: cell }, tShop: { value: shop }, tRoom: { value: room }, tN: { value: noise }, uTime: time, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uLumo: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const m = new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), ...U }, defines: { ...(hq ? { HQ: 1 } : {}), ...(quality !== 'high' ? { RIB: 1 } : {}) }, vertexShader: `${DEC}
#include <fog_pars_vertex>
void main(){ vA=dec(aA); vC=aC; vF=uv; vWp=(modelMatrix*vec4(position,1.)).xyz; vWn=normal; vec4 mvPosition=viewMatrix*vec4(vWp,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `flat varying vec4 vA; varying vec3 vC,vWp,vWn; varying vec2 vF; uniform sampler2D tCell,tShop,tRoom,tN; uniform float uTime; uniform vec3 uMoon; uniform vec4 uLumo;
#include <common>
#include <fog_pars_fragment>
${STYLE}
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float rct(vec2 q,vec2 lo,vec2 hi,vec2 w){ vec2 a=smoothstep(lo-w,lo+w,q)*(1.-smoothstep(hi-w,hi+w,q)); return a.x*a.y; }
vec3 atl(sampler2D t,vec2 q,vec2 cell,vec2 n,vec2 dx,vec2 dy,out float al){ vec2 k=1./n; vec4 c=textureGrad(t,vec2((cell.x+clamp(q.x,.01,.99))*k.x,1.-(cell.y+1.-clamp(q.y,.01,.99))*k.y),dx*k,dy*k); al=c.a; return c.rgb; }
void main(){
 vec3 N=normalize(vWn), dv=vWp-cameraPosition; float dist=length(dv); vec3 vd=dv/dist; int kd=int(vA.x+.5); vec2 fw=fwidth(vF)+1e-5, dX=dFdx(vF), dY=dFdy(vF); if(dot(N,vd)>0.) N=-N;
 vec3 T=normalize(vec3(N.z,1e-5,-N.x)); float nv=max(-dot(vd,N),.03); vec3 rv=vec3(dot(vd,T)+1e-4,vd.y+1e-4,nv);
 vec2 gc=abs(N.y)>.6?vWp.xz*.09:vec2(dot(vWp,T),vWp.y)*.09; vec4 gr=texture2D(tN,gc); float gm=.6+.5*gr.r+.3*gr.g;
 vec3 alb=vC, em=vec3(0.); float gls=0., occ=1., dim=mix(.6,1.,smoothstep(10.,80.,dist)); // dim: lights right beside the lens must not clip to white
 if(kd==0){ alb*=vA.w<=0.?gm:.3; em=vC*vA.w*.56*dim; gls=vA.z*.8; alb*=1.-vA.z*.45; if(vA.w<=0.) occ=.72+.28*smoothstep(-.6,.4,N.y); }
 else if(kd==3){ // paper lantern: ribs, hot heart, saturated rim
  float f=fw.y*6., rb=mix(.5+.5*cos(vF.y*39.),.6,smoothstep(.08,.5,f)), k=pow(nv,1.6); em=vC*(.42+.75*k)*(.72+.28*rb)+vec3(1.,.72,.36)*k*k*.34*(.5+dot(vC,vec3(.4))); em*=vA.w*.62*dim; alb=vC*.1; }
 else if(kd==1){ int st=int(vA.y+.5); vec4 a=SA[st],b=SB[st]; vec2 c=vF/a.xy, fc=fw/a.xy; float win=pls(c.x,a.z,fc.x)*pls(c.y,a.w,fc.y);
  vec2 rs=vec2(a.x*b.x,a.y), r=vF/rs, off=floor(vec2(fract(vA.z*7.13),fract(vA.z*3.77))*128.), qo=vec2(mod(b.z,2.),floor(b.z*.5))*128.;
  vec3 lit=textureGrad(tCell,(mod(floor(r)+off,128.)+qo+.5)/256.,dX/rs/256.,dY/rs/256.).rgb*vA.w*1.1; float px=1./max(fw.x/rs.x,fw.y/rs.y), fy=fract(c.y);
  if(st==7){ em=led(c,a.xy,vA.z)*win*vA.w*(.6+.4*dim); alb=vec3(.02); gls=.2; }
  else { vec3 wall=vC*gm; float jt=pls(vF.y/a.y+.5,.965,fc.y)*pls(vF.x/(a.x*(st<2||st==3?1.:.5)),.985,fc.x*2.); wall*=mix(.62,1.,jt); if(st==4) wall=mix(wall,vec3(.2,.075,.06)*gm,(1.-pls(vF.y/3.3+.12,.8,fw.y/3.3))*.9)*(.8+.3*pls(vF.y*5.,.8,fw.y*5.)); if(st==6) wall*=.75+.3*pls(vF.y*1.3,.94,fw.y*1.3);
   wall*=1.-.35*smoothstep(.55,.9,gr.a)*(1.-fy); // damp streaks under sills
   vec3 gc3=mix(vec3(.008,.009,.016),vec3(.014,.02,.045),b.y); occ=1.-.45*smoothstep(.72,1.,fy); alb=mix(wall,gc3,win); em=lit*win*mix(.82,.62,b.y*.5); gls=win*(.55+.45*b.y);
#ifdef HQ
   float nr=smoothstep(13.,36.,px); if(nr>0.){ // near: recessed panes, frames, a furnished room behind
    vec2 cp=fract(c)*a.xy, ws=a.zw*a.xy, lo=(a.xy-ws)*.5, hi=lo+ws, e=fw*.7+.004; float rec=.26, op=rct(cp,lo,hi,e); vec2 sh=rv.xy/rv.z*rec, g=cp+sh; float gl=rct(g,lo,hi,e*1.4+.01);
    vec3 rev=wall*(g.y<lo.y?1.25:g.y>hi.y?.3:.62)*.8; vec2 gw=e*1.2; float fr=1.-rct(g,lo+.055,hi-.055,gw); float mx=ws.x>2.2?abs(abs(g.x-a.x*.5)-ws.x*.17):abs(g.x-a.x*.5); if(ws.x>1.5) fr=max(fr,1.-smoothstep(.028,.028+gw.x*2.,mx)); if(ws.y>1.7) fr=max(fr,1.-smoothstep(.026,.026+gw.y*2.,abs(g.y-lo.y-ws.y*.76)));
    vec2 p=clamp(fract(r)*rs+sh,vec2(.02),rs-.02), id=floor(r)+off; float hh=hs(id),h2=fract(hh*37.7),D=2.6+2.6*hh; vec3 tt=vec3(((rv.x>0.?rs.x:0.)-p.x)/rv.x,((rv.y>0.?rs.y:0.)-p.y)/rv.y,D/rv.z); float t=min(min(tt.x,tt.y),tt.z),al; vec3 h=vec3(p,0.)+rv*t; vec2 dx=dX/rs*1.2,dy=dY/rs*1.2; vec3 rm;
    float bc=floor(hh*8.); if(t>=tt.z-1e-4) rm=atl(tRoom,vec2(h.x/min(rs.x,4.6),h.y/rs.y),vec2(mod(bc+floor(h.x/4.6),4.),floor(bc/4.)),vec2(4.),dx,dy,al)*1.15;
    else if(t>=tt.y-1e-4) rm=rv.y>0.?vec3(.62)+vec3(2.4,2.2,1.9)*step(abs(fract(h.x/min(rs.x,3.2))-.5),.16)*step(abs(h.z/D-.45),.12):vec3(.34,.24,.17)*(.7+.3*step(.5,fract(h.x*2.))); else rm=vec3(.72,.66,.6)*(.55+.4*h.y/rs.y);
    rm*=mix(1.15,.62,h.z/D); vec3 hm=vec3(p,0.)+rv*(D*.42/rv.z); if(hm.y>0.&&hm.y<rs.y&&h2<.85){ float mc=floor(h2*9.4); vec3 q=atl(tRoom,vec2((hm.x-(rs.x-min(rs.x,3.8))*fract(hh*5.1))/min(rs.x,3.8),hm.y/rs.y),vec2(mod(mc,4.),2.+floor(mc/4.)),vec2(4.),dx,dy,al); if(hm.x/rs.x<1.) rm=mix(rm,q*.95,al*step(abs((hm.x-(rs.x-min(rs.x,3.8))*fract(hh*5.1))/min(rs.x,3.8)-.5),.49)); }
    float cu=fract(hh*91.3), cx=abs(p.x/rs.x-.5)*2.; if(cu>.55){ float dr=smoothstep(.02,0.,(1.-(cu-.55)*1.6)-cx); rm=mix(rm,vec3(.95,.8,.62)*(.62+.2*sin(p.x*26.))*(.6+.5*p.y/rs.y),dr); } else if(cu<.13) rm=mix(rm,vec3(.85,.75,.6)*(.7+.12*sin(vF.y*42.)*step(70.,px)),step(1.-cu*6.,p.y/rs.y));
    vec3 room=lit*rm*1.5+rm*vec3(.006,.012,.014); vec3 fin=mix(room,vec3(0.),fr); vec3 fal=mix(gc3,vC*.55+.02,fr);
    em=mix(em,mix(vec3(0.),mix(lit*.12,fin,gl),op),nr); alb=mix(alb,mix(wall,mix(rev,fal,gl),op),nr); gls=mix(gls,op*gl*(1.-fr)*.8,nr); occ=mix(occ,mix(1.-.35*smoothstep(.8,1.,fy),mix(.5,1.,gl),op),nr); }
#else
   { vec2 cp=fract(c)*a.xy, ws=a.zw*a.xy, q=(cp-(a.xy-ws)*.5)/ws; float nr=smoothstep(9.,24.,px); vec2 id=floor(r)+off; float hh=hs(id), mx=abs(abs(q.x-.5)*ws.x-(ws.x>2.2?ws.x*.17:0.)); float fr=max(1.-smoothstep(.035,.035+fw.x*1.5,mx),1.-smoothstep(.03,.03+fw.y*1.5,abs(q.y-.74)*ws.y)); fr=max(fr,1.-rct(q*ws,vec2(.06),ws-.06,fw)); float cu=step(.45,hh)*step(.34+.12*hh,abs(q.x-.5)); float sil=step(q.y,.18+.3*hs(id+floor(q.x*4.)))*.55; vec3 e2=em*(.65+.6*q.y)*(1.-sil)*(1.-.4*cu); e2*=1.-fr; em=mix(em,e2,nr*win); alb=mix(alb,vC*.6,fr*nr*win); em*=mix(.8,1.,dim); }
#endif
   if(st==6){ float fy2=vWp.y/12.5, up=exp(-fract(fy2)*2.1)*mix(1.,.72,step(1.,fy2)); em+=vC*gm*vec3(1.,.43,.1)*(.05+1.3*up*up)*vA.w*(1.-win*.85)*(.75+.25*nv)*mix(.75,1.,jt)*.62; } // floodlit stone: warm light climbing from each ledge
  } }
 else { // shopfront: 5 m deep room, painted back wall, cut-out counter + customers half way in, kick plate, door bars, lit header
  vec2 rs=vec2(6.4,4.7), r=vF/rs, id=floor(r), p=fract(r)*rs; float hh=hs(id+floor(vA.z*255.)*.37),D=4.8,ci=floor(hh*16.),al=0.; vec2 cl=vec2(mod(ci,4.),floor(ci/4.)),dx=dX/rs,dy=dY/rs,q; vec3 sc; float s=1.;
#ifdef HQ
  vec3 tt=vec3(((rv.x>0.?rs.x:0.)-p.x)/rv.x,((rv.y>0.?rs.y:0.)-p.y)/rv.y,D/rv.z); float t=min(min(tt.x,tt.y),tt.z); vec3 h=vec3(p,0.)+rv*t;
  if(t>=tt.z-1e-4) q=h.xy/rs; else if(t>=tt.y-1e-4){ q=vec2(h.x/rs.x,rv.y>0.?.97:.06); s=rv.y>0.?.7+1.3*step(abs(fract(h.x/1.6)-.5),.2)*step(abs(fract(h.z/1.6)-.5),.2):.5+.3*step(.5,fract(h.x*.9+floor(h.z*.9)*.5)); } else { q=vec2(h.z/D*.8+.1,h.y/rs.y); s=.62; }
  sc=atl(tShop,q,cl,vec2(8.,4.),dx,dy,al)*s*(1.1-.35*h.z/D); vec2 hm=(p+rv.xy*(1.9/rv.z))/rs; if(hm.x>0.&&hm.x<1.&&hm.y<1.&&hm.y>0.){ vec3 md=atl(tShop,hm,cl+vec2(4.,0.),vec2(8.,4.),dx,dy,al); sc=mix(sc,md*1.05,al); }
#else
  q=clamp(p/rs+rv.xy/rv.z*vec2(.12,.05),.02,.98); sc=atl(tShop,q,cl,vec2(8.,4.),dx,dy,al); { float a2; vec3 md=atl(tShop,p/rs,cl+vec2(4.,0.),vec2(8.,4.),dx,dy,a2); sc=mix(sc,md,a2); }
#endif
  float fr=1.-pls(r.x,.955,fw.x/rs.x)*(1.-.8*pls(r.x*4.+.5,.035,fw.x/rs.x*4.)), kick=1.-smoothstep(.42,.42+fw.y,p.y), hd=smoothstep(4.05-fw.y,4.05,p.y); fr=max(fr,1.-smoothstep(.05,.05+fw.y,abs(p.y-3.3))); fr=max(fr,kick);
  float shut=step(.62,hs(id+9.7)); vec3 hc=hs(id+3.1)<.35?vec3(.02,.4,1.):hs(id+3.1)<.65?vec3(1.,.04,.3):vec3(1.,.36,.08); float bulbs=smoothstep(.09,.05,length(vec2(fract(vF.x/.8)-.5,(p.y-4.38)/.8))); em=sc*sc*1.5*(1.-fr)*(1.-hd)*(1.-shut*.985)+hd*(hc*.42+vec3(1.,.72,.4)*bulbs*.25)*(1.-shut*.9); em*=mix(.8,1.,dim); alb=mix(vec3(.02),mix(vec3(.16,.11,.07),hc*.3+.03,kick),max(fr,hd)); gls=(1.-fr)*(1.-hd)*.7; }
 // ---- light arriving on the surface
 float k=texture2D(tN,vWp.xz*.0021).r; vec3 sg=mix(mix(vec3(1.,.1,.42),vec3(.42,.12,1.),smoothstep(.45,.35,k)),vec3(.06,.4,1.),smoothstep(.5,.62,k)); if(kd==0&&vA.z>.65&&vA.z<.75&&vA.w<=0.) sg=vec3(1.,.55,.28)*.8; if(kd==1){ int st=int(vA.y+.5); if(st==4) sg=mix(sg,vec3(1.,.46,.2),.8)*.62; if(st==6) sg=vec3(1.,.5,.2)*.25; }
 float y=max(vWp.y,0.); vec3 L=sg*(.6*exp(-y*.1)+.16*exp(-y*.014))+vec3(1.,.6,.3)*.16*exp(-abs(y-5.)*.3)+mix(vec3(.045,.04,.12),vec3(.08,.09,.22),.5+.5*N.y);
 L+=vec3(.2,.26,.5)*max(dot(N,uMoon),0.)*smoothstep(14.,70.,y)*.55; vec3 lv=uLumo.xyz-vWp; float ld=dot(lv,lv); L+=uLumo.w*vec3(1.,.58,.22)*(.35+.65*max(dot(N,lv)/sqrt(ld),0.))*900./(900.+ld);
 if(kd==1&&int(vA.y+.5)==6) L*=.45; vec3 col=alb*L*occ*1.95+em;
 if(gls>.01){ vec3 n2=normalize(N+(vec3(hs(floor(vF/2.1)),0.,hs(floor(vF/2.1)+7.))-.5)*.05), R=reflect(vd,n2); float F=(.05+.95*pow(1.-nv,5.))*gls; vec3 ev=mix(sg*.16,vec3(.04,.04,.13),smoothstep(-.1,.4,R.y));
#ifdef HQ
  float tw=36./max(dot(R,n2),.12); vec3 hp=vWp+R*tw; vec2 hu=vec2(dot(hp,T)/3.4,hp.y/3.7); vec3 o=texture2D(tCell,(floor(hu)+.5)/256.+vec2(.5,0.)*step(.5,k),2.).rgb; o*=smoothstep(.12,.2,abs(fract(hu.x)-.5)*-1.+.5)*smoothstep(.2,.3,.5-abs(fract(hu.y)-.5)); float tp=30.+50.*texture2D(tN,vec2(dot(hp,T)*.004,.3)).b; ev=mix(ev,o*.9+vec3(.015,.02,.022),smoothstep(tp+3.,tp-3.,hp.y)*step(0.,hp.y)*.85); ev+=sg*.8*exp(-abs(hp.y-3.)*.6);
#endif
  col=mix(col,ev,min(F*1.5,.85)*step(.01,gls))+vC*0.; if(kd==0) col+=vC*ev*gls*1.3; }
 gl_FragColor=vec4(col,1.);
#include <fog_fragment>
}` });
  m.userData.tex = [noise, atlas, shop, cell, room].filter(Boolean);
  const mir = new THREE.ShaderMaterial({ uniforms: U, vertexShader: `${DEC}\nvoid main(){ vA=dec(aA); vC=aC; vF=uv; vWn=normal; vWp=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vWp,1.); }`, fragmentShader: `flat varying vec4 vA; varying vec3 vC,vWp,vWn; varying vec2 vF; uniform sampler2D tCell,tShop; uniform float uTime;
${STYLE}
void main(){ int kd=int(vA.x+.5); vec3 c; vec2 fw=fwidth(vF); if(kd==0) c=vC*(.05+vA.w*.6); else if(kd==3) c=vC*vA.w*.6; else if(kd==1){ int st=int(vA.y+.5); vec4 a=SA[st],b=SB[st]; vec2 q=vF/a.xy, rs=vec2(a.x*b.x,a.y), r=vF/rs, off=floor(vec2(fract(vA.z*7.13),fract(vA.z*3.77))*128.), qo=vec2(mod(b.z,2.),floor(b.z*.5))*128.; float w=pls(q.x,a.z,fw.x/a.x)*pls(q.y,a.w,fw.y/a.y); vec3 l=textureGrad(tCell,(mod(floor(r)+off,128.)+qo+.5)/256.,dFdx(vF)/rs/256.,dFdy(vF)/rs/256.).rgb*vA.w; c=st==7?led(q,a.xy,vA.z)*w*vA.w:l*w*.95+vC*.05*exp(-vWp.y*.05); if(st==6){ float y6=vWp.y/12.5; c+=vC*vec3(1.,.53,.2)*(.1+1.05*exp(-fract(y6)*2.1))*vA.w*(1.-w*.85)*.6; } }
 else { vec2 rs=vec2(6.4,4.7), r=vF/rs, i=floor(r); float h=fract(sin(dot(i,vec2(12.9,78.2))+floor(vA.z*255.))*437.5), ci=floor(h*16.),sh=step(.62,fract(h*91.7)); c=textureLod(tShop,vec2((mod(ci,4.)+fract(r.x))/8.,1.-(floor(ci/4.)+1.-fract(r.y))/4.),3.).rgb; c*=c*1.3*(1.-sh); }
 float d=distance(cameraPosition,vWp); gl_FragColor=vec4(mix(c,vec3(.012,.01,.035),1.-exp(-d*.0005)),1.); }` });
  const sg = (cheap) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, side: THREE.FrontSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { ...fogUniforms(), tA: { value: atlas }, uTime: time }, vertexShader: `attribute vec2 aS; varying vec2 vU,vS;\n#include <fog_pars_vertex>\nvoid main(){vU=uv;vS=aS;vec4 mvPosition=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `varying vec2 vU,vS; uniform sampler2D tA; uniform float uTime;\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){ vec4 t=texture2D(tA,vU${cheap ? '' : ',-.7'}); float l=max(t.r,max(t.g,t.b)), mn=min(t.r,min(t.g,t.b)); vec3 c=t.rgb*(.5+.95*l*l)*(1.+.5*(l-mn))*(1.-.38*smoothstep(.45,.95,mn))*vS.x;${cheap ? '' : ' c*=mix(.6,1.,smoothstep(12.,70.,length(vFogView)));'} float f=vS.y>0.?(.86+.14*sin(uTime*(2.+vS.y*5.)+vS.y*40.)):1.; if(vS.y>.93) f*=.4+.6*step(.12,fract(sin(floor(uTime*9.)+vS.y*77.)*43.7)); c*=f; gl_FragColor=vec4(c,t.a*.96);\n#ifdef USE_FOG\n vec3 bk=applyAerial(vec3(0.)),fc=applyAerial(c); gl_FragColor.rgb=fc-bk*(1.-t.a);\n#endif\n}` });
  return { city: m, mirror: mir, sign: sg(false), signM: sg(true), atlas, noise, U };
}
