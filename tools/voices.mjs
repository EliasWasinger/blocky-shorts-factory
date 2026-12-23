// Gemini TTS, one take per character: node tools/voices.mjs <episode> <lang> [who,who]   (needs GEMINI_API_KEY)
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { localize, ACCENTS } from '../lib/locale.js';
const [id, lang, only] = process.argv.slice(2), ep = localize(JSON.parse(fs.readFileSync(`episodes/${id}.json`, 'utf8')), lang), takes = `out/takes/${id}/${lang}`, wait = ms => new Promise(r => setTimeout(r, ms));
const dig = o => { if (!o || typeof o !== 'object') return; if (typeof o.data === 'string' && (o.type === 'audio' || /audio/.test(o.mime_type || ''))) return o.data; for (const v of Object.values(o)) { const f = dig(v); if (f) return f; } };
fs.mkdirSync(takes, { recursive: true });
for (const [who, [voice, notes]] of Object.entries(ep.cast)) {
  if (only && !only.split(',').includes(who)) continue; let ok = false;
  const text = ep.lines.filter(l => l.who === who).map(l => l.text).join('\n\n'), style = `Cartoon comedy acting in ${ACCENTS[lang]}. ${notes} Leave a clear two-second silence between lines.`;
  for (const model of ['gemini-3.8-flash-tts', 'gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']) {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', { method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ model, input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }] }], response_format: { type: 'audio', mime_type: 'audio/wav', sample_rate: 24000 }, generation_config: { speech_config: [{ voice }] } }) });
    const b = await r.text(), d = r.ok && dig(JSON.parse(b)); console.log('EARS tts', id, lang, who, model, r.status, d ? 'ok' : b.slice(0, 200)); await wait(21000); if (d) { fs.writeFileSync(`${takes}/${who}.wav`, Buffer.from(d, 'base64')); ok = true; break; }
  } if (!ok) throw Error('no voice for ' + who);
}
execFileSync(process.execPath, ['tools/split.mjs', id, lang, takes, `voices/${id}/${lang}`, only || ''], { stdio: 'inherit' });
