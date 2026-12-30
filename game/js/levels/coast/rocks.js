import * as THREE from 'three';
import { nets } from './nets.js';
import { noise2, rng, clamp, smoothstep, lerp } from '../../lib/noise.js';
import { GALLERY } from './height.js';
const n3 = (x, y, z) => (noise2(x + z * .37, y + 3.1) + noise2(y * 1.1 + 7.7, z) + noise2(z + 1.3, x * .97 + y * .31)) / 2.1;
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
/** limestone tower with an undercut waterline; optional doorway through it (then the feet spread instead, or it stands on two points) */
export function stack(seed, H, R, { hole = false, cell = 1.5 } = {}) {
  const f = (x, y, z) => { const t = clamp(y / H, -.3, 1.2), lx = x + Math.sin(t * 2.2 + seed) * R * .20, lz = z + Math.cos(t * 1.7 + seed) * R * .14, a = Math.atan2(lz, lx), prof = R * (.82 + .22 * noise2(t * 3 + seed, 1.5) + .18 * noise2(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4 + t)) * (t > .78 ? Math.sqrt(Math.max(0, 1 - ((t - .78) / .25) ** 2)) : 1) * (1 - (hole ? -.16 : .32) * Math.exp(-(((y - 1.2) / 2.2) ** 2))) + (y < -1 ? 2 : 0);
    let d = Math.hypot(lx, lz * 1.15) - prof; d -= bedding(a * R * .9 + seed * 50, y, 5.2, 8) * .62 * (1 - .7 * smoothstep(.8, 1, t)); d += Math.abs(noise2(a * 3 + seed, y / 40)) * 3.4 - 1.2 + n3(x / 3.4, y / 4, z / 3.4 + seed) * .7; d = Math.max(d, y - H * 1.04); if (hole) { const q = Math.hypot(lx / (R * .42), (y + 1) / (H * .52)) - 1; d = Math.max(d, -q * R * .4 + n3(x / 4, y / 4, z / 4)); } return d; };
  return nets(f, [-R * 1.7, -7, -R * 1.7], [R * 1.7, H * 1.12, R * 1.7], cell);
}
export function boulder(seed, detail = 4) { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3(), R = rng(seed), pl = [...Array(7)].map(() => new THREE.Vector4().set(...new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize().toArray(), .62 + R() * .3)); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1.05; for (const q of pl) { const c = v.x * q.x + v.y * q.y + v.z * q.z; if (c > .01) r = Math.min(r, q.w / c); } r += .07 * n3(v.x * 2.4 + seed, v.y * 2.4, v.z * 2.4) + .035 * n3(v.x * 7, v.y * 7 + seed, v.z * 7); v.multiplyScalar(r); p.setXYZ(i, v.x, v.y * .78, v.z); } g.deleteAttribute('uv'); g.computeVertexNormals(); const n = g.attributes.normal, m = new Map(); // weld normals
  for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3), a = m.get(k) ?? m.set(k, new THREE.Vector3()).get(k); a.x += n.getX(i); a.y += n.getY(i); a.z += n.getZ(i); } for (let i = 0; i < p.count; i++) { const a = m.get(p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3)); v.copy(a).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; }
