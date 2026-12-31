// node tools/press.mjs [url] [name ...]      retake the pictures used by README.md and the website, from the game at url (default http://localhost:5180/).
//                                            No names = all of them. File names never change, so nothing else needs editing. Needs ffmpeg for the clip.
// node tools/press.mjs [url] try <track> "<lap fractions>" [car] [paint]   a contact sheet to choose a new spot from: game/shots/press_<track>.png
// Track photos come from game/img (tools/cards.mjs), so retake those first. Check every picture before using it.
import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path'; import { execFileSync as X } from 'child_process'; import { logo, lettering } from '../game/js/ui/letters.js';
const R = path.resolve(import.meta.dirname, '..'), M = R + '/docs/media/', A = R + '/marketing/assets/', args = process.argv.slice(2), url = /^https?:/.test(args[0] ?? '') ? args.shift() : 'http://localhost:5180/';

// ---- what to photograph -------------------------------------------------------------------------------------------------------------
const SHOTS = { // docs/media/<name>.jpg: track, how far round the lap, car, paint, boosting or not
  hero: ['canyon', .1, 'rumblesaur', '#5fd00a', 1], // the big one under the banner
  dragon: ['neon', .1, 'blazewing', '#ff5a00', 1],
  arches: ['canyon', .78, 'rumblesaur', '#5fd00a', 1],
  ufo: ['west', .45, 'quickfire', '#1f8bff', 1],
  sausage: ['germany', .4, 'sandstomper', '#d90f1e', 1],
  jaguar: ['muertos', .65, 'quickfire', '#6d1fd1', 1],
  space: ['space', .88, 'starlance', '#ff4fa3', 1],
};
const CLIP = { track: 'coast', from: .47, car: 'blazewing', paint: '#ff5a00', seconds: 3, fps: 15, size: [560, 315] };
const BANNER = 'canyon', SOCIAL = 'canyon'; // track photos beside the logo
const TITLE = 'Hot Rodryk';

// ---- how ----------------------------------------------------------------------------------------------------------------------------
const want = n => !args.length || args.includes(n), b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const LIMIT = 330e3, save = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, d); console.log(path.relative(R, f), (d.length / 1024 | 0) + ' KB'); };
const jpeg = async (p, o = {}) => { for (let q = 88; ; q -= 6) { const d = await p.screenshot({ type: 'jpeg', quality: q, ...o }); if (d.length < LIMIT || q < 60) return d; } };
async function open(size, q, scale = 1, name = 'Speedy') { // race pictures use a made-up name, so signs beside the road don't show the title's
  const p = await b.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale }); p.on('pageerror', e => console.log('ERR', e.message)); if (name) await p.addInitScript(n => localStorage.setItem('sunbolt.ui.v1', JSON.stringify({ settings: { name: n } })), name);
  await p.goto(`${url}?fixed&seed=4&q=${q}`); await p.waitForFunction(() => window.__game?.mode === 'menu', null, { timeout: 90000 }); return p;
}
async function race(p, track, car, paint, mode = 'race') {
  await p.evaluate(s => { window.__game.start(s); }, { levelId: track, carId: car, color: paint, mode }); await p.waitForFunction(() => window.__game.mode === 'race', null, { timeout: 90000 });
  await p.addStyleTag({ content: '.hr-ui .count,.hr-ui .toasts{display:none!important}' }); await p.evaluate(() => { window.__game.hold(true); window.__game.skip(4.2); });
}
const goTo = (p, f, boost) => p.evaluate(([f, boost]) => { const g = window.__game, L = g.world.track.length; let k = 0; const to = x => { while (g.race.player.s / L < x && k++ < 6000) g.skip(1 / 30); }; to(f - .012); if (boost) g.race.boost(); to(f); }, [f, boost]);
const draw = p => p.evaluate(() => { const g = window.__game; g.draw(); g.post.speedBlur *= .3; g.post.render(0); for (let i = 0; i < 20; i++) g.meters.draw(i ? .03 : .001); }); // less speed blur than in play: it reads as smeared in a still
const page = async (w, h, body, o = {}) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(`<body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;position:relative">${body}`); await p.waitForTimeout(150); return p; };
const photo = id => 'data:image/webp;base64,' + fs.readFileSync(`${R}/game/img/${id}.webp`).toString('base64'), svg = s => s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ class="[^"]*"/, '').replaceAll('lg1', 'hr').replaceAll('lt1', 'pl');

