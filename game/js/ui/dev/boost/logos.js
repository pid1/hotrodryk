// Four original nitrous emblems, drawn on a 200 x 200 grid (0,0 = middle). Each is a list of shapes; the same list gives the colour picture and the relief
// (height + chrome) that the baker lights. No letters, no resemblance to a real nitrous label.
const TAU = Math.PI * 2;
const F = (stops, y0 = -90, y1 = 90) => ({ stops, y0, y1 });
const INK = '#0b0d18', FIRE = F([[0, '#fffbd0'], [.3, '#ffe04a'], [.62, '#ff8f14'], [1, '#f2300c']]), CHROME = F([[0, '#ffffff'], [.45, '#c4d3e4'], [.5, '#5b6b82'], [1, '#eef5ff']]);

// one bold flame, leaning forward, with a hooked tip and two side licks
const FLAME = 'M6 -96C14 -62 66 -44 66 14C66 24 63 33 58 41C72 34 78 22 80 10C92 52 62 92 2 92C-56 92 -84 54 -72 8C-67 22 -60 30 -50 34C-60 2 -42 -20 -26 -38C-26 -24 -22 -14 -14 -8C-16 -42 -8 -70 6 -96Z';
const CORE = 'M4 -6C10 14 36 22 36 48C36 68 22 80 2 80C-20 80 -34 67 -34 48C-34 34 -26 26 -20 14C-16 22 -12 26 -7 28C-8 14 -4 4 4 -6Z';
const chevGap = (y, t) => `M-120 ${y + 62}L0 ${y}L120 ${y + 62}V${y + 62 + t}L0 ${y + t}L-120 ${y + 62 + t}Z`;
const band = (y0, y1) => `M-130 ${y0 + 68}L0 ${y0}L130 ${y0 + 68}V${y1 + 68}L0 ${y1}L-130 ${y1 + 68}Z`;
const lick = (x, y, s, lean = 0) => `M${x + 2 * s + lean} ${y - 52 * s}C${x + 6 * s} ${y - 30 * s} ${x + 25 * s} ${y - 22 * s} ${x + 25 * s} ${y + 4 * s}C${x + 25 * s} ${y + 22 * s} ${x + 14 * s} ${y + 34 * s} ${x} ${y + 34 * s}C${x - 15 * s} ${y + 34 * s} ${x - 25 * s} ${y + 22 * s} ${x - 25 * s} ${y + 4 * s}C${x - 25 * s} ${y - 8 * s} ${x - 18 * s} ${y - 14 * s} ${x - 14 * s} ${y - 24 * s}C${x - 10 * s} ${y - 20 * s} ${x - 8 * s} ${y - 16 * s} ${x - 7 * s} ${y - 11 * s}C${x - 3 * s} ${y - 24 * s} ${x} ${y - 36 * s} ${x + 2 * s + lean} ${y - 52 * s}Z`;
const mir = d => ({ d, mir: true });

const blade = (a, r0, r1, w) => { // one curved turbine blade
  const P = (r, t) => [Math.cos(t) * r, Math.sin(t) * r].map(v => v.toFixed(1)).join(' ');
  return `M${P(r0, a)}Q${P((r0 + r1) * .55, a + .1)} ${P(r1, a + .62)}L${P(r1, a + .62 + w)}Q${P((r0 + r1) * .5, a + .1 + w * 1.15)} ${P(r0, a + w * 1.2)}Z`;
};
const ring = (r, y = 0) => `M${r} ${y}A${r} ${r} 0 1 1 ${-r} ${y}A${r} ${r} 0 1 1 ${r} ${y}Z`;

const FATB = 'M-46 -26C-46 -52 -18 -58 -16 -72V-84H16V-72C18 -58 46 -52 46 -26V56C46 68 38 76 26 76H-26C-38 76 -46 68 -46 56Z';

