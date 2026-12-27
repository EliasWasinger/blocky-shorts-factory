// Plays an episode described as data (episode.stage). See docs/stage-format.md.
import * as T from 'three';
import { W, H, rnd, clamp, ease, prog, g, ep, L, E, total, speaking, mouth, lang, txt, subtitles, title, hook, makeRenderer, canvasTex, run } from '/core.js';
import * as kit from '/lib/kit.js'; import * as pix from '/lib/pixel.js'; import { environment, contacts } from '/lib/light.js';
const S = ep.stage;

// ---------- time: "n3", "n3.end+0.2", "trap-0.1", "end" or seconds ----------
const time = (x, depth = 0) => {
  if (typeof x === 'number') return x;
  const m = /^([a-z][\w]*)(\.end)?\s*([+-]\s*[\d.]+)?$/i.exec(String(x).trim()); if (!m || depth > 20) throw Error('bad time: ' + x);
  const off = m[3] ? +m[3].replace(/\s/g, '') : 0, id = m[1];
  if (id === 'end') return total + off; if (id in L) return (m[2] ? E : L)[id] + off;
  if (S.beats && id in S.beats && !m[2]) return time(S.beats[id], depth + 1) + off; throw Error('unknown time: ' + x);
};

// ---------- vocabulary (validated, so a generated script fails loudly instead of rendering nonsense) ----------
const POSES = { idle: [0, .06, 0, 0], cheer: [2.6, .3, 0, .1], reach: [1.2, .2, 0, .06], holdup: [3, -.12, 0, 0], cold: [.9, -.35, 0, 0], flail: [2.9, .25, 0, 0, .25], dangle: [.3, .06, 0, 0], stumble: [2.2, .06, .5, 0], give: [1.4, .05, 0, 0], dive: [3, 0, 1.35, 0], facedown: [2.6, .1, 1.5, 0] };
const LIDS = { deadpan: .55, asleep: 1, awake: 0, chill: .3 }, MOODS = kit.FACES;
const SETS = { 'snow-base': ['smooth', kit.snowBase], obby: ['smooth', kit.obby], 'ice-cave': ['pixel', pix.iceCave], mine: ['pixel', pix.mine], village: ['pixel', pix.village] };
const need = (ok, msg) => { if (!ok) throw Error('stage: ' + msg); }; need(SETS[S.set], 'unknown set ' + S.set); const [style, buildSet] = SETS[S.set];
const smooth = k => s => human(kit.makeNico(s, kit.SMOOTH_LOOKS[k])), blocky = look => s => human(pix.makePerson(s, look));
const TYPES = style === 'smooth' ? { nico: smooth('nico'), rival: smooth('rival'), boss: smooth('boss'), hen: s => hen(kit.makeHen(s, false), false), granny: s => hen(kit.makeHen(s, true), true), chick: s => chick(kit.makeChick(s)) }
  : { nico: blocky(pix.LOOKS.nico), rival: blocky(pix.LOOKS.rival), merchant: blocky(pix.LOOKS.merchant), boss: blocky(pix.LOOKS.boss), zombie: blocky(pix.FROST), hen: s => pixelHen(pix.makeHen(s)) };
const PROPS = { egg: s => ({ o: kit.makeEgg(s), h: 1.05, base: .52 }), trap: s => { const o = kit.makeTrap(s); return { o, h: .4, base: .02, jaws: o.userData.jaws }; }, block: (s, d) => { const z = d.size || [.9, .9, .9]; need(!d.material || pix.M[d.material], 'unknown material ' + d.material); return { o: pix.makeBlock(s, d.material, z), h: z[1], base: z[1] / 2 }; }, jacket: s => ({ o: pix.makeJacket(s), h: .7, base: .35 }) };
const VERBS = ['move', 'follow', 'face', 'pose', 'mood', 'hide', 'show', 'launch', 'outfit', 'hold', 'throw', 'drop', 'wobble', 'glow', 'snap', 'shake', 'burst', 'burn', 'freeze', 'encase', 'carry'];
const SHOTS = ['extreme', 'close', 'medium', 'wide', 'low', 'chase'];

