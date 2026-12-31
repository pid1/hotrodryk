// Dynamic instancing: every kind of plant or boulder is ONE InstancedMesh per level of detail, refilled each frame with only the
// cells in view. Around the switch distance both levels are drawn with complementary dither, so nothing pops. Shadows come from a
// cheap copy that exists only while the shadow map is drawn. No allocation per frame.
import * as THREE from 'three';
import { shadowOnly } from './batch.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Scatter {
  constructor() { this.kinds = new Map(); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.f = V(); }
  /** hi/lo/vlo geometries, near and vnear = switch distances, sr = shadows only this close and not behind the camera, far = draw distance, cast, shadow (geometry, default lo ?? hi), shadowMat */
  kind(name, o) { this.kinds.set(name, { name, list: [], size: 64, near: 0, far: 1e9, band: 9, ...o }); return this; }
  /** shift = atlas cell code, lean = sideways shear in metres per metre of height */
  add(name, x, y, z, rot = 0, s = 1, tint = null, sy = s, tilt = 0, shift = 0, lean = 0) { const E = this.E ??= new THREE.Euler(), Q = this.Q ??= new THREE.Quaternion(); E.set(tilt, rot, tilt * .7); const m = new THREE.Matrix4().compose(V(x, y, z), Q.setFromEuler(E), V(s, sy, s)); if (lean) { m.elements[4] += Math.cos(rot) * lean * sy; m.elements[6] -= Math.sin(rot) * lean * sy; } this.kinds.get(name).list.push([m, shift ? [(tint?.[0] ?? 1) + 4 * shift, tint?.[1] ?? 1, tint?.[2] ?? 1] : tint]); }
  build(root) {
    const flat = shadowOnly(new THREE.MeshBasicMaterial()), sph = new THREE.Sphere(), box = new THREE.Box3(), v = V(), dm = new THREE.MeshDepthMaterial(), dma = new Map();
    for (const k of this.kinds.values()) { const n = k.list.length; if (!n) continue; const cells = new Map(); for (const it of k.list) { const e = it[0].elements, key = Math.floor(e[12] / k.size) * 100003 + Math.floor(e[14] / k.size); (cells.get(key) ?? cells.set(key, []).get(key)).push(it); }
      const g = k.hi ?? k.lo; g.computeBoundingSphere(); const br = g.boundingSphere; k.M = new Float32Array(n * 16); k.C = new Float32Array(n * 3).fill(1); k.tinted = !!k.mat.vertexColors; k.cells = []; let o = 0;
      for (const l of cells.values()) { const c = { a: o, b: o + l.length }; box.makeEmpty(); let mr = 0; for (const [m, t] of l) { m.toArray(k.M, o * 16); if (t) k.C.set(t, o * 3); o++; v.copy(br.center).applyMatrix4(m); box.expandByPoint(v); mr = Math.max(mr, br.radius * m.getMaxScaleOnAxis()); } box.getBoundingSphere(sph); c.x = sph.center.x; c.y = sph.center.y; c.z = sph.center.z; c.r = sph.radius + mr; c.p = c.r - mr; k.cells.push(c); }
      const mk = (geo, mat, tinted) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (tinted) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); } m.frustumCulled = false; m.count = 0; m.receiveShadow = k.receive !== false; m.name = k.name; m.renderOrder = k.order ?? 3; root.add(m); return m; };
      k.mh = k.hi ? mk(k.hi, k.mat, k.tinted) : null; k.ml = k.lo ? mk(k.lo, k.mat, k.tinted) : null; k.lv = [k.mh, k.ml, k.vlo ? mk(k.vlo, k.mat, k.tinted) : null].filter(Boolean); k.ed = k.vlo ? [k.near, k.vnear] : [k.near]; k.nn = k.lv.map(() => 0); if (k.cast) { const sm = k.shadowMat ?? flat, m = k.ms = mk(k.shadow ?? k.lo ?? k.hi, sm, false); m.castShadow = true; m.receiveShadow = false; m.name = 'sh_' + k.name; m.customDepthMaterial = sm === flat ? dm : dma.get(sm) ?? dma.set(sm, new THREE.MeshDepthMaterial()).get(sm); }
      k.list = null; }
    this.all = [...this.kinds.values()].filter(k => k.M);
  }
  tick(cam) {
    cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const P = this.fr.planes, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, f = cam.getWorldDirection(this.f), fl = Math.hypot(f.x, f.z) || 1, sx = cx + f.x / fl * 52, sz = cz + f.z / fl * 52;
    for (const k of this.all) { const { M, C, ms, far, band, lv, ed, nn, sr } = k, sun = this.sun, top = lv.length - 1, tint = lv[0].instanceColor, soft = far < 1000 && tint ? far * .86 : 1e9, S = ms?.instanceMatrix.array; let ns = 0; nn.fill(0);
      for (const c of k.cells) { const dx = c.x - cx, dy = c.y - cy, dz = c.z - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const up = sun && !sr ? Math.max(0, c.y - cy - 6) / sun.y : 0; // up on a cliff: what counts is where the shadow lands
        if (ms && Math.hypot(c.x - sx - (sun?.x ?? 0) * up, c.z - sz - (sun?.z ?? 0) * up) < (sr ?? 84 - Math.min(up, 6)) + c.r) { if (!sr) { copy(S, ns, M, c.a, c.b, 16); ns += c.b - c.a; } else for (let i = c.a; i < c.b; i++) { const o = i * 16, x = M[o + 12], z = M[o + 14]; if ((x - cx) * f.x + (z - cz) * f.z < -24 * fl || (x - sx) ** 2 + (z - sz) ** 2 > sr * sr) continue; put(S, ns++, M, o, null); } }
        if (d - c.p > far) continue; let vis = true; for (let i = 0; i < 5; i++) { const q = P[i]; if (q.normal.x * c.x + q.normal.y * c.y + q.normal.z * c.z + q.constant < -c.r - 6) { vis = false; break; } } if (!vis) continue;
        let l = 0; while (l < top && d - c.p > ed[l] + band) l++; // the whole cell at one level of detail?
        if ((l === top || d + c.p < ed[l] - band) && d + c.p < soft) { const m = lv[l]; copy(m.instanceMatrix.array, nn[l], M, c.a, c.b, 16); if (tint) copy(m.instanceColor.array, nn[l], C, c.a, c.b, 3); nn[l] += c.b - c.a; continue; }
        for (let i = c.a; i < c.b; i++) { const o = i * 16, ax = M[o + 12] - cx, az = M[o + 14] - cz, q = Math.sqrt(ax * ax + az * az); if (q > far) continue; let j = l; while (j < top && q >= ed[j] + band) j++; const w = j < top ? (q - ed[j] + band) / (2 * band) : 0; // 0 = level j, towards 1 = the next one
          put(lv[j].instanceMatrix.array, nn[j]++, M, o, lv[j].instanceColor?.array, C, i * 3, w > 0 ? 1 + ((1 - w) * 31 | 0) : q > soft ? 1 + ((far - q) / (far - soft) * 31 | 0) : 0);
          if (w > 0) put(lv[j + 1].instanceMatrix.array, nn[j + 1]++, M, o, lv[j + 1].instanceColor?.array, C, i * 3, 33 + ((1 - w) * 31 | 0)); } }
      for (let i = 0; i <= top; i++) fin(lv[i], nn[i]); fin(ms, ns); }
  }
}
function copy(D, n, S, a, b, w) { let j = n * w; for (let i = a * w, e = b * w; i < e; i++) D[j++] = S[i]; }
function put(D, n, M, o, DC, C, c, code) { let j = n * 16; for (let i = 0; i < 16; i++) D[j++] = M[o + i]; if (DC) { j = n * 3; DC[j] = C[c]; DC[j + 1] = C[c + 1] + code * 4; DC[j + 2] = C[c + 2]; } }
function fin(m, n) { if (!m) return; m.count = n; m.visible = n > 0; if (!n) return; const a = m.instanceMatrix, r = a.updateRanges[0]; if (r) { r.start = 0; r.count = n * 16; } else a.addUpdateRange(0, n * 16); a.needsUpdate = true; const b = m.instanceColor; if (b) { const q = b.updateRanges[0]; if (q) { q.start = 0; q.count = n * 3; } else b.addUpdateRange(0, n * 3); b.needsUpdate = true; } }
