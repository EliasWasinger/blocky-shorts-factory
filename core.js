// Shared engine for every episode: timeline from voices, subtitles, audio kit, stills and recording.
import * as T from 'three'; import { localize } from '/lib/locale.js';
export const W = 1080, H = 1920, SR = 48000;
export const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const prog = (t, a, d) => clamp((t - a) / d);
export const K = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k.at(-1)[1]; };
const out = document.getElementById('out'); export const g = out.getContext('2d');
const qs = new URLSearchParams(location.search);
export const ep = localize(await (await fetch(`/episodes/${qs.get('ep')}.json`)).json(), qs.get('lang')), lang = ep.lang;
const voiceDir = `${ep.voices || qs.get('ep')}/${lang}`;

const dec = new OfflineAudioContext(1, 1, SR), clips = {}; export const L = {}, E = {}; let cur = 0;
for (const l of ep.lines) {
  const buf = await dec.decodeAudioData(await (await fetch(`/voices/${voiceDir}/${l.id}.wav`)).arrayBuffer()), d = buf.getChannelData(0); let a = 0, b = d.length - 1, pk = 0;
  for (const v of d) pk = Math.max(pk, Math.abs(v)); while (a < b && Math.abs(d[a]) < pk * .02) a++; while (b > a && Math.abs(d[b]) < pk * .02) b--;
  let q = 0, n = 0; for (let i = a; i < b; i++) if (Math.abs(d[i]) > pk * .05) { q += d[i] ** 2; n++; }
  clips[l.id] = { buf, off: a / SR, dur: (b - a) / SR + .05, gain: Math.min(.95 / pk, .2 / Math.sqrt(q / n)) }; cur += l.gap; L[l.id] = cur; cur += clips[l.id].dur; E[l.id] = cur;
}
export const total = cur + ep.tail; if (ep.hook && total > 30) throw Error(`too long for the short format: ${total.toFixed(1)}s (max 30)`);
export const speaking = (who, t) => ep.lines.some(l => l.who === who && t >= L[l.id] && t < E[l.id]);
export const mouth = (who, t) => { for (const l of ep.lines) if (l.who === who && t >= L[l.id] && t < E[l.id]) { const c = clips[l.id], d = c.buf.getChannelData(0), i = Math.floor((t - L[l.id] + c.off) * SR); let s = 0; for (let k = 0; k < 900; k += 6) s += Math.abs(d[i + k] || 0); return s / 150 * c.gain > .06; } return false; };

export function txt(s, x, y, size, fill, scale = 1) { g.save(); g.translate(x, y); g.scale(scale, scale); g.font = `900 ${size}px "Arial Black", "Noto Sans"`; const w = g.measureText(s).width; if (w > 960) g.scale(960 / w, 960 / w); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * .24; g.strokeStyle = '#0b1530'; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore(); }
export function subtitles(t, colors) {
  const l = ep.lines.find(l => t >= L[l.id] && t < E[l.id] + .12); if (!l) return; const ch = [];
  for (const w of l.text.split(' ')) { const last = ch.at(-1); if (last && (last + ' ' + w).length <= 15 && !/[.!?]$/.test(last)) ch[ch.length - 1] += ' ' + w; else ch.push(w); }
  const n = ch.reduce((a, c) => a + c.length + 2, 0), d = E[l.id] - L[l.id]; let at = L[l.id];
  for (let i = 0; i < ch.length; i++) { const e = at + d * (ch[i].length + 2) / n; if (t < e || i === ch.length - 1) { txt(ch[i].toUpperCase(), W / 2, 1400, 100, colors[l.who], .82 + .18 * ease((t - at) / .1)); break; } at = e; }
}
// Hook: the joke's premise, on screen for the whole Short, like most top videos of the niche.
export function hook(t, text) { const lines = text.split('\n'), s = .85 + .15 * ease(t / .15); lines.forEach((l, i) => txt(l, W / 2, 235 + i * 88, 70, '#fff', s)); }
export function title(t, lines, until) { if (t >= until) return; const s = .8 + .2 * ease(t / .2); txt(lines[0], W / 2, 300, 88, '#fff', s); txt(lines[1], W / 2, 415, 118, '#ffd93b', s); }

export function makeRenderer() { const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; return r; }
export const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

