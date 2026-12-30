// Our own block alphabet, drawn on a 100-high grid (no font files needed). Heavy stems, clipped corners.
const G = {
  A: [64, 'M0 100V20L20 0H44L64 20V100H40V74H24V100ZM24 52H40V30L34 23H30L24 30Z'], B: [64, 'M0 0H48L62 14V38L54 49L64 60V86L50 100H0ZM24 22V39H40V22ZM24 60V78H40V60Z'],
  C: [62, 'M16 0H62V24H30L24 30V70L30 76H62V100H16L0 84V16Z'], D: [64, 'M0 0H46L64 18V82L46 100H0ZM24 24V76H36L40 71V29L36 24Z'],
  E: [58, 'M0 0H58V23H24V39H53V61H24V77H58V100H0Z'], F: [58, 'M0 0H58V23H24V41H53V64H24V100H0Z'], G: [64, 'M16 0H64V24H30L24 30V70L30 76H40V62H32V44H64V100H16L0 84V16Z'],
  H: [64, 'M0 0H24V38H40V0H64V100H40V62H24V100H0Z'], I: [26, 'M0 0H26V100H0Z'], J: [60, 'M34 0H60V84L44 100H14L0 86V64H24V76H34Z'], K: [68, 'M0 0H24V36L40 0H66L46 48L68 100H42L26 64L24 68V100H0Z'],
  L: [56, 'M0 0H24V76H56V100H0Z'], M: [84, 'M0 0H26L42 34L58 0H84V100H60V50L48 76H36L24 50V100H0Z'], N: [68, 'M0 0H24L44 46V0H68V100H44L24 54V100H0Z'],
  O: [66, 'M16 0H50L66 16V84L50 100H16L0 84V16ZM28 24L24 29V71L28 76H38L42 71V29L38 24Z'], P: [64, 'M0 0H48L64 16V52L48 68H24V100H0ZM24 23V45H40V23Z'],
  Q: [70, 'M16 0H50L66 16V80L76 108H52L48 100H16L0 84V16ZM28 24L24 29V71L28 76H38L42 71V29L38 24Z'], R: [66, 'M0 0H48L64 16V46L54 58L66 100H41L32 67H24V100H0ZM24 23V44H40V23Z'],
  S: [64, 'M14 0H60V23H25V38H48L63 52V86L48 100H2V77H38V62H14L0 48V14Z'], T: [64, 'M0 0H64V24H44V100H20V24H0Z'], U: [64, 'M0 0H24V71L28 76H36L40 71V0H64V84L48 100H16L0 84Z'],
  V: [70, 'M0 0H26L35 58L44 0H70L50 100H20Z'], W: [92, 'M0 0H24L30 56L38 14H54L62 56L68 0H92L78 100H54L46 62L38 100H14Z'], X: [70, 'M0 0H27L35 27L43 0H70L50 50L70 100H43L35 73L27 100H0L20 50Z'],
  Y: [68, 'M0 0H26L34 32L42 0H68L46 62V100H22V62Z'], Z: [62, 'M0 0H62V24L28 76H62V100H0V76L34 24H0Z'],
  0: [64, 'M16 0H48L64 16V84L48 100H16L0 84V16ZM28 24L24 29V71L28 76H36L40 71V29L36 24Z'], 1: [42, 'M16 0H42V100H17V33H0V16Z'], 2: [64, 'M14 0H50L64 14V44L32 76H64V100H0V70L40 35V23H24V36H0V14Z'],
  3: [62, 'M2 0H48L62 14V40L54 50L62 60V86L48 100H2V77H38V61H14V39H38V23H2Z'], 4: [64, 'M0 0H24V44H38V0H62V100H38V67H0Z'], 5: [62, 'M0 0H60V23H24V36H48L62 50V86L48 100H0V77H38V59H0Z'],
  6: [62, 'M16 0H60V23H30L24 29V38H48L62 52V86L48 100H14L0 86V16ZM24 59V78H38V59Z'], 7: [62, 'M0 0H62V26L38 100H12L34 24H0Z'], 8: [64, 'M14 0H50L62 12V40L55 49L64 59V86L50 100H14L0 86V59L9 49L2 40V12ZM25 21V39H39V21ZM24 60V79H40V60Z'],
  9: [62, 'M46 100H2V77H32L38 71V62H14L0 48V14L14 0H48L62 14V84ZM38 41V22H24V41Z'], '!': [27, 'M0 0H27L22 64H5ZM2 75H25V100H2Z'], '?': [62, 'M14 0H48L62 14V44L42 62V68H18V52L38 35V23H24V34H0V14ZM18 76H42V100H18Z'],
  '/': [52, 'M30 0H52L22 100H0Z'], '-': [38, 'M0 40H38V62H0Z'], '+': [60, 'M19 20H41V39H60V61H41V80H19V61H0V39H19Z'], '.': [24, 'M0 76H24V100H0Z'], "'": [22, 'M0 0H22L16 34H4Z'], ':': [24, 'M0 20H24V44H0ZM0 68H24V92H0Z'], '&': [38, 'M0 40H38V62H0Z'],
};
const KERN = { 'RY': -8, 'YK': -4, 'OT': -4, 'AT': -6, 'TA': -8, 'LT': -8, 'AV': -10, 'VA': -10, 'RT': -4, 'LY': -8, 'TO': -3 };
const shift = (d, dx, k = 1, dy = 0) => d.replace(/([MLHV])([-\d.]+)(?: ([-\d.]+))?/g, (_, c, a, b) => c === 'H' ? 'H' + r(a * k + dx) : c === 'V' ? 'V' + r(a * k + dy) : c + r(a * k + dx) + ' ' + r(b * k + dy)), r = n => +(+n).toFixed(1);
let uid = 0; export const nextId = p => p + (++uid);

