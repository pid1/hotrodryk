// The lap: gate and cabins -> down into the great pit -> container canyon and the giant pipe -> sand mountains -> demolition corner ->
// up the steel viaduct, through the unfinished tower -> THE LEAP -> new road and rollers -> gate.
import * as THREE from 'three';
/** plan view, metres: x east, z south. Heights come from HEIGHTS, by fraction of the lap. */
const PLAN = [[-330, 0], [-150, 0], [60, 0], [270, 0], [440, 30], [545, 140], [575, 290], [540, 440], [560, 580], [520, 715], [400, 800], [240, 815], [80, 790], [-60, 730], [-200, 720], [-330, 775], [-480, 800], [-625, 745], [-715, 620], [-735, 460], [-735, 280], [-735, 100], [-735, -70], [-715, -215], [-630, -305], [-510, -310], [-430, -220], [-410, -90]];
/** [fraction of lap, height]. Smooth in between, flat at each end of a slope. */
export const HEIGHTS = [[0, 0], [.105, 0], [.205, -21], [.262, -21], [.345, 0], [.53, 0], [.5601, 1.2], [.692, 40], [.7075, 42], [.716, 42], [.768, 20.5], [.81, 13], [.885, 0], [1, 0]];
/** where things are, as fractions of the lap */
export const Z = { pit0: .105, pitA: .195, pitB: .268, pit1: .345, yard0: .352, pipe0: .428, pipe1: .446, sand0: .458, sand1: .55, demo: .5735, climb0: .587, frame0: .648, lip: .7165, gap1: .7265, land1: .877, road0: .885, road1: .962 };
const ease = t => t * t * (3 - 2 * t);
export function heightAt(f) { f = ((f % 1) + 1) % 1; const H = HEIGHTS; for (let i = 1; i < H.length; i++) if (f <= H[i][0]) { const [a, y0] = H[i - 1], [b, y1] = H[i], n = H.length, sl = k => { const p = H[Math.max(0, k - 1)], q = H[k], r = H[Math.min(n - 1, k + 1)], u = (q[1] - p[1]) / Math.max(1e-6, q[0] - p[0]), v = (r[1] - q[1]) / Math.max(1e-6, r[0] - q[0]); return u * v <= 0 ? 0 : 2 * u * v / (u + v); }, w = b - a, t = (f - a) / w, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * w * sl(i - 1) + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * w * sl(i); } return 0; }
export function route() {
  const c = new THREE.CatmullRomCurve3(PLAN.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal'); c.arcLengthDivisions = 3000; const L = c.getLength(), off = c.getLengths().at(Math.round(3000 * 1.75 / PLAN.length)) / L, n = 110, out = [];
  // height also adds a little length; a few rounds of correction keep fractions honest
  for (let i = 0; i < n; i++) { const f = i / n, p = c.getPointAt((f + off) % 1); out.push([p.x, heightAt(f), p.z]); } return out;
}
