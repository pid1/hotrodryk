// "Ember" - the canyon's giant Tyrannosaurus. Own sculpt: SDF muscles -> surface nets -> one skinned mesh, planted-foot IK gait,
// track-space choreography timed from player.s. API: buildRex(ctx) -> { update, obstacles, dispose, info, debug, onRoar, onStep }.
// Bind pose: hips at the origin (y = ground), nose toward +Z, metres. +X is his left.
import * as THREE from 'three';
import '../../lib/atmosphere.js';
import { fogUniforms } from '../../lib/atmosphere.js';
import { noise2, fbm, clamp, smoothstep, damp, lerp, rng, tileFbm } from '../../lib/noise.js';
import { dataTex } from '../../lib/tex.js';
import { mergeGeometries } from '../../../vendor/jsm/utils/BufferGeometryUtils.js';
import { litPatch } from './rock.js';
import { Fields } from './layout.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, TAU = PI * 2, DEG = PI / 180, pause = () => new Promise(r => setTimeout(r));

/* ============================== anatomy ============================== */
const SPINE = [ // axial chain, tail tip -> skull. [y,z,radius]
  [14.0, -22.6, .10], [13.6, -20.3, .27], [13.3, -17.8, .46], [13.15, -15, .72], [13.1, -12, 1.02], [13.2, -9, 1.36], [13.4, -6, 1.76], [13.6, -3, 2.2],
  [13.6, 1.2, 2.72], [12.75, 5.2, 3.2], [13.15, 8.2, 2.9], [14.7, 10.2, 2.12], [16.2, 11.6, 1.7], [17.4, 12.9, 1.42], [17.8, 14.3, 1.3]];
const HS = 1.22, HP = [0, 17.75, 14.0], HINGE = [-.62, .3], OPEN = 22 * DEG; // head joint; jaw hinge (y,z head-local); jaw is modelled 22 deg open
const HIP = [2.4, 13.2, .1], KNEE = [4.5, 9.0, 3.1], ANK = [5.3, 4.6, -1.5], MTP = [5.55, 1.0, 1.0];
const SH = [2.35, 11.8, 8.7], ELB = [3.0, 10.6, 7.9], WRI = [2.85, 9.95, 9.2];
const EYE = [.92, .6, 1.64], EYE_R = .45, EYE_YAW = 48 * DEG;

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
/** signed-distance model with per-block culling. prim: [ax,ay,az,ra, bx,by,bz,rb, k, sx]; mirrored in x */
class Field {
  constructor(prims, subs = [], disp = null) { const c = p => { const o = { ax: p[0], ay: p[1], az: p[2], ra: p[3], ex: p[4] - p[0], ey: p[5] - p[1], ez: p[6] - p[2], dr: p[7] - p[3], k: p[8] ?? .5, sx: p[9] ?? 1, mx: (p[0] + p[4]) / 2 }; o.l = o.ex * o.ex + o.ey * o.ey + o.ez * o.ez || 1e-9; return o; }; this.P = prims.map(c); this.S = subs.map(c); this.disp = disp; this.A = this.P; this.B = this.S; }
  one(q, x, y, z) { const X = (x - q.mx) / q.sx + q.mx - q.ax, Y = y - q.ay, Z = z - q.az; let t = (X * q.ex + Y * q.ey + Z * q.ez) / q.l; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = X - q.ex * t, b = Y - q.ey * t, c = Z - q.ez * t; return (Math.sqrt(a * a + b * b + c * c) - q.ra - q.dr * t) * (q.sx < 1 ? q.sx : 1); }
  /** choose the primitives that can matter inside a ball; returns the raw distance at its centre */
  cull(x, y, z, r) { x = Math.abs(x); const D = this.P.map(q => this.one(q, x, y, z)); let m = 1e9; for (const d of D) if (d < m) m = d; this.A = this.P.filter((q, i) => D[i] < m + 3.4 * r + q.k); this.B = this.S.filter(q => this.one(q, x, y, z) < 1.7 * r + q.k); return m; }
  all() { this.A = this.P; this.B = this.S; }
  raw(x, y, z) { x = Math.abs(x); let d = 1e9; for (const q of this.A) { const e = this.one(q, x, y, z); d = d > 1e8 ? e : smin(d, e, q.k); } for (const q of this.B) d = -smin(-d, this.one(q, x, y, z), q.k); return d; }
  at(x, y, z) { const d = this.raw(x, y, z); return this.disp && d < 1.2 ? d + this.disp(x, y, z) : d; }
}
const CO = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
/** naive surface nets over a box -> {P,N,O(ao),I} */
function nets(f, mn, mx, h) {
  const nx = Math.ceil((mx[0] - mn[0]) / h) + 1, ny = Math.ceil((mx[1] - mn[1]) / h) + 1, nz = Math.ceil((mx[2] - mn[2]) / h) + 1, F = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k), B = 6, rad = B * h * .87 + h * 1.5, VI = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], O = [], I = [], v = new Float32Array(8), live = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const c = f.cull(mn[0] + (i + B / 2) * h, mn[1] + (j + B / 2) * h, mn[2] + (k + B / 2) * h, rad), out = c > rad * 1.6 + .5, inn = c < -rad * 1.6 - .9 && !f.B.length; if (!out && !inn) live.push([i, j, k, f.A, f.B]);
    for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) F[id(a, b, c2)] = out ? 1 : inn ? -1 : f.at(mn[0] + a * h, mn[1] + b * h, mn[2] + c2 * h); }
  for (const [bi, bj, bk, A, Bb] of live) { f.A = A; f.B = Bb; for (let k = Math.max(0, bk - 1); k < Math.min(bk + B, nz - 1); k++) for (let j = Math.max(0, bj - 1); j < Math.min(bj + B, ny - 1); j++) for (let i = Math.max(0, bi - 1); i < Math.min(bi + B, nx - 1); i++) { if (VI[id(i, j, k)] >= 0) continue; let m = 0; for (let q = 0; q < 8; q++) { v[q] = F[id(i + CO[q][0], j + CO[q][1], k + CO[q][2])]; if (v[q] < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of ED) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += CO[a][0] + (CO[b][0] - CO[a][0]) * t; y += CO[a][1] + (CO[b][1] - CO[a][1]) * t; z += CO[a][2] + (CO[b][2] - CO[a][2]) * t; n++; }
      x = mn[0] + (i + x / n) * h; y = mn[1] + (j + y / n) * h; z = mn[2] + (k + z / n) * h; let gx, gy, gz; const e = h * .3; for (let it = 0; it < 2; it++) { const d = f.at(x, y, z); gx = f.at(x + e, y, z) - f.at(x - e, y, z); gy = f.at(x, y + e, z) - f.at(x, y - e, z); gz = f.at(x, y, z + e) - f.at(x, y, z - e); const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l; const s = clamp(d, -h * .5, h * .5); x -= gx * s; y -= gy * s; z -= gz * s; }
      let o = 0, w = 1; for (const s of [.22, .55, 1.2]) { o += w * Math.max(0, s - f.raw(x + gx * s, y + gy * s, z + gz * s)) / s; w *= .6; }
      VI[id(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(gx, gy, gz); O.push(clamp(1 - o * .85, .12, 1)); } }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = id(i, j, k), o = F[q] < 0; if (o !== F[q + 1] < 0) quad(VI[id(i, j - 1, k - 1)], VI[id(i, j, k - 1)], VI[q], VI[id(i, j - 1, k)], o); if (o !== F[id(i, j + 1, k)] < 0) quad(VI[id(i - 1, j, k - 1)], VI[id(i - 1, j, k)], VI[q], VI[id(i, j, k - 1)], o); if (o !== F[id(i, j, k + 1)] < 0) quad(VI[id(i - 1, j - 1, k)], VI[id(i, j - 1, k)], VI[q], VI[id(i - 1, j, k)], o); }
  return { P, N, O, I };
}
const h3 = (x, y, z) => [x * HS, HP[1] + y * HS, HP[2] + z * HS]; // head-local -> body space
/** rotate a head-local point about the jaw hinge by the modelled opening */
const jw = (x, y, z) => { const Y = y - HINGE[0], Z = z - HINGE[1], c = Math.cos(OPEN), s = Math.sin(OPEN); return h3(x, HINGE[0] + Y * c - Z * s, HINGE[1] + Y * s + Z * c); };
function bodyField() {
  const p = [], ax = (a, b, k, sx) => p.push([0, a[0], a[1], a[2], 0, b[0], b[1], b[2], k, sx]);
  for (let i = 0; i < SPINE.length - 1; i++) ax(SPINE[i], SPINE[i + 1], i < 7 ? .35 : 1.1, i < 7 ? .84 : i < 11 ? .95 : .86);
  p.push([0, 11.1, 7.9, 1.35, 0, 11.2, 3.2, 1.35, 1.3], [0, 11.7, 2.4, 1.7, 0, 12.0, -1.6, 1.25, 1.2]); // sternum, belly -> pubis
  p.push([0, 15.7, -4.5, .42, 0, 16.25, .6, .55, 1.1], [0, 16.25, .6, .55, 0, 15.75, 5.6, .5, 1.1], [0, 15.75, 5.6, .5, 0, 16.7, 10.2, .5, 1.1]); // neural spines
  p.push([1.45, 15.1, -2.6, .85, 1.6, 15.15, 2.3, .95, .8], [.95, 13.0, -1.6, 1.55, .45, 12.75, -8.6, .92, .7]); // ilium, caudofemoralis
  p.push([.95, 15.6, 9.2, .95, .7, 18.1, 13.2, .7, .5], [.95, 13.3, 9.2, 1.2, .75, 16.6, 13.2, .55, .5], [0, 12.9, 9.3, 1.25, 0, 16.2, 13.0, .66, .6]); // neck: dorsal cords, side straps, throat
  p.push([1.7, 13.6, 7.4, 1.35, 2.15, 12.0, 8.8, 1.05, .7], [1.3, 11.5, 8.6, 1.15, 1.9, 11.6, 8.8, .9, .6]); // scapula, pectoral
  const l0 = p.length; // leg
  p.push([2.45, 13.1, -.1, 2.6, 4.3, 9.8, 2.5, 1.65, .55], [2.6, 12.5, -2.2, 1.9, 4.5, 9.3, 1.3, 1.12, .36], [2.7, 13.5, 2.3, 1.65, 4.5, 9.7, 3.2, 1.2, .36], [3.6, 12.8, .2, 1.7, 4.85, 9.7, 2.4, 1.02, .3]);
  p.push([...KNEE, 1.32, ...KNEE, 1.32, .4], [4.5, 9.4, 3.95, .6, 4.65, 8.2, 3.7, .55, .35], [...KNEE, 1.2, ...ANK, .74, .4], [4.35, 8.6, 1.7, 1.45, 5.0, 6.3, -.6, .76, .34], [5.1, 8.5, 2.2, 1.06, 5.5, 6.3, -.1, .6, .28]);
  p.push([...ANK, .88, ...ANK, .88, .3], [5.28, 5.2, -2.25, .42, 5.3, 4.2, -2.1, .5, .22], [5.25, 6.9, -1.3, .42, 5.28, 5.2, -2.25, .36, .2], [5.3, 4.0, -2.0, .4, 5.45, 1.5, .1, .5, .22], [...ANK, .68, 5.5, 1.3, .7, .86, .3], [5.1, 4.2, -1.1, .46, 5.1, 1.5, .8, .54, .22], [5.7, 4.2, -1.1, .46, 5.95, 1.5, .8, .54, .22]);
  p.push([5.55, .86, .7, .92, 5.55, .74, 1.6, .84, .35]);
  for (const [a, l, r] of [[0, 2.7, .6], [-.46, 2.4, .53], [.52, 2.4, .54]]) { const X = q => 5.55 + Math.sin(a) * q, Z = q => .95 + Math.cos(a) * q, n = 3; for (let i = 0; i < n; i++) { const t = .7 + (l - .7) * i / n, u = .7 + (l - .7) * (i + .72) / n; p.push([X(t), .66 - i * .06, Z(t), r - i * .045, X(u), .6 - i * .06, Z(u), r - .05 - i * .045, .2]); } }
  p.push([4.95, 1.75, .35, .3, 4.55, 1.05, .35, .2, .2]);
  const l1 = p.length; // skull (deep, broad at the back, narrow bridge so both eyes see forward)
  const H = (x, y, z, r, X, Y, Z, R, k, sx) => p.push([...h3(x, y, z), r * HS, ...h3(X, Y, Z), R * HS, k * HS, sx]), J = (x, y, z, r, X, Y, Z, R, k, sx) => p.push([...jw(x, y, z), r * HS, ...jw(X, Y, Z), R * HS, k * HS, sx]);
  H(0, .3, -.1, 1.3, 0, .42, 1.2, 1.12, .5, 1.02); H(.78, .02, .1, .86, .82, -.12, .75, .74, .35); // braincase, temporal bulge
  H(0, .5, 1.3, .86, 0, .42, 4.55, .6, .4, .84); H(.42, -.02, 1.6, .66, .3, -.02, 4.75, .5, .4); // muzzle, maxilla
  H(0, .22, 4.6, .7, 0, .1, 5.05, .6, .3, .92); H(.3, 1.12, 2.1, .2, .22, .92, 4.4, .15, .22); H(0, 1.14, 1.6, .3, 0, .94, 4.5, .2, .3); // premaxilla, paired nasal ridge
  H(.84, 1.14, .95, .3, .78, 1.2, 2.0, .27, .2); H(.98, .72, .82, .3, 1.06, .2, .95, .28, .24); H(.92, .02, 1.45, .3, .66, -.12, 2.7, .26, .26); H(.98, -.4, .55, .46, .84, -.42, 1.7, .32, .3); // brow, postorbital, under-eye bar, cheek bone
  for (let i = 0; i < 5; i++) H((i & 1 ? .16 : -.0) + .02, 1.27 - i * .045, 2.3 + i * .5, .16, (i & 1 ? .16 : 0) + .02, 1.27 - i * .045, 2.34 + i * .5, .15, .14); // nasal bosses
  // lower jaw, chin, cheek web
  J(.8, -.86, .3, .56, .62, -1.08, 1.6, .6, .3); J(.62, -1.08, 1.6, .6, .3, -1.0, 4.4, .42, .3); J(0, -1.2, 1.0, .55, 0, -1.06, 4.5, .46, .35, 1.1); J(0, -.98, 4.4, .42, 0, -.94, 4.75, .37, .25, 1.1); H(.86, -.62, .15, .5, .84, -.72, .62, .4, .3);
  p.push([0, 15.9, 13.1, .95, ...jw(0, -1.15, 1.1), .52, .6, 1.1]); // gullet
  const sub = [[...h3(0, -.86, .75), .6, ...h3(0, -.68, 4.5), .36, .14, 1.0], [...jw(0, -.42, 1.0), .62, ...jw(0, -.48, 4.35), .36, .14, .95], [...h3(0, -.85, .35), .5, ...h3(0, -.95, 1.3), .6, .24, 1.1], // palate, tongue bed, throat
    [...h3(1.25, .57, 1.64), .5, ...h3(1.0, .57, 1.66), .42, .1], [...h3(1.08, .42, 2.5), .36, ...h3(.9, .36, 3.2), .24, .25], [...h3(.58, .62, 4.7), .18, ...h3(.5, .55, 4.95), .13, .1], [...h3(1.46, -.12, -.12), .22, ...h3(1.4, .06, .02), .18, .16]]; // orbit, antorbital fossa, nostril, ear
  const disp = (x, y, z) => { let d = 0; const X = Math.abs(x);
    if (z > 9.5 && z < 14.6) { const a = z + y * .8, n = noise2(a * .8, X * 1.3 + y * .4); d += Math.sin(a * 6.6 + n * 3 + X * 1.4) * .03 * smoothstep(18.6, 16, y - (z - 13) * .5); } // neck rolls
    if (z < -2.5) d += Math.sin(z * 5.2 + noise2(z * .7, y) * 2.2) * .018 * smoothstep(-2.5, -5, z);
    if (z > 1.5 && z < 8.6 && y > 10.2 && y < 14.9 && X > 1) d += Math.sin(z * 5.1 - y * .9) * .035 * smoothstep(1, 2, X) * smoothstep(10.2, 11.6, y) * smoothstep(14.9, 13.6, y) * smoothstep(1.5, 3, z) * smoothstep(8.6, 7.4, z); // ribs
    if (y < 8.6 && z < 2.6) d += Math.sin(y * 6 + noise2(y * 1.1, X * 2) * 2.4) * .035 * smoothstep(8.6, 5.6, y) * smoothstep(.7, 1.4, y); // shin and foot scutes
    if (y > 8.6 && y < 13 && z < 4 && X > 2.4) d += Math.sin((y * .8 + z) * 3.4 + noise2(y * .7, z * .7) * 2.6) * .024;
    return d + noise2(z * 1.05 + X, y * 1.05 - X) * .045; };
  const F = new Field(p, sub, disp); F.leg = new Field(p.slice(l0, l1)); F.trunk = new Field(p.slice(0, l0)); return F;
}
function armField() { return new Field([[...SH, .62, ...ELB, .36, .3], [2.5, 11.5, 8.2, .42, 2.95, 10.8, 7.85, .3, .25], [...ELB, .34, ...WRI, .22, .2], [2.98, 10.45, 8.2, .3, 2.93, 10.2, 8.7, .2, .2], [...WRI, .23, 2.78, 9.78, 9.5, .22, .15], [2.92, 9.76, 9.5, .15, 3.02, 9.45, 9.95, .1, .1], [2.66, 9.74, 9.5, .15, 2.52, 9.42, 9.98, .1, .1]], [], (x, y, z) => Math.sin(y * 9 + z * 4) * .012); }

