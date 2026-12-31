// node tools/lap.mjs <url> <track,track> <race|police|outlaw|fire> [low|medium|high] [1|2|share] [pictures=48] [finish]   a whole lap at a glance: the real race, a picture every so many metres, 24 to a sheet
// -> game/shots/lap_<track>_<game>_<q>_<players>_<n>.jpg. 2 = split screen, share = two people in one car. `finish`: instead the last second and the 11 s after the line, for the camera, the podium and the party.
import { chromium } from 'playwright'; import fs from 'fs'; const [url, list, mode = 'race', q = 'high', who = '1', count = 48, fin] = process.argv.slice(2); fs.mkdirSync('game/shots', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0;
for (const id of list.split(',')) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.message); }); await p.goto(`${url}?q=${q}&seed=5&fixed`); await p.waitForFunction('window.__game?.mode==="menu"', null, { timeout: 60000 });
  await p.evaluate(s => { __game.start(s); }, { levelId: id, mode, ...(who === '2' ? { mate: { carId: 'gravelfox', color: '#ff4fa3' } } : who === 'share' ? { mate: { carId: 'gravelfox', color: '#ff4fa3' }, share: true } : {}) }); await p.waitForFunction('__game.mode==="race"', null, { timeout: 90000 });
  const r = await p.evaluate(async ({ count, fin }) => {
    const g = __game, R = g.race, L = g.world.track.length, me = R.player, out = [], W = 480, H = 270; g.hold(true); g.meters.shown = false; g.skip(4.2); let c, x, n = 0; const add = txt => { if (n % 24 === 0) { if (c) out.push(c.toDataURL('image/jpeg', .85).slice(23)); c = document.createElement('canvas'); c.width = W * 4; c.height = H * 6; x = c.getContext('2d'); } g.draw(); const X = n % 4 * W, Y = (n % 24 / 4 | 0) * H; x.drawImage(g.renderer.domElement, X, Y, W, H); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.font = 'bold 16px sans-serif'; x.strokeText(txt, X + 6, Y + 18); x.fillText(txt, X + 6, Y + 18); n++; };
    if (fin) { let k = 0; while (!g.finT && k++ < 9000) { const s = me.s + me.lap * L; g.skip(s > R.laps * L - 90 ? .1 : .5); } for (let i = 0; i < count; i++) { add(`${g.finT.toFixed(1)} s after the line`); g.skip(11 / count); await new Promise(r => setTimeout(r)); } }
    else { let gone = 0; for (let i = 0, last = me.s; i < count; i++) { for (let k = 0; gone < i * L / count && k < 900 && !g.finT; k++) { g.skip(1 / 30); let d = me.s - last; if (d < -L / 2) d += L; gone += d; last = me.s; } add(`${Math.round(me.s % L)} m`); await new Promise(r => setTimeout(r)); } }
    out.push(c.toDataURL('image/jpeg', .85).slice(23)); return out;
  }, { count: +count, fin: !!fin });
  r.forEach((d, i) => { const f = `game/shots/lap_${id}_${mode}_${q}_${who}${fin ? '_finish' : ''}_${i + 1}.jpg`; fs.writeFileSync(f, Buffer.from(d, 'base64')); console.log(f); }); await p.close();
}
await b.close(); process.exit(bad ? 1 : 0);
