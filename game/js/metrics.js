// Performance metrics for people running the game on their own network: docs/measuring.md. Not part of the hosted or offline builds.
// main.js loads this file; it adds its own row to the settings sheet, and measures and sends nothing until it is switched on.
import { clean } from './metrics_schema.js';
const WINDOW = 5000, EVERY = 30000, STUTTER = 45, MOST = 200; // ms, ms, ms, reports per visit
const pct = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * p))]; };
function family() {
  const u = navigator.userAgent, has = (...w) => w.some(x => u.includes(x));
  return { browser: has('Edg') ? 'Edge' : has('OPR', 'OPiOS') ? 'Opera' : has('SamsungBrowser') ? 'Samsung Internet' : has('Firefox', 'FxiOS') ? 'Firefox' : has('Chrome', 'CriOS') ? 'Chrome' : has('Safari') ? 'Safari' : 'Other',
    os: has('iPhone', 'iPad', 'iPod') || (has('Macintosh') && navigator.maxTouchPoints > 1) ? 'iOS' : has('Android') ? 'Android' : has('CrOS') ? 'ChromeOS' : has('Macintosh') ? 'macOS' : has('Windows') ? 'Windows' : has('Linux') ? 'Linux' : 'Other' };
}
/** measure and send to url until the returned function is called; told(text) hears how it goes */
function start(G, url, told) {
  let on = true, sid = [...crypto.getRandomValues(new Uint8Array(10))].map(b => (b % 36).toString(36)).join(''), q = [], sent = 0, raf = 0; // sid lives in memory only: a new one every visit
  const gl = G.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), about = { ...family(), gpu: String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) };
  const stopper = new AbortController(), opt = { signal: stopper.signal }, level = () => G.world?.level.id ?? G.ui.state.levelId, pack = () => clean({ v: 1, sid, ...about, events: q });
  const send = async () => {
    const p = on && sent < MOST ? pack() : null; q = []; if (!p) return; sent++;
    try { const r = await fetch(url, { method: 'POST', body: JSON.stringify(p), headers: { 'content-type': 'application/json' }, keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', ...opt }); if (!on) return; if (r.ok) told('Last sent at ' + new Date().toLocaleTimeString() + '.'); else { told(`The server answered ${r.status}, so sending has stopped. Is it running with --telemetry?`); if (r.status !== 429) stop(); } } catch { if (on) told('No answer from that address yet.'); } // a lost report is fine: never retry, never disturb the game
  };
  const seen = new Set(), oops = e => { const m = String(e?.message ?? e); if (seen.size < 10 && !seen.has(m)) { seen.add(m); q.push({ k: 'error', level: level(), m, stack: e?.stack }); } };
  addEventListener('error', e => oops(e.error ?? e.message), opt); addEventListener('unhandledrejection', e => oops(e.reason), opt); G.renderer.domElement.addEventListener('webglcontextlost', () => oops('WebGL context lost'), opt);
  let fr = [], hit = [], from = 0, prev = 0, loading = 0, hidden = false, stages = [];
  const flush = () => { if (fr.length > 20) q.push({ k: 'perf', level: level(), car: G.ui.state.carId, tier: G.tier, res: [G.post.w, G.post.h], fps: fr.length * 1000 / fr.reduce((a, b) => a + b, 0), p50: pct(fr, .5), p95: pct(fr, .95), max: pct(fr, 1), hit }); fr = []; hit = []; };
  const show = G.ui.showLoading, own = Object.hasOwn(G.ui, 'showLoading'), watched = function (f, m) { if (loading) stages.push([f, performance.now()]); return show.call(this, f, m); }; G.ui.showLoading = watched;
  const loop = now => {
    raf = requestAnimationFrame(loop); const d = now - prev; prev = now;
    if (G.mode === 'loading') { if (!loading) { flush(); loading = now; hidden = document.hidden; stages = []; } return; }
    if (loading) { if (!hidden && G.mode === 'race') q.push({ k: 'load', level: level(), tier: G.tier, ms: now - loading, stages: stages.map((s, i) => [s[0], s[1] - (i ? stages[i - 1][1] : loading)]) }); loading = 0; from = now; return; }
    if (G.mode !== 'race' || G.ui.screen !== 'hud' || document.hidden || d > 3000) { flush(); from = now; return; }
    fr.push(d); if (d > STUTTER && hit.length < 12) { const r = G.race; hit.push([d, r ? r.player.s / r.track.length % 1 : 0]); }
    if (now - from > WINDOW) { from = now; flush(); }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hidden = true; flush(); send(); } }, opt); addEventListener('pagehide', () => { flush(); send(); }, opt);
  const timer = setInterval(send, EVERY); prev = from = performance.now(); raf = requestAnimationFrame(loop);
  function stop() { if (!on) return; on = false; stopper.abort(); clearInterval(timer); cancelAnimationFrame(raf); if (G.ui.showLoading === watched) { if (own) G.ui.showLoading = show; else delete G.ui.showLoading; } sid = ''; q = []; fr = []; hit = []; stages = []; seen.clear(); }
  return stop;
}

