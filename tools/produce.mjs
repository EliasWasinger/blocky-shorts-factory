// Turns an approved script into an episode: node tools/produce.mjs <stories key> <number>   (prints the episode id)
import fs from 'node:fs'; import { compile } from '../lib/story.js';
const [key, n] = process.argv.slice(2); if (!/^\d{4}-\d\d-\d\d-\d+$/.test(key) || !/^[1-3]$/.test(n)) throw Error('bad arguments');
const s = JSON.parse(fs.readFileSync(`stories/${key}.json`, 'utf8')).stories[n - 1]; if (!s) throw Error('no such script'); const f = `episodes/${s.id}.json`;
if (!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify(compile(s), null, 1) + '\n'); else if (fs.readFileSync(f, 'utf8') !== JSON.stringify(compile(s), null, 1) + '\n') throw Error('episode id already used: ' + s.id);
console.log(s.id);