async function mix(sfx) {
  const c = new OfflineAudioContext(2, Math.ceil(total * SR), SR), master = c.createDynamicsCompressor(); master.threshold.value = -10; master.ratio.value = 6; master.connect(c.destination);
  const env = (t, a, d, v) => { const n = c.createGain(); n.gain.setValueAtTime(.0001, t); n.gain.linearRampToValueAtTime(v, t + a); n.gain.exponentialRampToValueAtTime(.0001, t + a + d); n.connect(master); return n; };
  const tone = (t, f0, f1, d, v, type = 'sine') => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(t, .005, d, v)); o.start(t); o.stop(t + d + .05); };
  const nb = c.createBuffer(1, SR * 2, SR), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = rnd(i) * 2 - 1;
  const hiss = (t, d, v, f, type = 'bandpass', a = .01) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; s.connect(q).connect(env(t, a, d, v)); s.start(t, rnd(t)); s.stop(t + a + d + .05); };
  for (const l of ep.lines) { const k = clips[l.id], s = c.createBufferSource(); s.buffer = k.buf; const v = c.createGain(); v.gain.value = k.gain; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90; s.connect(hp).connect(v).connect(master); s.start(L[l.id], k.off, k.dur); }
  sfx({ tone, hiss, ding: (t, k = 1) => { tone(t, 1318 * k, 1318 * k, .15, .2); tone(t + .09, 1760 * k, 1760 * k, .5, .22); }, boom: (t, v = .75) => tone(t, 110, 38, .8, v), note: m => 440 * 2 ** ((m - 69) / 12) });
  return c.startRendering();
}
const blob64 = b => new Promise(q => { const f = new FileReader(); f.onload = () => q(f.result.split(',')[1]); f.readAsDataURL(b); });
export function run(renderAtTime, sfx, beats, extra = {}) {
  window.sheet = async times => {
    times ??= beats; const n = 8, c = document.createElement('canvas'), w = 240, h = 427; c.width = w * n; c.height = h * Math.ceil(times.length / n); const x = c.getContext('2d');
    times.forEach((t, i) => { renderAtTime(t); x.drawImage(out, (i % n) * w, Math.floor(i / n) * h, w, h); x.fillStyle = '#f0f'; x.font = '16px Arial'; x.fillText(t.toFixed(1), (i % n) * w + 5, Math.floor(i / n) * h + 18); });
    await fetch('/stills.png', { method: 'POST', body: await new Promise(r => c.toBlob(r)) });
  };
  window.record = async () => {
    const audio = await mix(sfx); let pk = 0; for (const v of audio.getChannelData(0)) pk = Math.max(pk, Math.abs(v));
    const ac = new AudioContext({ sampleRate: SR }); await ac.resume(); const src = ac.createBufferSource(); src.buffer = audio; const v = ac.createGain(); v.gain.value = .89 / pk; const dst = ac.createMediaStreamDestination(); src.connect(v).connect(dst);
    renderAtTime(0); const stream = new MediaStream([...out.captureStream(30).getVideoTracks(), ...dst.stream.getAudioTracks()]), type = 'video/mp4;codecs=avc1.640028,mp4a.40.2', rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }), parts = []; rec.ondataavailable = e => parts.push(e.data);
    rec.start(); const t0 = ac.currentTime + .1; src.start(t0); let frames = 0, last = 0, worst = 0;
    await new Promise(res => { const f = () => { const t = ac.currentTime - t0; if (t >= total) return res(); renderAtTime(Math.max(0, t)); frames++; worst = Math.max(worst, t - last); last = t; requestAnimationFrame(f); }; f(); });
    await new Promise(r => { rec.onstop = r; rec.stop(); }); await fetch(`/${qs.get('ep')}-${lang}.mp4`, { method: 'POST', body: new Blob(parts) }); return { total, fps: frames / total, worstGap: worst, peak: pk };
  };
  // Offline path used by CI: one JPEG per frame plus the mixed track as WAV.
  window.frame = async t => { renderAtTime(t); return (await blob64(await new Promise(q => out.toBlob(q, 'image/jpeg', .93)))); };
  window.mixWav = async () => { const a = await mix(sfx), l = a.getChannelData(0), rr = a.getChannelData(1); let pk = 0; for (const v of l) pk = Math.max(pk, Math.abs(v)); const n = l.length, w = new DataView(new ArrayBuffer(44 + n * 4)), str = (o, x) => [...x].forEach((c, i) => w.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); w.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 2, true); w.setUint32(24, SR, true); w.setUint32(28, SR * 4, true); w.setUint16(32, 4, true); w.setUint16(34, 16, true); str(36, 'data'); w.setUint32(40, n * 4, true);
    const k = .89 / pk * 32767; for (let i = 0; i < n; i++) { w.setInt16(44 + i * 4, clamp(l[i] * k, -32767, 32767), true); w.setInt16(46 + i * 4, clamp(rr[i] * k, -32767, 32767), true); } return blob64(new Blob([w])); };
  Object.assign(window, { renderAtTime, total, L, gpuName: '', ...extra, ready: true });
}
