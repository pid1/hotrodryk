import * as THREE from 'three';
import { canvasTex, normalTex } from './lib/tex.js'; import { tileFbm } from './lib/noise.js';
/** Studio showroom: softbox lighting, mirror floor, turntable. */
const FACE = .12; // every car first shows its face
/** one car on the turntable, with its mirror image under the floor */
class Stand {
  constructor(g) { this.g = g; this.table = new THREE.Group(); this.mirror = new THREE.Group(); this.mirror.scale.y = -1; this.ang = FACE; g.scene.add(this.table, this.mirror); }
  show(on) { this.table.visible = this.mirror.visible = on; }
  clear() { this.car?.dispose?.(); this.ref?.dispose?.(); this.table.clear(); this.mirror.clear(); this.car = this.ref = this.id = null; this.lit = 0; }
  set(st) { const police = !!this.g.asPolice?.(st), same = this.id === st.carId; if (!same || this.police !== police) { this.police = police; this.car?.dispose?.(); this.ref?.dispose?.(); this.table.clear(); this.mirror.clear(); this.id = st.carId; if (!same) this.ang = FACE; this.color = st.color; this.finish = st.finish; this.car = this.g.createCar(st.carId, { color: st.color, finish: st.finish, quality: 'high', police }); this.ref = this.g.createCar(st.carId, { color: st.color, finish: st.finish, quality: 'low', police }); this.table.add(this.car.group); this.mirror.add(this.ref.group); this.car.shadow.renderOrder = 4.5; this.ref.group.traverse(o => { o.castShadow = false; if (o.renderOrder > 3) o.renderOrder = 3; }); this.pop = 1; this._lights(3); } else { if (this.color !== st.color) { this.color = st.color; this.car.setColor(st.color); this.ref.setColor(st.color); this.pop = .5; } if (this.finish !== st.finish) { this.finish = st.finish; this.car.setFinish(st.finish); this.ref.setFinish(st.finish); } } }
  /** show off the lights for n seconds (cars without any ignore it), then rest */
  _lights(n) { this.lit = n; for (const c of [this.car, this.ref]) c?.setSiren?.(n > 0); }
  turn(dt, t) { if (this.lit > 0 && (this.lit -= dt) <= 0) this._lights(0); this.ang += dt * .16; this.pop = (this.pop ?? 0) * Math.exp(-6 * dt); this.table.rotation.y = this.mirror.rotation.y = this.ang; this.table.scale.setScalar(1 + Math.sin(this.pop * 6) * .035); const want = Math.max(0, (this.car?.dims.height ?? 1.2) - 1.3); this.tall = (this.tall ?? want) + (want - (this.tall ?? want)) * (1 - Math.exp(-7 * dt)); for (const c of [this.car, this.ref]) c?.update(dt, { speed: 0, steer: Math.sin(t * .5) * .35, brake: 0, boost: 0, t, night: true }); }
}
export class Garage {
  constructor(renderer, createCar) {
    this.createCar = createCar; const s = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, .1, 200); this.t = 0; s.background = new THREE.Color(0x0b0d12);
    const env = new THREE.Scene(), box = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); return m; };
    env.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ color: 0x14171e, side: 1 }))); box(5, 14, 0, 9, 0, 0xffffff, 7); box(1.2, 14, -5, 7.5, 0, 0xffffff, 9); box(1.2, 14, 5, 7.5, 0, 0xffffff, 9); box(10, 2.2, -12, 2.6, 5, 0xffd9b8, 5); box(10, 2.2, 12, 2.6, -4, 0x9fc4ff, 5); box(14, 1.4, 0, 2.2, 15, 0xffffff, 4); box(14, 1.6, 0, 2.6, -15, 0xffe2cc, 3); const fl = new THREE.Mesh(new THREE.CircleGeometry(38, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1c22 })); fl.position.y = -1; env.add(fl);
    s.environment = new THREE.PMREMGenerator(renderer).fromScene(env, .006, .1, 100).texture; s.environmentIntensity = 1;
    const k = new THREE.SpotLight(0xfff4e8, 190, 30, .55, .8, 1.6); k.position.set(4, 8.5, 5); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -.0003; k.shadow.radius = 6; s.add(k, k.target); const r = new THREE.SpotLight(0xbfd4ff, 70, 30, .5, .9, 1.6); r.position.set(-6, 5, -6); s.add(r, r.target);
    // floor: translucent over mirrored car
    const fn = normalTex(256, (u, v) => tileFbm(u, v, 24, 3), .6), floorMat = new THREE.MeshStandardMaterial({ color: 0x1b1f27, roughness: .3, metalness: .2, transparent: true, opacity: .8, normalMap: fn, normalScale: new THREE.Vector2(.12, .12) }); fn.repeat.set(20, 20); const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 72).rotateX(-Math.PI / 2), floorMat); floor.receiveShadow = true; floor.renderOrder = 4; s.add(floor); // order: mirrored car, floor, contact shadow, then the car's glass (5)
    // backdrop: racing-stripe light wall
    const bt = canvasTex(1024, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#05060a'); g.addColorStop(.45, '#10141d'); g.addColorStop(.8, '#28303f'); g.addColorStop(1, '#4a5162'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const x = i * 128, q = c.createLinearGradient(0, 0, 0, h); const k = ['255,106,26', '90,104,130', '255,194,26'][i % 3]; q.addColorStop(0, `rgba(${k},0)`); q.addColorStop(.55, `rgba(${k},.28)`); q.addColorStop(1, `rgba(${k},.75)`); c.fillStyle = q; c.save(); c.transform(1, 0, -.35, 1, h * .35, 0); c.fillRect(x, 0, i % 3 === 1 ? 46 : 14, h); if (i % 3 !== 1) c.fillRect(x + 24, 0, 5, h); c.restore(); } }, { repeat: true }); bt.wrapS = 1000; bt.repeat.x = 3; const wall = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 13, 64, 1, true), new THREE.MeshBasicMaterial({ map: bt, side: 1 })); wall.position.y = 6.3; s.add(wall);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6, .025, 8, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a1a).multiplyScalar(1.5) })); ring.position.y = .03; ring.renderOrder = 6; s.add(ring);
    this.stands = [new Stand(this)];
  }
  get car() { return this.stands[0].car; } get id() { return this.stands[0].id; } _lights(n) { this.stands[0]._lights(n); }
  /** st = what the player chose; st.mate = the second player's car, for the picker, or null */
  set(st) { this.st = st; const [a, b] = this.stands; a.set(st); if (st.mate) (b ?? (this.stands[1] = new Stand(this))).set({ ...st, ...st.mate }); else if (b?.car) b.clear(); this.look(0); }
  /** show stand n only and point the camera at it (two halves of the screen, one picture each) */
  look(n) { this.stands.forEach((q, i) => q.show(i === n)); if (this.duo) this._aim(this.stands[n]); }
  /** the siren button in the customizer: a short burst of lights and sound, or stop it */
  test(audio) { if (this.wail > 0) { this._lights(0); return this.quiet(audio); } this._lights(2.6); this.wail = 2.6; this.audio = audio; audio.siren?.(true, { volume: .5, distance: 0, voice: this.voice?.(this.id) ?? 'police', slot: 0 }); }
  quiet(audio) { if (this.wail > 0) audio.siren?.(false, { slot: 0 }); this.wail = 0; }
  update(dt, aspect, duo = false) {
    this.t += dt; this.aspect = aspect; this.duo = duo; if (this.wail > 0 && (this.wail -= dt) <= 0) this.audio.siren?.(false, { slot: 0 }); const close = this.close?.() ? 1 : 0; this.zoom = (this.zoom ?? close) + (close - (this.zoom ?? close)) * (1 - Math.exp(-8 * dt)); for (const q of this.stands) if (q.car) q.turn(dt, this.t); this._aim(this.stands[0]);
  }
  _aim({ tall: T }) {
    const { aspect, duo, cam } = this, close = this.close?.() ? 1 : 0, wide = aspect > 1 || duo, d = duo ? Math.max(9.6, 11.4 / aspect) : aspect > 1 ? 9.1 + Math.max(0, 1.7 - aspect) * 4 : 20; cam.aspect = aspect; cam.position.set(Math.sin(this.t * .1) * .5, 1.75 + T * .7, d * (1 + T * .36) * (1 - this.zoom * (aspect > 1 ? .05 : .04))); cam.lookAt(0, (wide ? .02 : 0) + T * .42, 0); // step back for tall trucks
    if (duo) cam.setViewOffset(100, 100, 0, 7, 100, 100); // a little above the middle, over the paints
    else if ((aspect < 1 || close) && this.stage) { const S = this.stage(), H = innerHeight; if (H > 0) cam.setViewOffset(innerWidth, H, 0, Math.round(H * .5 - (S.y + S.h * (close && aspect > 1 ? .64 : .56))), innerWidth, H); } else if (cam.view?.enabled) cam.clearViewOffset(); // upright: centre the car in the gap above the buttons
    const S = !duo && this.stage?.(), H = innerHeight; if (S?.fit && H > 0) { // phones and tablets: as big as the gap between the buttons allows, and in the middle of it. px = pixels per meter
      const px = Math.min(S.w * .97 / 4.7, S.h * .92 / (1.85 + T * .2)), far = 1 + T * .36, D = H / (2 * Math.tan(cam.fov * Math.PI / 360) * px) * far; cam.position.set(Math.sin(this.t * .1) * .5, 1.75 + T * .7, D); cam.lookAt(0, T * .42, 0); cam.setViewOffset(innerWidth, H, Math.round(innerWidth / 2 - (S.x + S.w / 2)), Math.round(H / 2 - (S.y + S.h / 2) - px / far * (.6 + T * .08)), innerWidth, H);
    }
    cam.aspect = aspect; cam.updateProjectionMatrix();
  }
}
