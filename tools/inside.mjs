// Not a tool itself: a pair of eyes for fires.mjs and jet.mjs, to be given to page.evaluate(). It answers "is any scenery in this box?" from what the graphics chip really draws, so parts that a
// shader moves, copies or cuts away are right. Needs a race that is up. Leaves: __inside.look(from, to, width) -> {k: 0..1 filled, what: names}, and .fits(place, kind) for a fire that is not built yet.
export function eyes() {
  const g = __game, THREE = g.THREE, N = 96, rd = g.renderer, V = () => new THREE.Vector3(), rt = new THREE.WebGLRenderTarget(N, N), px = new Uint8Array(N * N * 4), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cc = new THREE.Color(), a = V(), z = V(), m1 = V(); let scene = g.cars[0].group; while (scene.parent) scene = scene.parent;
  const mine = o => { for (; o; o = o.parent) if (/^(crew|aimCue)/.test(o.name) || g.cars.some(c => c.group === o)) return true; return false; }, soft = /^(rays|fish|jelly|trails|clouds|.*Far)$/; // fish, and planes in the distance
  const solid = () => { const L = []; scene.traverse(o => { const m = [].concat(o.material ?? [])[0]; if (m && !(o.isPoints || o.isSprite || (m.transparent && m.depthWrite === false) || (m.isShaderMaterial && m.side === THREE.BackSide) || mine(o))) L.push(o); }); return L; };
  /** how much of the box from `from` to `to`, w wide, has scenery in it, 0..1, and what it is */
  const look = (from, to, w, { name = true, only = null, h = w } = {}) => {
    const S = new Set(solid().filter(o => !only || only(o))), keep = [], sides = []; scene.traverse(o => { if (o.material && !S.has(o)) { keep.push([o, o.layers.mask]); o.layers.mask = 0; } }); const bg = scene.background; scene.background = null; for (const o of S) for (const m of [].concat(o.material)) if (m.side !== 2 && !sides.some(x => x[0] === m)) { sides.push([m, m.side]); m.side = 2; m.needsUpdate = true; }
    cam.left = -w / 2; cam.right = w / 2; cam.top = h / 2; cam.bottom = -h / 2; cam.far = from.distanceTo(to); cam.updateProjectionMatrix(); cam.position.copy(from); cam.up.set(0, 1, 0); if (Math.abs(to.y - from.y) > cam.far * .95) cam.up.set(1, 0, 0); cam.lookAt(to); cam.updateMatrixWorld(); const oa = rd.getClearAlpha(), au = rd.shadowMap.autoUpdate; rd.getClearColor(cc); rd.shadowMap.autoUpdate = false; rd.setClearColor(0, 0);
    const shot = () => { rd.setRenderTarget(rt); rd.clear(); rd.render(scene, cam); rd.readRenderTargetPixels(rt, 0, 0, N, N, px); let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i]) n++; return n / N / N; }; const k = shot(); let what = ''; if (k > .006 && name) { const w = []; for (const o of S) { if (!o.visible) continue; const m = o.layers.mask; o.layers.mask = 0; if (shot() < k - .003) w.push(o.name || o.parent?.name || o.geometry.type); o.layers.mask = m; } what = [...new Set(w)].slice(0, 3).join('+'); }
    rd.setRenderTarget(null); rd.setClearColor(cc, oa); rd.shadowMap.autoUpdate = au; scene.background = bg; keep.forEach(([o, m]) => o.layers.mask = m); sides.forEach(([m, s]) => { m.side = s; m.needsUpdate = true; }); return { k, what };
  };
  /** the same for an upright box w wide around p, y0 to y1 above it, seen from above and from two sides (a fence is as good as invisible from above). From the sides the lowest half metre doesn't count: that is ground */
  const within = (p, y0, y1, w, o) => { a.set(p.x, p.y + y1, p.z); z.copy(a).setY(p.y + y0); let q = look(a, z, w, o); const l = Math.max(y0, .5); if (y1 - l > .2) for (const [x, y] of [[1, 0], [0, 1]]) { a.set(p.x - x * w / 2, p.y + (l + y1) / 2, p.z - y * w / 2); z.set(p.x + x * w / 2, a.y, p.z + y * w / 2); const r = look(a, z, w, { ...o, h: y1 - l }); if (r.k > q.k) q = r; } return q; };
  /** height of the ground at x, z above y, looking down from 1 m above to 1.6 m below. -9: nothing there */
  const ground = (x, y, zz) => { for (let h = 1; h > -1.6; h -= .1) { a.set(x, y + h + .1, zz); z.set(x, y + h, zz); if (look(a, z, .12, { name: false }).k > .3) return +h.toFixed(1); } return -9; };
  const feet = (pos, yaw, r) => [-.7, 0, .7].map(q => ground(pos.x + Math.sin(yaw + q) * r * .94, pos.y, pos.z + Math.cos(yaw + q) * r * .94));
  const hard = o => !soft.test(o.name), T = g.world.track; let clock = 40;
  /** would a fire fit at p = {pos, yaw, s, d}? Nothing inside it or its flames, ground under the flowers, and a clear way for the water from three lanes; looked at four different moments, for machines that swing about */
  const fits = (p, P, size) => {
    for (let n = 0; n < 4; n++) {
      T.at(p.s - 20, 0, 3.5, g.camera.position); g.camera.lookAt(p.pos); g.camera.updateMatrixWorld(true); g.world.update(n ? .5 : 0, clock += 3.3, g.camera.position, { pos: g.camera.position, s: p.s - 20 < 0 ? p.s - 20 + T.length : p.s - 20, d: 0, speed: 60, lap: 0, track: T });
      const fx = Math.cos(p.yaw) * P.x * size, fz = -Math.sin(p.yaw) * P.x * size, box = (y0, y1, w, k) => within(p.pos, y0, y1, w, { only: hard, name: false }).k > k;
      if (box(.32, P.at * size + .2, P.r * 2.1 * size, .008) || box(P.at * size + .2, 13, Math.max(P.w * 2.4, P.r * 1.5) * size, .004)) return false; if (!n && feet(p.pos, p.yaw, P.r * size).some(h => h > .35 || h < -.55)) return false;
      const aim = V().set(p.pos.x + fx, p.pos.y + (P.at + P.h * .16) * size, p.pos.z + fz); for (const d of n ? [0] : [0, -3.8, 3.8]) for (let ds = -54; ds <= 6; ds += 6) { T.at(p.s + ds, d, 3.6, a); const D = Math.hypot(aim.x - a.x, aim.z - a.z), l = Math.min(.45, (P.w * .9 + .5) * size / D); z.copy(aim).lerp(a, l); m1.copy(a).add(z).multiplyScalar(.5); m1.y += D * Math.tan(Math.min(.42, .13 + D * .0042)) / 4; const near = V().copy(a).lerp(m1, .12); if (look(near, m1, .35, { only: hard, name: false }).k > .06 || look(m1, z, .35, { only: hard, name: false }).k > .06) return false; }
    } return true;
  };
  window.__inside = { look, within, ground, feet, fits, hard, scene };
}
