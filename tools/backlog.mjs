// Days of comedy Shorts still to be published: node tools/backlog.mjs [auto]   (prints a number)
// Reads the public queue of gta6-reels-factory and the release "approved". Without "auto", produced episodes that wait for /subir count too.
import fs from 'node:fs';
const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw Error(`${u}: ${r.status}`); return r.json(); };
const q = await get('https://raw.githubusercontent.com/EliasWasinger/gta6-reels-factory/main/data/queue.json'), m = await get('https://github.com/EliasWasinger/blocky-shorts-factory/releases/download/approved/manifest.json');
const mine = (Array.isArray(q) ? q : q.items || Object.values(q).flat()).filter(x => x?.kernel === 'blocky'), reels = m.videos[0].reels, known = new Set(mine.map(x => x.file));
if (!mine.length) throw Error('no comedy items in the queue: did its format change?');
let days = mine.filter(x => x.status === 'pending' || (x.publish_at && Date.parse(x.publish_at) > Date.now())).length + reels.filter(r => !known.has(r.file)).length;
if (process.argv[2] !== 'auto') { const since = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10), ids = fs.readdirSync('stories').filter(f => f.slice(0, 10) >= since).flatMap(f => JSON.parse(fs.readFileSync('stories/' + f, 'utf8')).stories.map(s => s.id));
  days += 2 * new Set(ids.filter(id => fs.existsSync(`episodes/${id}.json`) && !reels.some(r => r.file === `reels/${id}-en.mp4`))).size; }
console.log(days);