const renderer = makeRenderer(), scene = new T.Scene(), cam = new T.PerspectiveCamera(50, W / H, .1, 90);
const env = buildSet(scene, S.setOptions), firelight = new T.PointLight('#ff8a2a', 0, 7);
scene.background = canvasTex(4, 256, x => { const q = x.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, env.sky[0]); q.addColorStop(.65, env.sky[1]); x.fillStyle = q; x.fillRect(0, 0, 4, 256); }); scene.fog = new T.Fog(...env.fog);
environment(renderer, scene, env); const q = new T.Color(env.sky[1]), dark = Math.max(0, 1 - (q.r * .3 + q.g * .59 + q.b * .11) / .3); /* a cave has no sky to light it: fill it by hand */ scene.add(new T.HemisphereLight(env.light[0], new T.Color(env.light[1]).lerp(new T.Color('#ffffff'), dark * .3), env.light[2] * (.42 + dark * 1.25)), firelight); const rim = new T.DirectionalLight(dark ? env.light[0] : env.sky[1], 1.5 + dark); scene.add(rim, rim.target); const sun = new T.DirectionalLight('#fff0d0', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 2.5; Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 13, bottom: -9, near: .5, far: 45 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun, sun.target);

// ---------- actors: apply(state) puts a rig in the pose for one instant ----------
const human = r => ({ h: r.h, apply(s, t, id) {
  const [arms, spread, lean, bounce, wave = 0] = s.poseV, run = s.moving === 'run', ph = Math.sin(t * (run ? 24 : 10)), talk = mouth(id, t), a = arms + Math.sin(t * 24) * wave;
  r.o.position.y += Math.abs(Math.sin(t * 9)) * bounce + (s.moving ? Math.abs(ph) * (run ? .12 : .05) : 0); r.body.rotation.x = lean + (run ? .18 : 0); if (lean > 1.4) r.o.position.y += .3 * (lean - 1.35) / .15; if (s.frozen && !s.encased) r.o.position.x += Math.sin(t * 60) * .018; r.aL.rotation.set(-a + (s.moving && arms < .5 ? ph * .8 : 0), 0, -spread); r.aR.rotation.set(-a - (s.moving && arms < .5 ? ph * .8 : 0), 0, spread);
  r.lL.rotation.x = s.moving ? ph * (run ? 1.1 : .6) : 0; r.lR.rotation.x = -r.lL.rotation.x; r.head.rotation.set(talk ? -.1 : 0, 0, Math.sin(t * 7) * (speaking(id, t) ? .07 : .015)); r.face.material.map = r.faces[s.mood][+talk];
}, o: r.o });
const hen = (r, granny) => ({ h: r.h, o: r.o, apply(s, t, id) {
  const m = mouth(id, t), big = s.scale > 2, f = big ? 18 : 28, sp = speaking(id, t), blink = !big && t % 2.9 < .12, lid = blink ? 1 : s.lid, flap = s.flying ? Math.sin(t * 60) * .9 : big && s.moving ? Math.sin(t * 18) * .7 : 0;
  r.jaw.position.y = m ? .085 : .13; r.head.rotation.set((m ? -.07 : 0) + (big && s.lid === 0 && !s.moving ? .22 : 0), 0, sp && s.lid === .3 ? Math.sin(t * 5) * .06 : 0); r.lids.forEach(l => { l.rotation.x = -.6 + lid * 1.9; l.visible = !s.outfit; }); r.eyes.forEach(e => e.visible = lid < .9);
  r.legs.forEach((l, k) => l.rotation.x = s.moving ? Math.sin(t * f + k * Math.PI) * .85 : 0); r.wL.rotation.z = -Math.abs(flap); r.wR.rotation.z = Math.abs(flap); r.o.position.y += s.moving ? Math.abs(Math.sin(t * f / 2)) * (big ? .55 : .06) : 0;
  if (granny) { r.gl.visible = !s.outfit; r.hol.visible = r.hol.userData.suit.visible = s.outfit === 'holiday'; }
} });
const pixelHen = r => ({ h: r.h, o: r.o, apply(s, t, id) { const m = mouth(id, t), blink = t % 2.7 < .12; r.jaw.position.y = m ? .085 : .125; r.head.rotation.x = m ? -.08 : 0; r.eyeBox.material[4] = r.fm[blink || s.lid > .9 ? 1 : s.lid > .4 ? 0 : 2]; r.legs.forEach((l, k) => l.rotation.x = s.moving ? Math.sin(t * 28 + k * Math.PI) * .85 : 0); r.jacket.visible = s.outfit === 'jacket'; r.wL.visible = r.wR.visible = !s.outfit; } });
const chick = r => ({ h: r.h, o: r.o, apply(s, t, id) { r.o.position.y += Math.abs(Math.sin(t * 7)) * .18; r.jaw.position.y = mouth(id, t) || (s.mood === 'panic' && Math.sin(t * 20) > 0) ? .23 : .27; } });

