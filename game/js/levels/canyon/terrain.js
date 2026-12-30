// Heightfield ground, chunked with static LOD chosen by distance to the road, plus a far desert disc.
import * as THREE from 'three';
import { fbm, noise2, clamp, smoothstep, ridged } from '../../lib/noise.js';
import { mergeGeometries } from '../../../vendor/jsm/utils/BufferGeometryUtils.js';
import { baseY, strataWarp } from './layout.js';
const X0 = -920, Z0 = -1560, C = 120, NX = 18, NZ = 18; // chunk grid
export async function terrain(F, q, pause, verges = []) {
  const cs = q === 'high' ? 2 : q === 'low' ? 5 : 4, farQ = [], nearQ = [], out = [], X1 = X0 + NX * C, Z1 = Z0 + NZ * C, hC = new Map();
  const farH = (x, z) => { const ex = Math.max(X0 - x, x - X1, 0), ez = Math.max(Z0 - z, z - Z1, 0), d = Math.hypot(ex, ez), t = smoothstep(0, 500, d); return [t, baseY(z) * (1 - t) - 2 * t + fbm(x * .0016, z * .0016, 4) * 26 * t + ridged(x * .0011 + 7, z * .0011, 4) ** 4 * 60 * smoothstep(300, 1800, d)]; };
  const H = (x, z) => { const h = F.height(x, z); return h; };
  for (let cz = 0; cz < NZ; cz++) { for (let cx = 0; cx < NX; cx++) {
    const ox = X0 + cx * C, oz = Z0 + cz * C, mx = ox + C / 2, mz = oz + C / 2; let near = 1e9; for (let i = 0; i < F.track.n; i += 8) near = Math.min(near, Math.hypot(Math.max(0, Math.abs(F.track.P[i].x - mx) - C / 2), Math.max(0, Math.abs(F.track.P[i].z - mz) - C / 2)));
    let n = near < 14 ? 24 : near < 70 ? 18 : near < 200 ? 13 : near < 420 ? 8 : 4; const far = near >= 200; if (q === 'low') n = Math.round(n * .36); else if (q === 'medium') n = Math.round(n * .47);
    const st = C / n, W = n + 3, hh = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) hh[j * W + i] = H(ox + (i - 1) * st, oz + (j - 1) * st);
    const V = n + 1, tot = V * V + V * 4, p = new Float32Array(tot * 3), nn = new Float32Array(tot * 3), a = new Float32Array(tot * 4), idx = [];
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const k = j * V + i, e = (j + 1) * W + i + 1, x = ox + i * st, z = oz + j * st, dx = (hh[e - 1] - hh[e + 1]) / (2 * st), dz = (hh[e - W] - hh[e + W]) / (2 * st), l = Math.hypot(dx, 1, dz); p[k * 3] = x; p[k * 3 + 1] = hh[e]; p[k * 3 + 2] = z; nn[k * 3] = dx / l; nn[k * 3 + 1] = 1 / l; nn[k * 3 + 2] = dz / l;
      const r = near < 60 ? F.near(x, z) : null; let g = 0, o = 1; if (r) g = 1 - smoothstep(9.5, 19, r.dist + noise2(x * .1, z * .1) * 3); a[k * 4] = o; a[k * 4 + 1] = g; a[k * 4 + 2] = hh[e] + strataWarp(x, z); a[k * 4 + 3] = near < 420 ? F.soil(x, z) : 0; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * V + i; idx.push(k, k + V, k + 1, k + 1, k + V, k + V + 1); }
    let b = V * V; const sk = st * .5 + 1; const edge = (f, rev) => { for (let i = 0; i < V; i++) { const k = f(i); p.set([p[k * 3], p[k * 3 + 1] - sk - Math.min(50, Math.sqrt(1 / (nn[k * 3 + 1] ** 2) - 1) * Math.max(st, 15) * 1.6), p[k * 3 + 2]], (b + i) * 3); nn.set(nn.subarray(k * 3, k * 3 + 3), (b + i) * 3); a.set(a.subarray(k * 4, k * 4 + 4), (b + i) * 4); if (i < n) { const k2 = f(i + 1); rev ? idx.push(k, k2, b + i, k2, b + i + 1, b + i) : idx.push(k, b + i, k2, k2, b + i, b + i + 1); } } b += V; };
    edge(i => i, true); edge(i => n * V + i, false); edge(i => i * V, false); edge(i => i * V + n, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('aux', new THREE.BufferAttribute(a, 4)); g.setIndex(idx); (far ? (farQ[q === 'low' ? 0 : (cx < NX / 2 ? 0 : 1) + (cz < NZ / 2 ? 0 : 2)] ??= []) : (nearQ[Math.floor(cx / cs) + Math.floor(cz / cs) * NX] ??= [])).push(g); }
    if (cz % 5 === 4) await pause(); }
  for (const g of verges) { const m = g.userData.mid; (nearQ[Math.floor((m.x - X0) / C / cs) + Math.floor((m.z - Z0) / C / cs) * NX] ??= []).push(g); }
  for (const l of [...farQ, ...nearQ]) if (l?.length) out.push(mergeGeometries(l));
  // far disc: square ring stitched just under the chunk edge
  { const ring = q === 'low' ? 14 : 22, seg = q === 'low' ? 72 : 120, p = [], n2 = [], a = [], idx = [], cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, hw = (X1 - X0) / 2, hz = (Z1 - Z0) / 2; const f = (x, z) => { const [t, h] = farH(x, z); return t < 1 ? F.height(x, z) * (1 - t) + h * t - (t === 0 ? .6 : 0) : h; };
    for (let r = 0; r <= ring; r++) for (let s = 0; s < seg; s++) { const an = s / seg * Math.PI * 2, c = Math.cos(an), d = Math.sin(an), sq = 1 / Math.max(Math.abs(c), Math.abs(d)), t = r / ring, rr = 7200 * t ** 2.6, k = clamp(rr / 900); const x = cx + c * (hw - 6) * (sq + (1.2 - sq) * k) + c * rr, z = cz + d * (hz - 6) * (sq + (1.2 - sq) * k) + d * rr, h = f(x, z), e = 6 + rr * .02; p.push(x, h, z); const dx = f(x - e, z) - f(x + e, z), dz = f(x, z - e) - f(x, z + e), l = Math.hypot(dx, 2 * e, dz); n2.push(dx / l, 2 * e / l, dz / l); a.push(1, 0, h, 0); if (r < ring) { const A = r * seg + s, B = r * seg + (s + 1) % seg; idx.push(A, B, A + seg, B, B + seg, A + seg); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n2, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(a, 4)); g.setIndex(idx); g.userData.far = true; out.push(g); }
  return out;
}
/** Loose windrow along both road edges: laps irregularly over the packed dirt. Merged into the ground chunks. */
export function verge(F, track, q) {
  const out = [], L = track.length, N = q === 'high' ? 28 : 14, st = q === 'low' ? 6 : 3, D = q === 'low' ? [0, 9.6, 10.8, 13.8] : [0, 9.1, 9.9, 10.8, 12.2, 14.2], K = D.length, v = new THREE.Vector3();
  for (let c = 0; c < N; c++) { const P = [], A = [], I = [], s0 = c * L / N, m = Math.round(L / N / st); for (const sd of [-1, 1]) for (let i = 0; i <= m; i++) { const s = s0 + L / N * i / m, gap = F.cross.some(c => s > c.s0 - 2.5 && s < c.s1 + .5), n1 = noise2(s * .045, sd * 7), n2 = noise2(s * .21, sd * 3), n3 = noise2(s * .09, sd * 11); track.at(s, sd * 11, 0, v); const soil = F.soil(v.x, v.z); for (let k = 0; k < K; k++) { let d = D[k], h; if (k === 0) { d = 8.45 - .25 - 1.1 * Math.max(0, n1 + .15) - .3 * n2; h = .028; } else h = [0, .05 + .06 * n2, .10 + .16 * Math.max(0, n3) + .05 * n2, .14 + .3 * Math.max(0, n3 + .2) + .08 * noise2(s * .4, sd), .0, 0][k]; track.at(s, d * sd, h, v); if (k >= K - 2) { const g = F.height(v.x, v.z); v.y = k === K - 1 ? g - .3 : Math.max(g + .04, v.y * .5 + g * .5); } const x = v.x, y = v.y, z = v.z; P.push(x, y, z); A.push(1, [.12, .3, .75, .9, .6, .3][k], y + strataWarp(x, z), Math.max(0, soil)); }
      if (i < m && !gap) for (let k = 0; k < K - 1; k++) { const a = P.length / 3 - K + k, b = a + K; sd > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } }
    if (!I.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); g.userData.mid = track.at(s0 + L / N / 2); out.push(g); }
  return out;
}
