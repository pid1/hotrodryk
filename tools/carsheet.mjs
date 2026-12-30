// node tools/carsheet.mjs <out.png> <car[,car...]> [color=5fd00a|def] [views=side,f34,r34,chase,ground] [finish] [quality] [port=5180]
// Contact sheet of cars in the viewer: one row per car, one column per view. Needs the dev server.
import { chromium } from 'playwright'; import { execFileSync } from 'node:child_process'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const [out, cars = 'rumblesaur', color = '5fd00a', views = 'side,f34,r34,chase,ground', finish = 'metallic', quality = 'high', port = '5180'] = process.argv.slice(2);
const VIEWS = { side: [90, 1.0, 1], f34: [38, 1.5, 1], r34: [142, 1.6, 1], chase: [180, 2.6, 1.15], ground: [128, .18, .95], front: [0, 1.1, 1], rear: [180, 1.0, 1], top: [90.01, 9, .2], under: [150, .08, .8] };
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), dir = mkdtempSync(join(tmpdir(), 'carsheet-')), files = [], V = views.split(','), C = cars.split(','), cw = 800, chh = 500;
const DEF = { blazewing: 'ff5a00', rumblesaur: '5fd00a', tusker: '1f8bff', pincher: 'd90f1e', quickfire: 'd90f1e', gravelfox: '1f8bff', chromejaw: '1f8bff', starlance: '6d1fd1', sandstomper: '5fd00a' }; // colour 'def' = a typical paint per car
for (const car of C) for (const v of V) {
  const [ang, ch, k] = VIEWS[v], p = await b.newPage({ viewport: { width: cw, height: chh } }); p.on('pageerror', e => console.log('PAGEERROR', car, e.message));
  const tall = ['rumblesaur', 'tusker', 'pincher'].includes(car) || process.env.TALL, dist = (tall ? 9.5 : 7.6) * k, ly = tall ? 1.25 : .6;
  await p.goto(`http://localhost:${port}/viewer.html?car=${car}&color=${color === 'def' ? DEF[car] ?? 'e01b24' : color}&finish=${finish}&quality=${quality}&ang=${ang}&ch=${ch * (tall ? 1.5 : 1)}&dist=${dist}&ly=${ly}&fov=${process.env.FOV ?? 34}${process.env.Q ?? ''}`);
  await p.waitForFunction('window.READY', null, { timeout: 60000 }); await p.waitForTimeout(250); const f = join(dir, `${car}_${v}.png`); await p.screenshot({ path: f }); files.push(f); if (v === V[0]) console.log(car, JSON.stringify(await p.evaluate('({...window.stats, build: Math.round(car.info.build), tris: car.info.total})'))); await p.close();
}
await b.close(); const n = files.length, cols = +(process.env.COLS ?? V.length), f = files.map((_, k) => `[${k}]null[v${k}];`).join(''), l = files.map((_, k) => `${(k % cols) * cw}_${Math.floor(k / cols) * chh}`).join('|');
execFileSync('ffmpeg', ['-v', 'error', '-y', ...files.flatMap(x => ['-i', x]), ...(n > 1 ? ['-filter_complex', `${f}${files.map((_, k) => `[v${k}]`).join('')}xstack=inputs=${n}:layout=${l}`] : []), '-frames:v', '1', out]); console.log(out);
