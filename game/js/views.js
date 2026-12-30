// Who sees what. One player has one view that fills the canvas; two players have one each, side by side. A view belongs to a car and remembers its own
// camera and which cars it shows. The game, the cars and every track read ONE shared camera: look() puts a view's camera there, keep() stores it again.
// So nothing outside main.js has to know how many views there are; whatever depends on the camera is simply worked out once per view.
import * as THREE from 'three';
export const GAP = 4; // canvas pixels between two views
export class View {
  /** car = index in race.cars. chase = the chase camera's own memory. speed = its car's speed, 0-1. fin = seconds since its car came home. block[i] = car i is in the way of its own */
  constructor(car = 0) { Object.assign(this, { car, chase: null, speed: 0, shake: 0, flash: 0, flashC: '#fff', fin: 0, block: [], x: 0, w: 1, h: 1, show: [], simple: [], player: { pos: new THREE.Vector3(), s: 0, d: 0, speed: 0, lap: 0 } }); this.lens = { p: new THREE.Vector3(), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0), fov: 60, aspect: 1 }; }
  look(cam) { const l = this.lens; cam.position.copy(l.p); cam.quaternion.copy(l.q); cam.up.copy(l.up); cam.fov = l.fov; cam.aspect = l.aspect; cam.userData.px = [this.w, this.h]; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
  keep(cam) { const l = this.lens; l.p.copy(cam.position); l.q.copy(cam.quaternion); l.up.copy(cam.up); l.fov = cam.fov; }
}
/** splits a canvas w x h between the views, left to right */
export function layout(views, w, h) { const n = views.length, one = Math.floor((w - GAP * (n - 1)) / n); views.forEach((v, i) => { v.x = i * (one + GAP); v.w = one; v.h = h; v.lens.aspect = one / h; }); return [one, h]; }
/** One shadow map covers 2R x 2R metres of road. While two cars are this close along the track (metres) it is drawn once a frame for both; further apart, once per
 *  view. The two limits differ so it doesn't flip back and forth. */
export const NEAR = .6, APART = .75;
export const together = (gap, R, was) => Math.abs(gap) < R * (was ? APART : NEAR);
