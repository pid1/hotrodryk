// City night sky: near-black blue overhead, a violet-magenta glow over the skyline, low cloud lit from below, a few stars, a pale moon.
import * as THREE from 'three';
const FS = cheap => `varying vec3 vD; uniform sampler2D tN; uniform vec3 uD; uniform float uT;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), w=.5+.5*dot(normalize(d.xz+1e-5),normalize(uD.xz)); w*=w; vec3 glow=mix(vec3(.028,.036,.1),vec3(.15,.04,.17),w);
 vec3 c=mix(glow,vec3(.03,.024,.09),smoothstep(0.,.24,y)); c=mix(c,vec3(.008,.009,.034),smoothstep(.12,.65,y));
 float m=dot(d,uD), ang=acos(clamp(m,-1.,1.)); c+=vec3(.42,.5,.8)*(exp(-ang*9.)*.035+exp(-ang*30.)*.14);
${cheap ? '' : ` { vec2 q=d.xz/(1.+y)*120.; vec2 id=floor(q); float r=h(id); vec2 g=fract(q)-.5; c+=vec3(.7,.8,1.)*step(.986,r)*smoothstep(.22,0.,length(g))*smoothstep(.1,.4,y)*(.55+.45*sin(uT*(1.+r*5.)+r*80.))*.8; }`}
 float disc=0.; { vec3 u=normalize(cross(vec3(0.,1.,0.),uD)),v=cross(uD,u); vec2 q=vec2(dot(d,u),dot(d,v))/.044; float r=length(q), aa=${cheap ? '.1' : 'fwidth(r)+.004'}; disc=smoothstep(1.+aa,1.-aa,r)*step(0.,m); vec4 n=texture2D(tN,q*.16+.3), n2=texture2D(tN,q*.4+.1); float sea=smoothstep(.5,.62,n.r*.7+n2.r*.3); c=mix(c,mix(vec3(.8,.86,1.),vec3(.42,.48,.66),sea*.8)*(.55+.4*sqrt(max(0.,1.-r*r))),disc); }
 if(d.y>.01){ vec2 q=d.xz/(d.y+.16); vec4 a=texture2D(tN,q*.05+vec2(uT*.0013,0.)), b=texture2D(tN,q*.16-vec2(uT*.002,uT*.0008)); float k=a.r*.72+b.a*.28, cov=smoothstep(.45,.68,k)*smoothstep(.01,.18,d.y); vec3 cc=mix(vec3(.007,.008,.028),mix(vec3(.06,.045,.16),vec3(.17,.05,.19),w),smoothstep(.75,.04,y)*(.35+.65*smoothstep(.72,.5,k)))+vec3(.4,.48,.75)*exp(-ang*12.)*.12; c=mix(c,cc,cov*.9*(1.-disc*.6)); }
 if(d.y<0.) c=mix(c,vec3(.01,.009,.022),smoothstep(0.,-.12,d.y)); gl_FragColor=vec4(c,1.); }`;
export function nightSky(noise, dir, time) {
  const g = new THREE.SphereGeometry(1, 24, 16), mk = cheap => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { tN: { value: noise }, uD: { value: dir }, uT: time }, vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=q.xyww; }`, fragmentShader: FS(cheap) })); m.frustumCulled = false; m.renderOrder = 1; m.name = 'sky'; m.matrixAutoUpdate = false; return m; }; return { sky: mk(false), cheap: mk(true) };
}
