// Our nitrous logo: a golden bottle with white wings and a blue flame. One list of shapes, for the menu icon, the bottles on the road and the boost meter's badge.
// 0,0 is its middle; it is about 250 wide and 190 tall. Original: no letters, no resemblance to a real nitrous brand.
const INK = '#0b0d18', WINGS = ['M24 -26C50 -66 88 -80 118 -68C113 -36 94 -14 70 -6C54 -1 38 0 22 0Z', 'M24 6C52 8 78 6 100 3C89 32 64 48 44 50C36 50 28 48 22 46Z'];
const BODY = 'M-46 -26C-46 -52 -18 -58 -16 -72V-84H16V-72C18 -58 46 -52 46 -26V56C46 68 38 76 26 76H-26C-38 76 -46 68 -46 56Z', CAP = 'M-22 -96H22V-76H-22Z';
const FLAME = 'M2 -21C5 -2 22 5 22 27C22 43 12 53 0 53C-13 53 -22 43 -22 27C-22 17 -15 12 -12 3C-9 7 -7 10 -6 15C-3 3 0 -7 2 -21Z', HEART = 'M1 12C3 21 11 25 11 36C11 43 6 48 0 48C-6 48 -11 43 -11 36C-11 28 -2 24 1 12Z';
/** [path, fill, outline width, mirrored too] from back to front */
export const WINGED = [...WINGS.map(d => [d, INK, 22, 1]), ...WINGS.map(d => [d, '#f2f7ff', 0, 1]), [BODY, INK, 22], [CAP, INK, 14], [BODY, '#ffb81c', 0], ['M-46 28H46V56C46 68 38 76 26 76H-26C-38 76 -46 68 -46 56Z', '#ff8a10', 0], [CAP, '#e8eef8', 0], [FLAME, '#1238c8', 0], [HEART, '#8ff0ff', 0]];
export const wingedSvg = () => `<svg viewBox="-134 -142 268 268" aria-hidden="true">${WINGED.flatMap(([d, c, w, two]) => (two ? ['', ' transform="scale(-1 1)"'] : ['']).map(x => `<path d="${d}"${x} style="fill:${c}${w ? `;stroke:${c};stroke-width:${w};stroke-linejoin:round` : ''}"/>`)).join('')}</svg>`;
/** draws it round 0,0 of a canvas that has already been moved and scaled */
export function drawWinged(c) { for (const [d, col, w, two] of WINGED) { const p = new Path2D(d); for (let i = 0; i <= (two ?? 0); i++) { c.save(); if (i) c.scale(-1, 1); c.fillStyle = c.strokeStyle = col; c.lineJoin = 'round'; c.lineWidth = w; if (w) c.stroke(p); c.fill(p); c.restore(); } } }
