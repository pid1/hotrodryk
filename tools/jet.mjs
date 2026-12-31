// node tools/jet.mjs <url> [track,track] [low|medium|high] [nopics]   Fire mode at the roadside, measured with what the graphics chip really draws (shader movement and cut-aways included):
//   JET    scenery standing in the water's way, for the truck in three lanes from 66 m before each fire until it has passed   FLAME  scenery inside the flames     ROOF  something over the smoke, up to 14 m
//   PROP   scenery inside the burning thing                       FLOWER  a flower's foot more than 25 cm above or below the ground
// Planes and birds that pass at that moment are counted too: read the names. -> game/shots/jet_<track>_<q>_<1|2>.jpg: each fire from 55 m, from 26 m with the water on, from beside it, and out, with its flowers
import { chromium } from 'playwright'; import fs from 'fs'; import { LEVEL_IDS } from './levels.mjs'; import { eyes } from './inside.mjs'; const [url = 'http://localhost:5180/', list, q = 'high', no] = process.argv.slice(2); fs.mkdirSync('game/shots', { recursive: true }); let bad = 0;
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const id of list?.split(',') ?? LEVEL_IDS) {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.message); }); await p.goto(`${url}?q=${q}&seed=5&fixed`); await p.waitForFunction('window.__game?.mode==="menu"', null, { timeout: 60000 }); await p.evaluate(l => { __game.start({ mode: 'fire', levelId: l }); }, id); await p.waitForFunction('__game.mode==="race"', null, { timeout: 90000 });
  await p.evaluate(eyes); const r = await p.evaluate(async pics => {
    const g = __game, R = g.race, C = R.crew, T = R.track, L = T.length, THREE = g.THREE, V = () => new THREE.Vector3(), rd = g.renderer, st = g.crew, F = st.fires, truck = R.player; g.skip(4.4); g.hold(true); g.meters.shown = false; R.step = () => { }; for (const c of R.cars.slice(1)) c.s = -500;
    const { look, within, feet } = __inside, a = V(), z = V(), out = [];
    const put = (s, d) => { truck.s = s < 0 ? s + L : s; truck.d = truck.target = d; truck.v = 60; truck.h = 0; truck.air = false; };
    const sheets = pics ? [0, 1].map(() => { const c = document.createElement('canvas'); c.width = 1920; c.height = 270 * 6; return c; }) : [];
    const snap = (i, col, txt) => { if (!pics) return; const x = sheets[i / 6 | 0].getContext('2d'); x.drawImage(rd.domElement, col * 480, (i % 6) * 270, 480, 270); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.font = 'bold 18px sans-serif'; x.strokeText(txt, col * 480 + 6, (i % 6) * 270 + 20); x.fillText(txt, col * 480 + 6, (i % 6) * 270 + 20); };
    const W = st.water;
    for (const [i, f] of C.fires.entries()) {
      const e = F.list[i], P = e.p, S = e.size, at = `fire ${i} at ${f.s | 0} m (${e.kind}, ${f.d.toFixed(1)})`; for (const h of C.fires) { h.lit = true; h.x = 1; h.out = 0; F.set(h.i, 1); } C.target = i; C.on = true; C.locked = true; const jets = {};
      for (const d of [0, -3.8, 3.8]) for (let ds = -66; ds <= 12; ds += 6) { put(f.s + ds, d); for (let k = 0; k < (ds === -66 ? 40 : 5); k++) g.skip(1 / 30); const w = W.pts; for (const [u, v] of [[1, 10], [10, 19], [19, 26]]) { const q = look(w[u], w[v], .35); if (q.k > .08) (jets[q.what || '?'] ??= []).push([ds, d, +q.k.toFixed(2)]); } if (!d && ds === -24) { g.draw(); snap(i, 1, '26 m, water on'); } }
      for (const k in jets) out.push(['JET', at, k, jets[k].map(x => x[0] + '/' + x[1]).filter((x, i, a) => a.indexOf(x) === i).join(' ')]);
      put(f.s - 20, 0); for (let k = 0; k < 6; k++) g.skip(1 / 30); const box = (y0, y1, w, tag) => { const q = within(a.set(e.pos.x + e.fx, e.pos.y, e.pos.z + e.fz).clone(), y0, y1, w); if (q.k > .008) out.push([tag, at, q.what, `${(q.k * 100).toFixed(0)}% between ${y0.toFixed(1)} and ${y1.toFixed(1)} m`]); };
      box(P.at * S + .2, (P.at + P.h * 1.1) * S, P.w * 2.2 * S, 'FLAME'); box((P.at + P.h * 1.1) * S, 14, 1.6 * S, 'ROOF'); box(.35 * S, P.at * S + .2, P.r * 2 * S, 'PROP');
      const foot = feet({ x: e.pos.x + e.fx, y: e.pos.y, z: e.pos.z + e.fz }, e.yaw, P.r * S); if (foot.some(h => h > .25 || h < -.3)) out.push(['FLOWER', at, 'ground at', foot.join(' ')]);
      if (pics) { C.target = -1; C.on = false; put(f.s - 55, 0); for (let k = 0; k < 24; k++) g.skip(1 / 30); g.draw(); snap(i, 0, at);
        const own = (fn, col, txt) => { fn(); g.camera.updateMatrixWorld(true); g.world.update(0, g.fx?.t ?? 5, g.camera.position, undefined); g.camera.fov = 55; g.camera.updateProjectionMatrix(); const v = g.cars[0].group.visible; g.cars[0].group.visible = false; g.post.render(0); g.cars[0].group.visible = v; snap(i, col, txt); };
        put(f.s - 14, -Math.sign(f.d) * 3.5); for (let k = 0; k < 6; k++) g.skip(1 / 30); const fr = T.frame(f.s), side = Math.sign(f.d), cam2 = () => { g.camera.position.copy(e.pos).addScaledVector(fr.right, -side * 9).addScaledVector(fr.tan, -8); g.camera.position.y = Math.max(e.pos.y, fr.pos.y) + 2.4; g.camera.up.set(0, 1, 0); g.camera.lookAt(e.pos.x, e.pos.y + 2.2 * S, e.pos.z); }; own(cam2, 2, 'beside');
        F.set(i, 0); for (let k = 0; k < 75; k++) g.skip(1 / 30); own(cam2, 3, 'out, 2.5 s later'); }
    }
    return { out, png: sheets.map(c => c.toDataURL('image/jpeg', .86).slice(23)) };
  }, no !== 'nopics');
  r.png.forEach((d, i) => fs.writeFileSync(`game/shots/jet_${id}_${q}_${i + 1}.jpg`, Buffer.from(d, 'base64'))); console.log(`== ${id} ${q}: ${r.out.length} things to look at`); for (const o of r.out) console.log('  ', o.join('  ')); await p.close();
}
await b.close(); process.exit(bad ? 1 : 0);
