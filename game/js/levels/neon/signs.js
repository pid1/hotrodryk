// One painted neon atlas: 16 wide signs (words), 8 tall blades (two simple Chinese characters each), 16 square icons. All original.
import { playerName } from '../../lib/name.js';
import { canvasTex } from '../../lib/tex.js'; import { rng } from '../../lib/noise.js';
export const PAL = ['#ff2a4f', '#18c4ff', '#ffab2e', '#8b45ff', '#3dffc0', '#ffdca6', '#3a6bff', '#ff35b0']; // red cyan amber violet mint cream blue pink
export const PALF = PAL.map(h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => Math.pow(v / 255, 2.2)); });
const WORDS = [['NOODLES', 0], ['ZOOM', 1], ['STAR', 2], ['ARCADE', 7], ['', 1], ['ROBOTS', 4], ['MOON', 3], ['DUMPLINGS', 2], ['WOW!', 7], ['TEA', 4], ['COMET', 1], ['ROCKETS', 0], ['POP POP', 7], ['HOTEL', 6], ['TURBO', 0], ['START', 1]];
// noodle shop, teahouse, starlight, happy, flying dragon, moon, "go, go!" (add fuel), tasty. Simplified characters, read top to bottom.
const HAN = [['面馆', 0], ['茶馆', 4], ['星光', 1], ['快乐', 7], ['飞龙', 2], ['月亮', 3], ['加油', 0], ['好吃', 2]], HF = '"PingFang SC","Hiragino Sans GB","Noto Sans SC","Noto Sans CJK SC","Source Han Sans SC","Microsoft YaHei","WenQuanYi Micro Hei",sans-serif';
/** does this device have a Chinese font? Without one every character is the same empty box: draw our invented glyphs then */
function hasHan() { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.canvas.width = c.canvas.height = 40; const px = t => { c.clearRect(0, 0, 40, 40); c.font = `700 32px ${HF}`; c.textBaseline = 'middle'; c.fillText(t, 2, 20); return c.getImageData(0, 0, 40, 40).data; }, a = px('面'), b = px('龙'); let d = 0, n = 0; for (let i = 3; i < a.length; i += 4) { d += Math.abs(a[i] - b[i]) > 60; n += a[i] > 60; } return n > 60 && d > 60; }
export const W = Object.fromEntries(WORDS.map(([w], i) => [w, i]));
const F = '"Arial Rounded MT Bold","Avenir Next","Trebuchet MS",sans-serif';
function neon(c, col, w, path) { // tube: wide glow, coloured body, hot core
  c.save(); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 26; c.lineWidth = w; c.globalAlpha = .9; path(); c.stroke(); c.shadowBlur = 10; path(); c.stroke(); c.shadowBlur = 0; c.strokeStyle = '#fff'; c.globalAlpha = .82; c.lineWidth = w * .36; path(); c.stroke(); c.restore();
}
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
function icon(c, i, col, col2) { // drawn in a -1..1 box scaled by 84
  const S = 84, P = f => () => { c.beginPath(); f(); }, n = (k, w, f) => neon(c, k, w, P(f)), M = (x, y) => c.moveTo(x * S, y * S), L = (x, y) => c.lineTo(x * S, y * S), A = (x, y, r, a = 0, b = 7) => c.arc(x * S, y * S, r * S, a, b), B = (...a) => c.bezierCurveTo(...a.map(v => v * S)), Q = (...a) => c.quadraticCurveTo(...a.map(v => v * S));
  [() => n(col, 11, () => { for (let k = 0; k <= 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? .42 : .95; (k ? L : M)(Math.cos(a) * r, Math.sin(a) * r); } }),
  () => { n(col, 11, () => { A(0, 0, .85, .9, 5.4); }); n(col, 9, () => { M(.53, -.65); Q(-.2, .05, .53, .67); }); },
  () => { n(col, 10, () => { M(0, -.95); B(.5, -.5, .45, .2, .3, .5); L(-.3, .5); B(-.45, .2, -.5, -.5, 0, -.95); }); n(col2, 8, () => { A(0, -.2, .17); }); n(col2, 9, () => { M(-.36, .1); L(-.65, .6); L(-.3, .5); M(.36, .1); L(.65, .6); L(.3, .5); M(0, .6); L(0, .95); M(-.18, .62); L(-.18, .8); M(.18, .62); L(.18, .8); }); },
  () => { n(col, 11, () => { M(-.85, 0); L(.85, 0); B(.8, .55, .4, .75, 0, .75); B(-.4, .75, -.8, .55, -.85, 0); }); n(col2, 8, () => { for (const x of [-.35, 0, .35]) { M(x, -.2); B(x + .22, -.45, x - .22, -.6, x, -.9); } }); n(col, 8, () => { M(.1, -.05); L(.85, -.75); }); },
  () => { n(col, 10, () => { M(-.9, 0); B(-.5, -.65, .2, -.6, .5, 0); B(.2, .6, -.5, .65, -.9, 0); }); n(col2, 10, () => { M(.5, 0); L(.95, -.45); Q(.75, 0, .95, .45); L(.5, 0); }); n(col2, 7, () => { A(-.52, -.1, .07); M(-.2, -.3); Q(0, 0, -.2, .3); M(.1, -.25); Q(.25, 0, .1, .25); }); },
  () => n(col, 12, () => { M(.2, -.95); L(-.5, .1); L(-.05, .1); L(-.25, .95); L(.55, -.2); L(.1, -.2); L(.2, -.95); }),
  () => { n(col, 11, () => { M(0, -.95); L(.6, -.2); L(0, .55); L(-.6, -.2); L(0, -.95); }); n(col2, 7, () => { M(0, -.95); L(0, .55); M(-.6, -.2); L(.6, -.2); }); n(col2, 8, () => { M(0, .55); B(.4, .65, -.4, .8, .05, .98); }); }, // kite
  () => n(col, 12, () => { M(0, .8); B(-1.4, -.2, -.6, -1.1, 0, -.4); B(.6, -1.1, 1.4, -.2, 0, .8); }),
  () => { n(col, 10, () => { M(-.3, -.7); B(-1.05, -.35, -1.05, .35, -.3, .7); L(.3, .7); B(1.05, .35, 1.05, -.35, .3, -.7); L(-.3, -.7); }); n(col2, 7, () => { M(-.1, -.7); B(-.45, -.3, -.45, .3, -.1, .7); M(.1, -.7); B(.45, -.3, .45, .3, .1, .7); M(0, -.7); L(0, -.95); M(-.15, .7); L(-.15, .95); M(.15, .7); L(.15, .95); }); }, // lantern
  () => { n(col2, 9, () => { M(-.4, 0); L(0, .95); L(.4, 0); M(-.25, .35); L(.2, .45); }); n(col, 11, () => { A(0, -.35, .45, 2.8, 6.6); }); n(col, 9, () => { M(-.5, 0); Q(-.25, .2, 0, 0); Q(.25, .2, .5, 0); }); },
  () => { n(col, 11, () => { M(-.8, .55); L(-.9, -.45); L(-.4, .02); L(0, -.75); L(.4, .02); L(.9, -.45); L(.8, .55); L(-.8, .55); }); n(col2, 7, () => { A(0, .28, .09); }); },
  () => { n(col, 10, () => { c.roundRect(-.7 * S, -.5 * S, 1.4 * S, 1.15 * S, .25 * S); }); n(col2, 9, () => { A(-.3, -.05, .13); M(.43, -.05); A(.3, -.05, .13); M(-.3, .38); Q(0, .52, .3, .38); M(0, -.5); L(0, -.8); M(.1, -.88); A(0, -.88, .1); }); },
  () => { n(col, 11, () => { M(-.3, .55); L(-.3, -.75); L(.6, -.9); L(.6, .4); M(-.3, -.4); L(.6, -.55); }); n(col2, 11, () => { A(-.5, .6, .2); M(.6, .45); A(.4, .45, .2); }); },
  () => { for (const [o, k] of [[-.62, col], [0, col], [.62, col]]) n(k, 20, () => { M(o - .22, -.62); L(o + .2, 0); L(o - .22, .62); }); },
  () => { n(col, 10, () => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; M(0, 0); Q(Math.cos(a - .35) * .7, Math.sin(a - .35) * .7, Math.cos(a) * .95, Math.sin(a) * .95); Q(Math.cos(a + .35) * .7, Math.sin(a + .35) * .7, 0, 0); } }); }, // blossom
  () => { n(col, 9, () => { for (let k = 0; k <= 60; k++) { const a = k * .28, r = k / 60 * .9; (k ? L : M)(Math.cos(a) * r, Math.sin(a) * r); } }); }][i]();
}
function glyph(c, R, x, y, s, col) { // invented, not any real script: strokes, dots, hooks
  const t = R() * 5 | 0, n = 2 + (R() * 3 | 0), m = R() < .5, bars = [...Array(n).keys()].map(() => R() < .6), v = (R() - .5) * .5, dot = R() < .5;
  neon(c, col, s * .12, () => { c.beginPath(); bars.forEach((b, k) => { const a = -.42 + k / (n - 1) * .84; if (b) { c.moveTo(x - s * .4, y + a * s); c.lineTo(x + s * .4 * (m ? 1 : .5), y + a * s); } }); c.moveTo(x + v * s, y - s * .42); if (t < 2) c.lineTo(x + v * s, y + s * .42); else if (t < 4) c.quadraticCurveTo(x + v * s, y + s * .3, x - s * .4, y + s * .42); else { c.moveTo(x + s * .3, y); c.arc(x, y, s * .3, 0, 6.3); } if (dot) { c.moveTo(x + s * .42, y + s * .4); c.lineTo(x + s * .43, y + s * .41); } });
}
export function signAtlas(q) {
  const low = q === 'low', K = q === 'high' ? 1.5 : 1, R = rng(77), t = canvasTex(2048 * K, 2048 * K, c => {
    c.scale(K, K); c.clearRect(0, 0, 2048, 2048); c.lineJoin = 'round';
    WORDS.forEach(([word, k], i) => { const w = word || playerName().toUpperCase(); // blank = the player's name
      const x = (i % 4) * 512, y = (i >> 2) * 256, col = PAL[k], c2 = PAL[[1, 7, 0, 1, 7, 0, 7, 3][k]], solid = i === 0 || i === 9 || i === 13; c.save(); c.translate(x + 256, y + 128); c.beginPath(); c.rect(-255, -127, 510, 254); c.clip();
      if (solid) { const g = c.createLinearGradient(0, -90, 0, 90); g.addColorStop(0, col); g.addColorStop(1, PAL[[7, 6, 0, 6, 6, 2, 3, 3][k]]); c.shadowColor = col; c.shadowBlur = 24; c.fillStyle = g; rr(c, -222, -88, 444, 176, 26); c.fill(); c.shadowBlur = 0; }
      else { c.fillStyle = 'rgba(6,14,16,.82)'; rr(c, -226, -92, 452, 184, 28); c.fill(); neon(c, c2, 7, () => rr(c, -218, -84, 436, 168, 24)); }
      let fs = 124; c.textAlign = 'center'; c.textBaseline = 'middle'; do { c.font = `900 ${fs}px ${F}`; fs -= 4; } while (c.measureText(w).width > 350);
      if (solid) { c.fillStyle = '#fffaf0'; c.shadowColor = 'rgba(60,0,0,.5)'; c.shadowBlur = 8; c.fillText(w, 0, 8); } else { // outlined glass tube on a dark board: glow, coloured tube, hot core, faint painted fill
        c.shadowColor = col; c.shadowBlur = 26; c.strokeStyle = col; c.lineWidth = 13; c.strokeText(w, 0, 8); c.shadowBlur = 0; c.globalAlpha = .55; c.fillStyle = 'rgba(8,14,16,1)'; c.fillText(w, 0, 8); c.globalAlpha = .5; c.fillStyle = col; c.fillText(w, 0, 8); c.globalAlpha = 1; c.lineWidth = 11; c.strokeText(w, 0, 8); c.strokeStyle = '#fff6e6'; c.lineWidth = 4; c.strokeText(w, 0, 8); }
      c.restore(); });
    const han = hasHan(); for (let i = 0; i < 8; i++) { const x = (i % 4) * 256, y = 1024 + (i >> 2) * 512, [t, k] = HAN[i], col = PAL[k], c2 = PAL[[1, 7, 0, 1, 7, 0, 7, 3][k]], box = i % 4 === 0; c.save(); c.translate(x + 128, y + 256); c.beginPath(); c.rect(-127, -255, 254, 510); c.clip();
      if (box) { const g = c.createLinearGradient(0, -230, 0, 230); g.addColorStop(0, col); g.addColorStop(1, PAL[[7, 1, 0, 6, 6, 2, 3, 3][k]]); c.shadowColor = col; c.shadowBlur = 22; c.fillStyle = g; } else c.fillStyle = 'rgba(6,7,16,.9)'; rr(c, -100, -232, 200, 464, 22); c.fill(); c.shadowBlur = 0; if (box) { c.fillStyle = 'rgba(12,0,18,.42)'; c.fill(); } if (!box) { neon(c, c2, 7, () => rr(c, -92, -224, 184, 448, 18)); neon(c, col, 4, () => rr(c, -80, -212, 160, 424, 12)); } else { c.strokeStyle = 'rgba(255,240,220,.75)'; c.lineWidth = 6; rr(c, -90, -222, 180, 444, 16); c.stroke(); }
      if (!han) for (let q = 0; q < 4; q++) glyph(c, R, 0, -146 + q * 97, 74, box ? '#fff3dc' : col);
      else [...t].forEach((ch, q) => { const cy = -98 + q * 200; c.font = `700 150px ${HF}`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (box) { c.fillStyle = '#fff6e6'; c.shadowColor = 'rgba(70,0,10,.6)'; c.shadowBlur = 8; c.fillText(ch, 0, cy); c.shadowBlur = 0; } else { c.shadowColor = col; c.shadowBlur = 30; c.fillStyle = col; c.fillText(ch, 0, cy); c.shadowBlur = 12; c.fillText(ch, 0, cy); c.shadowBlur = 0; c.globalAlpha = .8; c.font = `300 146px ${HF}`; c.fillStyle = '#fff'; c.fillText(ch, 0, cy); c.globalAlpha = 1; } });
      c.restore(); }
    for (let i = 0; i < 16; i++) { const x = 1024 + (i % 4) * 256, y = 1024 + (i >> 2) * 256; c.save(); c.translate(x + 128, y + 128); c.beginPath(); c.rect(-127, -127, 254, 254); c.clip(); icon(c, i, PAL[ICOL[i][0]], PAL[ICOL[i][1]]); c.restore(); }
  }, { aniso: low ? 4 : 12 }); t.premultiplyAlpha = true; t.needsUpdate = true; return t;
}
const ICOL = [[2, 7], [5, 1], [0, 1], [0, 5], [1, 7], [2, 0], [7, 1], [7, 5], [0, 2], [1, 5], [2, 7], [1, 4], [4, 1], [1, 1], [7, 2], [3, 0]];
/** atlas rects [u0,v0,u1,v1] (v up) */
export const wide = i => [(i % 4) / 4, 1 - ((i >> 2) + 1) / 8, (i % 4 + 1) / 4, 1 - (i >> 2) / 8];
export const tall = i => [(i % 4) / 8, .5 - ((i >> 2) + 1) / 4, (i % 4 + 1) / 8, .5 - (i >> 2) / 4];
export const square = i => [.5 + (i % 4) / 8, .5 - ((i >> 2) + 1) / 8, .5 + (i % 4 + 1) / 8, .5 - (i >> 2) / 8];
export const wideCol = i => PALF[WORDS[i][1]], tallCol = i => PALF[HAN[i][1]], squareCol = i => PALF[ICOL[i][0]];
