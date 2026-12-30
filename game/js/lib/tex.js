import * as THREE from 'three';
/** Per-pixel painted DataTexture. fn(u,v,x,y) -> [r,g,b] or [r,g,b,a] in 0..1 (sRGB values if srgb). */
export function dataTex(w, h, fn, { srgb = false, repeat = true, aniso = 8, mips = true } = {}) {
  const d = new Uint8ClampedArray(w * h * 4); let k = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x / w, y / h, x, y); d[k++] = c[0] * 255; d[k++] = c[1] * 255; d[k++] = c[2] * 255; d[k++] = (c[3] ?? 1) * 255; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), w, h, THREE.RGBAFormat); return finish(t, srgb, repeat, aniso, mips);
}
function finish(t, srgb, repeat, aniso, mips) {
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
/** Canvas2D texture. draw(ctx,w,h) */
export function canvasTex(w, h, draw, { srgb = true, repeat = false, aniso = 8, mips = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  return finish(new THREE.CanvasTexture(c), srgb, repeat, aniso, mips);
}
/** Tangent-space normal map from a tileable height function h(u,v)->0..1 */
export function normalTex(size, h, strength = 4, opts = {}) {
  const H = new Float32Array(size * size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = h(x / size, y / size);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  return dataTex(size, size, (u, v, x, y) => { const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y - 1) - at(x, y + 1)) * strength, l = Math.hypot(dx, dy, 1); return [dx / l * .5 + .5, dy / l * .5 + .5, 1 / l * .5 + .5]; }, opts);
}
/** Soft round sprite for particles / glows */
export const glowTex = (() => { let t; return () => t ??= canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }); })();
