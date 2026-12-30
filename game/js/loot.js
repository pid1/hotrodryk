// The silly side of the chases: a masked loot sack on every bad guy's roof, gold play-coins tumbling out behind it, and the wash of colour a
// siren throws on the road. Each is one draw call for all cars together.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/jsm/utils/BufferGeometryUtils.js'; import { glowTex } from './lib/tex.js';
const V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
let sackG, coinG;
const tint = (g, hex, shade) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1; a.set([c.r * k, c.g * k, c.b * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
/** a fat open sack in a bandit mask, looking out of the back of the car (-z) at whoever is chasing it */
function sack() {
  if (sackG) return sackG; const L = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), r = y => .52 * Math.sqrt(Math.max(.02, 1 - ((y - .42) / .56) ** 2)), parts = [];
  parts.push(tint(L([[0, 0], [.34, .02], [.48, .16], [.53, .36], [.5, .58], [.38, .78], [.27, .88], [.33, 1], [.4, 1.06], [.3, 1.02]], 16), '#c98f4e', (x, y, z) => .82 + .18 * Math.sin(Math.atan2(x, z) * 8) * Math.max(0, y - .5) + y * .16), tint(new THREE.TorusGeometry(.285, .045, 6, 16).rotateX(Math.PI / 2).translate(0, .88, 0), '#7a1c10'));
  const mask = new THREE.CylinderGeometry(.548, .556, .25, 16, 1, true).translate(0, .47, 0); parts.push(tint(mask, '#0c0d12')); for (const s of [-1, 1]) parts.push(tint(new THREE.BoxGeometry(.09, .3, .03).rotateZ(s * .6).translate(s * .1, .4, .57), '#0c0d12')); // the knot behind its head
  for (const s of [-1, 1]) parts.push(tint(new THREE.SphereGeometry(.118, 10, 7).scale(1, 1.1, .5).translate(s * .175, .49, -.53), '#ffffff'), tint(new THREE.SphereGeometry(.058, 8, 6).scale(1, 1.1, .5).translate(s * .155, .475, -.585), '#07080c'));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i < 8 ? .2 : 0; parts.push(tint(new THREE.CylinderGeometry(.12, .12, .035, 10).rotateX(.5 + i * .7).rotateY(a).translate(Math.cos(a) * q, 1.06 + (i % 3) * .05, Math.sin(a) * q), '#ffc21a')); }
  return sackG = mergeGeometries(parts);
}
const coin = () => coinG ??= mergeGeometries([tint(new THREE.CylinderGeometry(.2, .2, .05, 12), '#ffb70f'), tint(new THREE.CylinderGeometry(.13, .13, .066, 5), '#fff0a0')]);
const glowy = (k, o) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=vColor.rgb*${k.toFixed(2)};`); }; m.customProgramCacheKey = () => 'loot' + k; return m; }; // still easy to see at night
/** where the sack can sit: the height most of its base rests on, so a small box or a light bar on the roof ends up inside the sack instead of holding it up in the air. A flat spot beats one that hangs over the windscreen */
function roof(car) {
  const R = new THREE.Raycaster(), D = new THREE.Vector3(0, -1, 0), body = car.group.children.filter(o => o.isMesh && !o.isInstancedMesh && o.visible && o !== car.shadow), M = car.group.matrixWorld; car.group.updateMatrixWorld(true); D.transformDirection(M);
  let best = { y: car.dims.height * .8, z: -.3 }, top = 0; for (const z of [.2, -.1, -.4, -.7]) { const h = []; for (const x of [-.3, 0, .3]) for (const k of [-.3, 0, .3]) { R.set(V().set(x, 8, z + k).applyMatrix4(M), D); const q = R.intersectObjects(body, false)[0]; h.push(q ? 8 - q.distance : 0); } h.sort((a, b) => a - b); const q = h[5] + h[1]; if (q > top + .04) { top = q; best = { y: h[5], z }; } } return best;
}

export class Loot {
  /** carry: [[car index, size]] */
  constructor(scene, cars, carry, low) {
    this.root = new THREE.Group(); scene.add(this.root); this.cars = cars; this.carry = carry.map(([i, size]) => ({ i, size, on: roof(cars[i]), next: Math.random() * .4 }));
    this.sacks = new THREE.InstancedMesh(sack(), glowy(.16, { roughness: .85 }), Math.max(1, carry.length)); this.sacks.frustumCulled = false; this.sacks.castShadow = !low; this.sacks.count = carry.length; const n = this.n = low ? 44 : 90; this.coins = new THREE.InstancedMesh(coin(), glowy(.55, { roughness: .28, metalness: .55 }), n); this.coins.frustumCulled = false; this.C = Array.from({ length: n }, () => ({ life: 0, p: V(), v: V(), a: V(), w: 0, r: 0, y: 0, s: 1 })); this.k = 0; this.root.add(this.sacks, this.coins); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = V(); this.P = V();
  }
  /** n coins out of point p, travelling with velocity v; floor = height of the road there */
  spill(p, v, n, floor, wild = 1) { for (let i = 0; i < n; i++) { const c = this.C[this.k = (this.k + 1) % this.n], a = Math.random() * 6.28, q = (1 + Math.random() * 4) * wild; c.life = 1.3 + Math.random() * .7; c.p.copy(p); c.v.set(v.x + Math.cos(a) * q, 2.5 + Math.random() * 4 * wild, v.z + Math.sin(a) * q); c.a.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); c.w = 8 + Math.random() * 10; c.r = 0; c.y = floor + .1; c.s = .85 + Math.random() * .5; } }
  /** state(i) -> {v: speed, tan: direction of travel, floor, out} */
  update(dt, state, cam) {
    const { M, Q, S, P } = this; this.carry.forEach((q, k) => { const g = this.cars[q.i].group, s = state(q.i); P.set(0, q.on.y - .06, q.on.z).applyMatrix4(g.matrixWorld); M.compose(P, g.quaternion, S.setScalar(g.visible ? q.size : .0001)); this.sacks.setMatrixAt(k, M); if (!g.visible || q.quiet) return; q.next -= dt; if (q.next < 0 && s.v > 20 && !s.out) { q.next = .22 + Math.random() * .3; P.y += q.size; this.spill(P, this._v ??= V(), 0, 0); this._v.copy(s.tan).multiplyScalar(s.v * .8); this.spill(P, this._v, 1 + (Math.random() * 2 | 0), s.floor, .6); } }); this.sacks.instanceMatrix.needsUpdate = true;
    let any = false; this.C.forEach((c, i) => { if (c.life > 0) { any = true; c.life -= dt; c.v.y -= 15 * dt; c.p.addScaledVector(c.v, dt); c.r += c.w * dt; if (c.p.y < c.y && c.v.y < 0) { c.p.y = c.y; c.v.y *= -.5; c.v.x *= .7; c.v.z *= .7; } } M.compose(c.p, Q.setFromAxisAngle(c.a.lengthSq() ? c.a : Y, c.r), S.setScalar(c.life > 0 ? Math.max(.0001, c.s * Math.min(1, c.life * 4, (c.p.distanceTo(cam.position) - 3) / 5)) : .0001)); this.coins.setMatrixAt(i, M); }); this.coins.visible = any; this.coins.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.root.removeFromParent(); for (const m of [this.sacks, this.coins]) { m.material.dispose(); m.dispose(); } } // the shapes are shared between races
}
/** What makes a siren car easy to spot, day or night: a soft pool of light on the road round it and a glow over its light bar that never gets too small to see.
 *  Both only repeat the color of the car's own lamps, so they can't flash faster than those do. One draw call each. */
export class SirenWash {
  constructor(scene, cars) {
    this.cars = cars; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = V(); this.P = V(); this.X = V(); this.c = new THREE.Color();
    const make = (geo, o) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o }), cars.length); m.frustumCulled = false; m.renderOrder = 3; cars.forEach((_, i) => m.setColorAt(i, this.c.set(0))); scene.add(m); return m; };
    this.m = make(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); this.halo = make(new THREE.PlaneGeometry(1, 1), {}); this.halo.renderOrder = 6;
  }
  /** spot(i) -> {pos, right, up, tan} on the road under car i, or null. halo = strength of the glow over the light bar */
  update(spot, strength, cam, halo) {
    let any = false; const { M, S, P, X, Q } = this; this.cars.forEach((car, i) => {
      const q = car.siren && spot(i), l = q ? car.sirenColor() : null, k = q ? l.k ?? 1 : 0; if (k > .004) any = true; if (!q || k < .004) { M.makeScale(0, 0, 0); this.m.setMatrixAt(i, M); this.halo.setMatrixAt(i, M); return; }
      M.makeBasis(X.copy(q.right).negate(), q.up, q.tan); Q.setFromRotationMatrix(M); M.compose(q.pos, Q, S.set(car.dims.width * 5.4, 1, car.dims.length * 3.6)); const w = k * strength * Math.min(1, .5 + q.pos.distanceTo(cam.position) * .0125); this.m.setMatrixAt(i, M); this.m.setColorAt(i, this.c.setRGB(l.r * w, l.g * w, l.b * w));
      const side = l.x === undefined ? 0 : (l.x - l.y) / Math.max(.01, l.x + l.y); P.set(side * .3, car.dims.height - .02, 0).applyMatrix4(car.group.matrixWorld); const d = P.distanceTo(cam.position), z = (i ? 1.9 : 1.2) + d * .034; P.addScaledVector(X.subVectors(cam.position, P).normalize(), .7); // red on one side, blue on the other, a little nearer than the roof
      const a = k * halo * (i ? 1 : .45); M.compose(P, cam.quaternion, S.set(z * 1.5, z, 1)); this.halo.setMatrixAt(i, M); this.halo.setColorAt(i, this.c.setRGB(l.r * a, l.g * a + a * .05, l.b * a + a * .04));
    }); for (const m of [this.m, this.halo]) { m.visible = any; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  }
  dispose() { for (const m of [this.m, this.halo]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); } }
}