/* ============================== skeleton ============================== */
const AX = ['tail6', 'tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'tail0', 'pelvis', 'spine', 'chest', 'neck0', 'neck1', 'neck2', 'head'];
//  joint positions (start of each bone, walking from the tail tip): bone k is driven between axial stations k and k+1
const JNT = { tail0: [0, 13.6, -3], tail1: [0, 13.4, -6], tail2: [0, 13.2, -9], tail3: [0, 13.1, -12], tail4: [0, 13.15, -15], tail5: [0, 13.3, -17.8], tail6: [0, 13.6, -20.3], pelvis: [0, 13.6, 0], spine: [0, 13.4, 2.2], chest: [0, 12.9, 6.0], neck0: [0, 14.2, 9.7], neck1: [0, 15.6, 11.3], neck2: [0, 16.8, 12.6], head: HP };
const STA = SPINE.map((p, i, A) => { let a = 0; for (let k = 1; k <= i; k++) a += Math.hypot(A[k][0] - A[k - 1][0], A[k][1] - A[k - 1][1]); return a; });
const axial = (y, z) => { let bd = 1e9, ba = 0; for (let i = 0; i < SPINE.length - 1; i++) { const A = SPINE[i], B = SPINE[i + 1], ey = B[0] - A[0], ez = B[1] - A[1], t = clamp(((y - A[0]) * ey + (z - A[1]) * ez) / (ey * ey + ez * ez)), d = (y - A[0] - ey * t) ** 2 + (z - A[1] - ez * t) ** 2; if (d < bd) { bd = d; ba = STA[i] + (STA[i + 1] - STA[i]) * t; } } return ba; };
const JA = AX.slice(1).map((n, k) => { const b = n.startsWith('tail') ? JNT[AX[k]] : JNT[n]; return n === 'pelvis' ? axial(JNT.tail0[1], JNT.tail0[2]) : axial(b[1], b[2]); }); // boundary between AX[k] and AX[k+1]
const JW = AX.slice(1).map((n, k) => k < 6 ? .9 : k === 6 ? 1.3 : k < 9 ? 1.8 : k < 12 ? .8 : .55);
const segD = (x, y, z, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez)); return [Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t), t]; };