export const LOGOS = {
  // A: a flame cut into three arrowheads: "go!", and the three boosts of the meter
  A: [
    { d: FLAME, stroke: 26, fill: INK, h: .25 }, { d: FLAME, stroke: 15, fill: CHROME, h: .55, m: 1 }, { d: FLAME, fill: INK, h: .3 },
    { d: band(28, 150), clip: FLAME, inset: 5, fill: F([[0, '#ff5a18'], [1, '#c8100a']], 28, 92), h: .8 },
    { d: band(-26, 16), clip: FLAME, inset: 5, fill: F([[0, '#ffc02a'], [1, '#ff6a10']], -20, 60), h: .9 },
    { d: band(-190, -38), clip: FLAME, inset: 5, fill: F([[0, '#fffef0'], [.55, '#fff08a'], [1, '#ffc21a']], -90, 10), h: 1 },
  ],
  // B: a little bottle with wings, blasting off on its own fire
  B: [
    ...[INK, null].flatMap((ink, k) => [ // wings: three feathers each side
      ...[['M30 -34C62 -66 94 -72 120 -62C110 -42 92 -26 74 -20C54 -13 36 -12 22 -10Z', 0], ['M30 -14C60 -32 84 -32 104 -22C94 -6 76 2 60 6C44 10 32 10 22 10Z', 1], ['M30 8C50 -4 70 0 86 10C76 22 58 28 44 29C36 30 28 29 22 27Z', 2]].flatMap(([d, i]) => [false, true].map(m => ({ d, mir: m, ...(ink ? { stroke: 20, fill: INK, h: .22 } : { fill: F([[0, '#ffffff'], [.5, '#bcd0ea'], [1, '#6f86aa']], -60 + i * 24, 30), h: .6 + i * .06, m: 0 }) }))),
    ]),
    { d: lick(0, 74, .86).replace(/$/, ''), flip: 74, stroke: 18, fill: INK, h: .22 }, { d: lick(0, 74, .86), flip: 74, fill: F([[0, '#fff7c0'], [.4, '#ffc526'], [1, '#ff3a0c']], 40, 122), h: .7 }, { d: lick(0, 66, .42), flip: 66, fill: '#fffbe0', h: .85 },
    { d: 'M-37 -30C-37 -54 -17 -60 -14 -70V-84H14V-70C17 -60 37 -54 37 -30V42C37 54 29 61 17 61H-17C-29 61 -37 54 -37 42Z', stroke: 18, fill: INK, h: .3 },
    { d: 'M-37 -30C-37 -54 -17 -60 -14 -70V-84H14V-70C17 -60 37 -54 37 -30V42C37 54 29 61 17 61H-17C-29 61 -37 54 -37 42Z', fill: F([[0, '#6fd0ff'], [.35, '#1a6cff'], [1, '#0a22b0']], -80, 60), h: .95 },
    { d: 'M-20 -92H20V-78H-20Z', stroke: 5, fill: INK, h: .9 }, { d: 'M-20 -92H20V-78H-20Z', fill: F([[0, '#fff0b0'], [1, '#e08a10']], -92, -78), h: 1, m: 1 }, { d: 'M-37 -26H37V-17H-37Z', fill: '#eaf6ff', h: 1 }, { d: 'M-37 38H37V47H-37Z', fill: '#eaf6ff', h: 1 },
    { d: lick(0, 14, .56), fill: '#eaf6ff', h: 1.04 }, { d: lick(0, 20, .27), fill: '#1a5cff', h: .98 },
  ],
  // W: the winged bottle again, redrawn bold for the bottle on the road: two big feathers a side and a golden bottle, so it stands out on blue
  W: [
    ...[INK, null].flatMap(ink => [['M24 -26C50 -66 88 -80 118 -68C113 -36 94 -14 70 -6C54 -1 38 0 22 0Z', 0], ['M24 6C52 8 78 6 100 3C89 32 64 48 44 50C36 50 28 48 22 46Z', 1]].flatMap(([d, i]) => [false, true].map(m => ({ d, mir: m, ...(ink ? { stroke: 22, fill: INK, h: .22 } : { fill: F([[0, '#ffffff'], [.6, '#e4efff'], [1, '#9db4d8']], -76 + i * 78, 4 + i * 48), h: .6 + i * .06 }) })))),
    { d: FATB, stroke: 22, fill: INK, h: .3 }, { d: FATB, fill: F([[0, '#fff0a0'], [.35, '#ffc31a'], [1, '#ff6a08']], -70, 74), h: .95 },
    { d: 'M-22 -96H22V-76H-22Z', stroke: 10, fill: INK, h: .9 }, { d: 'M-22 -96H22V-76H-22Z', fill: F([[0, '#ffffff'], [1, '#a9bbd6']], -96, -76), h: 1 },
    { d: lick(0, 24, .86), fill: '#1238c8', h: 1.04 }, { d: lick(0, 34, .42), fill: '#8ff0ff', h: 1.08 },
  ],
  // C: a turbo wheel wearing a crown of three flames
  C: [
    ...[[-50, -40, .92, -14], [50, -40, .92, 14], [0, -58, 1.2, 0]].flatMap(([x, y, s, l]) => [{ d: lick(x, y, s, l), stroke: 22, fill: INK, h: .22 }]),
    { d: ring(66, 28), stroke: 20, fill: INK, h: .25 },
    ...[[-50, -40, .92, -14], [50, -40, .92, 14], [0, -58, 1.2, 0]].flatMap(([x, y, s, l]) => [{ d: lick(x, y, s, l), fill: F([[0, '#fff3a0'], [.45, '#ffae1c'], [1, '#f5320c']], y - 50 * s, y + 34 * s), h: .8 }, { d: lick(x, y + 13 * s, s * .5, l * .4), fill: '#fff6c8', h: .95 }]),
    { d: ring(66, 28), stroke: 8, fill: INK, h: .3 }, { d: ring(66, 28), fill: CHROME, y0: -40, h: .9, m: 1 }, { d: ring(53, 28), fill: '#10131f', h: .3 },
    ...Array.from({ length: 9 }, (_, i) => ({ d: blade(i / 9 * TAU, 14, 51, .34), ty: 28, fill: F([[0, '#ffffff'], [1, '#8ea3bd']], -30, 80), h: .75, m: .9 })),
    { d: ring(18, 28), fill: '#ff4b12', h: 1 }, { d: ring(9, 28), fill: '#ffe14a', h: 1.1 },
  ],
  // D: the baby fire dragon, straight on
  D: (() => {
    const head = 'M0 -58C38 -58 62 -34 62 -4C62 8 58 16 60 26C62 58 34 78 0 78C-34 78 -62 58 -60 26C-58 16 -62 8 -62 -4C-62 -34 -38 -58 0 -58Z', horn = 'M34 -44C44 -62 60 -76 84 -80C80 -58 74 -34 56 -22Z', ear = 'M56 -14C72 -30 90 -36 106 -34C102 -28 100 -20 102 -12C96 -8 92 0 92 10C84 10 76 16 58 26Z';
    const crest = [[-24, -60, .6, -12], [24, -60, .6, 12], [0, -66, .82, 0]], both = o => [o, { ...o, mir: true }];
    return [
      ...crest.map(([x, y, s, l]) => ({ d: lick(x, y, s, l), stroke: 20, fill: INK, h: .2 })), ...both({ d: horn, stroke: 18, fill: INK, h: .2 }), ...both({ d: ear, stroke: 18, fill: INK, h: .2 }), { d: head, stroke: 18, fill: INK, h: .25 },
      ...crest.map(([x, y, s, l]) => ({ d: lick(x, y, s, l), fill: F([[0, '#fff3a0'], [.5, '#ffae1c'], [1, '#f5320c']], y - 50 * s, y + 30 * s), h: .75 })),
      ...both({ d: horn, fill: F([[0, '#ffffff'], [1, '#e2b878']], -80, -20), h: .7 }), ...both({ d: ear, fill: F([[0, '#ff9a3a'], [1, '#e2481a']], -14, 26), h: .6 }),
      { d: head, fill: F([[0, '#4af0d0'], [.5, '#12b3a8'], [1, '#0a6f86']], -58, 78), h: .9 },
      { d: 'M0 18C30 18 48 28 48 44C48 62 28 70 0 70C-28 70 -48 62 -48 44C-48 28 -30 18 0 18Z', fill: F([[0, '#fff4d2'], [1, '#f2c988']], 18, 70), h: 1 },
      ...both({ d: 'M27 -34C41 -34 49 -22 49 -6C49 9 40 18 28 18C15 18 7 9 7 -6C7 -22 14 -34 27 -34Z', stroke: 5, fill: INK, h: .9 }), ...both({ d: 'M27 -34C41 -34 49 -22 49 -6C49 9 40 18 28 18C15 18 7 9 7 -6C7 -22 14 -34 27 -34Z', fill: '#ffffff', h: 1 }),
      ...both({ d: ring(16, -4), tx: 25, fill: '#ff8a10', h: 1 }), ...both({ d: ring(11, -4), tx: 25, fill: INK, h: 1 }), { d: ring(5, -10), tx: 21, fill: '#fff', h: 1 }, { d: ring(5, -10), tx: -29, fill: '#fff', h: 1 },
      ...both({ d: ring(4.4, 30), tx: 12, fill: '#8a5a2a', h: .8 }), { d: 'M-32 42C-20 60 20 60 32 42C22 49 -22 49 -32 42Z', fill: '#7a1a10', h: .7 }, ...both({ d: 'M13 47L18 58L23 45Z', fill: '#fff', h: 1 }),
      ...both({ d: 'M12 -44C22 -54 42 -52 52 -38C42 -44 24 -46 13 -38Z', fill: '#075766', h: 1.05 }),
    ];
  })(),
};

