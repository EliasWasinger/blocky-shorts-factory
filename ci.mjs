// Offline renderer for CI (no GPU, no real time).
//   node ci.mjs frames <episode> <lang> <shard> <shards>  -> out/seg-<shard>.mp4
//   node ci.mjs audio <episode> <lang>                    -> out/audio.wav
//   node ci.mjs join <episode> <lang> <shards>            -> out/<episode>-<lang>.mp4
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), [mode, ep, lang, a, b] = process.argv.slice(2), FPS = 30, out = f => path.join(root, 'out', f);
if (!/^[a-z0-9-]+$/.test(ep || '') || !/^[a-z]{2}$/.test(lang || '')) throw Error('bad episode or language'); fs.mkdirSync(out(''), { recursive: true });
if (mode === 'join') {
  fs.writeFileSync(out('list.txt'), Array.from({ length: +a }, (_, i) => `file 'seg-${i}.mp4'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', out('list.txt'), '-i', out('audio.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out(`${ep}-${lang}.mp4`)], { stdio: 'inherit' });
} else {
  const { chromium } = await import('playwright'), types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav' };
  const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'), f = path.join(root, decodeURIComponent(u.pathname)); if (q.method === 'POST') return q.pipe(fs.createWriteStream(out(path.basename(u.pathname)))).on('finish', () => r.end()); if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await br.newPage({ viewport: { width: 1080, height: 1920 } }); let bad = 0;
  const broken = new Promise((_, j) => p.on('pageerror', e => { bad++; j(Error(e.message)); })); broken.catch(e => console.log('[error]', e.message));
  try {
    await p.goto(`http://127.0.0.1:${srv.address().port}/page.html?ep=${ep}&lang=${lang}`); await Promise.race([p.waitForFunction(() => window.ready, null, { timeout: 90000 }), broken]); const total = await p.evaluate(() => window.total);
    if (mode === 'audio') { fs.writeFileSync(out('audio.wav'), Buffer.from(await p.evaluate(() => mixWav()), 'base64')); console.log('audio', total.toFixed(2) + 's'); }
    else { const n = Math.ceil(total * FPS), from = Math.floor(n * a / b), to = Math.floor(n * (+a + 1) / b), t0 = Date.now();
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'faster', '-crf', '18', '-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out(`seg-${a}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((r, j) => ff.on('exit', c => c ? j(Error('ffmpeg ' + c)) : r()));
      for (let i = from; i < to; i++) { const buf = Buffer.from(await p.evaluate(t => frame(t), i / FPS), 'base64'); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); if ((i - from) % 60 === 59) console.log(`${i - from + 1}/${to - from} ${((Date.now() - t0) / (i - from + 1)).toFixed(0)} ms/frame`); }
      ff.stdin.end(); await done; console.log(`shard ${a}: ${to - from} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
    if (bad) throw Error('page errors');
  } finally { await br.close(); srv.close(); }
}