function skeleton() {
  const B = {}, list = [], add = (n, p, par) => { const b = new THREE.Bone(); b.name = n; b.p = V(...p); b.position.copy(b.p); if (par) { b.position.sub(B[par].p); B[par].add(b); } B[n] = b; b.i = list.length; list.push(b); return b; };
  add('root', [0, 0, 0]); add('pelvis', JNT.pelvis, 'root'); add('spine', JNT.spine, 'pelvis'); add('chest', JNT.chest, 'spine'); add('neck0', JNT.neck0, 'chest'); add('neck1', JNT.neck1, 'neck0'); add('neck2', JNT.neck2, 'neck1'); add('head', HP, 'neck2'); add('jaw', h3(0, ...HINGE), 'head'); add('tongue', jw(0, -.8, 1.5), 'jaw'); add('crest', h3(0, 1.0, -.35), 'head'); add('lid1', h3(...EYE), 'head'); add('lid-1', h3(-EYE[0], EYE[1], EYE[2]), 'head');
  for (let i = 0; i < 7; i++) add('tail' + i, JNT['tail' + i], i ? 'tail' + (i - 1) : 'pelvis');
  for (const s of [1, -1]) { const m = p => [p[0] * s, p[1], p[2]]; add('th' + s, m(HIP), 'root'); add('sh' + s, m(KNEE), 'th' + s); add('mt' + s, m(ANK), 'sh' + s); add('to' + s, m(MTP), 'mt' + s); add('ua' + s, m(SH), 'chest'); add('fa' + s, m(ELB), 'ua' + s); }
  return { B, list };
}
/** weights for a skin vertex -> fills ids/ws (4) */
const WN = [], WV = []; let LEG = 0;
function weigh(B, x, y, z, f) {
  WN.length = WV.length = 0; const push = (n, w) => { if (w > .001) { WN.push(B[n].i); WV.push(w); } }, s = x >= 0 ? 1 : -1, X = Math.abs(x);
  let leg = 0; if (z < 6.5 && z > -6 && y < 16) leg = Math.max(smoothstep(-.95, .95, f.trunk.raw(X, y, z) - f.leg.raw(X, y, z)) * smoothstep(15.2, 11.4, y) * smoothstep(.5, 1.6, X), smoothstep(9.4, 8.4, y)); LEG = leg;
  if (leg < 1) { // axial chain
    const a = axial(y, z); let rem = 1 - leg; const inH = z > HP[2] - .4 ? 1 : 0; let nh = [];
    for (let k = 0; k < JA.length; k++) { const w = smoothstep(JA[k] - JW[k], JA[k] + JW[k], a), here = rem * (1 - w); nh.push([AX[k], here]); rem *= w; } nh.push(['head', rem]); if (inH) { const t = smoothstep(HP[2] - .4, HP[2] + .9, z); for (const q of nh) q[1] *= 1 - t; nh.at(-1)[1] += (1 - leg) * t; }
    for (const [n, w] of nh) { if (n !== 'head' || w < .001) { push(n, w); continue; } const Y = (y - HP[1]) / HS - HINGE[0], Z = (z - HP[2]) / HS - HINGE[1], r = Math.hypot(Y, Z), ph = Math.atan2(-Y, Z) / DEG, wd = lerp(30, 5, smoothstep(.3, 1.9, r)); const j = smoothstep(11 - wd, 11 + wd, ph) * smoothstep(-.9, .35, Z) * (ph > 100 ? smoothstep(150, 100, ph) : 1); push('jaw', w * j); push('head', w * (1 - j)); } }
  if (leg > 0) { const a = segD(X, y, z, HIP, KNEE), b = segD(X, y, z, KNEE, ANK), c = segD(X, y, z, ANK, MTP), dF = a[0] - lerp(2.3, 1.4, a[1]), dT = b[0] - lerp(1.25, .75, b[1]), dM = c[0] - lerp(.8, .9, c[1]), w1 = Math.max(smoothstep(-.9, .9, dF - Math.min(dT, dM)), smoothstep(7.4, 6.2, y)), w2 = Math.max(smoothstep(-.55, .55, dT - dM), smoothstep(3.4, 2.4, y)), w3 = y < 2.2 ? clamp(smoothstep(1.75, .95, y) + smoothstep(1.2, 1.7, z)) : 0; push('th' + s, leg * (1 - w1)); push('sh' + s, leg * w1 * (1 - w2)); push('mt' + s, leg * w1 * w2 * (1 - w3)); push('to' + s, leg * w1 * w2 * w3); }
  while (WN.length > 4) { let m = 0; for (let i = 1; i < WV.length; i++) if (WV[i] < WV[m]) m = i; WN.splice(m, 1); WV.splice(m, 1); } let t = 0; for (const w of WV) t += w; for (let i = 0; i < 4; i++) { WV[i] = (WV[i] ?? 0) / t; WN[i] ??= 0; }
}

