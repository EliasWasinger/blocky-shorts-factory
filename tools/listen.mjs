// Ear check: transcribes WAV files with Gemini. node tools/listen.mjs a.wav b.wav   (needs GEMINI_API_KEY)
import fs from 'node:fs'; const wait = ms => new Promise(r => setTimeout(r, ms)); let failed = 0;
for (const f of process.argv.slice(2)) { let text;
  for (const m of ['gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-3.6-flash']) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: fs.readFileSync(f).toString('base64') } }, { text: 'Transcribe every spoken line exactly as heard, one per line, with start and end seconds. Do not correct or guess. Then one last line starting with ISSUES: listing cut-off or unintelligible words and voices masked by music or effects, or "none".' }] }] }) });
    text = (await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text).join(''); console.log('EARS', f, m, r.status); if (text) break; await wait(5000);
  } console.log(text || 'NO TRANSCRIPT'); failed += !text; await wait(3000); }
if (failed) process.exitCode = 1;
