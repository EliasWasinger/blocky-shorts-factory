# Stage format

An episode with a `stage` block is rendered by `lib/director.js` with no custom code. Unknown names stop the render.

**Times:** seconds, a line id (`"n3"`), its end (`"n3.end"`), a beat from `beats`, or `"end"`, each with an optional offset (`"n3.end+0.2"`).

| Block | Shape |
|---|---|
| `set` | Smooth style: `snow-base` (`setOptions`: `baseX`, `sign`), `obby` (platforms at x 5, 8, 11, 14). Pixel style: `ice-cave` (frozen pond at x 5-8), `mine`, `village` |
| `actors` | `{type, at:[x,z], face, scale, pose, mood, hidden, color}`; types in both styles: `nico`, `rival`, `boss`, `hen`; smooth only: `granny`, `chick`; pixel only: `zombie`, `merchant` |
| `props` | `{type, at:[x,y,z], hidden, glow}`; types `egg`, `trap`, `jacket`, `block` (`material`, `size`) |
| `actions` | `[time, who, verb, options]` |
| `shots` | `[time, type, target or [targets], {offset, follow, settle}]`; leave it out for automatic shots |
| `hud` | `countdown` (`seconds`), `money` (`value`, `drain:[from,to]`), `text`, `frost` |
| `sounds` | `[time, "ding" / "boom" / "rumble" / "pop" / "growl" / "hit" / "bonk" / "freeze"]`; verbs already bring their own effects |
| `quiet`, `fast` | `[[from,to]]`: silence the music on deadpan beats, or speed it up in chases |

**Actor verbs:** `move {to, dur/until, style: run/walk/hop/jump, height, face}`, `follow {who, offset}`, `face {to}`, `pose {name}`, `mood {name}`,
`show`, `hide`, `launch`, `outfit {name}` (holiday, jacket), `burn {on}`, `freeze {on}`, `encase`.
**Poses:** idle, cheer, reach, holdup, cold, flail, dangle, stumble, give, dive, facedown. **Moods:** happy, panic, closed, greedy (people);
deadpan, asleep, awake, chill (hens).
**Prop verbs:** `hold {who, gap}` (on the head), `carry {who, offset}` (in the hands), `throw {to, dur, height}`, `drop`, `wobble {until}`, `glow {on}`, `snap`, `show`, `hide`.
**Effects:** `shake {k}`, `burst`.
**Shots:** close, medium, wide, low, chase.

Punchlines need more than two short words: "Tú. Ayer." was misheard, "La pusiste tú. Ayer." was not.

## Languages

`lines` holds the base language (`lang`). `i18n.<lang>` adds `title`, `lines` (by id) and `labels` (HUD and sign texts). A missing line or label
stops the render. Voices live in `voices/<episode>/<lang>/`. Beats are tied to lines, so each language gets its own timing.

## House style (from the most viewed Shorts of the niche, checked 2026-12-23)

- **Length 12-25 s, one joke.** Of the 40 most viewed Shorts sampled, most run 9-25 s.
- `hook`: the premise in one or two short lines ("POV: ..."), on screen the whole time. It replaces `title` on screen; translate it in `i18n`.
- Open on the character already doing the thing. Cut to a face reaction after every beat: shot `extreme` with mood `shock`.
- Moods for people: happy, panic, closed, greedy, shock, angry, smug, cry.
- Shot options: `tilt` (radians, 0.05-0.08 for tension) and `punch` (snap zoom; close and extreme shots have one by default).
- Actor option `tag`: a floating name. Background blur, colour grade and the squash on every pose change are automatic.
- `voices`: reuse the recorded lines of another episode, for short cuts of a longer story.