const cast = {}, props = {};
for (const [id, a] of Object.entries(S.actors)) { need(TYPES[a.type], `unknown actor type ${a.type}`); const c = cast[id] = { ...TYPES[a.type](scene), def: a, acts: [], mats: new Map() }; c.o.traverse(o => [].concat(o.material || []).forEach(m => { if (m.emissive) c.mats.set(m, [m.color.clone(), m.emissive.clone()]); })); if (S.actions.some(x => x[1] === id && x[2] === 'burn')) c.fire = pix.makeFire(scene); if (S.actions.some(x => x[1] === id && x[2] === 'encase')) c.shell = pix.makeIceShell(scene); }
for (const [id, a] of Object.entries(S.props || {})) { need(PROPS[a.type], `unknown prop type ${a.type}`); props[id] = { ...PROPS[a.type](scene, a), def: a, acts: [] }; }
const fx = [];
for (const [when, who, verb, o = {}] of S.actions) {
  need(VERBS.includes(verb), `unknown verb ${verb}`); const t = time(when), a = { t, verb, ...o, end: o.until !== undefined ? time(o.until) : t + (o.dur ?? .5) };
  if (verb === 'shake' || verb === 'burst') { fx.push({ who, ...a }); continue; } const e = cast[who] || props[who]; need(e, `unknown actor or prop ${who}`);
  if (verb === 'pose') need(POSES[o.name], `unknown pose ${o.name}`); if (verb === 'mood') need(MOODS.includes(o.name) || o.name in LIDS, `unknown mood ${o.name}`); if (verb === 'follow' || verb === 'hold' || verb === 'carry') need(cast[o.who], `${verb} needs a known actor`); e.acts.push(a);
}
for (const e of [...Object.values(cast), ...Object.values(props)]) e.acts.sort((a, b) => a.t - b.t);