const KEY = 'hr_metrics', OWN = location.origin + '/metrics';
/** a full http(s) address, or null; nothing = the server this page came from */
const address = v => { v = String(v ?? '').trim(); if (!v) return OWN; try { const u = new URL(v); return /^https?:$/.test(u.protocol) && !u.username && !u.password ? u.href : null; } catch { return null; } };
export function setupMetrics(G) {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { }
  const Q = new URLSearchParams(location.search), link = Q.has('metrics') ? address(Q.get('metrics')) : undefined; // ?metrics=<address>: on for this visit only, never saved
  const S = { on: !!link || (saved.on ?? document.querySelector('meta[name=metrics]')?.content === 'on'), url: link || address(saved.url) || OWN, link: !!link }; let stop = null;
  G.ui.$('.rows').insertAdjacentHTML('beforeend', `<button type="button" class="set metrics" role="switch"><span><b>Send performance metrics</b><small>Speed, picture quality, track and car, loading times, errors, and the kind of browser, system and graphics chip. No names. For tuning the game on your own network.</small></span><i class="sw"></i></button>
  <label class="set field metrics-to"><span><b>Send metrics to</b><small aria-live="polite"></small></span><input type="url" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></label>`);
  const sw = G.ui.$('button.metrics'), input = G.ui.$('.metrics-to input'), note = G.ui.$('.metrics-to small'), told = t => { note.textContent = t; };
  const banner = document.createElement('div'); banner.className = 'metrics-banner'; banner.style.cssText = 'position:fixed;left:50%;bottom:6px;transform:translateX(-50%);max-width:46vw;padding:4px 10px;border-radius:8px;background:#000c;color:#fff;font:600 12px/1.35 system-ui,sans-serif;overflow-wrap:anywhere;text-align:center;z-index:99;pointer-events:none'; document.body.append(banner);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: S.on, ...(S.url === OWN ? {} : { url: S.url }) })); } catch { } };
  const apply = () => {
    stop?.(); stop = null; sw.setAttribute('aria-checked', S.on); input.value = S.url; told(S.on ? 'On. Reports go to this address.' : 'Off. Nothing is measured or sent.');
    banner.hidden = !(S.on && S.link); banner.textContent = banner.hidden ? '' : 'Sending performance metrics to ' + S.url; if (S.on) stop = start(G, S.url, told);
  };
  sw.addEventListener('click', () => { S.on = !S.on; if (S.link) { S.link = false; S.url = address(saved.url) || OWN; } save(); apply(); }); // an address that came from a link is forgotten here
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
  input.addEventListener('change', () => { const u = address(input.value); if (!u) { stop?.(); stop = null; S.on = false; sw.setAttribute('aria-checked', false); banner.hidden = true; return told('Off. That needs to be a full address starting with http:// or https://'); } S.url = saved.url = u; S.link = false; save(); apply(); });
  apply(); if (link === null) { banner.hidden = false; banner.textContent = 'The metrics address in this link is not an http(s) address, so it was ignored.'; }
}
