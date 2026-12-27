// Light shared by every set: reflections taken from the set's own sky, soft darkening in block corners and a contact shadow under everything that touches the ground.
import * as T from 'three';

// A small world made of the set's sky, its ground and a sun. Plastic, ice and metal reflect it, and shadows take its colour.
export function environment(renderer, scene, env) {
  const s = new T.Scene(), add = (g, c, k, p) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide, toneMapped: false })); m.position.set(...p); s.add(m); return m; };
  const g = new T.SphereGeometry(30, 32, 24), top = new T.Color(env.sky[0]), low = new T.Color(env.sky[1]), ground = new T.Color(env.light[1]), n = g.attributes.position, c = [], q = new T.Color();
  for (let i = 0; i < n.count; i++) { const y = n.getY(i) / 30; y < -.03 ? q.copy(ground) : q.copy(low).lerp(top, Math.min(1, Math.max(0, y) * 1.5)); c.push(q.r, q.g, q.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, toneMapped: false })));
  add(new T.SphereGeometry(3.2, 16, 12), '#fff1d2', 14, [9, 19, 16]); add(new T.BoxGeometry(9, 5, .2), '#ffffff', 2.4, [-15, 9, 10]);
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .02).texture; pm.dispose(); scene.environmentIntensity = .62;
}

// Corner shade for worlds made of cubes: each corner of each face gets darker with every cube that touches it. Worked out once, so it costs nothing per frame.
const cube = new T.BoxGeometry(1, 1, 1), P = cube.attributes.position, N = cube.attributes.normal, corner = new Float32Array(48); for (let i = 0; i < 24; i++) { corner[i * 2] = i >> 2; corner[i * 2 + 1] = i & 3; }
export const cellKey = (x, y, z) => `${Math.round(x)},${Math.floor(y)},${Math.round(z)}`;
export function shadedCube(cells, filled) {
  const g = cube.clone(), a = Array.from({ length: 6 }, () => new Float32Array(cells.length * 4)); g.setAttribute('corner', new T.BufferAttribute(corner, 2));
  cells.forEach(([x, y, z], c) => { for (let v = 0; v < 24; v++) { const nx = N.getX(v), ny = N.getY(v), nz = N.getZ(v), s = [P.getX(v) * 2, P.getY(v) * 2, P.getZ(v) * 2], ax = nx ? [1, 2] : ny ? [0, 2] : [0, 1], o = [x + nx, y + ny, z + nz], has = (i, j) => { const q = [...o]; if (i) q[ax[0]] += s[ax[0]]; if (j) q[ax[1]] += s[ax[1]]; return filled.has(cellKey(...q)) ? 1 : 0; }, e = has(1, 0), f = has(0, 1); a[v >> 2][c * 4 + (v & 3)] = 1 - (e && f ? 3 : e + f + has(1, 1)) * .2; } });
  a.forEach((d, i) => g.setAttribute('shade' + i, new T.InstancedBufferAttribute(d, 4))); return g;
}
export function cornerShade(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCorner;\n#ifdef USE_INSTANCING\nattribute vec2 corner;attribute vec4 shade0,shade1,shade2,shade3,shade4,shade5;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCorner=1.;\n#ifdef USE_INSTANCING\nvec4 sh=corner.x<.5?shade0:corner.x<1.5?shade1:corner.x<2.5?shade2:corner.x<3.5?shade3:corner.x<4.5?shade4:shade5;vCorner=corner.y<.5?sh.x:corner.y<1.5?sh.y:corner.y<2.5?sh.z:sh.w;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCorner;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vCorner;');
  }; m.customProgramCacheKey = () => 'corner'; return m;
}

// Soft dark patch where a character or an object stands; it fades and spreads as the thing goes up.
export function contacts(scene, n) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 2, 64, 64, 63); [[0, .8], [.35, .55], [.7, .16], [1, 0]].forEach(([k, a]) => q.addColorStop(k, `rgba(18,10,34,${a})`)); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(c), g = new T.PlaneGeometry(1, 1), all = Array.from({ length: n }, (_, i) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - i, polygonOffsetUnits: -2, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = -1; m.visible = false; scene.add(m); return m; });
  return { set(i, show, px, y, z, w, d = w) { const m = all[i], k = Math.max(0, 1 - Math.max(0, y) / 2.2); m.visible = show && k > .02; if (!m.visible) return; m.position.set(px, .025 + i * .002, z); m.scale.set(w * (1.25 - .25 * k), d * (1.25 - .25 * k), 1); m.material.opacity = .85 * k * k; } };
}