// ---------- state at time t, a pure function so frames can render in any order ----------
const lerp = (a, b, p) => a + (b - a) * p, wrapFace = f => f === 'camera' ? 0 : f;
function actorAt(id, t, depth = 0) {
  need(depth < 6, 'follow loop'); const c = cast[id], d = c.def, s = { x: d.at[0], y: 0, z: d.at[1], face: wrapFace(d.face ?? 0), scale: d.scale || 1, visible: !d.hidden, mood: 'happy', lid: LIDS[d.mood] ?? .55, pop: 1, outfit: null, moving: null, flying: false }; let pose = POSES[d.pose || 'idle'], prev = pose, poseT = -9;
  if (MOODS.includes(d.mood)) s.mood = d.mood; const pos = c.acts.filter(a => ['move', 'follow', 'launch'].includes(a.verb));
  for (const a of c.acts) { if (a.t > t) break; const next = pos.find(b => b.t > a.t)?.t ?? Infinity, tt = Math.min(t, next);
    switch (a.verb) {
      case 'move': { const p = prog(tt, a.t, a.end - a.t), q = a.style === 'walk' ? ease(p) : p; s.x = lerp(s.x, a.to[0], q); s.z = lerp(s.z, a.to[1], a.style === 'run' ? clamp(p * 6) : q); s.moving = t < a.end && t < next ? a.style || 'run' : null; s.y = a.style === 'hop' ? Math.abs(Math.sin(p * Math.PI * 2)) * .5 : a.style === 'jump' ? Math.sin(p * Math.PI) * (a.height ?? 1.5) : 0; if (a.style === 'hop' || a.style === 'jump') s.moving = null; if (a.face !== undefined) s.face = wrapFace(a.face); break; }
      case 'follow': { const b = actorAt(a.who, tt, depth + 1); s.x = b.x + a.offset[0]; s.z = b.z + a.offset[1]; s.moving = t < next ? b.moving : null; if (a.face !== undefined) s.face = wrapFace(a.face); break; }
      case 'launch': s.flying = true; s.squash = .2 * Math.sin(prog(t, a.t, .25) * Math.PI); s.y = 26 * prog(t, a.t + .25, .9) ** 2; if (t > a.t + 1.2) s.visible = false; break;
      case 'face': s.face = lerp(s.face, wrapFace(a.to), ease((t - a.t) / .15)); break;
      case 'pose': prev = pose; pose = POSES[a.name]; poseT = a.t; break;
      case 'mood': if (a.name in LIDS) s.lid = LIDS[a.name]; else s.mood = a.name; break;
      case 'outfit': s.outfit = a.name; break; case 'burn': s.burn = a.on === false ? 0 : prog(t, a.t, .4) + .01; break; case 'freeze': s.frozen = a.on === false ? 0 : prog(t, a.t, .8) + .01; break; case 'encase': s.encased = true; break;
      case 'hide': s.visible = false; break; case 'show': s.visible = true; s.pop = ease((t - a.t) / .15); break;
    } }
  s.poseV = [0, 1, 2, 3, 4].map(i => lerp(prev[i] || 0, pose[i] || 0, ease((t - poseT) / .16))); return s;
}
function propAt(id, t) {
  const e = props[id], d = e.def, s = { x: d.at[0], y: d.at[1], z: d.at[2], rz: 0, sq: 0, visible: !d.hidden, glow: !!d.glow, snap: 0 };
  for (const a of e.acts) { if (a.t > t) break; switch (a.verb) {
    case 'hold': { const b = actorAt(a.who, t), p = ease((t - a.t) / .25), h = cast[a.who]; s.x = lerp(s.x, b.x, p); s.y = lerp(s.y, h.h * b.scale + (a.gap ?? .8) + b.y + (b.moving ? Math.abs(Math.sin(t * 24)) * .12 : 0), p); s.z = lerp(s.z, b.z, p); s.rz = b.moving ? Math.sin(t * 12) * .15 : 0; break; }
    case 'carry': { const b = actorAt(a.who, t), [cx, cy, cz] = a.offset || [0, 1.1, .7], q = b.face; s.x = b.x + cx * Math.cos(q) + cz * Math.sin(q); s.y = b.y + cy + Math.sin(t * 5) * .03; s.z = b.z - cx * Math.sin(q) + cz * Math.cos(q); break; }
    case 'throw': { const p = prog(t, a.t, a.end - a.t); s.x = lerp(s.x, a.to[0], p); s.z = lerp(s.z, a.to[2], p); s.y = lerp(s.y, a.to[1], p * p) + Math.sin(p * Math.PI) * (a.height ?? 1.2); s.rz = p < 1 ? p * 6.283 : 0; const q = t - a.end; s.sq = q > 0 && q < .3 ? .25 * Math.sin(q / .3 * Math.PI) : 0; break; }
    case 'drop': { const p = clamp((t - a.t) / .35), y = d.at[1]; s.visible = true; s.y = lerp(8, y, p * p); const q = t - a.t - .35; s.sq = q > 0 && q < .3 ? .25 * Math.sin(q / .3 * Math.PI) : 0; break; }
    case 'wobble': s.rz = t < a.end ? Math.sin(t * 45) * .13 : 0; break; case 'glow': s.glow = a.on !== false; break; case 'snap': s.snap = prog(t, a.t, .06); break; case 'hide': s.visible = false; break; case 'show': s.visible = true; break;
  } } return s;
}
const boxOf = (id, t) => { if (cast[id]) { const s = actorAt(id, t); return { x: s.x, y: s.flying ? 0 : s.y, z: s.z, h: cast[id].h * s.scale }; } need(props[id], 'unknown shot target ' + id); const s = propAt(id, t); return { x: s.x, y: s.y - props[id].base, z: s.z, h: props[id].h }; };

