// node --test tools/test/hosted.test.mjs   the public builds hold no performance metrics, and a whole race asks for nothing but the game's own files.
// Runs the hosted build with `wrangler dev` (local mode: no Cloudflare account, nothing leaves this computer). The race needs a graphics card, so CI skips it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn, execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import net from 'net';
const R = path.resolve(import.meta.dirname, '../..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hr-hosted-')), site = dir + '/site', local = dir + '/local', build = (...a) => execFileSync(process.execPath, [R + '/tools/build.mjs', ...a], { stdio: ['ignore', 'ignore', 'inherit'] });
build(site, '--site'); build(local); const walk = d => fs.readdirSync(d, { recursive: true }).map(f => path.join(d, f)).filter(f => fs.statSync(f).isFile()), holds = (f, re) => re.test(fs.readFileSync(f, 'latin1'));
const port = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); }), P = await port(), url = 'http://127.0.0.1:' + P;
fs.writeFileSync(dir + '/wrangler.toml', fs.readFileSync(R + '/wrangler.toml', 'utf8').replace(/^\[build\][\s\S]*?(?=^\[)/m, '').replace(/^\[\[routes\]\][\s\S]*$/m, '').replace('"./build/site"', JSON.stringify(site)).replace('"worker/films.js"', JSON.stringify(R + '/worker/films.js')));
const w = spawn(process.execPath, [R + '/node_modules/wrangler/bin/wrangler.js', 'dev', '--config', dir + '/wrangler.toml', '--local', '--ip', '127.0.0.1', '--port', String(P), '--inspector-port', String(await port())], { cwd: dir, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; for (const s of [w.stdout, w.stderr]) s.on('data', d => { log += d; });
test.after(async () => { const gone = new Promise(r => w.once('exit', r)); w.kill('SIGINT'); await Promise.race([gone, new Promise(r => setTimeout(r, 5000))]); w.kill('SIGKILL'); fs.rmSync(dir, { recursive: true, force: true }); });
let up = false; for (let i = 0; i < 120 && !up; i++) { await new Promise(r => setTimeout(r, 250)); up = await fetch(url + '/.build-id').then(r => r.ok, () => false); } if (!up) throw Error('wrangler dev did not start:\n' + log);

test('no metrics code, setting or address in the public builds', () => {
  const bad = /metrics_schema|setupMetrics|hr_metrics|performance metrics|\/api\/|sendBeacon|XMLHttpRequest/i; assert.ok(walk(local + '/web').some(f => holds(f, bad)), 'the search works: the home-network build has them');
  const pub = [...walk(site), local + '/hot-rodryk.html']; assert.ok(pub.length > 10); assert.deepEqual(pub.filter(f => holds(f, bad)), []);
  assert.ok(!fs.readFileSync(local + '/files.json', 'utf8').includes('metrics'));
});
test('served with its security headers, and nothing to send to', async () => {
  const r = await fetch(url + '/'), csp = r.headers.get('content-security-policy'); assert.equal(r.status, 200); assert.match(csp, /default-src 'none'/); assert.match(csp, /connect-src 'none'/); assert.ok(!/script-src[^;]*unsafe/.test(csp)); assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
  for (const p of ['/privacy', '/licenses.txt', '/robots.txt', '/llms.txt', '/share.jpg', '/icon.svg']) assert.equal((await fetch(url + p)).status, 200, p);
  for (const p of ['/metrics', '/api/diagnostics']) { assert.equal((await fetch(url + p)).status, 404, p); assert.ok((await fetch(url + p, { method: 'POST', body: '{}' })).status >= 400, p); }
});
test('films can be fetched in pieces, or Safari plays none of them', async () => {
  const u = url + '/vid/coast.mp4', all = Buffer.from(await (await fetch(u)).arrayBuffer()), piece = async range => { const r = await fetch(u, { headers: { range } }); return [r.status, r.headers.get('content-range'), Buffer.from(await r.arrayBuffer())]; }, n = all.length;
  assert.ok(n > 1e5); assert.deepEqual(await piece('bytes=0-1'), [206, `bytes 0-1/${n}`, all.subarray(0, 2)]); assert.deepEqual(await piece('bytes=1000-'), [206, `bytes 1000-${n - 1}/${n}`, all.subarray(1000)]); assert.deepEqual(await piece('bytes=-50'), [206, `bytes ${n - 50}-${n - 1}/${n}`, all.subarray(n - 50)]);
  assert.equal((await piece(`bytes=${n}-`))[0], 416); const h = await fetch(u, { method: 'HEAD' }); assert.equal(h.status, 200); assert.equal(h.headers.get('content-type'), 'video/mp4'); assert.equal((await fetch(url + '/vid/none.mp4')).status, 404); assert.equal((await fetch(u, { method: 'POST', body: 'x' })).status >= 400, true);
  const code = fs.readFileSync(R + '/worker/films.js', 'utf8'); assert.ok(!/https?:|console|env\.(?!ASSETS)/.test(code), 'the host code knows no address and logs nothing');
});
test('a whole race asks for nothing but its own files, even with ?metrics=', { skip: !!process.env.CI }, async () => {
  const { chromium } = await import('playwright'), b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 900, height: 600 } }), asked = [], errors = []; p.on('request', r => { if (!r.url().startsWith('data:')) asked.push([r.method(), r.url()]); }); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await p.goto(url + '/?q=low&metrics=' + encodeURIComponent('http://127.0.0.1:9/metrics')); await p.waitForFunction(() => window.__game?.mode === 'menu', null, { timeout: 60000 }); assert.equal(await p.locator('button.metrics').count(), 0); assert.equal(await p.locator('.metrics-banner').count(), 0);
    await p.evaluate("__game.start({levelId:'coast'})"); await p.waitForFunction(() => window.__game.mode === 'race', null, { timeout: 90000 }); await p.waitForTimeout(8000); await p.evaluate('(()=>{let n=0;while(!__game.finT&&n++<300)__game.skip(1)})()'); await p.waitForFunction(() => window.__game.ui.screen === 'results', null, { timeout: 30000 }); await p.goto('about:blank');
    assert.ok(asked.length >= 3, 'the recorder works'); const own = new Set(walk(site).map(f => url + '/' + path.relative(site, f))); own.add(url + '/');
    assert.deepEqual(asked.filter(([m, u]) => !(m === 'GET' && own.has(u.split('?')[0]) && (u === asked[0][1] || !u.includes('?'))) && u !== 'about:blank'), []); assert.deepEqual(errors, []);
  } finally { await b.close(); }
});
