// Seeded value/gradient noise + helpers. Deterministic, no dependencies.
export function rng(seed = 1) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const P = new Uint8Array(512); { const r = rng(1337); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const g2 = (h, x, y) => { switch (h & 7) { case 0: return x + y; case 1: return x - y; case 2: return -x + y; case 3: return -x - y; case 4: return x * 1.414; case 5: return -x * 1.414; case 6: return y * 1.414; default: return -y * 1.414; } };
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
export function noise2(x, y) { // approx -1..1
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
  const u = fade(xf), v = fade(yf), a = P[X] + Y, b = P[X + 1] + Y;
  const l = (p, q, t) => p + (q - p) * t;
  return l(l(g2(P[a], xf, yf), g2(P[b], xf - 1, yf), u), l(g2(P[a + 1], xf, yf - 1), g2(P[b + 1], xf - 1, yf - 1), u), v);
}
export function fbm(x, y, oct = 5, lac = 2, gain = 0.5) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise2(x, y); n += a; x = x * lac + 17.3; y = y * lac - 9.1; a *= gain; } return s / n; }
export function ridged(x, y, oct = 5, lac = 2, gain = 0.5) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(noise2(x, y)); s += a * v * v; n += a; x = x * lac + 31.7; y = y * lac + 11.9; a *= gain; } return s / n; }
/** Tileable noise on a unit square; period = integer number of cells. 0..1 */
export function tileNoise(u, v, period, seed = 0) { // hot path while loading: no closures
  const x = u * period, y = v * period, xi = Math.floor(x), yi = Math.floor(y), a = fade(x - xi), b = fade(y - yi); let i0 = xi % period, j0 = yi % period; if (i0 < 0) i0 += period; if (j0 < 0) j0 += period; const i1 = i0 + 1 === period ? 0 : i0 + 1, j1 = j0 + 1 === period ? 0 : j0 + 1;
  const sx = seed * 31, sy = seed * 7, p = P[(i0 + sx) & 255] + sy, q = P[(i1 + sx) & 255] + sy, t = (P[(p + j0) & 255] * (1 - a) + P[(q + j0) & 255] * a) / 255; return t * (1 - b) + (P[(p + j1) & 255] * (1 - a) + P[(q + j1) & 255] * a) / 255 * b;
}
export function tileFbm(u, v, period, oct = 5, seed = 0) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * tileNoise(u, v, period, seed + i); n += a; a *= .5; period *= 2; } return s / n; }
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** frame-rate independent smoothing */
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
