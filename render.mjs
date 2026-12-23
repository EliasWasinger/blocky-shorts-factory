// Usage: node render.mjs stills|video [episode] [t1,t2,...|-] [voicesDir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { execSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const [mode = 'stills', ep = 'ice-cave', times = '', voices = ''] = process.argv.slice(2);
const g = execSync('npm root -g').toString().trim();
const { chromium } = createRequire(path.join(g, '@playwright/cli/package.json'))('playwright-core');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav' };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); const f = path.join(root, decodeURIComponent(u.pathname));
  if (q.method === 'POST') { const o = path.join(root, 'out', path.basename(u.pathname)); return q.pipe(fs.createWriteStream(o)).on('finish', () => { console.log('saved', o, fs.statSync(o).size); r.end('ok'); }); }
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
p.on('console', m => console.log('[page]', m.text())); const broken = new Promise((_, j) => p.on('pageerror', e => j(Error(e.message)))); broken.catch(e => console.log('[error]', e.message));
try {
  await p.goto(`http://127.0.0.1:${srv.address().port}/${ep === "ice-cave" ? "scene" : "page"}.html?ep=${ep}${voices && '&voices=' + voices}`);
  await Promise.race([p.waitForFunction(() => window.ready, null, { timeout: 60000 }), broken]);
  console.log(JSON.stringify(await p.evaluate(() => ({ total, gpu: gpuName, starts: L }))));
  if (mode === 'video') console.log(JSON.stringify(await p.evaluate(() => record())));
  else await p.evaluate(t => sheet(t), times && times !== '-' ? times.split(',').map(Number) : null);
} finally { await b.close(); srv.close(); }