/* ============================== skin ============================== */
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const PAL = { back: lin('#1d383f'), side: lin('#376f72'), belly: lin('#ead8b2'), throat: lin('#f0c890'), foot: lin('#4c5a58'), mouth: lin('#b8505a'), deep: lin('#3a0f18'), tongue: lin('#d9707a'), tooth: lin('#efe3c4'), toothR: lin('#c39a5e'), claw: lin('#2a2320'), clawT: lin('#8a7558'), fea: lin('#e2571c'), feaR: lin('#16292f'), feaT: lin('#ffc05a'), lid: lin('#2a565a') };
const mix3 = (o, c, t) => { o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; };
function skinPart(m, B, f, mode) {
  const n = m.P.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), col = new Float32Array(n * 3), aux = new Float32Array(n * 4), det = new Float32Array(n), c = [0, 0, 0];
  for (let i = 0; i < n; i++) { const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2], ny = m.N[i * 3 + 1], nz = m.N[i * 3 + 2], X = Math.abs(x), s = x >= 0 ? 1 : -1;
    if (mode === 'arm') { const t = segD(X, y, z, SH, ELB), u = segD(X, y, z, ELB, WRI), w = t[0] < u[0] ? smoothstep(.75, 1.1, t[1]) : smoothstep(-.1, .2, u[1]) * .5 + .5; WN[0] = B['ua' + s].i; WN[1] = B['fa' + s].i; WN[2] = WN[3] = 0; WV[0] = 1 - w; WV[1] = w; WV[2] = WV[3] = 0; } else weigh(B, x, y, z, f); const lw = mode === 'arm' ? 0 : smoothstep(.15, .85, LEG);
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = WN[k]; sw[i * 4 + k] = WV[k]; }
    const a = axial(y, z), cy = lerpS(a, 0), rr = lerpS(a, 2), v = (y - cy) / rr, nn = fbm(z * .42 + 3, y * .42 + X * .3, 4), n2 = fbm(z * 1.3, y * 1.3 + X, 3), hd = z > HP[2] - .2, hy = (y - HP[1]) / HS, hz = (z - HP[2]) / HS, hx = X / HS;
    let up = clamp(lerp(hd ? .66 + hy * .3 : .5 + v * .42, .7 + (X - 4.6) * .1 + (y - 9) * .02, lw) + ny * .12 + nn * lerp(.2, .12, lw));
    c[0] = PAL.belly[0]; c[1] = PAL.belly[1]; c[2] = PAL.belly[2]; if (!hd) mix3(c, PAL.throat, .6 * smoothstep(7, 11, z)); mix3(c, PAL.side, smoothstep(.2, .44, up)); mix3(c, PAL.back, smoothstep(.5, .84, up)); if (y < 3.4) mix3(c, PAL.foot, smoothstep(3.4, 1.4, y) * .8);
    // ember stripes: signed field, thresholded per pixel. Narrow toward the belly, rings on the tail, bars on the thigh
    let st = -1; if (hd) { const e = Math.hypot(hz - 1.1, (hy - .45) * 1.7); st = Math.max(.5 - Math.abs(hy - .62 + (hz - .9) * .22) * 3.6 - Math.max(0, hz - 1.2) * 1.2 - (hx < .75 ? 1 : 0), .34 - hx * 1.5 - smoothstep(1.1, .9, hy) * 1.2 - smoothstep(4.9, 4.4, hz) * 0 - smoothstep(1.9, 1.5, hz) + nn * .4); st -= e < .5 ? .7 : 0; }
    else if (y > 4.5) { const w = Math.sin(a * 2.15 + nn * 1.7 + lerp(Math.abs(v) * .7, y * .8 - 7.5, lw)), lim = lerp(.6 + Math.max(0, .15 - v) * 1.0 + Math.max(0, v - .88) * 1.6, .66 + Math.max(0, 9.4 - y) * .3 + Math.max(0, 4.4 - X) * .4, lw); st = w - lim; if (z < -17) st = Math.max(st, w - .1); st = lerp(st, -1, lw * smoothstep(9, 8, y)); st = lerp(st, -1, smoothstep(8.6, 10.4, z) * smoothstep(.05, -.35, v)); }
    let wet = 0; const hr = Math.hypot(hy - HINGE[0], hz - HINGE[1]), ph = Math.atan2(-(hy - HINGE[0]), hz - HINGE[1]) / DEG, lat = hx / Math.max(.3, 1.02 - hz * .125); // inside of the mouth: faces the gap
    if (hd && hz > .1 && ph > -10 && ph < 38 && hr > .15) { const face = ph < 11 ? -ny : ny; wet = smoothstep(.35, .75, face) * smoothstep(1.02, .86, lat) * smoothstep(5.0, 4.6, hz); if (hz < 1.5 && lat < .75) wet = Math.max(wet, smoothstep(.8, .55, lat)); }
    if (wet > 0) { mix3(c, PAL.mouth, wet); mix3(c, PAL.deep, wet * smoothstep(2.4, .6, hz)); st = lerp(st, -1, wet); }
    if (hd) { const e = Math.hypot(hx - EYE[0] - .1, hy - EYE[1], hz - EYE[2]); mix3(c, PAL.back, .8 * smoothstep(.75, .4, e)); }
    const k = .9 + n2 * .28; col[i * 3] = c[0] * k; col[i * 3 + 1] = c[1] * k; col[i * 3 + 2] = c[2] * k;
    aux[i * 4] = m.O[i]; aux[i * 4 + 1] = clamp(st, -1, 1); aux[i * 4 + 2] = (hd ? .25 : lerp(z > 9 ? 1 : lerp(.55, 1, smoothstep(-2, -5, z)), .08, smoothstep(0, .5, lw))) * (1 - wet); aux[i * 4 + 3] = wet; det[i] = 1 - wet * .75; }
  return geo(m.P, m.N, m.I, col, aux, det, si, sw);
}
const lerpS = (a, k) => { let i = 0; while (i < STA.length - 2 && STA[i + 1] < a) i++; const t = clamp((a - STA[i]) / (STA[i + 1] - STA[i])); return lerp(SPINE[i][k], SPINE[i + 1][k], t); };
function geo(P, N, I, col, aux, det, si, sw, bp) { const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), k)); F('position', P, 3); F('normal', N, 3); F('color', col, 3); F('aux', aux, 4); const n = P.length / 3, b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) b[i * 4 + k] = (bp ?? P)[i * 3 + k]; b[i * 4 + 3] = det[i]; } F('bp', b, 4); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); F('skinWeight', sw, 4); g.setIndex(I); return g; }
/** rigid extra bound to one bone. paint(u: 0 root..1 tip) -> rgb */
function rigid(g, bone, paint, { wet = 0, det = 0, ao = 1, st = -1 } = {}) { const p = g.attributes.position, n = p.count, col = [], aux = [], d = [], si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), t = g.userData.t; for (let i = 0; i < n; i++) { const u = t ? t[i] : 0; col.push(...paint(u, i)); aux.push(typeof ao === 'function' ? ao(u) : ao, st, 0, wet); d.push(det); si[i * 4] = bone.i; sw[i * 4] = 1; } return geo(p.array, g.attributes.normal.array, [...g.index.array], col, aux, d, si, sw, g.userData.bp); }
/** curved horn: base point, direction, bend direction, length, radius. sides x rings */
function horn(b, dir, bend, len, r, sides = 6, rings = 4, flat = 1, curve = .35) {
  const D = V(...dir).normalize(), W = V(...bend), S = V().crossVectors(D, W).normalize(), Q = V().crossVectors(S, D).normalize(), P = [], N = [], I = [], T = [];
  for (let j = 0; j <= rings; j++) { const u = j / rings, rad = r * Math.pow(1 - u, .75) + .004, c = V(...b).addScaledVector(D, len * u).addScaledVector(Q, len * curve * u * u); for (let i = 0; i < sides; i++) { const a = i / sides * TAU, nn = V().addScaledVector(S, Math.cos(a) * flat).addScaledVector(Q, Math.sin(a)); P.push(c.x + nn.x * rad, c.y + nn.y * rad, c.z + nn.z * rad); nn.addScaledVector(D, .3).normalize(); N.push(nn.x, nn.y, nn.z); T.push(u); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const a = j * sides + i, c = j * sides + (i + 1) % sides; I.push(a, c, a + sides, c, c + sides, a + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); g.userData.t = T; return g;
}
const two = (a, b, k = 1) => u => [0, 1, 2].map(i => lerp(a[i], b[i], Math.pow(u, k)));
function extras(B, low) {
  const G = [], r = rng(11), hb = h3;
  // teeth: banana-shaped, biggest a third of the way back
  const NT = low ? 8 : 13; for (const s of [1, -1]) for (let i = 0; i < NT; i++) { const t = (i + .5) / NT, z = lerp(5.32, 1.75, Math.pow(t, .92)), front = smoothstep(4.7, 5.35, z), x = lerp(.72, .5, smoothstep(1.7, 4.8, z)) * (1 - front * .62), big = .3 + .36 * Math.sin(PI * clamp(t * 1.15 + .12)) + (r() - .5) * .1;
      G.push(rigid(horn(hb(x * s, -.42, z), [-.1 * s, -1, -.05], [0, .0, -1], big + .14, .085 + big * .06, low ? 4 : 6, low ? 2 : 3, .75, .18), B.head, two(PAL.toothR, PAL.tooth, .5), { wet: .75, ao: u => .55 + .45 * u }));
      const zl = z - .16, xl = x * .86; G.push(rigid(horn(jw(xl * s, -.72, zl - .1), [.02 * s, Math.cos(OPEN), Math.sin(OPEN)], [0, 0, -1], big * .8 + .12, .075 + big * .05, low ? 4 : 6, low ? 2 : 3, .75, .16), B.jaw, two(PAL.toothR, PAL.tooth, .5), { wet: .75, ao: u => .5 + .5 * u })); }
  { // tongue
    const g = new THREE.SphereGeometry(1, low ? 8 : 14, low ? 6 : 10), p = g.attributes.position, q = []; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const Z = z * 1.5, wd = .42 * (1 - Math.max(0, z) * .25); y = y * .15 - (1 - Math.min(1, x * x * 6)) * .05 * (y > 0) + Math.max(0, z) * .16; const o = jw(x * wd, -.72 + y, 2.55 + Z); q.push(...o); } g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); const T = []; for (let i = 0; i < p.count; i++) T.push(clamp((p.getZ(i) + 1) / 2)); g.userData.t = T; G.push(rigid(g, B.tongue, two(PAL.deep, PAL.tongue, .5), { wet: 1, ao: .8 })); }
  // claws
  for (const s of [1, -1]) { for (const [a, l, k] of [[0, 2.7, 1.15], [-.46, 2.4, 1.05], [.52, 2.4, 1.05]]) G.push(rigid(horn([s * (5.55 + Math.sin(a) * (l - .12)), .6, .95 + Math.cos(a) * (l - .12)], [Math.sin(a) * s, .06, Math.cos(a)], [0, -1, 0], .85 * k, .27 * k, low ? 5 : 8, low ? 3 : 5, .8, .42), B['to' + s], two(PAL.claw, PAL.clawT, 1.6), { wet: .35 }));
    G.push(rigid(horn([s * 4.56, 1.08, .35], [-.35 * s, -1, .2], [0, 0, 1], .42, .13, 5, 3, .8, .3), B['mt' + s], two(PAL.claw, PAL.clawT, 1.6), { wet: .35 }));
    for (const [x, z] of [[3.02, 9.95], [2.52, 9.98]]) G.push(rigid(horn([x * s, 9.45, z], [(x - 2.77) * s * .5, -.35, 1], [0, -1, 0], .46, .1, low ? 4 : 6, 3, .75, .4), B['fa' + s], two(PAL.claw, PAL.clawT, 1.4), { wet: .35 })); }
  // eyes (bp = direction in eye space, detail -1 flags the eye shader) and lids
  for (const s of [1, -1]) { const w = low ? 12 : 22, g = new THREE.SphereGeometry(EYE_R * HS, w, w * .7 | 0), rot = new THREE.Euler(-.06, EYE_YAW * s, 0); g.userData.bp = [...g.attributes.position.array].map(v => v / EYE_R / HS); g.rotateX(rot.x).rotateY(rot.y).translate(...hb(EYE[0] * s, EYE[1], EYE[2])); G.push(rigid(g, B.head, () => [1, 1, 1], { wet: 1, det: -1 }));
    const l = new THREE.SphereGeometry(EYE_R * HS * 1.09, w, w * .4 | 0, 0, TAU, 0, PI * .5); l.rotateX(-.25).rotateY(rot.y).translate(...hb(EYE[0] * s, EYE[1], EYE[2])); G.push(rigid(l, B['lid' + s], () => PAL.lid, { det: 1, wet: .15 })); }
  // feather crest: soft plumes from the back of the skull down the neck, sparse filaments on the arms
  const plume = (p, d, len, w, bone, tint) => { const D = V(...d).normalize(), S = V(1, 0, 0).addScaledVector(D, -D.x).normalize(), Nn = V().crossVectors(D, S).normalize(), P = [], N = [], I = [], T = [], n = low ? 3 : 5; for (let j = 0; j <= n; j++) { const u = j / n, wd = w * Math.sin(PI * Math.min(.98, .18 + u * .8)) * (1 - u * .35), c = V(...p).addScaledVector(D, len * u).addScaledVector(V(0, -1, -.25), len * .34 * u * u); for (const [q, o] of [[-1, .0], [0, .22], [1, .0]]) { P.push(c.x + S.x * q * wd + Nn.x * o * wd, c.y + S.y * q * wd + Nn.y * o * wd, c.z + S.z * q * wd + Nn.z * o * wd); const k = V().copy(Nn).addScaledVector(S, q * .55).normalize(); N.push(k.x, k.y, k.z); T.push(u); } } for (let j = 0; j < n; j++) for (let q = 0; q < 2; q++) { const a = j * 3 + q; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a, a + 1, a + 3, a + 1, a + 4, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); g.userData.t = T; const A = two(PAL.feaR, PAL.fea, .55), C = two(PAL.fea, PAL.feaT, 2); G.push(rigid(g, B[bone], u => { const a = A(Math.min(1, u * 1.6)), c = C(clamp(u * 1.8 - .8)), k = u > .6 ? 1 : 0; return [0, 1, 2].map(i => lerp(a[i], c[i], k) * tint); }, { det: .15, ao: u => .4 + .6 * u })); };
  const line = [[19.35, 14.15, 'crest'], [19.25, 13.6, 'crest'], [18.95, 13.0, 'crest'], [18.55, 12.4, 'neck2'], [18.0, 11.8, 'neck1'], [17.4, 11.1, 'neck1'], [16.9, 10.4, 'neck0'], [16.5, 9.6, 'neck0']];
  line.forEach(([y, z, b], i) => { const K = low ? 4 : i < 4 ? 9 : 6; for (let q = 0; q < K; q++) { const f = q / (K - 1) * 2 - 1, L = (i < 3 ? 2.5 : 2.0 - i * .13) * (1 - Math.abs(f) * .32) * (.82 + r() * .36); plume([f * .85, y - f * f * .42 - .2, z + (r() - .5) * .35], [f * .6, .85 - Math.abs(f) * .25, -.75], L, (.34 + r() * .12) * (low ? 1.5 : 1), b, .8 + r() * .35); } });
  return G;
}
let SCALE; function scaleTex() { // rg = normal, b = height, a = blotch noise
  if (SCALE) return SCALE; const N = 512, C = 26, r = rng(3), pts = []; for (let i = 0; i < C * C; i++) pts.push([((i % C) + .12 + r() * .76) / C, ((i / C | 0) + .12 + r() * .76) / C, r() < .07 ? .42 : 0]); const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, ci = u * C | 0, cj = v * C | 0; let a = 9, b = 9; for (let q = -2; q <= 2; q++) for (let w = -2; w <= 2; w++) { const p = pts[((cj + q + C) % C) * C + (ci + w + C) % C]; let dx = Math.abs(u - p[0]), dy = Math.abs(v - p[1]); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.sqrt(dx * dx + dy * dy) * C - p[2]; if (d < a) { b = a; a = d; } else if (d < b) b = d; } const e = clamp((b - a) * 1.7); H[y * N + x] = Math.sqrt(e * (2 - e)) * .82 + (tileFbm(u, v, 16, 3, 3) - .5) * .3; }
  const at = (x, y) => H[((y + N) % N) * N + (x + N) % N]; return SCALE = dataTex(N, N, (u, v, x, y) => { const dx = (at(x - 1, y) - at(x + 1, y)) * 2.2, dy = (at(x, y - 1) - at(x, y + 1)) * 2.2, l = Math.hypot(dx, dy, 1); return [dx / l * .5 + .5, dy / l * .5 + .5, clamp(at(x, y)), tileFbm(u, v, 5, 5, 9)]; });
}
function skinMaterial(bake, low, U) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }); m.customProgramCacheKey = () => 'rex' + !!bake + low;
  m.onBeforeCompile = s => { if (bake) litPatch(s, bake, 'rAO', '.4', '.85'); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 bp,aux; varying vec4 vBp,vAx; varying vec3 vN0; varying mat3 vRs;')
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n vBp=bp; vAx=aux; vN0=normal; vRs=normalMatrix*mat3(skinMatrix);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tSc; uniform vec4 uEye; varying vec4 vBp,vAx; varying vec3 vN0; varying mat3 vRs; vec3 rG; float rAO,rH,rEye,rWet;
vec4 tri(vec3 p,vec3 w,out vec3 g){ vec4 a=texture2D(tSc,p.zy),b=texture2D(tSc,p.xz),c=texture2D(tSc,p.xy); vec2 A=a.xy*2.-1.,B=b.xy*2.-1.,C=c.xy*2.-1.; g=vec3(0.,A.y,A.x)*w.x+vec3(B.x,0.,B.y)*w.y+vec3(C.xy,0.)*w.z; return a*w.x+b*w.y+c*w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
 rEye=step(vBp.w,-.5); rWet=vAx.w; rAO=vAx.x; rG=vec3(0.); rH=.6; float det=max(vBp.w,0.);
 if(rEye<.5){ vec3 w=pow(abs(vN0),vec3(4.)); w/=w.x+w.y+w.z; vec3 g1,g2; vec4 a=tri(vBp.xyz*.36,w,g1);
  ${low ? 'vec4 b=a; g2=vec3(0.);' : 'vec4 b=tri(vBp.xyz*.085+.37,w,g2);'}
  vec4 k=texture2D(tSc,vec2(vBp.z*.21,vBp.y*.035+abs(vBp.x)*.03)); float wr=(k.b-.6)*vAx.z; // creases run round the body
  float st=smoothstep(-.03,.13,vAx.y+(b.a-.5)*1.1+(a.b-.6)*.1)*step(-.98,vAx.y); vec3 em=mix(vec3(.80,.20,.035),vec3(.95,.42,.09),smoothstep(.2,.8,vAx.y+b.a*.4)); diffuseColor.rgb=mix(diffuseColor.rgb,em,st*.93);
  rH=a.b; float mot=(b.a-.5)*.65; diffuseColor.rgb*=mix(1.,(.5+.72*a.b)*(1.+mot)*(1.+wr*.5),det); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,.9,.72),smoothstep(.5,.75,b.a)*.5*det);
  rG=(g1*.8+g2*.36+vec3(0.,0.,(k.x*2.-1.)*.55*vAx.z))*det; diffuseColor.rgb*=mix(.55,1.,rAO); }
 else { vec3 e=normalize(vBp.xyz); e.xy-=uEye.xy*step(0.,e.z)*vec2(1.,1.); float d=length(e.xy)+step(e.z,0.)*2., an=atan(e.y,e.x); float fib=.75+.25*sin(an*31.+sin(an*7.)*2.)*smoothstep(.2,.6,d); vec3 iris=mix(vec3(1.,.62,.08),vec3(.85,.2,.02),smoothstep(.34,.8,d))*fib; float pu=uEye.z;
  vec3 c=mix(vec3(.004),iris,smoothstep(pu,pu+.05,d)); c=mix(c,vec3(.03,.012,.01),smoothstep(.76,.84,d)); c=mix(c,vec3(.34,.2,.1),smoothstep(.88,.97,d)); diffuseColor.rgb=c; rAO=1.; rWet=1.; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.86,.5,rH*rH),.2,rWet); if(rEye>.5) roughnessFactor=.06; roughnessFactor=mix(roughnessFactor,.8,smoothstep(60.,160.,length(vViewPosition))*(1.-rWet));')
      .replace('#include <normal_fragment_maps>', 'if(rEye<.5){ vec3 q=rG-vN0*dot(rG,vN0); normal=normalize(normal+vRs*q*faceDirection); }')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
 ${bake ? '' : 'reflectedLight.indirectDiffuse*=rAO; reflectedLight.indirectSpecular*=rAO;'} reflectedLight.directSpecular*=mix(.25,1.,rAO);
 float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); reflectedLight.indirectDiffuse*=1.3; reflectedLight.indirectDiffuse+=diffuseColor.rgb*(fr*vec3(.5,.62,.9)+vec3(.06,.07,.09))*rAO*(1.-rEye); // soft sky sheen keeps the dark back readable
 if(rEye>.5){ reflectedLight.indirectDiffuse+=diffuseColor.rgb*.55; vec3 hv=normalize(normalize(vViewPosition)+normalize(vec3(-.35,.75,.55))); reflectedLight.directSpecular+=vec3(1.6)*smoothstep(.985,.995,dot(normal,hv)); }`); };
  return m;
}

/* ============================== particles ============================== */
class Dust {
  constructor(n, sun) { this.n = n; this.k = 0; this.live = 0; this.d = new Float32Array(n * 13); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.a.usage = this.b.usage = THREE.DynamicDrawUsage; g.setAttribute('ia', this.a); g.setAttribute('ib', this.b); g.instanceCount = n;
    const tx = dataTex(96, 96, (u, v) => { const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y), H = (p, q) => tileFbm(p, q, 4, 4, 3), h = H(u, v), nx = (H(u - .01, v) - H(u + .01, v)) * 9 + x * .7, ny = (H(u, v - .01) - H(u, v + .01)) * 9 + y * .7; return [clamp(nx * .5 + .5), clamp(ny * .5 + .5), 0, clamp((1 - r) * 1.5 + (h - .5) * 1.6) * smoothstep(1, .75, r)]; }, { repeat: false });
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...fogUniforms(), t: { value: tx }, L: { value: sun } }, vertexShader: `attribute vec4 ia,ib; varying vec2 u; varying vec3 q,Lv;
#include <fog_pars_vertex>
uniform vec3 L; void main(){ u=position.xy*.5+.5; q=vec3(ib.x,ib.z,ib.w); float c=cos(ib.y),s=sin(ib.y); vec4 mvPosition=viewMatrix*vec4(ia.xyz,1.); mvPosition.xy+=mat2(c,s,-s,c)*position.xy*ia.w; Lv=(viewMatrix*vec4(L,0.)).xyz; Lv.xy=mat2(c,-s,s,c)*Lv.xy; gl_Position=ib.x<=0.?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 u; varying vec3 q,Lv; uniform sampler2D t;
#include <common>
#include <fog_pars_fragment>
void main(){ vec4 p=texture2D(t,u); float a=smoothstep(q.y*.5,q.y*.5+.8,p.a)*q.x*smoothstep(1.5,9.,length(vFogView)); if(a<.004) discard; vec3 n=vec3(p.xy*2.-1.,.45); float l=smoothstep(-.5,1.,dot(normalize(n),Lv)); vec3 c=mix(vec3(.62,.3,.16),vec3(1.,.95,.9),q.z)*(vec3(.55,.5,.6)+vec3(1.9,1.25,.75)*l); gl_FragColor=vec4(c,a);
#include <fog_fragment>
}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; this.mesh.visible = false; }
  emit(x, y, z, vx, vy, vz, s0, s1, life, al, white = 0, floor = -1e4) { const o = (this.k++ % this.n) * 13, d = this.d; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = s0; d[o + 7] = s1; d[o + 8] = d[o + 9] = life; d[o + 10] = al; d[o + 11] = white; d[o + 12] = floor; }
  update(dt) { const d = this.d, A = this.a.array, B = this.b.array, f = Math.exp(-1.7 * dt), fy = Math.exp(-1.0 * dt); let live = 0; for (let i = 0; i < this.n; i++) { const o = i * 13, j = i * 4; if (d[o + 8] <= 0) { B[j] = 0; continue; } live++; d[o + 8] -= dt; d[o + 3] *= f; d[o + 5] *= f; d[o + 4] *= fy; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; const t = clamp(1 - d[o + 8] / d[o + 9]), q = 1 - t; A[j] = d[o]; A[j + 1] = d[o + 1]; A[j + 2] = d[o + 2]; A[j + 3] = lerp(d[o + 6], d[o + 7], 1 - q * q); A[j + 1] = Math.max(A[j + 1], d[o + 12] + A[j + 3] * .72); B[j] = d[o + 8] <= 0 ? 0 : d[o + 10] * smoothstep(0, .05, t) * q; B[j + 1] = i * 2.4 + t * (i & 1 ? .5 : -.5); B[j + 2] = t; B[j + 3] = d[o + 11]; } if (live || this.live) this.a.needsUpdate = this.b.needsUpdate = true; this.live = live; this.mesh.visible = live > 0; }
}
class Rocks {
  constructor(n, bake) { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .75 + .5 * Math.abs(noise2(p.getX(i) * 2.1 + 4, p.getY(i) * 2.3 + p.getZ(i))); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .8, p.getZ(i) * k); } g.computeVertexNormals(); this.m = new THREE.MeshStandardMaterial({ color: 0x7a4128, roughness: .95 }); if (bake) this.m.onBeforeCompile = s => litPatch(s, bake); this.mesh = new THREE.InstancedMesh(g, this.m, n); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.visible = false; this.n = n; this.k = 0; this.d = new Float32Array(n * 10); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.p = V(); this.s = V(); }
  emit(x, y, z, vx, vy, vz, size, life) { const o = (this.k++ % this.n) * 10, d = this.d; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = size; d[o + 7] = life; d[o + 8] = y; d[o + 9] = 0; }
  update(dt) { let c = 0; const d = this.d; for (let i = 0; i < this.n; i++) { const o = i * 10; if (d[o + 7] <= 0) continue; d[o + 7] -= dt; d[o + 4] -= 14 * dt; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; if (d[o + 1] < d[o + 8] && d[o + 4] < 0) { d[o + 1] = d[o + 8]; d[o + 4] *= -.42; d[o + 3] *= .62; d[o + 5] *= .62; } d[o + 9] += dt * Math.hypot(d[o + 3], d[o + 5]) * 1.4; const s = d[o + 6] * smoothstep(0, .35, d[o + 7]); this.Q.setFromEuler(this.E.set(d[o + 9], i, d[o + 9] * .7)); this.M.compose(this.p.set(d[o], d[o + 1] + s * .4, d[o + 2]), this.Q, this.s.setScalar(s)); this.mesh.setMatrixAt(c++, this.M); } if (c) this.mesh.instanceMatrix.needsUpdate = true; this.mesh.count = c; this.mesh.visible = c > 0; }
}

