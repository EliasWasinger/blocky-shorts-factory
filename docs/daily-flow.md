# From trend to Short

Everything runs in GitHub Actions; nobody has to approve a script.

1. **Write and pick** (`scripts.yml`, 09:17 UTC, retry at 15:47): `tools/backlog.mjs` counts the days of Shorts still waiting. With 4 or more, the run stops there.
   Otherwise `tools/trends.mjs` reads the Roblox charts and the official Minecraft changelogs, `tools/write.mjs` writes and scores the scripts with Gemini, and an issue
   records the best three. `tools/pick.mjs`, a second reviewer, checks that each is safe, clear and funny enough, picks one (unused scripts of the last 3 days compete) and starts step 2. None good enough: nothing is produced.
2. **Produce** (`produce.yml`): `lib/story.js` compiles the script into an episode, voices are generated and both languages are rendered. The MP4 files are run artifacts, kept 5 days.
3. **Check** (`tools/verify.mjs`, both languages): size, duration, volume, black or frozen picture, the voices heard against the script, and 12 frames looked at by a model. A check that cannot run counts as failed.
4. **Queue** (`publish.yml`): `tools/approve.mjs` adds both videos to the release `approved`. `daily-shorts` in gta6-reels-factory schedules one a day at 20:00 UTC, English first, so an episode covers two days.
   The YouTube credentials live only there. It happens by itself only while the repository variable `AUTO_PUBLISH` is `true`; otherwise the owner comments `/subir <episode>`.

The owner can still step in from the issue: `/ok 1` (2, 3) produces another script, `/otra` asks for a new batch, `/subir <episode>` queues an episode. Other people's comments are ignored.
To stop publishing: `gh variable set AUTO_PUBLISH --body false`. To run the checks on a queued video: `verify.yml` (its `against` input proves that they can fail).

`lib/story.js` holds the whole vocabulary the writer can use (sets, cast, events). To add an event: describe it in `EVENTS` and stage it in `compile`.
Trend data feeds the writer as plain data; `validate` rejects brand names, links, markup and unknown words. `trends/players.json` keeps 8 days of player
counts so growth can be measured. The Roblox charts endpoint is public but undocumented: if it stops answering, the Minecraft source keeps the flow alive.