/** road gallery: a limestone hood with openings to the sea, modelled in road space then bent along the track */
export function gallery(track, cell) {
  const s0 = GALLERY[0] * track.length, s1 = GALLERY[1] * track.length, L = s1 - s0;
  const f = (d, h, s) => { const n = n3(d / 9, h / 11, s / 9), m = n3(d / 3.4, h / 4.5, s / 3.4), e = smoothstep(-6, 14, s) * smoothstep(L + 6, L - 14, s); let x = Math.max(-34 - d, d - (17.5 + 2.5 * noise2(s / 13, 4.2)), h - (18.6 + 6.5 * e + 3 * noise2(s / 17, d / 14)), -s + 5 * noise2(h / 9, d / 9), s - L + 5 * noise2(h / 9 + 5, d / 9)); x += n * 2.0 + m * .5 - bedding(s + d * .35, h, 4.2, 8) * .5;
    const q = (Math.pow(Math.pow(Math.abs(d) / 12.6, 4) + Math.pow(Math.max(h, 0) / 15.6, 4), .25) - 1) * 12.6; x = Math.max(x, -q + m * .45); // clear road tube
    x -= bedding(s + 400, h + Math.abs(d) * .3, 4.4, 7) * .22 * (Math.abs(d) < 14 ? 1 : 0); const c = ((s - 11) % 21 + 21) % 21 - 10.5, w = Math.hypot(c / 6.7, (h - 4.5) / 7.6) - 1; if (d > 4 && s > 6 && s < L - 6) x = Math.max(x, -w * 6.5 + m * .5); return x; };
  const g = nets((d, h, s) => f(d, h, s), [-36, -3, -7], [22, 31, L + 7], cell), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { track.at(s0 + p.getZ(i), p.getX(i), p.getY(i), v); p.setXYZ(i, v.x, v.y, v.z); } const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); return g;
}
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** relief of bedded, jointed limestone: beds of uneven height, each split into blocks that stand proud or have fallen away. metres, + = out */
function bedding(S, h, bed = 4.6, jw = 9) {
  const hw = h + 1.1 * noise2(S / 21, 3.1) + .5 * noise2(S / 6, h / 9); let y = hw / bed, i = Math.floor(y), f = y - i; const row = q => { const w = jw * (.7 + .9 * hash(q, 5)), x = S / w + hash(q, 1) * 9 + .22 * noise2(S / 4 + q * 3, h / 3), j = Math.floor(x), t = x - j, e = 1.1 / w, a = hash(q, j), b = hash(q, j + (t < .5 ? -1 : 1)), k = t < .5 ? smoothstep(e, -e, t) * .5 : smoothstep(1 - e, 1 + e, t) * .5; return [lerp(a, b, k), Math.min(t, 1 - t) * w]; };
  const [v, dj] = row(i), n = f > .5 ? i + 1 : i - 1, q = f > .5 ? smoothstep(.90, 1.10, f) : smoothstep(.10, -.10, f), v2 = q > .001 ? row(n)[0] : v, crack = Math.exp(-(Math.min(dj, Math.min(f, 1 - f) * bed * 1.4) ** 2) / .16);
  return (lerp(v, v2, q) - .5) * 2.9 + .5 * Math.sin(i * 2.4) - .42 * crack + .35 * smoothstep(.55, .98, f);
}
/** detailed limestone face hiding the heightfield cliff on the inland side, in chunks along the road: [{hi,lo}] */
export function cliffFace(track, land, f0, f1, cell, far = 0) {
  const s0 = f0 * track.length, s1 = f1 * track.length, L = s1 - s0, o = {}, p = new THREE.Vector3(), top = []; for (let s = 0; s <= L + 4; s += 2) { let m = -9; for (const d of [-25, -30]) { track.at(s0 + s, d, 0, p); m = Math.max(m, land.h(p.x, p.z, o) - track.frame(s0 + s).pos.y); } top.push(m); }
  for (let k = 0; k < 3; k++) for (let i = 1; i < top.length - 1; i++) top[i] = (top[i - 1] + top[i] * 2 + top[i + 1]) / 4; const H = s => { const q = clamp(s / 2, 0, top.length - 1.01), i = q | 0; return lerp(top[i], top[i + 1], q - i); }, out = [], n = Math.max(1, Math.round(L / 96));
  const f = (d, h, sl) => { const s = clamp(sl, 0, L), S = s0 + s, end = Math.min(smoothstep(0, 12, sl), smoothstep(L, L - 12, sl)), hh = H(s) * end - 2 * (1 - end) + .8 + noise2(S / 6, d / 6) * 1.3, big = 3.2 * Math.abs(noise2(S / 23, 9.3)) + 1.6 * noise2(S / 41, h / 30);
    let E = 15.6 + h * .11 - big - bedding(S, h) * (1.05 + .35 * smoothstep(2, 9, h)) + n3(S / 2.6, h / 2.4, d / 2.6) * .42 + 3.0 * smoothstep(.50, .60, h / Math.max(8, hh)) + (1 - end) * 6 - 2.2 * smoothstep(4.5, 0, h) * (.6 + .4 * noise2(S / 7, 2)); E = clamp(E, 12.3, 24);
    return Math.max(d + E, (h - hh) * .8, -31 - d); };
  for (let c = 0; c < n; c++) { const a = L * c / n, b = L * (c + 1) / n, hm = Math.max(...top.slice((a / 2) | 0, Math.ceil(b / 2) + 2)) + 4;
    const mk = cl => { const cx = (b - a) / Math.round((b - a) / cl), g = nets((d, h, z) => f(d, h, a + z), [-32.5, -2.5, -cx], [-10.5, hm, b - a + cx], cx), q = g.attributes.position, v = new THREE.Vector3(); if (!q.count) return null; for (let i = 0; i < q.count; i++) { track.at(s0 + a + q.getZ(i), q.getX(i), q.getY(i), v); q.setXYZ(i, v.x, v.y, v.z); } const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); return g; };
    const hi = mk(cell), lo = mk(cell * 2.2), vlo = far ? mk(far) : null; if (hi) out.push({ hi, lo: lo ?? hi, vlo }); }
  return out;
}
/** steep spots, for creepers */
export function faces(g, minH, count, seed) { const p = g.attributes.position, n = g.attributes.normal, R = rng(seed), out = []; for (let k = 0; k < count * 14 && out.length < count; k++) { const i = (R() * p.count) | 0; if (Math.abs(n.getY(i)) < .5 && noise2(p.getX(i) / 14, p.getZ(i) / 14 + p.getY(i) / 9) > .30) out.push([p.getX(i) + n.getX(i) * .2, p.getY(i), p.getZ(i) + n.getZ(i) * .2]); } return out; }
/** flat-ish spots of a mesh, for planting */
export function ledges(g, minY, count, seed, minUp = .72) { const p = g.attributes.position, n = g.attributes.normal, c = [], R = rng(seed); for (let i = 0; i < p.count; i++) if (n.getY(i) > minUp && p.getY(i) > minY) c.push(i); const out = []; for (let k = 0; k < count && c.length; k++) { const i = c[(R() * c.length) | 0]; out.push([p.getX(i), p.getY(i), p.getZ(i)]); } return out; }
