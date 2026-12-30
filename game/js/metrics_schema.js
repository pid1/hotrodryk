// The whole list of what a metrics report may contain. The game (metrics.js) and the collector (tools/serve.mjs) both pass reports through clean(),
// so anything not named here is never sent and never saved. The list is explained in docs/measuring.md: change both together.
export const MAX_BYTES = 16384, MAX_EVENTS = 40;
export const BROWSERS = ['Safari', 'Chrome', 'Firefox', 'Edge', 'Opera', 'Samsung Internet', 'Other'], SYSTEMS = ['iOS', 'Android', 'macOS', 'Windows', 'ChromeOS', 'Linux', 'Other'];
const TIERS = ['ultra', 'high', 'medium', 'low'], one = (list, v, other = null) => list.includes(v) ? v : other, id = v => typeof v === 'string' && /^[a-z0-9_-]{1,24}$/.test(v) ? v : null;
const num = (v, hi, dp = 0) => typeof v === 'number' && Number.isFinite(v) ? +Math.min(hi, Math.max(0, v)).toFixed(dp) : null;
const pairs = (v, max, f) => Array.isArray(v) ? v.slice(0, max).filter(Array.isArray).map(f) : [];

/** Error text without web addresses (only the file name and line stay), folders, email or network addresses. */
export function trimText(s, max) {
  return String(s ?? '').slice(0, 8000).replace(/[^\x20-\x7e\n]/g, ' ').replace(/data:[^\s)'"]+/gi, 'data:')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s)'"]*/gi, u => { const rest = u.replace(/^[^:]+:\/\/[^/?#]*/, ''), file = rest.split(/[?#]/)[0].split('/').pop(), line = /(?::\d+){1,2}$/.exec(rest)?.[0] ?? ''; return file.endsWith(line) ? file : file + line; })
    .replace(/(?:\/(?:Users|home|private|var)\/|\b[A-Z]:\\)[^\s:)'"]+/g, '[path]').replace(/[\w.+-]+@(?![\w.-]*\.(?:m?js|html)\b)[\w-]+(?:\.[\w-]+)+/g, '[removed]').replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '[removed]').slice(0, max);
}
const EVENTS = {
  perf: e => ({ level: id(e.level), car: id(e.car), tier: one(TIERS, e.tier), res: Array.isArray(e.res) ? [num(e.res[0], 9999), num(e.res[1], 9999)] : null, fps: num(e.fps, 500, 1), p50: num(e.p50, 9999, 1), p95: num(e.p95, 9999, 1), max: num(e.max, 9999, 1), hit: pairs(e.hit, 12, q => [num(q[0], 9999), num(q[1], 1, 3)]) }), // hit: [length of the stutter in ms, place on the lap 0-1]
  load: e => ({ level: id(e.level), tier: one(TIERS, e.tier), ms: num(e.ms, 600000), stages: pairs(e.stages, 40, q => [num(q[0], 1, 2), num(q[1], 600000)]) }), // stages: [progress 0-1, ms]
  error: e => ({ level: id(e.level), m: trimText(e.m, 300), stack: trimText(e.stack, 900) }),
};
/** Returns a report holding only allowed fields, or null if it isn't one. */
export function clean(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p) || p.v !== 1 || typeof p.sid !== 'string' || !/^[a-z0-9]{8,16}$/.test(p.sid) || !Array.isArray(p.events)) return null;
  const events = p.events.slice(0, MAX_EVENTS).filter(e => e && typeof e === 'object' && Object.hasOwn(EVENTS, e.k)).map(e => ({ k: e.k, ...EVENTS[e.k](e) }));
  return events.length ? { v: 1, sid: p.sid, browser: one(BROWSERS, p.browser, 'Other'), os: one(SYSTEMS, p.os, 'Other'), gpu: trimText(p.gpu, 120).replace(/\n/g, ' '), events } : null;
}
