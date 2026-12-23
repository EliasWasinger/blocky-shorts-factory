// Daily trends without keys: Roblox charts and official Minecraft changelogs. node tools/trends.mjs   (writes trends/latest.json and players.json)
import fs from 'node:fs';
const get = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'blocky-shorts-factory' } }); if (r.ok) return await r.json(); console.log('TREND', r.status, u.slice(0, 70)); } catch (e) { console.log('TREND', e.name, u.slice(0, 70)); } await new Promise(z => setTimeout(z, 3000)); } return null; };
const clean = (s, n) => (s || '').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n), today = new Date().toISOString().slice(0, 10), read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } };
fs.mkdirSync('trends', { recursive: true });

const sorts = await get('https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=1'), games = {};
for (const s of sorts?.sorts || []) (s.games || []).forEach((g, i) => { if (g.isSponsored) return; const e = games[g.universeId] ||= { id: g.universeId, name: g.name, players: g.playerCount, genre: g.genreL1, lists: [] }; e.lists.push(`${s.sortDisplayName || s.sortId} #${i + 1}`); });
// Growth against the previous run tells "rising today" from "always big".
const hist = read('trends/players.json'), days = Object.keys(hist).filter(d => d < today).sort(), prev = hist[days.at(-1)] || {};
for (const g of Object.values(games)) { const p = prev[g.id]; g.growth = p ? +(g.players / Math.max(p, 50)).toFixed(2) : null; const hot = g.lists.some(l => /trend|up-and|rising|new/i.test(l)); g.score = Math.log10(g.players + 10) + (hot ? 1.5 : 0) + g.lists.length * .3 + (g.growth ? Math.max(-1, Math.min(3, Math.log2(g.growth))) : 0); }
const top = Object.values(games).sort((a, b) => b.score - a.score).slice(0, 14);
const det = top.length ? await get('https://games.roblox.com/v1/games?universeIds=' + top.map(g => g.id).join(',')) : null;
for (const d of det?.data || []) { const g = top.find(x => x.id === d.id); if (g) Object.assign(g, { about: clean(d.description, 420), created: d.created?.slice(0, 10), updated: d.updated?.slice(0, 10) }); }
hist[today] = Object.fromEntries(Object.values(games).map(g => [g.id, g.players])); for (const d of Object.keys(hist).sort().slice(0, -8)) delete hist[d];

const art = await get('https://feedback.minecraft.net/api/v2/help_center/en-us/articles.json?sort_by=created_at&sort_order=desc&per_page=8');
const minecraft = (art?.articles || []).filter(a => !/dungeons|legends|education/i.test(a.title)).slice(0, 4).map(a => ({ title: a.title, date: a.created_at.slice(0, 10), notes: clean(a.body, 1400) }));
if (!top.length && !minecraft.length) throw Error('no trend source answered');
const out = { date: today, sources: { roblox: top.length, minecraft: minecraft.length }, roblox: top.map(({ id, score, ...g }) => ({ ...g, score: +score.toFixed(2) })), minecraft };
fs.writeFileSync('trends/players.json', JSON.stringify(hist)); fs.writeFileSync('trends/latest.json', JSON.stringify(out, null, 1) + '\n');
for (const g of out.roblox) console.log(g.score, g.players, g.growth ?? '-', g.name, '|', g.lists.join(', ')); for (const m of minecraft) console.log(m.date, m.title, '|', m.notes.slice(0, 160));
