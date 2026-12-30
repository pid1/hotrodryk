import * as THREE from 'three';
import { smoothstep, clamp, noise2 } from '../../lib/noise.js';
/** What grows where: [sand, jungle, paved, shade]. o comes from land.h() */
export function zoneOf(land, o, x, z, out = [0, 0, 0, 0]) {
  const W = land.W, i = o.i, D = o.dist, B = W.B[i], V = W.V[i], y = o.h; let sand = smoothstep(2.6, 1.2, y), jungle = 0;
  if (o.side > 0) { sand = Math.max(sand, B * smoothstep(13, 18, D)); } else { jungle = smoothstep(24, 60, D + B * -12 - V * 22) * smoothstep(3, 7, y); sand = Math.max(sand, B * .42 * smoothstep(40, 20, D)); }
  if (D > 260) jungle = Math.max(jungle, smoothstep(3, 8, y));
  out[0] = sand; out[1] = jungle; out[2] = V * smoothstep(27, 24, D); out[3] = 0; return out;
}
/** tiles of the height field, three levels of detail each, all in one batch */
export async function buildTerrain(batch, land, quality, pause) {
  const o = {}, zn = [0, 0, 0, 0], low = quality === 'low', mid = quality === 'medium', lite = low || mid, T = lite ? 120 : 240, sub = lite ? 4 : 8; let cnt = 0;
  for (let z0 = -1200; z0 < 1080; z0 += T) for (let x0 = -1320; x0 < 1320; x0 += T) {
    let road = 1e9, maxh = -99; for (let a = 0; a <= sub; a++) for (let b = 0; b <= sub; b++) { const h = land.h(x0 + a * T / sub, z0 + b * T / sub, o); road = Math.min(road, o.dist); maxh = Math.max(maxh, h); }
    if (maxh < -5) continue; const near = road < 110, n = near ? (low ? 16 : mid ? 24 : 60) : lite ? 10 : 20, c = T / n, w = n + 3, H = new Float32Array(w * w), Z = new Float32Array(w * w * 4);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const k = j * w + i; H[k] = land.h(x0 + (i - 1) * c, z0 + (j - 1) * c, o); zoneOf(land, o, x0 + (i - 1) * c, z0 + (j - 1) * c, zn); Z.set(zn, k * 4); }
    const mk = st => { const e = n / st, m = (e + 1) ** 2, sk = 4 * (e + 1), pos = new Float32Array((m + sk) * 3), nor = new Float32Array((m + sk) * 3), zo = new Float32Array((m + sk) * 4), idx = []; let q = 0;
      const put = (i, j, dy) => { const k = (j * st + 1) * w + i * st + 1, nx = H[k - 1] - H[k + 1], nz = H[k - w] - H[k + w], l = Math.hypot(nx, 2 * c, nz); pos.set([x0 + i * st * c, H[k] + dy, z0 + j * st * c], q * 3); nor.set([nx / l, 2 * c / l, nz / l], q * 3); zo.set(Z.subarray(k * 4, k * 4 + 4), q * 4); return q++; };
      for (let j = 0; j <= e; j++) for (let i = 0; i <= e; i++) put(i, j, 0);
      for (let j = 0; j < e; j++) for (let i = 0; i < e; i++) { const a = j * (e + 1) + i, b = a + 1, d = a + e + 1, f = d + 1; if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[d * 3 + 1], pos[f * 3 + 1]) < -6) continue; Math.abs(pos[a * 3 + 1] - pos[f * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[d * 3 + 1]) ? idx.push(a, d, f, a, f, b) : idx.push(a, d, b, b, d, f); }
      const edge = (f, flip) => { let p0 = -1, s0 = -1; for (let t = 0; t <= e; t++) { const [i, j] = f(t), a = j * (e + 1) + i, s = put(i, j, -4 - st * 2); if (t) flip ? idx.push(p0, a, s0, a, s, s0) : idx.push(p0, s0, a, a, s0, s); p0 = a; s0 = s; } };
      edge(t => [t, 0], true); edge(t => [t, e], false); edge(t => [0, t], false); edge(t => [e, t], true);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('zone', new THREE.BufferAttribute(zo, 4)); g.setIndex(idx); return g; };
    const cast = !low && road < 75 && maxh > 9; if (near) batch.add([mk(1), mk(2), mk(4)], { dist: low ? [18, 90] : mid ? [28, 110] : [90, 330], cast, tag: 'tile', box: lite }); else batch.add([mk(1), mk(2)], { dist: [low ? 200 : mid ? 320 : 700], cast: false, tag: 'tile', box: lite });
    if (++cnt % (lite ? 32 : 8) === 0) await pause();
  }
}
/** big headlands and islands on the horizon: ridged crests, gullies and a cliff line at the water */
export function buildFarLand(batch, defs, q) {
  for (const [cx, cz, rx, rz, H, seed] of defs) {
    const nr = [15, 15, 44][q], na = [60, 64, 150][q], pos = [], zo = [], idx = [], rid = (x, z) => { const v = 1 - Math.abs(noise2(x, z)); return v * v; };
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const a = i / na * Math.PI * 2, r = j / nr, ca = Math.cos(a), sa = Math.sin(a), wob = 1 + .32 * noise2(ca * 1.7 + seed, sa * 1.7) + .12 * noise2(ca * 5 + seed, sa * 5) + .04 * noise2(ca * 17 + seed, sa * 17), x = cx + ca * rx * r * wob, z = cz + sa * rz * r * wob, wx = x + 60 * noise2(z / 210, seed), wz = z + 60 * noise2(x / 210, seed + 5);
      const crest = rid(wx / 430 + seed, wz / 430), spur = rid(wx / 165, wz / 165 + seed), gul = rid(wx / 62 + 3, wz / 62), body = 1 - Math.pow(r, 1.9); let h = H * body * (.16 + .62 * crest * crest + .30 * crest * spur) + H * .10 * (gul - .5) * Math.min(1, body * 2.5) * spur;
      const sea = smoothstep(1, .93, r) * H * .13 * (.7 + .6 * noise2(ca * 9 + seed, sa * 9) + .4 * gul); h = Math.max(h, 0) + sea - (r > .985 ? 6 : 0); pos.push(x, h, z); zo.push(r > .95 ? .5 : 0, 1, 0, 0);
    }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + 1, c = a + na + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('zone', new THREE.Float32BufferAttribute(zo, 4)); g.setIndex(idx); g.computeVertexNormals(); batch.add(g, { cast: false, tag: 'far' });
  }
}
