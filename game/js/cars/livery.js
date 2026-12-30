// Emergency liveries: one small mask texture per design, laid over the paint by the paint shader, so markings are always flush and cost no triangles.
// Four strips: left flank, right flank, top, tail. Red = second-colour panel, green = lettering and stripes, blue = gold badge. The player's paint stays the main colour.
import * as THREE from 'three';
const S = 1024, ROW = S / 4, TAU = Math.PI * 2;
// our own block letters as strokes in a 0..1 box, so every device draws the same shapes (no fonts)
const c = .16, GLYPH = {
  P: [[[0, 0], [0, 1], [1 - c, 1], [1, 1 - c], [1, .42 + c], [1 - c, .42], [0, .42]]], O: [[[c, 0], [0, c], [0, 1 - c], [c, 1], [1 - c, 1], [1, 1 - c], [1, c], [1 - c, 0], 0]], L: [[[0, 1], [0, 0], [1, 0]]], I: [[[0, 0], [0, 1]]],
  C: [[[1, .74], [1, 1 - c], [1 - c, 1], [c, 1], [0, 1 - c], [0, c], [c, 0], [1 - c, 0], [1, c], [1, .26]]], E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, .5], [.86, .5]]], F: [[[1, 1], [0, 1], [0, 0]], [[0, .5], [.86, .5]]],
  R: [[[0, 0], [0, 1], [1 - c, 1], [1, 1 - c], [1, .42 + c], [1 - c, .42], [0, .42]], [[.5, .42], [1, 0]]], S: [[[1, .78], [1, 1 - c], [1 - c, 1], [c, 1], [0, 1 - c], [0, .5 + c], [c, .5], [1 - c, .5], [1, .5 - c], [1, c], [1 - c, 0], [c, 0], [0, c], [0, .22]]],
  U: [[[0, 1], [0, c], [c, 0], [1 - c, 0], [1, c], [1, 1]]], A: [[[0, 0], [0, 1 - c * 1.6], [c * 1.6, 1], [1 - c * 1.6, 1], [1, 1 - c * 1.6], [1, 0]], [[0, .38], [1, .38]]], M: [[[0, 0], [0, 1], [.5, .42], [1, 1], [1, 0]]], N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  B: [[[0, 0], [0, 1], [.78, 1], [.94, .86], [.94, .64], [.78, .5], [0, .5]], [[.78, .5], [1, .36], [1, .16], [.84, 0], [0, 0]]],
};
const wide = ch => ch === 'I' ? 0 : ch === 'M' ? .74 : .54, TH = .22, GAP = .15, KERN = .09;
export const wordWidth = s => [...s].reduce((a, ch) => a + wide(ch) + TH + GAP, -GAP);
/** letters of height h centred on 0,0; x right, y down */
function word(g, s, h, o = {}) {
  g.save(); g.scale(h, -h); g.transform(1, 0, o.slant ?? .14, 1, 0, 0); g.lineWidth = o.th ?? TH; g.lineJoin = 'miter'; g.miterLimit = 3; let x = -wordWidth(s) / 2 + TH / 2;
  for (const ch of s) { const w = wide(ch); for (const st of GLYPH[ch] ?? []) { g.beginPath(); st.forEach((p, i) => p ? g[i ? 'lineTo' : 'moveTo'](x + p[0] * w, -.5 + TH / 2 + p[1] * (1 - TH)) : g.closePath()); g.stroke(); } x += w + TH + GAP - (ch === 'L' ? KERN : 0); } g.restore();
}
const star = (g, r, k = .42) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, q = i % 2 ? r * k : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); };
const shield = (g, r) => { g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * .45, -r * .72, r * .86, -r * .78); g.bezierCurveTo(r * .98, r * .1, r * .62, r * .72, 0, r * 1.08); g.bezierCurveTo(-r * .62, r * .72, -r * .98, r * .1, -r * .86, -r * .78); g.quadraticCurveTo(-r * .45, -r * .72, 0, -r); g.closePath(); };
const heart = (g, r) => { g.beginPath(); g.moveTo(0, r * .95); g.bezierCurveTo(-r * 1.5, -r * .15, -r * .85, -r * 1.15, 0, -r * .42); g.bezierCurveTo(r * .85, -r * 1.15, r * 1.5, -r * .15, 0, r * .95); g.closePath(); };
const drop = (g, r) => { g.beginPath(); g.moveTo(0, -r * 1.05); g.bezierCurveTo(r * .35, -r * .45, r * .78, -r * .05, r * .72, r * .38); g.arc(0, r * .3, r * .725, .1, Math.PI - .1); g.bezierCurveTo(-r * .78, -r * .05, -r * .35, -r * .45, 0, -r * 1.05); g.closePath(); };
const INK = '#0f0', GOLD = '#00f', PANEL = '#f00';
/** badges are ours: a shield with a star (police), a shield with a water drop (fire), a heart with a pulse line (ambulance) */
function badge(g, kind, r) {
  if (kind === 'heart') { g.fillStyle = GOLD; heart(g, r); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = r * .17; g.lineJoin = 'round'; g.beginPath(); [[-1.2, 0], [-.42, 0], [-.24, -.34], [.02, .42], [.22, -.12], [.34, 0], [1.2, 0]].forEach(([x, y]) => g.lineTo(x * r, y * r)); g.stroke(); g.globalCompositeOperation = 'lighter'; return; }
  g.fillStyle = INK; shield(g, r); g.fill(); g.strokeStyle = GOLD; g.lineWidth = r * .15; shield(g, r * .9); g.stroke(); g.fillStyle = GOLD; if (kind === 'drop') drop(g, r * .5); else { g.translate(0, r * .02); star(g, r * .56); } g.fill();
}
/** o: { box: [z0, z1, y0, y1], hw, panels: [[[z,y]...]], lines: [{p:[[z,y]...], w, panel?, gold?}], checks: [{z0,z1,y,s,rows}], side: [mark...], top: [mark...], rear: [mark...] }
 *  mark = { t: 'POLICE', z, y | x, h, front? } or { b: 'star'|'drop'|'heart', z, y | x, r }. side marks sit on both flanks; top marks read from behind the car unless front is set */