if (args[0] === 'try') {
  const [, track, at, car = 'blazewing', paint = '#ff5a00'] = args, S = R + '/game/shots/', p = await open([960, 540], 'high'), n = []; fs.mkdirSync(S, { recursive: true }); await race(p, track, car, paint);
  for (const f of at.split(',')) { await goTo(p, +f, 1); await draw(p); await p.waitForTimeout(500); await draw(p); n.push(`press_${track}_${f}.png`); await p.screenshot({ path: S + n.at(-1) }); } X(R + '/tools/sheet.sh', [`press_${track}.png`, ...n], { cwd: S }); await b.close(); process.exit();
}
const wordmark = svg(logo(TITLE));
if (want('logo')) {
  save(M + 'logo.svg', Buffer.from(wordmark + '\n')); const [, , w, h] = /viewBox="([^"]+)"/.exec(wordmark)[1].split(' ').map(Number), p = await page(1200, Math.round(1200 * h / w), wordmark.replace('<svg ', '<svg width="1200" ')); save(M + 'logo.png', await p.screenshot({ omitBackground: true })); await p.close(); save(A + 'logo.svg', Buffer.from(wordmark + '\n'));
  // the Play button, in the game's own lettering
  const word = svg(lettering('PLAY', { palette: 'cream', stroke: 12 })), [x, y, W, H] = /viewBox="([^"]+)"/.exec(word)[1].split(' ').map(Number), k = 44 / H; save(M + 'play.svg', Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Play" viewBox="0 0 260 84" width="260" height="84"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#ff8a3a"/><stop offset=".5" stop-color="#ff5a12"/><stop offset="1" stop-color="#d92f00"/></linearGradient></defs><rect x="3" y="7" width="254" height="74" rx="18" fill="#7a1c00"/><rect x="3" y="3" width="254" height="71" rx="18" fill="url(#g)" stroke="#10131f" stroke-width="3"/><g transform="translate(${(130 - (W * k + 34) / 2).toFixed(1)} 17) scale(${k.toFixed(4)}) translate(${-x} ${-y})">${word.replace(/<svg[^>]*>|<\/svg>/g, '')}</g><path d="M${(130 + (W * k + 34) / 2 - 24).toFixed(1)} 24l24 15-24 15z" fill="#ffd60a" stroke="#10131f" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/></svg>\n`));
}
for (const [n, [track, at, car, paint, boost]] of Object.entries(SHOTS)) if (want(n)) { const p = await open([1600, 900], 'ultra'); await race(p, track, car, paint); await goTo(p, at, boost); await draw(p); await p.waitForTimeout(700); await draw(p); const d = await jpeg(p); save(M + n + '.jpg', d); save(A + n + '.jpg', d); await p.close(); }
if (want('chase')) { // the police alongside, at night: runs an Outlaws chase until two of their cars are just ahead
  const p = await open([1600, 900], 'ultra'); await race(p, 'neon', 'blazewing', '#ff5a00', 'outlaw'); await p.evaluate(() => { const g = window.__game, R = g.race, P = R.player; let k = 0; g.skip(4); while (k++ < 900 && !(!P.air && P.s > 150 && R.cars.slice(1).filter(c => c.s - P.s > 3 && c.s - P.s < 16 && c.smash <= 0 && !c.air).length > 1)) g.skip(1 / 15); });
  await draw(p); await p.waitForTimeout(700); await draw(p); const d = await jpeg(p); save(M + 'chase.jpg', d); save(A + 'chase.jpg', d); await p.close(); }
