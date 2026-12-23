# From trend to Short

1. **Propose scripts** (`scripts.yml`, every day at 09:17 UTC, after the free quota resets; also by hand): `tools/trends.mjs` reads the Roblox charts and the official Minecraft changelogs, `tools/write.mjs`
   writes the scripts with Gemini, repairs the invalid ones, scores them, and the workflow opens an issue with the best three in Spanish and English.
2. **Approval:** only the repository owner can comment `/ok 1` (or 2, 3) to produce one, or `/otra` for a new batch. Other people's comments are ignored.
3. **Produce** (`produce.yml`): `lib/story.js` compiles the script into an episode, voices are generated, both languages are rendered, and the run is linked in the issue.
   The MP4 files are run artifacts, kept 5 days. Nothing is published.
4. **Queue** (`publish.yml`): after watching them, the owner comments `/subir <episode>`. `tools/approve.mjs` adds both videos to the release `approved`.
   `daily-shorts` in gta6-reels-factory schedules one a day at 20:00 UTC, English first. The YouTube credentials live only there.

`lib/story.js` holds the whole vocabulary the writer can use (sets, cast, events). To add an event: describe it in `EVENTS` and stage it in `compile`.
Trend data feeds the writer as plain data; `validate` rejects brand names, links, markup and unknown words. `trends/players.json` keeps 8 days of player
counts so growth can be measured. The Roblox charts endpoint is public but undocumented: if it stops answering, the Minecraft source keeps the flow alive.
