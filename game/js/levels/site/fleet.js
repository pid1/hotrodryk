// All moving machines in one draw call. A unit is a small tree of jointed nodes; every node that has a shape is one instance, with a near and a far version.
import * as THREE from 'three'; import { Kit, batch, dusty } from './kit.js'; import { TYPES } from './machines.js';
const I = new THREE.Matrix4(), v = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
export class Unit { constructor(fleet, type, o) { this.f = fleet; this.o = o; this.type = type + (o.paint ?? '') + (o.rim ?? '') + (o.accent ?? '') + (o.cargo ?? '') + '_'; this.root = new THREE.Object3D(); this.rams = []; this.parts = []; this.on = true; this.near = null; }
  /** a jointed part at x,y,z of its parent; draw(kit) is run once per distinct name */
  node(parent, x, y, z, name, draw) { const n = new THREE.Object3D(); n.position.set(x, y, z); parent.add(n); if (name) { this.f.shape(name, draw); this.parts.push({ n, name, id: -1 }); } return n; }
  /** roll the wheels by a distance */
  roll(d) { for (const w of this.wheels ?? []) w.rotation.x += d / this.wr; for (const [w, r] of this.wheels2 ?? []) w.rotation.x += d / r; } }
export class Fleet {
  constructor(quality) { this.q = quality; this.shapes = new Map(); this.units = []; this.loose = []; this.far = quality === 'high' ? 950 : quality === 'medium' ? 320 : 260; this.lod = quality === 'high' ? 75 : quality === 'medium' ? 24 : 0; }
  shape(name, draw) { if (this.shapes.has(name)) return; const k = new Kit(1), g = {}; this.shapes.set(name, g); if (this.q !== 'low') { draw(k); g.hi = k.geo(); } const l = new Kit(0); draw(l); g.lo = l.geo(); g.hi ??= g.lo; }
  add(type, o = {}) { const u = new Unit(this, type, o); u.anim = TYPES[type](u, o); if (o.scale) u.root.scale.setScalar(o.scale); u.kind = type; this.units.push(u); return u; }
  /** one shape that somebody else moves (cones, bricks...). returns a handle */
  prop(name, draw, m) { this.shape(name, draw); const p = { name, id: -1, m: m?.clone() ?? new THREE.Matrix4() }; this.loose.push(p); return p; }
  build(material) {
    const gs = [], at = new Map(); for (const [n, g] of this.shapes) { if (!g.lo.index.count) continue; if (g.hi !== g.lo) { gs.push(g.hi); } gs.push(g.lo); } const count = this.units.reduce((a, u) => a + u.parts.length, 0) + this.loose.length; const B = this.mesh = batch(gs, material, 0, count + 4); B.name = 'machines'; B.castShadow = B.receiveShadow = true; for (const g of gs) { at.set(g, B.addGeometry(g)); }
    for (const [, g] of this.shapes) { g.h = at.get(g.hi) ?? -1; g.l = at.get(g.lo) ?? -1; } for (const g of gs) g.dispose(); for (const u of this.units) for (const p of u.parts) { p.g = this.shapes.get(p.name); p.id = p.g.l < 0 ? -1 : B.addInstance(p.g.l); } for (const p of this.loose) { p.g = this.shapes.get(p.name); p.id = B.addInstance(p.g.l); B.setMatrixAt(p.id, p.m); } return B; }
  set(p) { this.mesh.setMatrixAt(p.id, p.m); }
  show(u, v) { if (u.on === v) return; u.on = v; for (const p of u.parts) if (p.id >= 0) this.mesh.setVisibleAt(p.id, v); }
  update(t, dt, cam, s, track) { const B = this.mesh; for (const u of this.units) { if (u.hide) { this.show(u, false); continue; } v.setFromMatrixPosition(u.root.matrixWorld); const far = u.o.far ?? this.far, d = cam ? cam.distanceTo(v) : 0, vis = d < far; const was = u.on; this.show(u, vis); if (!vis) continue;
      const near = d < this.lod * (u.o.big ?? 1); if (near !== u.near) { u.near = near; for (const p of u.parts) if (p.id >= 0) B.setGeometryIdAt(p.id, near ? p.g.h : p.g.l); }
      if (u.still && was && u.done) continue; if (d > 260 && was && u.done && (this.tick + (u.i ??= Math.random() * 4 | 0)) % 3) continue; u.anim?.(t, dt); u.root.updateMatrixWorld(true); for (const r of u.rams) r(); for (const p of u.parts) if (p.id >= 0) B.setMatrixAt(p.id, p.n.matrixWorld); u.done = true; } this.tick = (this.tick ?? 0) + 1; }
}
