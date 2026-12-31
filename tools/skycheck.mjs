// node tools/skycheck.mjs [url] [level ...]  — can a bad pixel in the sky black out the road and the cars? Plants one in every track's sky, makes pow() strict
// (below zero = invalid, as on some graphics cards), then lights a white ball with that sky alone. --bare removes the guard in world.js: every track must then FAIL.
import { chromium } from 'playwright'; import { LEVEL_IDS } from './levels.mjs';
const bare = process.argv.includes('--bare'), a = process.argv.slice(2).filter(x => x !== '--bare'), url = a[0]?.startsWith('http') ? a.shift() : 'http://localhost:5180/', ids = a.length ? a : LEVEL_IDS; let bad = 0;
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
await Promise.all([0, 1, 2].map(async w => { for (const id of ids.filter((_, i) => i % 3 === w)) {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && /shader|program/i.test(m.text()) && errs.push(m.text().slice(0, 300)));
  await p.addInitScript(bare => { window.__planted = 0; const G = WebGL2RenderingContext.prototype, o = G.shaderSource, bad = 'uintBitsToFloat(0x7fc00000u)';
    G.shaderSource = function (s, src) {
      if (src.includes('skyMain();')) { window.__planted++; src = src.replace('skyMain();', `skyMain(); if(gl_FragCoord.x<4.&&gl_FragCoord.y<4.) gl_FragColor=vec4(${bad});`); if (bare) src = src.replace('return x>=0.?min(x,3e4):0.;', 'return x;'); }
      if (src.startsWith('#version 300 es') && /\bpow\s*\(/.test(src)) { const L = src.split('\n'); const k = L.findIndex(x => /^\s*precision\s+\w+\s+float/.test(x)); if (k < 0) return o.call(this, s, src);
        const F = ['float', 'vec2', 'vec3', 'vec4'].map((t, n) => n ? `${t} strictPow(${t} a,${t} b){ ${t} r=pow(a,b); ${[...'xyzw'].slice(0, n + 1).map(c => `if(a.${c}<0.) r.${c}=${bad};`).join(' ')} return r; }` : `float strictPow(float a,float b){ return a<0.?${bad}:pow(a,b); }`).join('\n');
        const M = L.map(x => /^\s*#define\s+pow/.test(x) ? x : x.replace(/\bpow\s*\(/g, 'strictPow(')); M.splice(k + 1, 0, F); src = M.join('\n'); }
      return o.call(this, s, src); }; }, bare);
  try {
    await p.goto(url + '?seed=5&fixed&q=medium'); await p.waitForFunction('window.__game', null, { timeout: 60000 }); await p.evaluate(l => { __game.start({ levelId: l }); }, id); await p.waitForFunction('__game.mode==="race"', null, { timeout: 110000 });
    const r = await p.evaluate(() => { const g = __game, T = g.THREE, R = g.renderer; let S = g.cars[0].group; while (S.parent) S = S.parent; const s = new T.Scene(), c = new T.PerspectiveCamera(40, 1, .1, 10), m = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.MeshStandardMaterial({ roughness: .6 })), t = new T.WebGLRenderTarget(32, 32), px = new Uint8Array(32 * 32 * 4);
      s.environment = S.environment; s.add(m); c.position.z = 3; const tone = R.toneMapping; R.toneMapping = 0; R.setRenderTarget(t); R.setClearColor(0, 1); R.clear(); R.render(s, c); R.readRenderTargetPixels(t, 0, 0, 32, 32, px); R.setRenderTarget(null); R.toneMapping = tone; let dark = 0, sum = 0, n = 0; for (let y = 10; y < 22; y++) for (let x = 10; x < 22; x++) { const i = (y * 32 + x) * 4, v = px[i] + px[i + 1] + px[i + 2]; n++; sum += v; if (v < 2) dark++; } return { dark, n, mean: Math.round(sum / n / 3), planted: window.__planted }; });
    const ok = r.dark === 0 && r.planted > 0 && !errs.length; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', id.padEnd(8), `black ${r.dark}/${r.n}, brightness ${r.mean}, planted ${r.planted}`, errs[0] ?? '');
  } catch (e) { bad++; console.log('FAIL', id, e.message.slice(0, 200)); } await p.close(); } }));
await b.close(); console.log(bad ? `${bad} FAIL` : 'ALL PASS'); process.exit(bad ? 1 : 0);
