// node tools/crew.mjs <url> "<demo query>" "<seconds>,<seconds>..." <name> [WxH] [split]   the crew pieces (water, fires, grabber, aiming ring) on a real track with a moving car
//   -> game/shots/crew_<name>_<n>.png, with what each piece costs. The page is game/js/crew/demo.html; its options are at the top of it. Several jobs: separate them with --
// node tools/crew.mjs <url> laps <track> [-- laps <track> ...]   how many fires each lap has room for, when 10, 12, 20 or 40 are asked for
// node tools/crew.mjs <url> leak <track>   makes and throws away every piece 12 times
import { chromium } from 'playwright'; import fs from 'fs'; const [url = 'http://localhost:5180', ...rest] = process.argv.slice(2), jobs = [[]]; for (const a of rest) a === '--' ? jobs.push([]) : jobs.at(-1).push(a); fs.mkdirSync('game/shots', { recursive: true }); let bad = 0;
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [query, times = '1', name = 'x', size = '1280x720', split] of jobs) {
  const laps = query === 'laps', leak = laps || query === 'leak', [width, height] = (leak ? '640x360' : size).split('x').map(Number), p = await b.newPage({ viewport: { width, height } }); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text())) { bad++; console.log(m.type(), m.text().slice(0, 1800)); } }); p.on('pageerror', e => { bad++; console.log('PAGEERROR', e.stack); });
  await p.goto(`${url}/js/crew/demo.html?${leak ? `level=${times}&show=fire&far=0` : query}`); try { await p.waitForFunction('window.READY', null, { timeout: 90000 }); } catch { console.log('not ready', query); bad++; continue; }
  if (laps) { console.log(times.padEnd(9), JSON.stringify(await p.evaluate('laps()'))); await p.close(); continue; }
  if (leak) { const r = await p.evaluate('leak(12)'), a = r[2], z = r.at(-1), ok = a.every((v, i) => z[i] <= v); if (!ok) bad++; console.log(ok ? 'ok   ' : 'GROWS', times, 'geometries, textures, programs, scene children:', JSON.stringify(r)); await p.close(); continue; }
  let at = 0, n = 0; for (const x of times.split(',').map(Number)) { const log = await p.evaluate(s => run(s), x - at); at = x; const c = await p.evaluate(s => s ? (split(), null) : snap(), split); const f = `game/shots/crew_${name}_${n++}.png`; const data = await p.evaluate(s => { s ? split() : draw(); return document.querySelector('canvas').toDataURL('image/png').slice(22); }, split); fs.writeFileSync(f, Buffer.from(data, 'base64')); console.log(f, JSON.stringify(c), log.join(' | ')); } console.log(name, 'script', await p.evaluate('cost(300)'), 'us a frame'); await p.close();
}
await b.close(); process.exit(bad ? 1 : 0);
