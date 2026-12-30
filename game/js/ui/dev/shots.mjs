// node game/js/ui/dev/shots.mjs <WxH> name=query ...   -> game/shots/ui_<name>_<WxH>.png
import { chromium } from 'playwright'; const [size, ...jobs] = process.argv.slice(2), [w, h] = size.split('x').map(Number), touch = w < 1280;
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch && w < 900 });
for (const j of jobs) { const i = j.indexOf('='), n = j.slice(0, i), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', n, e.stack)); p.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && console.log(n, m.text())); await p.goto('http://localhost:5180/js/ui/demo.html?' + j.slice(i + 1)); await p.waitForFunction('window.READY'); await p.waitForTimeout(/count|toast/.test(j) ? 320 : 900); await p.screenshot({ path: `game/shots/ui_${n}_${size}.png` }); await p.close(); }
await b.close();