/** text -> one path, {d, w} at height h */
export function outline(text, h = 100, gap = 7, x0 = 0, y0 = 0) {
  const k = h / 100; let x = 0, d = '', prev = '';
  for (const ch of String(text).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')) { if (ch === ' ') { x += 34; prev = ''; continue; } const g = G[ch]; if (!g) continue; if (prev) x += KERN[prev + ch] ?? 0; d += shift(g[1], x0 + x * k, k, y0); x += g[0] + gap; prev = ch; }
  return { d, w: Math.max(0, x - gap) * k };
}
export const PALETTES = { // [top, upper-mid, lower-mid, bottom], extrusion
  flame: [['#fff7d6', '#ffe14a', '#ff9d14', '#ff4b12'], '#8f1d00'], gold: [['#fffbe0', '#ffe14a', '#ffb300', '#ffd84a'], '#7a4300'], silver: [['#ffffff', '#dfe9f2', '#a9bccd', '#e9f2f8'], '#3c4c5c'],
  bronze: [['#ffe9d0', '#ffb37a', '#d9702c', '#ffae70'], '#63290a'], cream: [['#ffffff', '#fff6e0', '#ffe3b0', '#fff1d0'], '#5a3a1c'], ice: [['#ffffff', '#b8f6ff', '#27c8ff', '#0a86ff'], '#003a7a'], lime: [['#fbffd8', '#d3ff4a', '#6be01f', '#1fb04a'], '#0c4a20'], hot: [['#fff0ea', '#ffb199', '#ff4a3d', '#e3123c'], '#5e0018'],
};
/** chunky extruded lettering as an <svg> string. The svg scales to its box; aria-hidden (labels live on the buttons). */
export function lettering(text, { palette = 'flame', skew = -11, cls = '', depth = 9, stroke = 13, suffix = '', gap = 7 } = {}) {
  const [c, ex] = PALETTES[palette] ?? PALETTES.flame, id = nextId('lt'), a = outline(text, 100, gap), b = suffix ? outline(suffix, 44, 7, a.w + 11, 0) : { d: '', w: -11 }, w = a.w + 11 + b.w, sl = Math.tan(-skew * Math.PI / 180) * 100, p = stroke, d = a.d + b.d;
  return `<svg class="${cls}" aria-hidden="true" viewBox="${-p} ${-p} ${r(w + sl + p * 2 + 4)} ${100 + p * 2 + depth}"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset=".53" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient></defs><g transform="translate(${r(sl)} 0) skewX(${skew})" stroke-linejoin="round"><path d="${d}" transform="translate(0 ${depth})" fill="#10131f" stroke="#10131f" stroke-width="${stroke}"/><path d="${d}" fill="#10131f" stroke="#10131f" stroke-width="${stroke}"/><path d="${d}" transform="translate(0 ${depth * .55})" fill="${ex}" stroke="${ex}" stroke-width="2"/><path d="${d}" fill="url(#${id})" fill-rule="evenodd"/></g></svg>`;
}
export const digit = n => G[n];

/** the wordmark: first word on a slanted plate, the rest big with flames licking off its tail, racing stripes through the back */
export function logo(title, cls = 'logo') {
  const words = String(title || 'RACER').trim().split(/\s+/), small = words.length > 1 ? words.shift() : '', big = words.join(' '), A = outline(big, 100, 6), S = small ? outline(small, 50, 8) : null, id = nextId('lg'), W = A.w, top = S ? 66 : 8, L = 176;
  const fl = (s, y = 0) => `M${r(40)} ${r(4 + y)}C${r(-10 * s)} ${-4 + y} ${r(-60 * s)} ${10 + y} ${r(-112 * s)} ${-6 + y}C${r(-92 * s)} ${16 + y} ${r(-62 * s)} ${22 + y} ${r(-36 * s)} ${27 + y}C${r(-84 * s)} ${32 + y} ${r(-126 * s)} ${34 + y} ${r(-172 * s)} ${22 + y}C${r(-140 * s)} ${48 + y} ${r(-92 * s)} ${50 + y} ${r(-46 * s)} ${54 + y}C${r(-82 * s)} ${62 + y} ${r(-106 * s)} ${70 + y} ${r(-146 * s)} ${66 + y}C${r(-108 * s)} ${88 + y} ${r(-60 * s)} ${88 + y} ${r(-30 * s)} ${84 + y}C${r(-44 * s)} ${94 + y} ${r(-62 * s)} ${98 + y} ${r(-84 * s)} ${100 + y}C${r(-40 * s)} ${110 + y} 0 ${100 + y} 40 ${98 + y}Z`;
  return `<svg class="${cls}" role="img" aria-label="${String(title).replace(/[<>"&]/g, '')}" viewBox="${-L - 4} -8 ${r(W + L + 62)} ${top + 128}"><defs>
<linearGradient id="${id}a" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset="0" stop-color="#fffbe6"/><stop offset=".47" stop-color="#ffe34d"/><stop offset=".5" stop-color="#ff8a10"/><stop offset="1" stop-color="#ff3d0a"/></linearGradient>
<linearGradient id="${id}b" gradientUnits="userSpaceOnUse" x1="-170" y1="0" x2="40" y2="0"><stop offset="0" stop-color="#ff2f0a"/><stop offset=".6" stop-color="#ff7a10"/><stop offset="1" stop-color="#ffd21a"/></linearGradient>
<linearGradient id="${id}c" gradientUnits="userSpaceOnUse" x1="-110" y1="0" x2="30" y2="0"><stop offset="0" stop-color="#ff9a12"/><stop offset="1" stop-color="#fff3a8"/></linearGradient></defs>
<g transform="translate(20 ${top}) skewX(-11)" stroke-linejoin="round">
<path d="${fl(1)}" fill="url(#${id}b)" stroke="#10131f" stroke-width="13" paint-order="stroke"/><path d="${fl(.62)}" transform="translate(4 5) scale(1 .9)" fill="url(#${id}c)"/>
<path d="${A.d}" transform="translate(0 10)" fill="#10131f" stroke="#10131f" stroke-width="17"/><path d="${A.d}" fill="#10131f" stroke="#10131f" stroke-width="17"/><path d="${A.d}" transform="translate(0 6)" fill="#8f1d00"/><path d="${A.d}" fill="url(#${id}a)" fill-rule="evenodd"/>
${S ? `<g transform="translate(6 -62)"><path d="M-16 -4H${r(S.w + 16)}V54H-16Z" fill="#10131f" stroke="#10131f" stroke-width="10"/><path d="M-16 -4H${r(S.w + 16)}V54H-16Z" fill="#ff4b12"/><path d="M-16 -4H${r(S.w + 16)}V8H-16Z" fill="#ff8a3a"/><path d="${S.d}" fill="#fff6e0" fill-rule="evenodd"/>${[0, 1, 2].map(i => `<path d="M${r(S.w + 30 + i * 21)} -4h11v58h-11z" fill="${['#ffd60a', '#ffd60a', '#ffd60a'][i]}" stroke="#10131f" stroke-width="7" paint-order="stroke" opacity="${1 - i * .22}"/>`).join('')}</g>` : ''}
</g></svg>`;
}
