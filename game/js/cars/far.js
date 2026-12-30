// The far-away version of a car: paint, parts, glass and wheels merged into one small mesh, so a distant rival costs one draw call.
import * as THREE from 'three';
const CELL = .115, V = new THREE.Vector3(), N = new THREE.Vector3(), NM = new THREE.Matrix3();
/** merges the low-detail pieces and welds points that are closer than a few centimetres. Colour alpha above 1 means "glows this much". */
export function farGeometry(G, liv) {
  const cells = new Map(), idx = [], A = G.def.axles, W = G.def.wheel, m4 = (x, y, z, s, kw, k) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s < 0 ? Math.PI : 0, 0)), new THREE.Vector3(kw, k, k));
  const add = (g, kind, mat) => {
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.aCol, s = g.attributes.aPbr, e = g.attributes.aEm, map = new Array(p.count); if (mat) NM.getNormalMatrix(mat);
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i); if (mat) { V.applyMatrix4(mat); N.applyMatrix3(NM).normalize(); }
      const ch = e && kind !== 2 ? Math.round(e.getW(i) % 10) : 0, siren = ch === 6 || ch === 7, glow = (ch >= 1 && ch <= 3) || siren, ax = Math.abs(N.x) > Math.abs(N.y) ? (Math.abs(N.x) > Math.abs(N.z) ? 0 : 2) : Math.abs(N.y) > Math.abs(N.z) ? 1 : 2, key = `${Math.round(V.x / CELL)},${Math.round(V.y / CELL)},${Math.round(V.z / CELL)},${ax}${N.getComponent(ax) < 0 ? '-' : '+'}${kind}${siren ? 's' + ch : glow ? 'g' : ''}`;
      let q = cells.get(key); if (!q) cells.set(key, q = { id: cells.size, k: 0, p: [0, 0, 0], n: [0, 0, 0], c: [0, 0, 0], paint: kind === 0, a: siren ? (ch - 5) * 100 : glow ? [0, 1.5, 3, 2][ch] : 0 }); q.k++; map[i] = q.id;
      const ao = s ? .35 + .65 * s.getW(i) : 1; for (let j = 0; j < 3; j++) { q.p[j] += V.getComponent(j); q.n[j] += N.getComponent(j); q.c[j] += kind === 2 ? .012 : glow ? e.getComponent(i, j) : (c ? c.getComponent(i, j) : .03) * ao * (kind === 3 ? .5 : 1); }
    }
    const I = g.index; for (let i = 0; i < I.count; i += 3) { const a = map[I.getX(i)], b = map[I.getX(i + 1)], d = map[I.getX(i + 2)]; if (a !== b && b !== d && a !== d) idx.push(a, b, d); }
  };
  add(G.paint, 0); add(G.parts, 1); add(G.glass, 2); for (const a of [A.f, A.r]) for (const s of [1, -1]) add(G.rim, 3, m4(a.x * s, a.y ?? a.R, a.z, s, a.W / W.W, a.R / W.R));
  const Q = [...cells.values()], g = new THREE.BufferGeometry(), F = (k, f) => g.setAttribute(k, new THREE.Float32BufferAttribute(Q.flatMap(f), 3)); F('position', q => q.p.map(x => x / q.k)); F('normal', q => { const l = Math.hypot(...q.n) || 1; return q.n.map(x => x / l); });
  const seen = new Set(), out = []; for (let i = 0; i < idx.length; i += 3) { const t = [idx[i], idx[i + 1], idx[i + 2]], k = [...t].sort((a, b) => a - b).join(); if (!seen.has(k)) { seen.add(k); out.push(...t); } } g.setIndex(out); g.computeBoundingSphere();
  return { g, q: Q.map(q => ({ c: q.c.map(x => x / q.k), paint: q.paint, a: 1 + q.a, l: liv && q.paint ? liv.sample(...q.p.map(x => x / q.k), q.n[0] / q.k, q.n[1] / q.k, q.n[2] / q.k) : null })) };
}
let mat; const material = () => { if (mat) return mat; mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .25 }); mat.name = 'carFar'; mat.userData.shared = true; mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*(vColor.a-1.);'); }; mat.customProgramCacheKey = () => 'carFar'; return mat; };
// with flashing lights: alpha 101 and 201 mark the two lamp colours, and each car has its own brightness for them
const sirenMaterial = u => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .25 }); m.name = 'carFarSiren'; m.onBeforeCompile = s => { s.uniforms.uSi = u; s.fragmentShader = 'uniform vec2 uSi;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*(vColor.a<50.?vColor.a-1.:vColor.a<150.?uSi.x:uSi.y);'); }; m.customProgramCacheKey = () => 'carFarSiren'; return m; };
/** one car's own copy: shares the shape, has its own paint. siren = uniform with the brightness of the two lamp colours */
export function farCar({ g, q }, siren) {
  const o = new THREE.BufferGeometry(), C = new Float32Array(q.length * 4); for (const k of ['position', 'normal']) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.boundingSphere = g.boundingSphere; o.setAttribute('color', new THREE.BufferAttribute(C, 4));
  const m = new THREE.Mesh(o, siren ? sirenMaterial(siren) : material()); m.visible = false; m.name = 'far';
  return { mesh: m, paint(col, L) { q.forEach((v, i) => { let p = v.paint ? [col.r, col.g, col.b] : [1, 1, 1]; if (v.l && L) { const [a, b, d] = v.l; p = ['r', 'g', 'b'].map((k, j) => { const s = L.sec[k], n = s + (L.con[k] - s) * a, x = p[j] + (s - p[j]) * a, y = x + (n - x) * b; return y + (L.gold[k] - y) * d; }); } C.set([v.c[0] * p[0], v.c[1] * p[1], v.c[2] * p[2], v.a], i * 4); }); o.attributes.color.needsUpdate = true; }, dispose() { o.dispose(); if (siren) m.material.dispose(); } };
}
