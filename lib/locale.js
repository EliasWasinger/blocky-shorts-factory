// Applies a translation (episode.i18n[lang]) to an episode. The base language is episode.lang, "es" by default.
export const ACCENTS = { es: 'neutral Latin American Spanish', en: 'natural American English' };
export function localize(ep, lang) {
  const base = ep.lang || 'es'; lang ||= base; if (lang === base) return { ...ep, lang }; const tr = ep.i18n?.[lang]; if (!tr) throw Error(`episode ${ep.id} has no "${lang}" translation`);
  const missing = ep.lines.filter(l => !tr.lines?.[l.id]).map(l => l.id); if (missing.length) throw Error(`missing ${lang} lines: ${missing}`);
  const out = structuredClone(ep), label = x => { if (x && !/^[^a-záéíóúñ]*$/i.test(x.replace(/\/s$/, '')) && !(x in (tr.labels || {}))) throw Error(`missing ${lang} label: ${x}`); return tr.labels?.[x] ?? x; };
  if (ep.hook && !tr.hook) throw Error(`missing ${lang} hook`); out.lang = lang; out.title = tr.title; out.hook = tr.hook; out.lines.forEach(l => l.text = tr.lines[l.id]);
  if (out.stage) { (out.stage.hud || []).forEach(h => h.label = label(h.label)); if (out.stage.setOptions?.sign) out.stage.setOptions.sign = label(out.stage.setOptions.sign); } return out;
}