if (want('fire')) { // the hose at work: Fire mode on the pretzel road, when the first fire is close and wet
  const p = await open([1600, 900], 'high'); await race(p, 'germany', 'firetruck', '#d90f1e', 'fire'); const ok = await p.evaluate(() => { const g = window.__game, R = g.race, C = R.crew, f = C.fires[0]; let k = 0; while (k++ < 4000 && !(C.on && C.target === 0 && f.s - R.player.s < 34)) g.skip(1 / 30); g.hold(false); return k < 4000; }); if (!ok) console.log('ERR no fire for fire.jpg');
  await p.waitForTimeout(120); const d = await p.screenshot({ type: 'jpeg', quality: 68 }); save(M + 'fire.jpg', d); save(A + 'fire.jpg', d); await p.close(); }
if (want('two')) { // split screen: two players side by side on the coast
  const p = await open([1600, 900], 'high'); await p.evaluate(() => { window.__game.start({ levelId: 'coast', carId: 'blazewing', color: '#ff5a00', mode: 'race', mate: { carId: 'rumblesaur', color: '#5fd00a', finish: 'gloss' } }); }); await p.waitForFunction(() => window.__game.mode === 'race', null, { timeout: 90000 }); await p.addStyleTag({ content: '.hr-ui .count,.hr-ui .toasts{display:none!important}' });
  await p.evaluate(() => { const g = window.__game, R = g.race; g.hold(true); g.skip(9); const [a, b] = R.players.map(m => m.car); let k = 0, ok = false; while (!ok && k++ < 3000) { for (const m of R.players) m.bottles = 7; if (!a.boosting) R.boost(0); if (!b.boosting) R.boost(1); g.skip(1 / 30); // both boosting, on the ground, apart from each other, with nobody tumbling close by
      ok = R.t > 9 && [a, b].every(c => c.boostT > .8 && c.boostT < 2.2 && !c.air && !c.stunt && c.smash <= 0 && c.whirl <= 0) && Math.abs(a.s - b.s) < 14 && Math.abs(a.d - b.d) > 3.4 && R.cars.slice(2).every(c => [a, b].every(q => c.s < q.s - 12 || c.s > q.s + 9)); } window.ok = ok; }); if (!await p.evaluate('ok')) console.log('ERR no calm moment for two.jpg');
  await p.evaluate(() => { window.__game.hold(false); }); await p.waitForTimeout(260); const d = await p.screenshot({ type: 'jpeg', quality: 80 }); /* the live picture: draw() knows only one view */ save(M + 'two.jpg', d); save(A + 'two.jpg', d); await p.close(); }