// ---------- shots: explicit list, or one derived from who speaks ----------
const auto = () => { const r = [], ids = Object.keys(cast); let last = 0, chased = false; for (const l of ep.lines) { const mov = !!actorAt(l.who, L[l.id] + .05).moving; if (mov) { r.push([l.id + '-0.05', chased ? 'close' : 'chase', l.who, { follow: true, offset: chased ? [.4, 0, .4] : [0, 0, 0] }]); chased = true; last = l.id + '.end+0.15'; continue; } chased = false; if (l.gap > .9 || !r.length) r.push([last, 'wide', [l.who, ...ids.filter(i => i !== l.who && Math.abs(boxOf(i, L[l.id]).x - boxOf(l.who, L[l.id]).x) < 3)]]); r.push([l.id + '-0.1', 'close', l.who]); last = l.id + '.end+0.15'; } return r; };
const shots = (S.shots?.length ? S.shots : auto()).map(([when, type, on, o = {}]) => { need(SHOTS.includes(type), 'unknown shot ' + type); [].concat(on).forEach(i => need(cast[i] || props[i], 'unknown shot target ' + i)); return { t: time(when), type, on: [].concat(on), ...o }; }).sort((a, b) => a.t - b.t); need(shots[0].t <= 0, 'first shot must start at 0');
function frameShot(s, t) {
  const now = s.type === 'chase' || s.follow ? t : s.t + (s.settle ?? 0), b = s.on.map(i => boxOf(i, now)), hi = Math.max(...b.map(q => q.y + q.h)), x0 = Math.min(...b.map(q => q.x - q.h * .22)), x1 = Math.max(...b.map(q => q.x + q.h * .22)), z = Math.max(...b.map(q => q.z)), m = b[0], [ox, oy, oz] = s.offset || [0, 0, 0]; let p, l;
  if (s.type === 'extreme') { l = [m.x, m.y + m.h * .84, m.z]; p = [m.x + .05, l[1] + .02 * m.h, m.z + .75 + m.h * .52]; }
  else if (s.type === 'close') { l = [m.x, m.y + m.h * .78, m.z]; p = [m.x + .08, l[1] + .06 * m.h, m.z + 1 + m.h * 1.08]; }
  else if (s.type === 'medium') { l = [m.x, m.y + m.h * .6, m.z]; p = [m.x + .1, l[1] + .1, m.z + 1.4 + m.h * 1.3]; }
  else if (s.type === 'low') { l = [m.x, m.y + m.h * .72, m.z]; p = [m.x - .3, 1.3, m.z + 2.2 + m.h * 1.05]; }
  else if (s.type === 'chase') { l = [m.x - .3, 2, -.3]; p = [m.x + 4.6, 1.7, 5.2]; }
  else { const cx = (x0 + x1) / 2, d = Math.max((x1 - x0) * 1.9 + .6, hi * 1.35 + 1); l = [cx, hi * .52, z]; p = [cx + .1, hi * .52 + .25, z + d]; }
  const snap = s.punch ?? (s.type === 'extreme' ? .3 : s.type === 'close' ? .14 : 0), push = Math.min((t - s.t) * .03, .13) - snap * (1 - ease((t - s.t) / .16)); return { p: p.map((v, k) => lerp(v, l[k], push) + [ox, oy, oz][k]), l: [l[0] + ox * .5, l[1] + oy * .5, l[2]], tilt: s.tilt || 0, subjects: s.on.map(i => boxOf(i, t)) };
}

// ---------- particles, glow and HUD ----------
const bits = new T.InstancedMesh(new T.BoxGeometry(.12, .12, .12), new T.MeshStandardMaterial({ roughness: .4, color: S.burstColor || '#ffd24a' }), 50), flakes = new T.InstancedMesh(new T.SphereGeometry(.035, 6, 5), new T.MeshBasicMaterial({ color: '#fff' }), 160), rays = kit.makeRays(scene), m4 = new T.Matrix4(); bits.frustumCulled = flakes.frustumCulled = false; scene.add(bits, flakes);
const hud = (S.hud || []).map(h => ({ ...h, a: time(h.from), b: time(h.to ?? 'end'), da: h.drain && time(h.drain[0]), db: h.drain && time(h.drain[1]) }));
const bursts = [...fx.filter(f => f.verb === 'burst'), ...Object.entries(props).flatMap(([id, e]) => e.acts.filter(a => a.verb === 'drop' || a.verb === 'snap').map(a => ({ who: id, t: a.t + (a.verb === 'drop' ? .35 : 0) }))), ...Object.entries(cast).flatMap(([id, e]) => e.acts.filter(a => a.verb === 'launch').map(a => ({ who: id, t: a.t + .25 })))].sort((a, b) => a.t - b.t);
const shakes = [...fx.filter(f => f.verb === 'shake').map(f => [f.t, f.k ?? .1]), ...bursts.map(b => [b.t, .13])];

