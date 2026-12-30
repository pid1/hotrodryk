import * as THREE from 'three';
import { StaticBatch } from './batch.js';
import { PAT } from './solid.js';
/** a kerb piece as part of the buildings' batch: its stripes come from the 'kerb' pattern */
function kerb(g) { const n = g.attributes.position.count, o = new THREE.BufferGeometry(), m = new Float32Array(n * 3); for (let i = 0; i < n; i++) m.set([.6, 0, PAT.kerb], i * 3); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); o.setAttribute('mrp', new THREE.BufferAttribute(m, 3)); o.setAttribute('suv', g.attributes.uv); o.setIndex(g.index); return o; }
// Dresses the shared road surface for the coast: fine aggregate, sealed cracks, sand blown in from the verge, concrete slabs on the bridge.
export function extendRoad(road, T, track, bridge) {
  const m = road.userData.roadMaterial; if (!m) return; const a = (bridge[0] * track.length).toFixed(1), b = (bridge[1] * track.length).toFixed(1);
  m.userData.extend = s => {
    s.uniforms.cNoise = { value: T.noise }; s.uniforms.cSand = { value: T.sand };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D cNoise,cSand;').replace('#include <roughnessmap_fragment>', `
 float cRough=0.; { float sm=vMapUv.y*24.,dm=(vMapUv.x-.5)*17.; vec2 q=vec2(dm,sm); vec4 n1=texture2D(cNoise,q/vec2(9.,23.)),n2=texture2D(cNoise,q/2.7+.3); float ed=abs(dm); vec3 c=diffuseColor.rgb; float lum=dot(c,vec3(.33)),paint=smoothstep(.30,.42,lum);
  float onB=step(${a},sm)*step(sm,${b});
  c=mix(c,vec3(lum)*vec3(.97,1.,1.035)*1.17,.8*(1.-paint)); c*=.90+.20*n1.g; c*=1.-.04*(1.-paint)*(smoothstep(1.1,.2,abs(abs(mod(dm+8.5,5.667)-2.833)-.85))); // worn wheel tracks
  if(onB<.5){ float cr=abs(n1.r-.5+(n2.g-.5)*.10); float tar=smoothstep(.0050,.0015,cr)*smoothstep(.52,.66,n1.a)*(1.-paint); c=mix(c,vec3(.03),tar*.55); cRough-=tar*.3; }
  else { c=mix(c,vec3(.40,.375,.335)*(.84+.3*n2.r)*(.9+.2*n1.g),(1.-paint)*.86); float j=abs(fract(sm/12.)-.5)*12.; float jl=smoothstep(5.95,5.98,j); float br=smoothstep(.5,.6,abs(sin(sm*21.)))*.12; c*=1.-jl*.75; c*=1.-.10*smoothstep(5.5,5.93,j)*n2.g; c*=1.-br*.35*(1.-paint)*smoothstep(8.4,8.,ed); }
  // sand: thin veil and thicker tongues near the edge
  float sd=smoothstep(6.6,8.7,ed+(n1.b-.5)*3.2+(n2.r-.5)*1.1)*(1.-onB*.75); vec3 sn=texture2D(cSand,q/3.3).rgb; sn*=sn; c=mix(c,sn*.92,sd*(.35+.6*n2.b)*(1.-paint*.45)); cRough+=sd*.25;
  diffuseColor.rgb=c; }
 #include <roughnessmap_fragment>
 roughnessFactor=clamp(roughnessFactor+cRough+.08,.25,1.);`).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n iblIrradiance=mix(vec3(dot(iblIrradiance,vec3(.34))),iblIrradiance,.55)*vec3(1.42,1.35,1.22); radiance*=vec3(.72,.68,.62);');
  };
}
/** the road and its kerbs arrive as dozens of short pieces: weld each into one mesh, one draw call apiece */
export function mergeRoad(road, lite = false) { const kerbs = [];
  const groups = new Map(); road.traverse(m => { if (m.isMesh) (groups.get(m.material) ?? groups.set(m.material, []).get(m.material)).push(m); });
  for (const [mat, list] of groups) { if (list.length < 2) continue;
    if (lite && mat !== road.userData.roadMaterial) { for (const m of list) { kerbs.push(kerb(m.geometry)); m.removeFromParent(); } mat.map?.dispose(); mat.dispose(); continue; }
    if (lite) { const b = new StaticBatch('road', mat, { cast: false, order: 0 }); for (const m of list) { m.updateMatrix(); b.add(m.geometry); m.removeFromParent(); } b.build(road); if (mat === road.userData.roadMaterial) road.userData.roadMeshes = [b.mesh]; continue; } // still one draw call, and only the pieces in view
    const names = Object.keys(list[0].geometry.attributes), g = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const m of list) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
    for (const n of names) { const k = list[0].geometry.attributes[n].itemSize, a = new Float32Array(nv * k); let o = 0; for (const m of list) { a.set(m.geometry.attributes[n].array, o); o += m.geometry.attributes[n].count * k; } g.setAttribute(n, new THREE.BufferAttribute(a, k)); }
    const ix = new Uint32Array(ni); let o = 0, b = 0; for (const m of list) { const x = m.geometry.index.array; for (let i = 0; i < x.length; i++) ix[o++] = x[i] + b; b += m.geometry.attributes.position.count; } g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.name = 'road'; for (const q of list) { q.removeFromParent(); q.geometry.dispose(); } road.add(m); if (mat === road.userData.roadMaterial) road.userData.roadMeshes = [m]; }
  return kerbs;
}
