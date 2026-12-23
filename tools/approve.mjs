// Adds a finished episode to the publishing queue manifest read by gta6-reels-factory (release "approved").
//   node tools/approve.mjs <episode> <dir>   expects <dir>/<episode>-en.mp4 and -es.mp4, updates <dir>/manifest.json
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const [id, dir] = process.argv.slice(2), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); if (!/^[a-z][a-z0-9-]+$/.test(id || '') || !dir) throw Error('usage: approve.mjs <episode> <dir>');
const ep = JSON.parse(fs.readFileSync(path.join(root, 'episodes', `${id}.json`))), mf = path.join(dir, 'manifest.json');
const m = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf)) : { config: { mode: 'blocky' }, videos: [{ source: 'blocky-shorts-factory', reels: [] }] }, reels = m.videos[0].reels;
const seconds = f => { const b = fs.readFileSync(f), i = b.indexOf('mvhd'); if (i < 0 || b[i + 4]) throw Error(`${f}: unexpected MP4`); return b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16); };
const file = l => `reels/${id}-${l}.mp4`, order = reels.length ? Math.min(...reels.map(r => r.score)) - 1 : 0;
for (const l of ['en', 'es']) {
  const hook = l === (ep.lang || 'es') ? ep.hook : ep.i18n?.[l]?.hook; if (!hook) throw Error(`${id}: no ${l} hook`);
  const s = +seconds(path.join(dir, `${id}-${l}.mp4`)).toFixed(1); if (s < 5 || s > 60) throw Error(`${id} ${l}: ${s}s`);
  const r = { file: file(l), lang: l, twin: l === 'en' ? null : file('en'), label: hook.replace(/\s+/g, ' ').trim(), crash_at: 0, start: 0, end: s, score: order }, k = reels.findIndex(x => x.file === r.file);
  if (k < 0) reels.push(r); else reels[k] = { ...r, score: reels[k].score };
}
fs.writeFileSync(mf, JSON.stringify(m, null, 1)); console.log(reels.map(r => `${r.score} ${r.lang} ${r.end}s ${r.label}`).join('\n'));
