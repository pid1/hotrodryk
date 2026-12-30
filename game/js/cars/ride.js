// How a car sits on the road: the body follows the ground under its four wheels and leans on its springs, the wheels stay planted. No rendering here.
import * as THREE from 'three';
import { rampProfile } from '../lib/road.js';
const F = { pos: new THREE.Vector3(), tan: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3() }, B = new THREE.Matrix4(), X = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = [0, 1, 2, 3].map(() => new THREE.Vector3()), I = new THREE.Matrix4(), H = [0, 0, 0, 0];
const ROAD = .02, RAMP = .03, LIP = 1.4; // height of the drawn road and ramps over the track line (lib/road.js); how steep the ramp profile is at its lip
const cap = (x, m) => Math.max(-m, Math.min(m, x));
/**
 * Places car.group and its wheels. c = the car in race.js, f = track.frame(c.s), k = race.tumble(c) (stunts, spins, smashes).
 * In the air the body follows c.pitch and c.roll. Taking off and touching down blend, so nothing jumps.
 */
export function settle(car, c, race, f, k, dt, t) {
  const g = car.group, T = race.track, W = car.contact, max = car.wheelTravel, R = car.ride ??= { air: null, pitch: 0, roll: 0, p: 0, r: 0, hang: 0 }, yaw = -(c.yaw + c.slip) + k.yaw, sin = Math.sin(yaw), cos = Math.cos(yaw), lim = max / W[0][0], tumbling = k.roll || k.pitch;
  let ramp = null; for (const r of race.ramps) { const q = T.delta(r.s, c.s); if (q > -8 && q < r.len + 8 && Math.abs(c.d - r.d) < r.width / 2 + .7) { ramp = r; break; } }
  // the road under each wheel. A wheel past the lip while the car is still on the ramp keeps to the ramp's line
  W.forEach(([x, z], i) => { const ds = z * cos - x * sin, d = c.d - z * sin - x * cos; let h = ROAD; if (ramp) { const q = (T.delta(ramp.s, c.s) + ds) / ramp.len; if (q > 0 && q <= 1) h = rampProfile(q) * ramp.height + RAMP; else if (q > 1 && c.onRamp === ramp) h = (1 + LIP * (q - 1)) * ramp.height + RAMP; } T.at(c.s + ds, d, h, P[i]); H[i] = X.subVectors(P[i], f.pos).dot(f.up); });
  const zf = W[0][1], zr = W[2][1], hf = (H[0] + H[1]) / 2, hr = (H[2] + H[3]) / 2; let y, pitch, roll;
  if (c.air) { pitch = c.pitch; roll = c.roll; y = c.h + ROAD; } else { const over = c.h - (race.ground(c.s, c.d)?.h ?? 0); /* still dropping off the side of a ramp */ pitch = Math.atan((hf - hr) / (zf - zr)); roll = Math.atan(((H[0] - H[1]) / W[0][0] + (H[2] - H[3]) / W[2][0]) / 4); y = hr - (hf - hr) * zr / (zf - zr) + over; }
  if (R.air !== null && R.air !== c.air) { R.p = cap(R.pitch - pitch, .3); R.r = cap(R.roll - roll, .2); } R.air = c.air; const e = Math.exp(-20 * dt); R.p *= e; R.r *= e; pitch = R.pitch = pitch + R.p; roll = R.roll = roll + R.r;
  const lean = c.air ? 0 : cap(c.roll, lim), bob = c.air ? 0 : Math.sin(t * 31 + c.i) * .006 * c.v / 70;
  B.makeBasis(X.copy(f.right).negate(), f.up, f.tan); g.quaternion.setFromRotationMatrix(B).multiply(Q.setFromEuler(E.set(-pitch + k.pitch, yaw, roll + lean + k.roll, 'YXZ'))); g.position.copy(f.pos).addScaledVector(f.right, c.d).addScaledVector(f.up, y + bob);
  if (tumbling) { const cy = car.dims.height * .5; X.set(0, cy, 0).applyQuaternion(g.quaternion); g.position.addScaledVector(f.up, cy).sub(X); } // spin about the body centre
  g.updateMatrix(); R.hang += ((c.air ? -max * .6 : 0) - R.hang) * (1 - Math.exp(-12 * dt)); // in the air the wheels hang a little lower
  if (c.air || tumbling) W.forEach((w, i) => { car.travel[i] = R.hang; });
  else { I.copy(g.matrix).invert(); let up = 0; W.forEach((w, i) => { const q = P[i].applyMatrix4(I).y; up = Math.max(up, q - max); car.travel[i] = cap(q, max); }); if (up > 0) { g.position.addScaledVector(f.up, up); g.updateMatrix(); W.forEach((w, i) => { car.travel[i] = cap(P[i].y - up, max); }); } } // springs fully in: the body rises instead
  return g;
}