// Depth of field: the subjects stay sharp, everything behind them is rendered again at half size and blurred. Then a light colour grade.
const front = document.createElement('canvas'), fc = front.getContext('2d'), GRADE = 'saturate(1.24) contrast(1.06)', BLUR = { extreme: 13, close: 11, medium: 9, low: 7, wide: 5, chase: 5 }; front.width = W; front.height = H;
function paint(type, subjects) {
  const fwd = cam.getWorldDirection(new T.Vector3()), depth = o => new T.Vector3(o.x, o.y, o.z).sub(cam.position).dot(fwd), split = Math.max(...subjects.map(b => depth(b) + b.h * .35)) + .7, sky = scene.background, hidden = [];
  scene.background = null; renderer.setClearColor(0, 0); cam.far = split; cam.updateProjectionMatrix(); renderer.shadowMap.autoUpdate = true; renderer.render(scene, cam); fc.clearRect(0, 0, W, H); fc.drawImage(renderer.domElement, 0, 0);
  for (const e of [...Object.values(cast).map(c => [c.o, c.h * (c.def.scale || 1) * .35]), ...Object.values(props).map(c => [c.o, c.h * .35]), [rays, .1], [bits, -99]]) if (e[0].visible && depth(e[0].position) + e[1] < split) { e[0].visible = false; hidden.push(e[0]); }
  scene.background = sky; cam.far = 90; cam.updateProjectionMatrix(); renderer.shadowMap.autoUpdate = false; renderer.setViewport(0, 0, W / 2, H / 2); renderer.render(scene, cam); renderer.setViewport(0, 0, W, H); hidden.forEach(o => o.visible = true);
  g.filter = `blur(${BLUR[type]}px) ${GRADE}`; g.drawImage(renderer.domElement, 0, H / 2, W / 2, H / 2, -24, -42, W + 48, H + 84); g.filter = GRADE; g.drawImage(front, 0, 0); g.filter = 'none';
  const v = g.createRadialGradient(W / 2, H * .48, H * .34, W / 2, H * .48, H * .72); v.addColorStop(0, 'rgba(10,8,40,0)'); v.addColorStop(1, 'rgba(10,8,40,.38)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
}
const ground = contacts(scene, Object.keys(cast).length + Object.keys(props).length);
const ICE = new T.Color('#69b4ff'), ICE2 = new T.Color('#1c5c9c');
function renderAtTime(t) {
  let blaze = 0; for (const id in cast) for (const x of [cast[id].fire?.o, cast[id].shell]) if (x) x.visible = false;
  for (const id in cast) { const c = cast[id], s = actorAt(id, t); c.o.visible = s.visible; if (!s.visible) continue; const pa = c.acts.findLast(a => a.t <= t && (a.verb === 'pose' || a.verb === 'mood')), pq = pa ? (t - pa.t) / .32 : 1, q = (s.squash || 0) + (pq < 1 && pa.t > .05 ? -.13 * Math.sin(pq * Math.PI * 2) * (1 - pq) : 0), k = s.scale * s.pop; c.o.position.set(s.x, s.y, s.z); c.o.rotation.y = s.face; c.o.scale.set(k * (1 + q), k * (1 - q), k * (1 + q)); c.apply(s, t, id); const fr = (s.frozen || 0) * .5; for (const [m, [col, em]] of c.mats) { m.color.copy(col).lerp(ICE, fr); m.emissive.copy(em).lerp(ICE2, fr); } if (c.fire) { c.fire.o.visible = !!s.burn; if (s.burn) { const down = s.poseV[2] > 1.4; c.fire.tick(t); c.fire.o.position.copy(c.o.position); if (down) c.fire.o.position.x += .8; c.fire.o.rotation.set(down ? 0 : s.poseV[2], s.face, 0, 'YXZ'); c.fire.o.scale.y = down ? .5 : .8 + .3 * s.burn; firelight.position.set(s.x, 1.6, s.z + 1.2); blaze = 1.7 + rnd(Math.floor(t * 15)) * 1; } } if (c.shell) { c.shell.visible = !!s.encased; c.shell.position.set(s.x, 1.17, s.z); } } firelight.intensity = blaze;
  rays.visible = false; for (const id in props) { const e = props[id], s = propAt(id, t); e.o.visible = s.visible; e.o.position.set(s.x, s.y, s.z); e.o.rotation.z = s.rz; if (e.jaws) e.jaws.forEach((j, k) => j.rotation.x = (k ? 1 : -1) * 1.15 * s.snap); else e.o.scale.set(1 + s.sq, 1 - s.sq, 1 + s.sq); if (s.glow && s.visible) { rays.visible = true; rays.position.set(s.x, s.y, s.z - .5); rays.rotation.z = t * .7; } }
  Object.keys(cast).forEach((id, i) => { const s = actorAt(id, t), c = cast[id], w = c.h * s.scale * .62, down = s.poseV[2] > .9; ground.set(i, s.visible && Math.abs(s.x) < 40, s.x + (down ? .8 : 0), s.y, s.z, down ? c.h * 1.15 : w, down ? w * .9 : w * .85); }); Object.keys(props).forEach((id, i) => { const s = propAt(id, t), e = props[id]; ground.set(Object.keys(cast).length + i, s.visible, s.x, s.y - e.base, s.z, e.h * 1.15); });
  const sh = shots.findLast(s => t >= s.t) || shots[0], { p, l, tilt, subjects } = frameShot(sh, t); let k = 0; for (const [a, v] of shakes) if (t >= a && t < a + .4) k = Math.max(k, v * (1 - (t - a) / .4)); for (const id in cast) { const s = actorAt(id, t); if (s.scale > 2 && s.moving) k = Math.max(k, .05 * (1 - Math.abs(Math.sin(t * 9)))); }
  const bs = bursts.findLast(b => t >= b.t), bt = bs ? t - bs.t : 9; bits.visible = bt < .9; if (bits.visible) { const o = boxOf(bs.who, bs.t); for (let i = 0; i < 50; i++) { const a = rnd(i) * 6.28, v = 1 + rnd(i + 60) * 3; bits.setMatrixAt(i, m4.makeTranslation(o.x + Math.cos(a) * v * bt, Math.max(.05, .3 + (1.5 + rnd(i + 30) * 3.5) * bt - 7 * bt * bt), o.z + Math.sin(a) * v * bt)); } bits.instanceMatrix.needsUpdate = true; }
  for (let i = 0; i < 160; i++) flakes.setMatrixAt(i, m4.makeTranslation(l[0] - 7 + ((rnd(i) * 14 - l[0]) % 14 + 14) % 14, 8 - ((rnd(i + 500) * 8 + t * (.7 + rnd(i + 90) * .6)) % 8), -6 + rnd(i + 200) * 7)); flakes.instanceMatrix.needsUpdate = true; flakes.visible = env.snow;
  cam.position.set(p[0] + Math.sin(t * 83) * k, p[1] + Math.cos(t * 71) * k, p[2]); cam.lookAt(...l); cam.rotateZ(tilt); sun.target.position.set(l[0], 0, 0); sun.position.set(l[0] + 5, 13, 11); rim.target.position.set(l[0], 1, 0); rim.position.set(l[0] - 7, 6, -9); paint(sh.type, subjects);
  if (ep.hook) hook(t, ep.hook); else title(t, ep.title, E[ep.lines[0].id]);
  for (const id in cast) { const tag = cast[id].def.tag, s = tag && actorAt(id, t); if (!tag || !s.visible) continue; const v = new T.Vector3(s.x, s.y + cast[id].h * s.scale + .3, s.z).project(cam), y = (1 - v.y) / 2 * H; if (v.z < 1 && y > 430) txt(tag, (v.x + 1) / 2 * W, y, 46, '#fff'); }
  if (ep.hook) g.save(), g.translate(0, 200);
  for (const h of hud) { if (t < h.a || t >= h.b) continue;
    if (h.type === 'frost') { const v = g.createRadialGradient(W / 2, H / 2, 480, W / 2, H / 2, 1120); v.addColorStop(0, 'rgba(190,235,255,0)'); v.addColorStop(1, 'rgba(200,240,255,.55)'); g.fillStyle = v; g.fillRect(0, 0, W, H); }
    if (h.type === 'countdown') txt(`${h.label} ${Math.max(0, h.seconds - (t - h.a)).toFixed(1)}s`, W / 2, 300, 84, '#ff5a5a');
    if (h.type === 'money') { const on = h.drain && t >= h.da, v = on ? h.value * (1 - prog(t, h.da, h.db - h.da)) : h.value; txt('$' + Math.round(v).toLocaleString(lang === 'es' ? 'es-AR' : 'en-US'), W / 2, 290, 150, on ? '#ff5a5a' : '#42e67a', on && v > 0 ? 1 + .05 * Math.sin(t * 40) : 1); if (on) txt(h.label, W / 2, 420, 84, '#ff5a5a', ease((t - h.da) / .15)); }
    if (h.type === 'text') txt(h.label, W / 2, 330, h.size || 150, h.color || '#ffffff', .7 + .3 * ease((t - h.a) / .15)); }
  if (ep.hook) g.restore();
  subtitles(t, Object.fromEntries(Object.entries(cast).map(([id, c]) => [id, c.def.color || '#ffffff'])));
}

// ---------- sound: every verb brings its own effect; "sounds" adds accents; music stops during "quiet" ----------
function sfx(k) {
  const { tone, hiss, ding, boom, note } = k, every = (a, b, st, f) => { for (let t = a; t < b; t += st) f(t); };
  const named = { ding: t => ding(t, 1.1), boom: t => boom(t, .7), rumble: t => { hiss(t, 1.4, .5, 120, 'lowpass', .3); tone(t + .5, 60, 45, .9, .7); }, growl: t => { hiss(t, 1, .2, 200, 'lowpass', .1); tone(t, 75, 52, 1, .4, 'sawtooth'); }, hit: t => { hiss(t, .3, .6, 3500); tone(t, 190, 50, .25, .6); }, bonk: t => { tone(t, 420, 95, .35, .8, 'triangle'); tone(t, 1150, 1050, .6, .25); }, freeze: t => { hiss(t, .3, .5, 4000); for (let i = 0; i < 6; i++) tone(t + i * .03, 1500 + i * 400, 1450 + i * 400, .3, .08); }, pop: t => { hiss(t, .15, .7, 3000); tone(t, 420, 1300, .18, .4); } };
  for (const id in cast) { const c = cast[id], big = (c.def.scale || 1) > 2; for (const a of c.acts) {
    if (a.verb === 'move' || a.verb === 'follow') { const next = c.acts.find(b => b.t > a.t && ['move', 'follow', 'launch'].includes(b.verb))?.t ?? total, moving = a.verb === 'move' ? Math.min(a.end, next) : Math.min(next, ...cast[a.who].acts.filter(b => b.verb === 'move' && b.end > a.t).map(b => b.end)); if (a.style === 'hop') { every(a.t + .18, a.end + .05, .34, t => tone(t, 90, 38, .4, .8)); continue; } if (big) every(a.t, moving, Math.PI / 9, t => { tone(t, 95, 40, .25, .6); hiss(t, .12, .3, 250, 'lowpass'); }); else if (a.verb === 'move' && a.style !== 'jump') every(a.t, moving, a.style === 'walk' ? .3 : .131, t => hiss(t, .04, .22, 1100)); }
    if (a.verb === 'launch') { tone(a.t, 200, 120, .22, .3, 'triangle'); hiss(a.t + .22, .9, .7, 900, 'bandpass', .05); tone(a.t + .25, 180, 1500, .8, .22, 'triangle'); } if (a.verb === 'show') named.pop(a.t); if (a.verb === 'freeze' && a.on !== false || a.verb === 'encase') named.freeze(a.t); if (a.verb === 'burn' && a.on !== false) { const off = c.acts.find(b => b.verb === 'burn' && b.t > a.t)?.t ?? total; hiss(a.t, .7, .7, 700, 'lowpass', .08); every(a.t, off, .1, t => hiss(t + rnd(t) * .06, .03, .15, 2500)); } if (a.verb === 'move' && a.style === 'jump') tone(a.t, 320, 900, .4, .2, 'triangle'); } }
  for (const id in props) for (const a of props[id].acts) { if (a.verb === 'hold') tone(a.t, 300, 900, .25, .25, 'triangle'); if (a.verb === 'throw') { tone(a.t + .1, 500, 1200, .4, .12); tone(a.end, 500, 180, .2, .4, 'triangle'); } if (a.verb === 'wobble') every(a.t, a.end - .1, .16, t => hiss(t, .05, .4, 2600)); if (a.verb === 'drop') { tone(a.t + .05, 1100, 420, .28, .12); tone(a.t + .35, 240, 60, .3, .75, 'triangle'); hiss(a.t + .35, .1, .4, 700); } if (a.verb === 'snap') { tone(a.t, 1900, 1500, .35, .28, 'square'); hiss(a.t, .15, .8, 3200); tone(a.t, 160, 50, .3, .7); } }
  for (const h of hud) if (h.drain) every(h.da, h.db, .11, t => { const p = prog(t, h.da, h.db - h.da); tone(t, 900 - 500 * p, 700 - 420 * p, .07, .11, 'square'); });
  for (const [when, name] of S.sounds || []) { need(named[name], 'unknown sound ' + name); named[name](time(when)); }
  const span = ([a, b]) => [time(a), time(b)], quiet = (S.quiet || []).map(span), fast = (S.fast || []).map(span), inside = (r, t) => r.some(([a, b]) => t >= a && t < b), q = [60, 64, 67, 72, 65, 69, 72, 69, 62, 65, 69, 65, 67, 71, 74, 71];
  for (let i = 0, t = 0; t < total; i++) { const f = inside(fast, t); if (!inside(quiet, t)) { const n = q[i % 16] - (f ? 3 : 0); tone(t, note(n + 12), note(n + 12), .14, .065, 'triangle'); if (i % 4 === 0) tone(t, note(n - 12), note(n - 12), .22, .14, 'triangle'); if (i % 2) hiss(t, .025, .05, 7500, 'highpass'); } t += f ? .115 : .18; }
}
run(renderAtTime, sfx, shots.map((s, i) => Math.min(s.t + .55, (shots[i + 1]?.t ?? total) - .05)), { shotCount: shots.length });
