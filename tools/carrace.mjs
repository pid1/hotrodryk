// node tools/carrace.mjs [level=coast] [q=low] [cars=all] [WxH=960x540]   every car through one full self-driven race; a chase shot of each -> game/shots/car_race_<id>.png
import { chromium } from 'playwright'; const [lv = 'coast', q = 'low', only = '', size = '960x540'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 300)));
await p.goto(`http://localhost:5180/?fixed&seed=3&q=${q}`); await p.waitForFunction('window.__game?.mode==="menu"', null, { timeout: 60000 }); const ids = only ? only.split(',') : await p.evaluate(async () => (await import('./js/cars.js')).CARS.map(c => c.id)); let bad = 0;
for (const id of ids) {
  await p.evaluate(([c, l]) => { Object.assign(__game.ui.state, { carId: c }); __game.start({ carId: c, levelId: l, selfDrive: true, alwaysWin: true }); }, [id, lv]); await p.waitForFunction('__game.mode==="race"', null, { timeout: 90000 }); await p.waitForTimeout(200);
  await p.evaluate('__game.skip(4.2); for (let i = 0; i < 80; i++) __game.skip(.1)'); await p.waitForTimeout(150); await p.addStyleTag({ content: '.count,.toasts{display:none!important}' }); await p.screenshot({ path: `game/shots/car_race_${id}${h > w ? '_p' : ''}.png` });
  const r = await p.evaluate(() => { let n = 0; while (!__game.finT && n++ < 200) __game.skip(1); const P = __game.race.player; return { fin: !!P.finished, place: P.place, t: Math.round(__game.race.t), car: __game.cars[0].group.name }; });
  const ok = r.fin && r.place === 1 && r.car === id; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', id, JSON.stringify(r));
}
console.log(errs.length ? 'ERRORS ' + [...new Set(errs)].slice(0, 5).join(' | ') : 'no errors'); await b.close(); process.exit(bad || errs.length ? 1 : 0);
