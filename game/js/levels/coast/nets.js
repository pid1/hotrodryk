// Surface nets: turns a signed-distance function into a smooth mesh (rock arches, sea stacks, boulders).
import * as THREE from 'three';
export function nets(sdf, min, max, cell, { eps = cell * .5 } = {}) {
  const n = [0, 1, 2].map(k => Math.ceil((max[k] - min[k]) / cell) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let z = 0, q = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, q++) F[q] = sdf(min[0] + x * cell, min[1] + y * cell, min[2] + z * cell);
  const I = (x, y, z) => x + nx * (y + ny * z), E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [4, 5], [4, 6], [3, 7], [5, 7], [6, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let mask = 0; const v = []; for (let c = 0; c < 8; c++) { const f = F[I(x + (c & 1), y + (c >> 1 & 1), z + (c >> 2))]; v.push(f); if (f < 0) mask |= 1 << c; } if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, k = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; k++; }
    id[I(x, y, z)] = pos.length / 3; pos.push(min[0] + (x + sx / k) * cell, min[1] + (y + sy / k) * cell, min[2] + (z + sz / k) * cell);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const s = F[I(x, y, z)] < 0;
    if (s !== F[I(x + 1, y, z)] < 0) quad(id[I(x, y - 1, z - 1)], id[I(x, y, z - 1)], id[I(x, y, z)], id[I(x, y - 1, z)], s);
    if (s !== F[I(x, y + 1, z)] < 0) quad(id[I(x - 1, y, z - 1)], id[I(x - 1, y, z)], id[I(x, y, z)], id[I(x, y, z - 1)], s);
    if (s !== F[I(x, y, z + 1)] < 0) quad(id[I(x - 1, y - 1, z)], id[I(x, y - 1, z)], id[I(x, y, z)], id[I(x - 1, y, z)], s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