export function livery(o) {
  const [z0, z1, y0, y1] = o.box, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }), sx = S / (z1 - z0), sy = ROW / (y1 - y0), st = ROW / (2 * o.hw);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter';
  const mark = m => { if (m.t) { g.strokeStyle = m.gold ? GOLD : INK; word(g, m.t, m.h, m); } else badge(g, m.b, m.r); };
  for (const row of [0, 1]) {
    g.save(); g.beginPath(); g.rect(0, row * ROW, S, ROW); g.clip(); const X = z => row ? (z - z0) * sx : (z1 - z) * sx, Y = y => row * ROW + (y1 - y) * sy;
    for (const p of o.panels ?? []) { g.fillStyle = PANEL; g.beginPath(); p.forEach(([z, y]) => g.lineTo(X(z), Y(y))); g.fill(); }
    for (const l of o.lines ?? []) { g.strokeStyle = l.panel ? PANEL : l.gold ? GOLD : INK; g.lineJoin = 'miter'; g.lineWidth = l.w * sx; g.beginPath(); l.p.forEach(([z, y]) => g.lineTo(X(z), Y(y))); g.stroke(); }
    for (const k of o.checks ?? []) { g.fillStyle = k.panel ? PANEL : INK; const n = Math.round((k.z1 - k.z0) / k.s); for (let i = 0; i < n; i++) for (let r = 0; r < (k.rows ?? 2); r++) if ((i + r) % 2) g.fillRect(Math.min(X(k.z0 + i * k.s), X(k.z0 + (i + 1) * k.s)), Y(k.y - r * k.s), k.s * sx, k.s * sy); }
    for (const m of o.side ?? []) { g.save(); g.transform(sx, 0, 0, sy, X(m.z), Y(m.y)); mark(m); g.restore(); } g.restore();
  }
  g.save(); g.beginPath(); g.rect(0, 2 * ROW, S, ROW); g.clip(); for (const m of o.top ?? []) for (const s of m.x ? [1, -1] : [1]) { g.save(); const f = m.front ? -1 : 1; g.transform(0, -st * f, sx * f, 0, (z1 - m.z) * sx, 2 * ROW + ((m.x ?? 0) * s + o.hw) * st); mark(m); g.restore(); } g.restore();
  const ru = S / (2 * o.hw); g.save(); g.beginPath(); g.rect(0, 3 * ROW, S, ROW); g.clip(); for (const m of o.rear ?? []) for (const s of m.x ? [1, -1] : [1]) { g.save(); g.transform(ru, 0, 0, sy, (o.hw - (m.x ?? 0) * s) * ru, 3 * ROW + (y1 - m.y) * sy); mark(m); g.restore(); } g.restore();
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; tex.name = 'livery'; tex.minFilter = THREE.LinearMipmapLinearFilter; const u = { box: new THREE.Vector4(z1, z1 - z0, y1, y1 - y0), hw: o.hw, tex, gold: o.gold, topY: o.topY ?? -9, goldPale: o.goldPale && new THREE.Color(...o.goldPale), accent: o.accent && new THREE.Color(...o.accent) };
  // a small copy for colouring the far-away mesh by vertex
  const K = 192, s2 = document.createElement('canvas'); s2.width = s2.height = K; const h = s2.getContext('2d'); h.drawImage(cv, 0, 0, K, K); const D = h.getImageData(0, 0, K, K).data, at = (a, row, f) => { const x = Math.min(K - 1, Math.max(0, a * K | 0)), y = Math.min(K - 1, (row + Math.min(.97, Math.max(.03, f))) / 4 * K | 0), i = (y * K + x) * 4; return [D[i] / 255, D[i + 1] / 255, D[i + 2] / 255]; };
  u.sample = (x, y, z, nx, ny, nz = 0) => { const a = at((z1 - z) / (z1 - z0), 0, (y1 - y) / (y1 - y0)); if (Math.abs(nx) < .45) a[1] = a[2] = 0; if (ny > .6 || nz < -.6) { const b = ny > .6 ? at((z1 - z) / (z1 - z0), 2, (x + o.hw) / (2 * o.hw)) : at((o.hw - x) / (2 * o.hw), 3, (y1 - y) / (y1 - y0)); a[1] = Math.max(a[1], b[1]); a[2] = Math.max(a[2], b[2]); } return a; };
  return u;
}
/** GLSL for the paint shader */
export const LIVERY_HEAD = `uniform sampler2D uLiv; uniform vec4 uLBox; uniform vec4 uLK; uniform vec3 uSec,uCon,uGold; vec3 lv;
`, LIVERY_READ = `{ float a=(uLBox.x-vOP.z)/uLBox.y, f=clamp((uLBox.z-vOP.y)/uLBox.w,.03,.97), s=step(vOP.x,0.), px=max(length(dFdx(vOP)),length(dFdy(vOP)))*1024./uLBox.y, w=clamp(px*.5,.12,.5);
  vec3 q=vec3(vOP.z/uLBox.y,vOP.y/uLBox.w/4.,vOP.x/uLK.x/2.), dx=dFdx(q), dy=dFdy(q);
  lv=textureGrad(uLiv,vec2(mix(a,1.-a,s),1.-(s+f)/4.),dx.xy,dy.xy).rgb; lv.gb*=smoothstep(.40,.50,abs(vON.x));
  bool up=vON.y>.55; vec3 t=up?textureGrad(uLiv,vec2(a,1.-(2.+clamp(vOP.x/uLK.x*.5+.5,.01,.99))/4.),dx.xz*vec2(1.,.25),dy.xz*vec2(1.,.25)).rgb:textureGrad(uLiv,vec2(.5-vOP.x/uLK.x*.5,1.-(3.+f)/4.),dx.zy,dy.zy).rgb;
  lv.gb=max(lv.gb,t.gb*(up?smoothstep(.55,.65,vON.y)*(vOP.z<0.&&vOP.y<uLK.z?0.:1.):smoothstep(-.55,-.68,vON.z))); lv=smoothstep(.5-w,.5+w,lv); }`, LIVERY_MIX = `diffuseColor.rgb=mix(mix(mix(diffuseColor.rgb,uSec,lv.r),mix(uSec,uCon,lv.r),lv.g),uGold,lv.b);`;