/* ============================== route ============================== */
/** world-space path: out of the open desert on the left, down the middle of the road, off into the right-hand alcove */
function route(track, F, at) {
  const ds = .5, U0 = at.enter, UR = at.road, UX = at.exit, S0 = at.s, P = [], fr = track.frame(S0), hd = s => { track.frame(s, fr); return Math.atan2(fr.tan.x, fr.tan.z); };
  // heading offset (+ = turned toward his left/-d ... rotation.y grows to +x = left of travel)
  const n0 = U0 / ds, n1 = UR / ds, n2 = UX / ds, X = new Float32Array(n0 + n1 + n2 + 1), Y = X.slice(), Z = X.slice(), A = X.slice(), S = X.slice(), D = X.slice();
  for (let i = 0; i <= n1; i++) { const s = S0 + i * ds; track.frame(s, fr); X[n0 + i] = fr.pos.x; Z[n0 + i] = fr.pos.z; A[n0 + i] = hd(s); }
  { let x = X[n0], z = Z[n0]; const h0 = A[n0]; for (let i = n0 - 1; i >= 0; i--) { const u = i / n0, a = h0 - at.turnIn * smoothstep(1, .34, u); x -= Math.sin(a) * ds; z -= Math.cos(a) * ds; X[i] = x; Z[i] = z; A[i] = a; } }
  { let x = X[n0 + n1], z = Z[n0 + n1]; for (let i = 1; i <= n2; i++) { const u = i / n2, k = n0 + n1 + i, a = hd(S0 + UR + i * ds * .93) - at.turnOut * smoothstep(0, .38, u) * smoothstep(1, .55, u); x += Math.sin(a) * ds; z += Math.cos(a) * ds; X[k] = x; Z[k] = z; A[k] = a; } }
  for (let i = 1; i < A.length; i++) while (A[i] - A[i - 1] > PI) A[i] -= TAU; for (let i = 1; i < A.length; i++) while (A[i] - A[i - 1] < -PI) A[i] += TAU;
  const len = (A.length - 1) * ds; return { X, Y, Z, A, len, u0: U0, u1: U0 + UR, at(u, o) { const f = clamp(u / ds, 0, A.length - 1.001), i = f | 0, t = f - i; o.x = X[i] + (X[i + 1] - X[i]) * t; o.z = Z[i] + (Z[i + 1] - Z[i]) * t; o.a = A[i] + (A[i + 1] - A[i]) * t; return o; }, head(u) { const f = clamp(u / ds, 0, A.length - 1.001), i = f | 0; return A[i] + (A[i + 1] - A[i]) * (f - i); } };
}