/** kind: 'color' or 'relief' (red = height, green = chrome). Returns a canvas, size px square, with a little air round the emblem. */
export function drawLogo(id, kind, size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), k = size / 268, relief = kind === 'relief';
  if (relief) { g.fillStyle = '#000'; g.fillRect(0, 0, size, size); }
  for (const s of LOGOS[id]) {
    let layer = g, cv = null; if (s.clip) { cv = document.createElement('canvas'); cv.width = cv.height = size; layer = cv.getContext('2d'); }
    layer.save(); layer.translate(size / 2, size / 2 + (id === 'C' ? 14 : 4) * k); layer.scale(k * (s.mir ? -1 : 1), k); layer.translate(s.tx ?? 0, s.ty ?? 0); if (s.flip != null) { layer.translate(0, 2 * s.flip); layer.scale(1, -1); }
    let f = s.fill; if (relief) f = `rgb(${Math.round(Math.min(1, s.h / 1.1) * 255)},${Math.round((s.m ?? 0) * 255)},0)`; else if (f.stops) { const q = s.flip != null ? [2 * s.flip - f.y0, 2 * s.flip - f.y1].reverse() : [f.y0, f.y1], gr = layer.createLinearGradient(0, q[0], 0, q[1]); for (const [t, col] of f.stops) gr.addColorStop(s.flip != null ? 1 - (1 - t) : t, col); f = gr; }
    const p = new Path2D(s.d); layer.fillStyle = layer.strokeStyle = f; layer.lineJoin = 'round'; if (s.stroke) { layer.lineWidth = s.stroke; layer.stroke(p); } layer.fill(p);
    if (s.clip) { layer.globalCompositeOperation = 'destination-in'; const q = new Path2D(s.clip); layer.fill(q); layer.globalCompositeOperation = 'destination-out'; layer.lineWidth = s.inset * 2; layer.stroke(q); layer.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(cv, 0, 0); }
    layer.restore();
  }
  return c;
}
