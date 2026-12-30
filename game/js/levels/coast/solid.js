// One material for every built thing. Per-vertex colour + (roughness, metalness, pattern) keeps the whole village to a few draw calls.
import * as THREE from 'three';
export const PAT = { none: 0, plaster: 1, tile: 2, wood: 3, glass: 4, stone: 5, fabric: 6, thatch: 7, glow: 8, shop: 9, bamboo: 10, flame: 11, water: 12, wing: 13, sway: 14, carved: 15, slats: 16, foam: 17, row: 18, kerb: 19 };
export function solidMaterial(T, uT = { value: 0 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 1 });
  m.onBeforeCompile = s => {
    s.uniforms.tNoise = { value: T.noise }; s.uniforms.tRock = { value: T.rock }; s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mrp;attribute vec2 suv;varying vec3 vM;varying vec3 vWP;varying vec3 vWN;varying vec2 vS;uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
 if(mrp.z>10.5){ int pt=int(mrp.z+.5); vec3 o_=transformed;
#ifdef USE_BATCHING
 o_+=batchingMatrix[3].xyz;
#endif
 if(pt==11){ float k=suv.y*suv.y,h=o_.x*1.7+o_.z*2.3; transformed.xz+=k*.2*vec2(sin(uT*11.+h+suv.y*3.),cos(uT*9.+h+suv.y*4.)); transformed.y+=suv.y*.16*sin(uT*15.+h*3.); }
 else if(pt==13){ float h=sin(uT*13.+suv.y); transformed.y+=suv.x*h*.75+.12*suv.x; transformed.x*=1.-.18*h*h*step(.2,suv.x); }
 else if(pt==14){ transformed.xz+=suv.y*.16*vec2(sin(uT*1.9+o_.z*.7+o_.y*.4),cos(uT*1.5+o_.x*.7)); }
 else if(pt==17){ transformed.y+=.16*sin(uT*6.+o_.x*2.1+o_.z*3.); }
 else if(pt==18){ float a=uT*5.; transformed.z+=(sin(a)*.62)*suv.y; transformed.y+=(max(0.,cos(a))*.5)*suv.y; } }`).replace('#include <project_vertex>', `#include <project_vertex>
 vec4 wp_=vec4(transformed,1.); vec3 wn_=objectNormal;
#ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_; wn_=mat3(instanceMatrix)*wn_;
#endif
 vWP=wp_.xyz; vWN=wn_; vM=mrp; vS=suv;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vM;varying vec3 vWP;varying vec3 vWN;varying vec2 vS;uniform float uT;uniform sampler2D tNoise,tRock;float sR,sMt;vec2 sB;float sGlow;`).replace('#include <map_fragment>', `
 { vec3 an=abs(vWN); vec2 q=an.y>.6?vWP.xz:(an.x>an.z?vWP.zy:vWP.xy); int pt=int(vM.z+.5); sR=vM.x;sMt=vM.y;sB=vec2(0.);sGlow=0.; vec4 a=texture2D(tNoise,q/6.),b=texture2D(tNoise,q/1.3+.4),e=texture2D(tNoise,vec2(q.x*.5,q.y*.045)); vec3 c=diffuseColor.rgb;
 if(pt==1){ c*=.86+.26*a.r; c*=mix(1.,.80,smoothstep(.5,.72,e.g)*.8); c=mix(c,c*vec3(.93,.88,.8)*.88,smoothstep(.55,.75,a.b)); sB=(b.rg-.5)*.16; sR+=.1*(b.r-.5); }
 else if(pt==2){ float r=vS.y*3.2,u=vS.x*4.2; float row=floor(r); u+=mod(row,2.)*.0; float f=fract(u)-.5; sB=vec2(-sin(f*6.283)*.75,-(1.-smoothstep(0.,.18,fract(r)))*.7); float id=fract(sin(dot(vec2(floor(u),row),vec2(12.9,78.2)))*43758.5); c*=mix(.66,1.22,id)*mix(.55,1.,smoothstep(0.,.22,fract(r)))*mix(.6,1.1,.5+.5*cos(f*6.283)); c=mix(c,vec3(.36,.33,.25),smoothstep(.55,.8,a.g)*.45); }
 else if(pt==3){ float pl=fract(vS.x*6.); float id=fract(sin(floor(vS.x*6.)*91.7)*431.5); c*=mix(.7,1.15,id)*mix(.45,1.,smoothstep(0.,.07,pl)*smoothstep(1.,.93,pl))*(.75+.5*texture2D(tNoise,vS*vec2(3.,.25)+id).a); sB.x=(b.r-.5)*.3; }
 else if(pt==4){ float cur=step(.55,fract(sin(dot(floor(vWP.xz*.21)+floor(vWP.y/3.1),vec2(41.3,17.7)))*913.1)); float ct=cur*step(.2,abs(vS.x-.5)); c=mix(vec3(.30,.38,.46),vec3(.62,.56,.46),ct*.8); sR=.08; sMt=mix(.85,.1,ct*.8); sB=(a.rg-.5)*.045; }
 else if(pt==5){ vec4 k=texture2D(tRock,q/5.); c*=k.rgb*k.rgb*1.9; sB=(b.rg-.5)*.4; c*=mix(.5,1.,smoothstep(.2,1.6,vWP.y)); }
 else if(pt==6){ c*=.9+.2*b.a; }
 else if(pt==7){ float n=texture2D(tNoise,vS*vec2(9.,.7)).a,k=texture2D(tNoise,vS*vec2(24.,1.6)+.3).g; c*=.35+1.0*n*k*2.2; c*=mix(.55,1.,smoothstep(0.,.25,fract(vS.y*4.+n*.4))); sB=vec2(n-k,.2)*1.4; }
 else if(pt==9){ vec2 g=vec2(vS.x*4.,vS.y*3.),gi=floor(g),gf=fract(g); float id=fract(sin(dot(gi+floor(vWP.xz*.3),vec2(12.9,78.2)))*4375.5); vec3 it=mix(vec3(.75,.70,.6),.5+.5*cos(6.283*(id+vec3(0.,.33,.6))),.38)*(.35+.65*fract(id*7.)); float bx=step(.12,gf.x)*step(gf.x,.88)*step(.14,gf.y)*step(gf.y,.35+.5*id); vec3 back_=mix(vec3(.55,.36,.18),vec3(1.,.78,.45),smoothstep(.0,1.,vS.y)); c=mix(back_*.34,it*vec3(.62,.48,.34),bx*step(vS.y,.6)*step(.35,id)); c+=vec3(1.4,1.,.55)*smoothstep(.06,.0,length((vec2(fract(vS.x*3.)-.5,vS.y-.88))*vec2(1.,1.6))); c*=.35+.75*smoothstep(1.,.2,abs(vS.x-.5)*2.); sR=.08; sMt=0.; sGlow=.85; }
 else if(pt==8){ sGlow=1.; }
 else if(pt==10){ float j=abs(fract(vS.y*1.4)-.5); float id=fract(sin(floor(vS.y*1.4)*37.7+floor(vWN.x*2.))*431.5); c*=mix(.86,1.14,id)*mix(1.,.42,smoothstep(.462,.485,j)); c=mix(c,c*vec3(.86,1.08,.7),.55*texture2D(tNoise,vec2(vS.x*2.,vS.y*.2)).a); }
 else if(pt==11){ c=mix(vec3(1.9,1.15,.30),vec3(1.5,.30,.04),smoothstep(.15,.95,vS.y)); sGlow=1.; }
 else if(pt==12){ float w=texture2D(tNoise,vec2(vS.x*.42,vS.y*.055-uT*.62)).r*.55+texture2D(tNoise,vec2(vS.x*1.3+.3,vS.y*.11-uT*.95)).a*.6; c*=mix(vec3(.30,.66,.80),vec3(1.05),smoothstep(.36,.68,w)); sB=vec2(w-.55,.1)*.7; sGlow=.10; }
 else if(pt==15){ float n=texture2D(tNoise,vec2(vS.x*.9,vS.y*.14)).a; c*=.74+.5*n; sB.x=(n-.5)*.5; }
 else if(pt==16){ float x=vS.x*9.,f=fract(x)-.5,id=fract(sin(floor(x)*91.7)*431.5); c*=mix(.8,1.16,id)*mix(.38,1.,smoothstep(.5,.34,abs(f))); sB.x=-sin(f*6.283)*.55; }
 else if(pt==19){ float s=fract(vS.y),w=fwidth(vS.y)+.001; c=mix(vec3(.965,.922,.823),vec3(.807,.065,.050),smoothstep(-w,w,min(s-.5,1.-s))); }
 diffuseColor.rgb=c; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(sR,.04,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=sMt;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 if(sB.x!=0.||sB.y!=0.){ vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 up=abs(wn.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.); vec3 tx_=normalize(cross(up,wn)),ty_=cross(wn,tx_); wn=normalize(wn+tx_*sB.x+ty_*sB.y); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*sGlow;');
  }; m.customProgramCacheKey = () => 'solid3'; return m;
}
const v = new THREE.Vector3(), nn = new THREE.Vector3(), col = new THREE.Color();
export class Solid {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.i = []; this.M = new THREE.Matrix4(); this.N = new THREE.Matrix3(); this.col = [1, 1, 1]; this.mat = [.7, 0, 0]; }
  at(m) { this.M.copy(m); this.N.getNormalMatrix(m); return this; }
  color(c, k = 1) { col.set(c); this.col = [col.r * k, col.g * k, col.b * k]; return this; }
  look(rough, metal = 0, pat = 'none') { this.mat = [rough, metal, PAT[pat]]; return this; }
  vert(x, y, z, nx, ny, nz, a = 0, b = 0, k = 1) { v.set(x, y, z).applyMatrix4(this.M); nn.set(nx, ny, nz).applyMatrix3(this.N).normalize(); this.p.push(v.x, v.y, v.z); this.n.push(nn.x, nn.y, nn.z); this.c.push(this.col[0] * k, this.col[1] * k, this.col[2] * k); this.m.push(...this.mat); this.u.push(a, b); return this.p.length / 3 - 1; }
  /** a,b,c,d counter-clockwise from outside */
  quad(a, b, c, d, su = 1, sv = 1) { const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const o = [this.vert(...a, ...n, 0, 0), this.vert(...b, ...n, su, 0), this.vert(...c, ...n, su, sv), this.vert(...d, ...n, 0, sv)]; this.i.push(o[0], o[1], o[2], o[0], o[2], o[3]); return this; }
  tri(a, b, c, su = 1, sv = 1) { return this.quad(a, b, c, c, su, sv); }
  /** box centred on x,z with base at y */
  box(x, y, z, w, h, d, { bottom = false, su = w, sv = h } = {}) { const X = x - w / 2, Y = y, Z = z - d / 2, a = x + w / 2, b = y + h, c = z + d / 2; this.quad([X, Y, c], [a, Y, c], [a, b, c], [X, b, c], su, sv).quad([a, Y, Z], [X, Y, Z], [X, b, Z], [a, b, Z], su, sv).quad([a, Y, c], [a, Y, Z], [a, b, Z], [a, b, c], d, sv).quad([X, Y, Z], [X, Y, c], [X, b, c], [X, b, Z], d, sv).quad([X, b, c], [a, b, c], [a, b, Z], [X, b, Z], su, d); if (bottom) this.quad([X, Y, Z], [a, Y, Z], [a, Y, c], [X, Y, c], su, d); return this; }
  /** lathe: [[r,y],...] */
  lathe(pr, seg = 10, x = 0, z = 0, { sx = 1, sz = 1, smooth = true } = {}) { const k = pr.length; let o = null; for (let i = 0; i <= seg; i++) { const a = i / seg * 6.28318, c = Math.cos(a), s = Math.sin(a), r = []; for (let j = 0; j < k; j++) { const p = pr[Math.max(0, j - 1)], q = pr[Math.min(k - 1, j + 1)], dy = q[1] - p[1], dr = q[0] - p[0]; r.push(this.vert(x + c * pr[j][0] * sx, pr[j][1], z + s * pr[j][0] * sz, c * dy, -dr, s * dy, i / seg * 6, pr[j][1])); } if (o) for (let j = 0; j < k - 1; j++) this.i.push(o[j], o[j + 1], r[j + 1], o[j], r[j + 1], r[j]); o = r; } return this; }
  /** round tube through points */
  tube(pts, rad, seg = 6) { const P = pts.map(p => new THREE.Vector3(...p)); let o = null; const up = new THREE.Vector3(.13, .97, .2); P.forEach((p, i) => { const t = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), a = new THREE.Vector3().crossVectors(t, up).normalize(), b = new THREE.Vector3().crossVectors(a, t), R = typeof rad === 'function' ? rad(i / (P.length - 1)) : rad, r = []; for (let k = 0; k <= seg; k++) { const q = k / seg * 6.28318, n = a.clone().multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)); r.push(this.vert(p.x + n.x * R, p.y + n.y * R, p.z + n.z * R, n.x, n.y, n.z, k / seg, i)); } if (o) for (let k = 0; k < seg; k++) this.i.push(o[k], r[k], r[k + 1], o[k], r[k + 1], o[k + 1]); o = r; }); return this; }
  /** extrude a 2D outline (x,y) between z0 and z1; convex outlines only */
  plate(out, z0, z1) { const n = out.length; for (let i = 0; i < n; i++) { const a = out[i], b = out[(i + 1) % n]; this.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]); } for (const [z, s] of [[z1, 1], [z0, -1]]) { const o = out.map(p => this.vert(p[0], p[1], z, 0, 0, s, p[0], p[1])); for (let i = 1; i < n - 1; i++) s > 0 ? this.i.push(o[0], o[i], o[i + 1]) : this.i.push(o[0], o[i + 1], o[i]); } return this; }
  /** copy another builder in, moved by M */
  append(s, M) { const o = this.p.length / 3, N = this.N.getNormalMatrix(M); for (let i = 0; i < s.p.length; i += 3) { v.set(s.p[i], s.p[i + 1], s.p[i + 2]).applyMatrix4(M); nn.set(s.n[i], s.n[i + 1], s.n[i + 2]).applyMatrix3(N).normalize(); this.p.push(v.x, v.y, v.z); this.n.push(nn.x, nn.y, nn.z); this.c.push(s.c[i], s.c[i + 1], s.c[i + 2]); this.m.push(s.m[i], s.m[i + 1], s.m[i + 2]); } for (let i = 0; i < s.u.length; i++) this.u.push(s.u[i]); for (let i = 0; i < s.i.length; i++) this.i.push(s.i[i] + o); return this; }
  /** copy a plain geometry (world space) in with the current colour and look */
  geoIn(g) { const o = this.p.length / 3, p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array, x = g.index.array; for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); } for (let i = 0; i < u.length; i++) this.u.push(u[i]); for (let i = 0; i < p.length / 3; i++) { this.c.push(...this.col); this.m.push(...this.mat); } for (let i = 0; i < x.length; i++) this.i.push(x[i] + o); return this; }
  geo() { const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('mrp', this.m, 3); f('suv', this.u, 2); g.setIndex(this.i); return g; }
  mesh(mat, { cast = true, receive = true, name = 'solid' } = {}) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = receive; m.name = name; return m; }
}
