// node tools/telemetry.mjs [--days 7] [--sid id] [--watch]   what `npm run lan` (or serve.mjs --telemetry) wrote to telemetry/log.jsonl: docs/measuring.md
import fs from 'fs'; const R = new URL('..', import.meta.url).pathname, F = R + 'telemetry/log.jsonl';
const has = k => process.argv.includes('--' + k), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, days = Math.min(30, Math.max(1, Math.round(+arg('days', 7)) || 7));
const med = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; }, hi = a => a.length ? Math.max(...a) : null, say = s => String(s ?? '').replace(/[^\x20-\x7e]/g, ' ');
/** one line in the older format (one event a line, details in a "hello") as a report */
const older = (rs, hello = new Map(rs.filter(r => r.k === 'hello').map(r => [r.sid, r]))) => rs.filter(r => r.k === 'load' || r.k === 'error' || (r.k === 'perf' && r.mode === 'race')).map(r => ({ ts: r.ts, sid: r.sid, browser: 'older log', os: hello.get(r.sid)?.touch ? 'touch device' : 'computer', gpu: hello.get(r.sid)?.gpu, events: [{ ...r, sec: 2 }] }));
const lines = () => { const all = !fs.existsSync(F) ? [] : fs.readFileSync(F, 'utf8').split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } }).filter(r => Date.parse(r.ts) > Date.now() - days * 864e5); return [...older(all.filter(r => !r.events)), ...all.filter(r => Array.isArray(r.events))]; };
function report() {
  const all = lines().filter(r => !arg('sid') || r.sid === arg('sid')); if (!all.length) return console.log('no reports in the last ' + days + ' days');
  for (const [k, rs] of Map.groupBy(all, r => `${say(r.gpu)}  ${say(r.browser)} on ${say(r.os)}`)) {
    const e = rs.flatMap(r => r.events), P = e.filter(x => x.k === 'perf'); console.log(`\n== ${k}\n   ${new Set(rs.map(r => r.sid)).size} visits, last ${rs.at(-1).ts}`);
    for (const [g, a] of Map.groupBy(P, x => `${x.level} ${x.tier}`)) console.log(`   ${say(g).padEnd(18)} ${String(a.reduce((n, x) => n + (x.sec ?? 5), 0)).padStart(5)}s  fps med ${med(a.map(x => x.fps))} low ${Math.min(...a.map(x => x.fps))}  p95 ${med(a.map(x => x.p95))}  worst ${hi(a.map(x => x.max))} ms  ${a.at(-1).res?.join('x')}`);
    const spots = [...Map.groupBy(P.flatMap(x => (x.hit ?? []).filter(q => q[1] != null).map(q => ({ l: x.level, s: Math.floor(q[1] * 20) / 20, ms: q[0] }))), x => `${x.l} ${x.s.toFixed(2)}`)].sort((a, b) => b[1].length - a[1].length).slice(0, 8); if (spots.length) console.log('   stutters (>45 ms) by place on the lap: ' + spots.map(([k, a]) => `${say(k)} x${a.length} (max ${hi(a.map(x => x.ms))})`).join('; '));
    const L = e.filter(x => x.k === 'load'); if (L.length) console.log('   loading: ' + L.slice(-5).map(x => { const slow = (x.stages ?? []).filter(q => q[1] > 400); return `${say(x.level)} ${say(x.tier)} ${(x.ms / 1000).toFixed(1)}s${slow.length ? ' [' + slow.map(q => `until ${q[0]}: ${(q[1] / 1000).toFixed(1)}s`).join(', ') + ']' : ''}`; }).join(', '));
    for (const x of e.filter(x => x.k === 'error').slice(-6)) console.log(`   ERROR (${say(x.level)}) ${say(x.m)}\n         ${say(x.stack).slice(0, 300)}`);
  }
}
report(); if (has('watch')) setInterval(() => { console.clear(); report(); }, 3000);
