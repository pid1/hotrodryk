// One multi-draw mesh per material: every static chunk (terrain, rock, buildings) and slow mover (boats, balloons) shares a
// single draw call, with per-chunk frustum culling, front-to-back order, level of detail and draw distance.
import * as THREE from 'three';
/** true only while the shadow map is being drawn (see watchShadows) */
export const pass = { shadow: false };
/** hides a caster from the colour pass completely: no state changes, no empty draws */
export function shadowOnly(mat) { Object.defineProperty(mat, 'visible', { get: () => pass.shadow, set() { } }); return mat; }
/** the sun's shadow camera is refreshed right before its map is drawn; `first` is the first thing drawn in the colour pass */
export function watchShadows(sun) { const s = sun.shadow, u = s.updateMatrices; s.updateMatrices = function (...a) { pass.shadow = true; return u.apply(this, a); }; }
export class StaticBatch {
  constructor(name, mat, { cast = true, receive = true, order = 1 } = {}) { Object.assign(this, { name, mat, cast, receive, order, items: [] }); }
  /** lods: [geometry, geometry...] with switch distances dist[]; far = draw distance; cast = drop shadows */
  add(lods, { dist = [], far = 1e9, cast = this.cast, tag = '', only = false, box = false } = {}) { lods = [].concat(lods); if (this.fill) for (const g of lods) for (const n in this.fill) if (!g.attributes[n]) { const f = this.fill[n], a = new Float32Array(g.attributes.position.count * f.length); for (let i = 0; i < a.length; i++) a[i] = f[i % f.length]; g.setAttribute(n, new THREE.BufferAttribute(a, f.length)); } const g = lods[0]; g.computeBoundingSphere(); this.items.push({ lods, dist, far, cast, tag, c: g.boundingSphere.center.clone(), r: g.boundingSphere.radius, on: true, k: 0, m: null, only, sh: true, bb: box ? (g.computeBoundingBox(), g.boundingBox.clone()) : null }); return this.items.length - 1; }
  /** a mover: returns its slot. Call place(slot, matrix) each frame it moves */
  mover(geo, o = {}) { const i = this.add(geo, { cast: false, ...o }), it = this.items[i]; it.c0 = it.c.clone(); it.m = new THREE.Matrix4(); return i; }
  build(root) {
    const seen = new Map(); let nv = 0, ni = 0; for (const it of this.items) for (const g of it.lods) if (!seen.has(g)) { seen.set(g, -1); nv += g.attributes.position.count; ni += g.index.count; }
    const b = this.mesh = new THREE.BatchedMesh(this.items.length, nv, ni, this.mat), I = new THREE.Matrix4(); for (const g of seen.keys()) seen.set(g, b.addGeometry(g));
    this.items.forEach((it, i) => { it.ids = it.lods.map(g => seen.get(g)); it.lods = null; b.addInstance(it.ids[0]); b.setMatrixAt(i, it.m ?? I); }); for (const g of seen.keys()) g.dispose();
    b.name = this.name; b.castShadow = this.items.some(i => i.cast); b.receiveShadow = this.receive; b.frustumCulled = false; b.renderOrder = this.order; b.customDepthMaterial = new THREE.MeshDepthMaterial();
    const cut = this.cut = [], bs = b.onBeforeShadow, quiet = this.items.map((it, i) => it.cast ? -1 : i).filter(i => i >= 0); const only = this.items.map((it, i) => it.only ? i : -1).filter(i => i >= 0); for (const i of only) b.setVisibleAt(i, false);
    b.onBeforeShadow = function (...a) { for (const i of quiet) b.setVisibleAt(i, false); for (const i of cut) b.setVisibleAt(i, false); for (const i of only) b.setVisibleAt(i, true); bs.apply(this, a); }; b.onAfterShadow = () => { for (const i of cut) b.setVisibleAt(i, this.items[i].on); for (const i of quiet) b.setVisibleAt(i, this.items[i].on); for (const i of only) b.setVisibleAt(i, false); };
    root.add(b); return b;
  }
  place(i, m) { const it = this.items[i]; it.c.copy(it.c0).applyMatrix4(m); this.mesh ? this.mesh.setMatrixAt(i, m) : it.m.copy(m); }
  show(i, v) { this.items[i].hide = !v; }
  /** dir = view direction (flat): leaves out shadows that fall behind the camera or further off than `reach` */
  tick(p, dir = null, reach = 1e9) { const b = this.mesh; this.cut.length = 0; for (let i = 0; i < this.items.length; i++) { const it = this.items[i]; if (it.only) continue; const d = Math.max(0, Math.hypot(it.c.x - p.x, it.c.y - p.y, it.c.z - p.z) - it.r), dl = it.bb ? Math.hypot(Math.max(it.bb.min.x - p.x, 0, p.x - it.bb.max.x), Math.max(it.bb.min.z - p.z, 0, p.z - it.bb.max.z)) : d, on = !it.hide && d < it.far; if (on !== it.on) { it.on = on; b.setVisibleAt(i, on); } if (on && it.ids.length > 1) { let k = 0; while (k < it.dist.length && dl > it.dist[k]) k++; if (k !== it.k) { it.k = k; b.setGeometryIdAt(i, it.ids[k]); } } if (dir && it.cast && on && (d > reach || (it.c.x - p.x) * dir.x + (it.c.z - p.z) * dir.z < -it.r - 26)) this.cut.push(i); } }
}
/** light shared by every matte surface here: blue sky from above, hazy horizon, warm bounce off the sand, a little glow from the sun side */
export const AMB = `
vec3 coastAmb(vec3 n,vec3 S){ float y=n.y; vec3 c=mix(vec3(.56,.72,.92),y>0.?vec3(.34,.58,1.0):vec3(.66,.52,.34),abs(y)); return c*2.0+vec3(1.,.74,.42)*pow(max(dot(n,S)*.5+.5,0.),3.)*1.1; }`;