/* ============================== actor ============================== */
export async function buildRex(ctx) {
  const { track, root, quality = 'high' } = ctx, low = quality === 'low', k = low ? 2.05 : quality === 'medium' ? 1.75 : 1, bake = ctx.bake ?? null, F = ctx.fields ?? ctx.F ?? new Fields(track), sun = ctx.sunDir ?? bake?.sun ?? V(-.65, .345, .76).normalize(), T0 = performance.now();
  const { B, list } = skeleton(), f = bodyField(), parts = [], cnt = [];
  for (const [mn, mx, h, y] of [[[-7.3, 6.9, -5.3], [7.3, 18, 10.7], .36], [[-2.9, 10.3, -23], [2.9, 16.8, -4.95], .3], [[2.5, -.15, -3.3], [7.4, 7.2, 4.4], .215, 1], [[-7.4, -.15, -3.3], [-2.5, 7.2, 4.4], .215], [[-2.7, 11, 10.4], [2.7, 20.4, 13.35], .22, 1], [[-2.6, 12.6, 13.1], [2.6, 20.8, 21.6], .152, 1]]) { parts.push(skinPart(nets(f, mn, mx, h * k), B, f)); cnt.push(parts.at(-1).index.count / 3 | 0); if (y) await pause(); }
  { const a = armField(); for (const s of [1, -1]) parts.push(skinPart(nets(a, s > 0 ? [1.5, 9, 7] : [-3.6, 9, 7], s > 0 ? [3.6, 12.6, 10.3] : [-1.5, 12.6, 10.3], .105 * k), B, f, 'arm')); } await pause();
  const geom = mergeGeometries([...parts, ...extras(B, low)]); parts.length = 0; geom.computeBoundingSphere();
  const U = { tSc: { value: scaleTex() }, uEye: { value: new THREE.Vector4(0, 0, .3, 0) } }, mat = skinMaterial(bake, low, U), mesh = new THREE.SkinnedMesh(geom, mat); mesh.name = 'rex'; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.add(B.root); B.root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  const group = new THREE.Group(); group.name = 'rexGroup'; group.add(mesh); root.add(group); const dust = new Dust(low ? 40 : 72, sun), rocks = new Rocks(low ? 22 : 46, bake); root.add(dust.mesh, rocks.mesh);
  // soft contact patches: he stays grounded beyond the reach of the sun's shadow map
  const blobG = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), blob = new THREE.InstancedMesh(blobG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u; varying float d; void main(){u=uv*2.-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u; varying float d; void main(){float r=1.-smoothstep(.1,1.,length(u));gl_FragColor=vec4(.035,.02,.03,r*r*mix(.5,.95,smoothstep(70.,150.,d)));}' }), 3); blob.frustumCulled = false; blob.renderOrder = 4; root.add(blob);

  const L = track.length, at = { s: .2515 * L, enter: 74, road: 72, exit: 56, turnIn: 116 * DEG, turnOut: 46 * DEG }, R = route(track, F, at), sC = at.s + 32, uC = R.u0 + 32; // meet the player here
  const feet = [1, -1].map((s, i) => ({ s, i, p: V(), from: V(), to: V(), a: 0, fa: 0, ta: 0, swing: false, off: i * .5, hip: V(), sd: 0, ss: 0, h: 0, pr: 0 })), obs = [], pool = Array.from({ length: 4 }, () => ({ s: 0, d: 0, r: 1.6 })), o1 = { x: 0, z: 0, a: 0 }, o2 = { x: 0, z: 0, a: 0 };
  const st = { u: 0, v: 0, ph: .4, on: false, roar: 0, roarT: -1, roared: false, yaw: 0, yawV: 0, pitch: 0, jaw: 0, y: 0, yv: 0, ty: 0, tv: 0, tx: 0, txv: 0, blink: 1, blinkT: 2, side: -1, pass: false, look: 0, gap: 999, gy: 0, lean: 0, sway: 0, tail: [0, 0, 0, 0, 0, 0, 0], fresh: true };
  const SW = .4, LAT = 6.05, SC = 1.18, l1 = V(...HIP).distanceTo(V(...KNEE)), l2 = V(...KNEE).distanceTo(V(...ANK)), l3 = V(...ANK).distanceTo(V(...MTP)), bind = [1, -1].map(s => { const m = p => V(p[0] * s, p[1], p[2]); return { a: m(KNEE).sub(m(HIP)).normalize(), b: m(ANK).sub(m(KNEE)).normalize(), c: m(MTP).sub(m(ANK)).normalize() }; });
  const ground = (x, z) => { const n = F.near(x, z); if (!n) return 0; const y0 = F.height(x, z), rd = smoothstep(11.5, 9.2, n.dist); if (rd <= 0) return y0; const i = n.i, P = track.P[i], q = P.y + track.R[i].y * n.lat + track.T[i].y * ((x - P.x) * track.T[i].x + (z - P.z) * track.T[i].z); return lerp(y0, q + .03, rd); };
  const api = { onRoar: null, onStep: null, info: { sStart: track.wrap(at.s - 25), sEnd: track.wrap(at.s + at.road + 30), sMeet: sC }, debug: { group, mesh, B, st, feet, R, at, tris: geom.index.count / 3, buildMs: 0, cnt, dust, rocks }, update, obstacles, dispose };
  const plant = u => { for (const f of feet) { const p = ((st.ph + f.off) % 1 + 1) % 1; const d = p < SW ? ((SW - p) + (1 - SW) / 2) : (.5 - (p - SW) / (1 - SW)) * (1 - SW); target(f, u + d * 14, f.p); f.a = f.ta; f.from.copy(f.p); f.to.copy(f.p); f.fa = f.a; f.swing = false; } };
  function target(f, u, out) { R.at(u, o2); f.ta = o2.a; const c = Math.cos(o2.a), s = Math.sin(o2.a); out.set(o2.x + c * LAT * f.s, 0, o2.z - s * LAT * f.s); out.y = ground(out.x, out.z); }
  function reset() { st.fresh = true; st.u = 0; st.v = 0; st.ph = .4; st.on = st.pass = st.roared = false; st.roarT = -1; st.yaw = st.yawV = 0; plant(0); st.gy = (feet[0].p.y + feet[1].p.y) / 2; }
  reset();
  function impact(f, near) { const hard = clamp(.45 + st.v / 22), N = low ? 6 : 11; st.yv -= 1.5 * hard; st.tv += .5 * hard; const c = Math.cos(f.a), s = Math.sin(f.a), x = f.p.x + s * .9, z = f.p.z + c * .9, y = f.p.y;
    if (near) { for (let i = 0; i < N; i++) { const a = i / N * TAU + Math.random() * .5, q = 1.3 + Math.random() * .5, v = 5.5 + Math.random() * 4; dust.emit(x + Math.cos(a) * q, y + .35, z + Math.sin(a) * q, Math.cos(a) * v, .7 + Math.random() * 1.3, Math.sin(a) * v, .55, 1.9 + Math.random() * 1.3, .9 + Math.random() * .8, .42 * hard, 0, y); }
      const K = low ? 5 : 11; for (let i = 0; i < K; i++) { const a = Math.random() * TAU, q = 1.6 + Math.random() * 1.6, v = 1.5 + Math.random() * 4.5; rocks.emit(x + Math.cos(a) * q, y + .04, z + Math.sin(a) * q, Math.cos(a) * v, 3 + Math.random() * 5.5 * hard, Math.sin(a) * v, .06 + Math.random() ** 2 * .24, 1.3 + Math.random() * .7); } }
    api.onStep?.(clamp(1 - Math.abs(st.gap) / 260) * hard); }
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), qd = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), a = V(), b = V(), c = V(), d = V(), kn = V(), tm = V(), M = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), S1 = V(1, 1, 1), YA = V(0, 1, 0);
  const setR = (n, x, y, z) => B[n].quaternion.setFromEuler(e1.set(x, y, z));
  /** hip->knee->ankle->toe-base. foot point in group space, met = lean of the metatarsus behind vertical, toe = pitch of the toes */
  function leg(f, foot, yaw, met, toe) {
    const s = f.s, bn = bind[f.i]; a.copy(f.hip); const cy = Math.cos(yaw), sy = Math.sin(yaw), back = -Math.sin(met) * l3, upy = Math.cos(met) * l3, inn = -.2 * s; b.set(foot.x + inn * cy + back * sy, foot.y + upy, foot.z - inn * sy + back * cy); // ankle
    d.copy(b).sub(a); let D = d.length(); const mx = (l1 + l2) * .985; if (D > mx) { b.copy(a).addScaledVector(d, mx / D); d.copy(b).sub(a); D = mx; } d.divideScalar(D); const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(.01, l1 * l1 - x * x));
    kn.set(.3 * s, .12, 1); kn.addScaledVector(d, -kn.dot(d)).normalize().multiplyScalar(h).addScaledVector(d, x).add(a);
    qa.setFromUnitVectors(bn.a, tm.copy(kn).sub(a).normalize()); qb.setFromUnitVectors(bn.b, tm.copy(b).sub(kn).normalize()); qc.setFromUnitVectors(bn.c, tm.copy(foot).sub(b).normalize());
    const T = B['th' + s]; T.position.copy(a); T.quaternion.copy(qa); B['sh' + s].quaternion.copy(qa).invert().multiply(qb); B['mt' + s].quaternion.copy(qb).invert().multiply(qc); qd.setFromEuler(e1.set(toe, yaw, 0)); B['to' + s].quaternion.copy(qc).invert().multiply(qd); }
  function spring(x, v, tx, w, z, dt) { const n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; for (let i = 0; i < n; i++) { v += (w * w * (tx - x) - 2 * z * w * v) * h; x += v * h; } sp[0] = x; sp[1] = v; } const sp = [0, 0];

  function update(dt, t, pl) {
    dt = Math.min(dt, .1); const pv = Math.max(12, pl?.speed ?? 65), ps = pl ? pl.s : track.wrap(sC - 640 + (t * 65) % 1500), ahead = track.delta(ps, at.s), toC = track.delta(ps, sC);
    if (!dt) { group.visible = blob.visible = Math.abs(ahead) < (ctx.quality === 'low' ? 470 : 760); return; } // a second view only looks: he walks to the first player's clock
    if (!st.on) { if (ahead > 0 && ahead < clamp(pv * 8.6, 380, 620) - 40) { st.on = true; st.pass = false; const u = clamp(uC + 6 - 14.5 * toC / pv, 0, 34); if (u > 1) { st.u = u; st.v = 11; st.fresh = true; plant(u); st.gy = (feet[0].p.y + feet[1].p.y) / 2; } } else if (st.u > 0 && (ahead > 640 || ahead < -520)) reset(); } else if (ahead > 700 || ahead < -520) reset();
    const show = Math.abs(ahead) < (ctx.quality === "low" ? 470 : 760); group.visible = blob.visible = show; mesh.castShadow = Math.abs(ahead) < 130; if (!show) { dust.update(dt); rocks.update(dt); return; }
    const gap = toC - (uC - st.u); st.gap = gap; if (gap < -14) st.pass = true; const tc = gap / Math.max(12, pv - st.v);
    // roar once, about 3.4 s before they meet: still in three-quarter view, filling the road
    if (st.on && !st.roared && gap > 0 && tc < 3.3) { st.roared = true; st.roarT = 0; api.onRoar?.(); } if (st.roarT >= 0) { st.roarT += dt; if (st.roarT > 2.1) st.roarT = -1; } const rw = st.roarT >= 0 ? smoothstep(0, .28, st.roarT) * smoothstep(2.1, 1.55, st.roarT) : 0; st.roar = damp(st.roar, rw, 14, dt);
    // pace: reach the meeting point together with the player
    let want = 0; if (st.on) { want = st.pass ? 11 : clamp((uC - st.u) / Math.max(.4, toC / pv), 5.5, 20); if (!st.pass && st.u > R.u1 - 8) want = 2; want *= 1 - st.roar * .32 * smoothstep(17, 13, want); want *= smoothstep(R.len, R.len - 9, st.u); } st.v = damp(st.v, want, 2.4, dt); if (st.v < .05 && !want) st.v = 0;
    const stride = SC * lerp(9.5, 17, smoothstep(4, 20, st.v)), w = smoothstep(0, 4, st.v); st.u = Math.min(R.len, st.u + st.v * dt); let dph = st.v * dt / stride; if (st.v < 1.2 && (feet[0].swing || feet[1].swing)) dph = Math.max(dph, dt * .5); st.ph = (st.ph + dph) % 1;
    R.at(st.u, o1); const ca = Math.cos(o1.a), sa = Math.sin(o1.a), ph = st.ph;
    // feet: planted in world space for the whole stance
    for (const f of feet) { const p = (ph + f.off) % 1; if (p < SW) { if (!f.swing && (st.v > .3 || p > .02)) { f.swing = true; f.from.copy(f.p); f.fa = f.a; } if (f.swing) { const k = p / SW, e = k * k * k * (k * (k * 6 - 15) + 10), e2 = lerp(e, k, .25); target(f, st.u + ((SW - p) + (1 - SW) * .46) * stride, f.to); while (f.ta - f.fa > PI) f.fa += TAU; while (f.fa - f.ta > PI) f.fa -= TAU; f.p.lerpVectors(f.from, f.to, e2); f.a = lerp(f.fa, f.ta, e2); f.h = Math.sin(PI * Math.pow(k, .8)) * lerp(1.7, 2.5, w); f.pr = k; } }
      else { if (f.swing) { f.swing = false; f.p.copy(f.to); f.a = f.ta; f.h = 0; impact(f, Math.abs(gap) < 420); } f.pr = (p - SW) / (1 - SW); } }
    st.gy = damp(st.gy, (feet[0].p.y + feet[1].p.y) / 2, 5, dt); group.position.set(o1.x, st.gy, o1.z); group.rotation.y = o1.a; group.scale.setScalar(SC);
    spring(st.y, st.yv, 0, 9, .32, dt); st.y = clamp(sp[0], -.4, .3); st.yv = sp[1]; spring(st.ty, st.tv, 0, 5, .22, dt); st.ty = sp[0]; st.tv = sp[1];
    const c2 = Math.cos(4 * PI * (ph - SW - .07)), c1 = Math.cos(TAU * (ph - .7)), cf = Math.cos(TAU * (ph - SW)), br = Math.sin(t * 1.5), R1 = st.roar, tr = R1 * Math.sin(t * 34) * .5 + R1 * Math.sin(t * 47 + 1) * .5, turn = R.head(st.u + 7 * SC) - o1.a, acc = clamp((want - st.v) * .02, -.05, .05);
    const pel = B.pelvis; pel.position.set(c1 * .5 * w, 13.6 - .42 - c2 * .26 * w + st.y + br * .04, 0); setR('pelvis', acc + .012 * c2 * w - R1 * .05, -cf * .075 * w, c1 * .045 * w - turn * .12); const pq = pel.quaternion;
    for (const f of feet) { f.hip.set(HIP[0] * f.s, HIP[1] - 13.6, HIP[2]).applyQuaternion(pq).add(pel.position); const dx = f.p.x - o1.x, dz = f.p.z - o1.z; c.set((dx * ca - dz * sa) / SC, (f.p.y - st.gy) / SC + f.h + MTP[1], (dx * sa + dz * ca) / SC); let met, toe; if (f.swing) { const k = f.pr; met = k < .42 ? lerp(-8, 88, smoothstep(0, .42, k)) : lerp(88, 44, smoothstep(.42, .97, k)); toe = k < .3 ? lerp(.32, .95, smoothstep(0, .3, k)) : k < .82 ? lerp(.95, -.28, smoothstep(.3, .82, k)) : lerp(-.28, 0, smoothstep(.82, 1, k)); } else { const k = f.pr; met = lerp(44, 34, smoothstep(0, .35, k)); met = lerp(met, -8, smoothstep(.45, 1, k)); toe = smoothstep(.86, 1, k) * .32 * w; if (w < 1) met = lerp(34, met, w); } leg(f, c, f.a - o1.a, met * DEG, toe); }
    // look: swing round to the player, hold the same shoulder while they are right behind
    let ly = 0, lp = 0, want2 = 0; if (pl && !st.noLook && st.on && gap < 460 && gap > -260) { const dx = pl.pos.x - o1.x, dz = pl.pos.z - o1.z; let y = Math.atan2(dx, dz) - o1.a; y -= TAU * Math.round(y / TAU); if (Math.abs(y) > 2.6) y = st.side * Math.abs(y); else st.side = Math.sign(y) || -1; ly = clamp(y, -2.12, 2.12); const dist = Math.hypot(dx, dz); lp = clamp(Math.atan2(17, dist), 0, .5); want2 = gap > 0 ? smoothstep(24, 60, gap) : .8; if (!st.pass && gap < 40) ly *= .55 + want2 * .45; } st.look = damp(st.look, want2, 3, dt);
    spring(st.yaw, st.yawV, ly * Math.max(.25, st.look), 3.6, .85, dt); st.yaw = clamp(sp[0], -2.2, 2.2); st.yawV = sp[1]; st.pitch = damp(st.pitch, lp * st.look, 3, dt); const Yw = st.yaw, idl = Math.sin(t * .7) * .03, bobN = Math.cos(4 * PI * (ph - SW - .16)) * w;
    setR('spine', -.01 * c2 * w - R1 * .03, cf * .045 * w + turn * .3 + Yw * .06, -c1 * .025 * w); setR('chest', br * .008 - R1 * .06 + .012 * bobN, cf * .05 * w + turn * .4 + Yw * .1, -c1 * .02 * w); B.chest.scale.setScalar(1 + br * .006 + R1 * .03);
    const up = R1 * .2 + Math.abs(Yw) * .04; setR('neck0', .05 - up * 1.1 + bobN * .03 + idl * .4, Yw * .2 + turn * .2, -Yw * .03); setR('neck1', .06 - up * .7 + bobN * .02, Yw * .2, 0); setR('neck2', .06 - up * .1 - bobN * .01, Yw * .19, 0);
    // head keeps its own bearing so the gaze is steady while the body rolls underneath
    qa.copy(pel.quaternion).multiply(B.spine.quaternion).multiply(B.chest.quaternion).multiply(B.neck0.quaternion).multiply(B.neck1.quaternion).multiply(B.neck2.quaternion).invert(); qb.setFromEuler(e1.set(st.pitch * .9 - R1 * .3 + bobN * .018 + tr * .014 + .05 + idl * .5, Yw * 1.0, Math.sin(t * .6) * .03 + Yw * .05 + tr * .012)); B.head.quaternion.copy(qa).multiply(qb);
    const jt = R1 * (47 + tr * 3) + 2 + Math.max(0, br) * 3.2 * (1 - R1) + Math.max(0, -bobN) * 1.5; st.jaw = damp(st.jaw, jt, 16, dt); setR('jaw', st.jaw * DEG - OPEN, 0, 0); setR('crest', R1 * .5 + Math.sin(t * 2.2) * .03 + bobN * .04, 0, 0); setR('tongue', -R1 * .12 + tr * .05 * R1 + .05, Math.sin(t * 9) * .06 * R1, 0);
    st.blinkT -= dt; if (st.blinkT < 0) st.blinkT = 2.2 + (Math.sin(t * 13.7) + 1) * 1.3; const bl = st.blinkT < .24 ? Math.sin(st.blinkT / .24 * PI) : 0, lid = -.3 + bl * 1.2 + R1 * .12; for (const s of [1, -1]) { b.set(Math.cos(EYE_YAW * s), 0, -Math.sin(EYE_YAW * s)); B['lid' + s].quaternion.setFromAxisAngle(b, lid); } U.uEye.value.set(clamp((ly - Yw) * .5, -.14, .14), -.02 - st.pitch * .1, .3 - R1 * .1, 0);
    // tail follows the path he walked, then lags, lashes and bounces
    st.sway = (st.sway + dt * (2.1 + R1 * 2.6)) % TAU; // added up, never time * speed: that jumps whenever the speed changes
    let hp = o1.a; for (let i = 0; i < 7; i++) { const hh = R.head(st.u - (3 + i * 2.9) * SC), dy = clamp(hh - hp, -.24, .24); hp = hh; const lag = Math.sin(TAU * (ph - .16 - i * .085)) * (.045 + i * .008) * w, lash = Math.sin(st.sway - i * .6) * (.012 + i * .009) * (1 + R1 * .8), side = st.fresh ? dy + lag : damp(st.tail[i], dy + lag, 7, dt); st.tail[i] = side; setR('tail' + i, (i < 2 ? -.01 : .012) + st.ty * .05 * (1 + i * .25) + Math.cos(4 * PI * (ph - SW) - i * .7) * .014 * w + R1 * .03 - acc * .4, side + lash + (i ? 0 : cf * .06 * w), 0); } st.fresh = false;
    for (const s of [1, -1]) { setR('ua' + s, .1 + Math.sin(t * 1.7 + s) * .06 + st.y * .5 - R1 * .35 + cf * s * .08 * w, 0, R1 * .25 * s); setR('fa' + s, -.12 - R1 * .3 + Math.sin(t * 2.3 + s * 2) * .08 + st.y * .6, 0, 0); }
    // contact patches
    for (const f of feet) { const q = clamp(1 - f.h * .22), z = 5.2 - q; M.compose(a.set(f.p.x + Math.sin(f.a) * .9, f.p.y + .05, f.p.z + Math.cos(f.a) * .9), Q0.setFromAxisAngle(YA, f.a), S1.set(z, 1, z + 1.2)); blob.setMatrixAt(f.i, M); } M.compose(a.set(o1.x + sa * 2 - sun.x * 5, st.gy + .06, o1.z + ca * 2 - sun.z * 5), Q0.setFromAxisAngle(YA, o1.a), S1.set(15, 1, 30)); blob.setMatrixAt(2, M); blob.instanceMatrix.needsUpdate = true;
    if (R1 > .5 && Math.abs(gap) < 420 && Math.random() < dt * 20) { a.set(0, -.8 * SC, 6.3 * SC).applyQuaternion(B.head.getWorldQuaternion(qa)); B.head.getWorldPosition(b); c.set(0, -.12, 1).applyQuaternion(qa); dust.emit(b.x + a.x, b.y + a.y, b.z + a.z, c.x * 17, c.y * 17, c.z * 17, .4, 2.6, .75, .2, 1); }
    dust.update(dt); rocks.update(dt);
  }
  const nr = {};
  /** feet in track space. The outer guard post keeps cars on the inside, never squeezed between a foot and the road edge */
  function obstacles() { obs.length = 0; if (!group.visible || !st.on && st.u < 1) return obs; let n = 0; for (const f of feet) { const x = f.p.x + Math.sin(f.a) * .9, z = f.p.z + Math.cos(f.a) * .9, q = F.near(x, z, nr); if (!q || Math.abs(q.lat) > 10.2) continue; const o = pool[n++], g = pool[n++]; g.s = o.s = track.wrap(q.s); o.d = q.lat; g.d = q.lat + Math.sign(q.lat) * 2.3; if (Math.abs(q.lat) > 3) obs.push(g); obs.push(o); } return obs; }
  function dispose() { root.remove(group, dust.mesh, rocks.mesh, blob); geom.dispose(); mat.dispose(); mesh.skeleton.dispose(); dust.mesh.geometry.dispose(); dust.m.dispose(); rocks.mesh.geometry.dispose(); rocks.m.dispose(); rocks.mesh.dispose(); blobG.dispose(); blob.material.dispose(); blob.dispose(); }
  api.debug.buildMs = performance.now() - T0; return api;
}