if (want('garage')) { const p = await open([1600, 900], 'ultra', 1, ''); await p.evaluate(() => { window.__game.ui._go('car'); }); await p.waitForTimeout(1500); const d = await jpeg(p); save(M + 'garage.jpg', d); save(A + 'garage.jpg', d); await p.close(); }
if (want('cars')) { // every car in the garage, each in its own paint, on one sheet with names. Adding a car needs no edit here
  const p = await open([1280, 720], 'ultra'); const cars = await p.evaluate(() => window.__game.ui.cars.map(c => [c.id, c.name, c.siren && c.defaultColor])), paints = ['#ff5a00', '#6d1fd1', '#ffc400', '#1f8bff', '#f2f4f5', '#00a7b5', '#5fd00a', '#ff4fa3', '#d90f1e', '#14278f', '#0b6b3a'], cells = [];
  await p.addStyleTag({ content: '.hr-ui>*{opacity:0!important}' });
  for (const [i, [id, name, own]] of cars.entries()) { await p.evaluate(([id, c]) => { const u = window.__game.ui; u.state.carId = id; u.state.color = c; u._garage(); }, [id, own || paints[i % paints.length]]); await p.waitForTimeout(900); cells.push([name, (await p.screenshot({ type: 'jpeg', quality: 92 })).toString('base64')]); } await p.close();
  const cols = cars.length % 4 === 0 || cars.length > 9 ? 4 : cars.length === 7 ? 4 : 3, rows = Math.ceil(cars.length / cols), w = 400, h = 250, q = await page(cols * w, rows * h, `<div style="display:flex;flex-wrap:wrap;justify-content:center;background:#0d1018">${cells.map(([n, d]) => `<div style="position:relative;width:${w}px;height:${h}px;overflow:hidden"><img src="data:image/jpeg;base64,${d}" style="position:absolute;width:${w * 1.5}px;left:${-w * .25}px;top:-42px"><div style="position:absolute;left:0;right:0;bottom:10px;height:26px;text-align:center">${lettering(n, { palette: 'cream', stroke: 16 }).replace('<svg ', '<svg height="26" ')}</div></div>`).join('')}</div>`); const d = await jpeg(q); save(M + 'cars.jpg', d); save(A + 'cars.jpg', d); await q.close();
}
if (want('tracks')) for (const f of fs.readdirSync(R + '/game/img').filter(f => /^[a-z]+\.webp$/.test(f))) { const id = f.slice(0, -5), p = await page(1280, 720, `<img src="${photo(id)}" style="width:1280px;display:block">`); save(`${A}track-${id}.jpg`, await jpeg(p)); await p.close(); } // the website needs JPEG
const poster = (w, h, id, pos, lw, line) => page(w, h, `<div style="position:absolute;inset:0;background:#150c09"></div><img src="${photo(id)}" style="position:absolute;right:0;top:0;width:76%;height:100%;object-fit:cover;object-position:${pos}"><div style="position:absolute;inset:0;background:linear-gradient(90deg,#150c09 24%,rgba(21,12,9,.72) 40%,rgba(21,12,9,0) 62%)"></div><div style="position:absolute;left:${w * .04}px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;gap:${h * .05}px;width:${lw}px">${wordmark.replace('<svg ', `<svg width="${lw}" style="filter:drop-shadow(0 10px 18px rgba(0,0,0,.6))" `)}${line ? `<div>${lettering(line, { palette: 'cream', stroke: 16 }).replace('<svg ', `<svg width="${lw * .86}" style="margin-left:${lw * .07}px" `)}</div>` : ''}</div>`);
if (want('banner')) { const p = await poster(1760, 560, BANNER, '50% 62%', 800); save(M + 'banner.jpg', await jpeg(p)); await p.close(); }
if (want('social')) { let p = await poster(1280, 640, SOCIAL, '50% 40%', 640, 'Free. No ads. No shop.'); save(M + 'social.jpg', await jpeg(p)); await p.close(); p = await poster(1200, 630, SOCIAL, '50% 40%', 600, 'Free. No ads. No shop.'); save(A + 'share.jpg', await jpeg(p)); save(A + 'share.png', await p.screenshot()); await p.close(); }
if (want('clip')) { const T = fs.mkdtempSync(R + '/game/shots/clip-'), p = await open([CLIP.size[0], CLIP.size[1]], 'high', 2); await p.addStyleTag({ content: '#ui{display:none!important}' }); await race(p, CLIP.track, CLIP.car, CLIP.paint); await goTo(p, CLIP.from, 1);
  for (let i = 0; i < CLIP.seconds * CLIP.fps; i++) { await p.evaluate(d => { window.__game.skip(d); }, 1 / CLIP.fps); await draw(p); await p.screenshot({ path: `${T}/${String(i).padStart(3, '0')}.png` }); } await p.close();
  X('ffmpeg', ['-v', 'error', '-y', '-framerate', String(CLIP.fps), '-i', T + '/%03d.png', '-vf', `scale=${CLIP.size[0]}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-map_metadata', '-1', M + 'clip.gif']); fs.rmSync(T, { recursive: true }); console.log('docs/media/clip.gif', (fs.statSync(M + 'clip.gif').size / 1024 | 0) + ' KB'); }
await b.close();
