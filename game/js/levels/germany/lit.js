// Light for the whole level: one summer sun with a baked shadow-height map (static things never enter the shadow map on phones), sky and meadow bounce computed in the shader.
import * as THREE from 'three'; import '../../lib/atmosphere.js'; import { clamp } from '../../lib/noise.js';
export const SUN = new THREE.Vector3(-.56, .60, .47).normalize();
export class SunBake {
  constructor(low) { const c = this.c = low ? 2 : 1; this.x0 = -790; this.z0 = -170; this.nx = Math.round(1880 / c); this.nz = Math.round(1260 / c); this.H = new Float32Array(this.nx * this.nz); const h = Math.hypot(SUN.x, SUN.z); this.lx = SUN.x / h; this.lz = SUN.z / h; this.tan = SUN.y / h;
    this.U = { tBk: { value: null }, uBkR: { value: new THREE.Vector4(this.x0, this.z0, 1 / (this.nx * c), 1 / (this.nz * c)) }, uBkS: { value: new THREE.Vector3(this.lx, this.lz, this.tan) } }; }
  /** coarse terrain heights, filled in between */
  base(fn, st = 12) { const { nx, nz, c, x0, z0 } = this, k = Math.max(1, Math.round(st / c)), gx = Math.ceil(nx / k) + 1, gz = Math.ceil(nz / k) + 1, G = new Float32Array(gx * gz); for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) G[j * gx + i] = fn(x0 + i * k * c, z0 + j * k * c); for (let j = 0; j < nz; j++) { const b = j / k, j0 = b | 0, v = b - j0; for (let i = 0; i < nx; i++) { const a = i / k, i0 = a | 0, u = a - i0, q = j0 * gx + i0; this.H[j * nx + i] = (G[q] * (1 - u) + G[q + 1] * u) * (1 - v) + (G[q + gx] * (1 - u) + G[q + gx + 1] * u) * v; } } }
  /** rotated box (world centre, yaw like Object3D.rotation.y) up to height top; ridge: extra height along local x or z */
  box(x, z, w, d, yaw, top, ridge = 0) { const c = Math.cos(yaw), s = Math.sin(yaw), R = Math.hypot(w, d) / 2 + this.c; this._each(x, z, R, (px, pz, q) => { const dx = px - x, dz = pz - z, a = dx * c - dz * s, b = dx * s + dz * c; if (Math.abs(a) <= w / 2 && Math.abs(b) <= d / 2) { const h = top + (ridge > 0 ? ridge * (1 - Math.abs(a) / (w / 2)) : 0); if (h > this.H[q]) this.H[q] = h; } }); }
  disc(x, z, r, top, hole = 0) { this._each(x, z, r, (px, pz, q) => { const e = Math.hypot(px - x, pz - z) / r; if (e > 1) return; if (hole && ((Math.sin(px * 3.1) * Math.sin(pz * 2.7) + Math.sin(px * 1.3 + pz) * .5) * .5 + .5) < hole) return; const h = top - e * e * r * .8; if (h > this.H[q]) this.H[q] = h; }); }
  _each(x, z, R, f) { const { c, x0, z0, nx, nz } = this, i0 = Math.max(0, Math.floor((x - R - x0) / c)), i1 = Math.min(nx - 1, Math.ceil((x + R - x0) / c)), j0 = Math.max(0, Math.floor((z - R - z0) / c)), j1 = Math.min(nz - 1, Math.ceil((z + R - z0) / c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(x0 + (i + .5) * c, z0 + (j + .5) * c, j * nx + i); }
  finish() {
    const { nx, nz, c, H } = this, S = new Float32Array(nx * nz).fill(-400), kz = this.lz / this.lx * Math.sign(this.lx), dx = Math.sign(this.lx), drop = c * Math.hypot(1, kz) * this.tan; // the sun is mostly along x: march column by column
    for (let r = 1; r < nx; r++) { const i = dx > 0 ? nx - 1 - r : r, up = i + dx; for (let j = 0; j < nz; j++) { let f = j + kz; f = f < 0 ? 0 : f > nz - 1.001 ? nz - 1.001 : f; const a = f | 0, t = f - a, q = a * nx + up, h0 = H[q], s0 = S[q], h1 = H[q + nx], s1 = S[q + nx], m0 = h0 > s0 ? h0 : s0, m1 = h1 > s1 ? h1 : s1; S[j * nx + i] = m0 + (m1 - m0) * t - drop; } }
    const d = new Uint16Array(nx * nz), hf = THREE.DataUtils.toHalfFloat; for (let q = 0; q < nx * nz; q++) { const i = q % nx, j = (q / nx) | 0; d[q] = hf(i < 3 || j < 3 || i > nx - 4 || j > nz - 4 ? -400 : S[q]); }
    const t = this.tex = new THREE.DataTexture(d, nx, nz, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.U.tBk.value = t; this.S = S; this.H = null;
  }
}
/** GLSL: sky + prairie bounce for a world normal, sun visibility from the bake */
export const AMB = `uniform sampler2D tBk; uniform vec4 uBkR; uniform vec3 uBkS;
vec3 wAmb(vec3 n){ float s=dot(n.xz,uBkS.xy); return mix(vec3(1.22,1.24,.78),vec3(1.12,1.42,1.92),smoothstep(-.75,.8,n.y))*(1.12+.12*n.y)+vec3(1.0,.86,.62)*max(0.,s)*.42+vec3(.42,.52,.72)*max(0.,-s)*.55; }
vec3 wSky(vec3 r){ return r.y>0.?mix(vec3(.86,.95,1.04),vec3(.14,.36,.80),smoothstep(0.,.62,r.y)):mix(vec3(.62,.74,.62),vec3(.15,.22,.07),smoothstep(0.,-.3,r.y)); }
float wSun(vec3 p){ float r=texture2D(tBk,(p.xz+uBkS.xy*1.3-uBkR.xy)*uBkR.zw).r; return smoothstep(-.35,.75,p.y+1.3*uBkS.z-r); }`;
const LFB = THREE.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\( directionalLight, directLight \);/, '$&\n directLight.color*=wVis;');
/**
 * Diffuse material that uses all of the above. vp/fp = extra declarations, vb = code after `transformed`/`objectNormal` exist, fa = code that sets diffuseColor (world position vW, world normal wN may be changed),
 * ao = GLSL for ambient factor, em = GLSL for emissive, fe = code at the end (outgoingLight). opts go to MeshLambertMaterial.
 */
export function lit(bake, key, { vp = '', vb = '', fp = '', fa = '', ao = '1.', em = '', fe = '', wrap = 0, uniforms = {}, noBake = false, ...o } = {}) {
  const m = new THREE.MeshLambertMaterial(o); m.customProgramCacheKey = () => 'ger|' + key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, bake.U, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW,vWN;\n${vp}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n vec3 transformed=vec3(position);\n${vb}`).replace('#include <begin_vertex>', '')
      .replace('#include <fog_vertex>', `#include <fog_vertex>\n vW=(vec4(mvPosition.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz; vWN=(vec4(transformedNormal,0.)*viewMatrix).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW,vWN;\n${AMB}\n${fp}`)
      .replace('#include <map_fragment>', `vec3 wN=normalize(vWN); ${o.side === THREE.DoubleSide && !o.keepN ? '' : ''}\n${fa || '#include <map_fragment>'}`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize((viewMatrix*vec4(wN,0.)).xyz); vec3 nonPerturbedNormal=normal;').replace('#include <normal_fragment_maps>', '')
      .replace('#include <lights_fragment_begin>', `float wVis=${noBake ? '1.' : 'wSun(vW)'};\n` + LFB).replace('#include <lights_fragment_maps>', `irradiance=wAmb(wN)*(${ao});`).replace('#include <envmap_fragment>', '')
      .replace('#include <opaque_fragment>', `${wrap ? ` { float th=pow(saturate(dot(normalize(vW-cameraPosition),normalize(vec3(uBkS.x,uBkS.z,uBkS.y)))),4.); outgoingLight+=diffuseColor.rgb*vec3(1.1,1.0,.42)*(th*${wrap.toFixed(2)}*wVis); }` : ''}${em ? `outgoingLight+=${em};` : ''}${fe}\n#include <opaque_fragment>`);
  }; return m;
}
