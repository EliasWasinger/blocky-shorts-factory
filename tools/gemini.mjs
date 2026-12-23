// Text model access shared by the writer, the script picker and the video checks (needs GEMINI_API_KEY).
// Free daily quotas are small and per model: use every text model the key offers, best first, and drop one as soon as its day is spent.
const KEY = { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' }, API = 'https://generativelanguage.googleapis.com/v1beta/', sleep = ms => new Promise(r => setTimeout(r, ms));
const rank = n => parseFloat(n.split('-')[1]) - (n.endsWith('lite') ? 100 : 0); let models;
// prompt: a string, or an array of parts (text and inlineData). Returns the parsed JSON answer.
export async function ask(prompt, temperature) {
  if (!models) { const list = await (await fetch(API + 'models?pageSize=200', { headers: KEY })).json(); models = (list.models || []).map(m => m.name.replace('models/', '')).filter(n => /^gemini-\d+(\.\d+)?-flash(-lite)?$/.test(n)).sort((a, b) => rank(b) - rank(a)); console.log('MODELS', models.join(' ')); }
  const parts = typeof prompt === 'string' ? [{ text: prompt }] : prompt;
  for (let i = 0, k = 0; i < 14 && models.length; i++) { const m = models[k % models.length]; try {
    const r = await fetch(`${API}models/${m}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(120000), headers: KEY, body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature } }) });
    const j = await r.json(), t = j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join(''), q = JSON.stringify(j.error?.details || '').match(/"quotaId":"([^"]+)"(?:.*?"quotaValue":"(\d+)")?/); console.log('ASK', m, r.status, t ? t.length : q ? q[1] + ' limit ' + q[2] : j.error?.status);
    if (t) return JSON.parse(t); if (r.status === 404 || (r.status === 429 && (!q || /PerDay/i.test(q[1])))) { models = models.filter(x => x !== m); continue; } } catch (e) { console.log('ASK', m, e.name); }
    k++; await sleep(5000); } throw Error('no model answered: the free quota of the day is probably spent, try again after 08:00 UTC'); }
