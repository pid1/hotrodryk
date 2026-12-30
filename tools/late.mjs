// node tools/late.mjs [track,track] [seeds]   settings can be changed from the pause screen: "always wins" switched on part-way still has to win, in all three games,
// even just before the line, and flipping it or self-driving at any moment must be harmless. One loss is a fail.
import { course } from './headless.mjs'; import { LEVEL_IDS } from './levels.mjs'; const { Race, MODES } = await import('../game/js/race.js'); let bad = 0; const N = +(process.argv[3] ?? 10);
for (const id of process.argv[2]?.split(',') ?? LEVEL_IDS) { const { L, T, ramps, pads } = await course(id), out = [];
  for (const mode of MODES) for (const at of [.02, .5, .8, .9, .95, .98, .995, 'flip']) { let lost = 0, odd = 0; for (let seed = 1; seed <= N; seed++) {
    let fin = null; const r = new Race(T, ramps, pads, { laps: L.laps ?? 2, seed, mode, alwaysWin: false, autodrive: seed % 2 === 0 }, (e, d) => { if (e === 'finish') fin = d; }); r.start();
    for (let k = 0; !fin && k < 60 * 400; k++) { const f = r.player.s / r.total; if (at === 'flip') { if (k % 97 === 0) r.set('autodrive', !r.o.autodrive); if (k % 131 === 0) r.set('alwaysWin', !r.o.alwaysWin); if (f > .9) r.set('alwaysWin', true); } else if (f > at) r.set('alwaysWin', true); r.step(1 / 60); if (r.cars.some(c => !Number.isFinite(c.s + c.d + c.h + c.v) || c.v < 0)) odd++; }
    if (fin?.place !== 1) lost++; if (odd) bad++; } bad += lost; if (lost || odd) out.push(`${mode} from ${at}: lost ${lost}/${N}${odd ? ' ODD ' + odd : ''}`); }
  console.log(out.length ? 'FAIL' : 'ok  ', id, out.join('  ')); }
console.log(bad ? bad + ' FAILED' : 'ALL WON'); process.exit(bad ? 1 : 0);
