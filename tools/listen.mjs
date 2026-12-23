// Ear check: transcribes WAV files with Gemini, all at once. node tools/listen.mjs a.wav b.wav   (needs GEMINI_API_KEY)
import fs from 'node:fs';
const models = ['gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash'], prompt = 'Transcribe every spoken line exactly as heard, one per line, with start and end seconds. Do not correct or guess. Then one last line starting with ISSUES: listing cut-off or unintelligible words and voices masked by music or effects, or "none".';
const res = await Promise.all(process.argv.slice(2).map(async (f, k) => { const log = [], data = fs.readFileSync(f).toString('base64');
  for (let i = 0; i < 6; i++) { const m = models[(i + k) % models.length]; try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(45000), headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data } }, { text: prompt }] }] }) });
    const text = (await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text).join(''); log.push(`EARS ${f} ${m} ${r.status}`); if (text) return [...log, text].join('\n');
  } catch (e) { log.push(`EARS ${f} ${m} ${e.name}`); } await new Promise(z => setTimeout(z, 4000)); }
  process.exitCode = 1; return [...log, 'NO TRANSCRIPT'].join('\n'); }));
console.log(res.join('\n'));
