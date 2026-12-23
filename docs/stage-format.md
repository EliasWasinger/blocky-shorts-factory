# Stage format

An episode with a `stage` block is rendered by `lib/director.js` with no custom code. Unknown names stop the render.

**Times:** seconds, a line id (`"n3"`), its end (`"n3.end"`), a beat from `beats`, or `"end"`, each with an optional offset (`"n3.end+0.2"`).

| Block | Shape |
|---|---|
| `set` | `snow-base` (`setOptions.baseX`: where the player base stands) |
| `actors` | `{type, at:[x,z], face, scale, pose, mood, hidden, color}`; types `nico`, `hen`, `granny`, `chick` |
| `props` | `{type, at:[x,y,z], hidden, glow}`; types `egg`, `trap` |
| `actions` | `[time, who, verb, options]` |
| `shots` | `[time, type, target or [targets], {offset, follow, settle}]`; leave it out for automatic shots |
| `hud` | `countdown` (`seconds`), `money` (`value`, `drain:[from,to]`), `text` |
| `sounds` | `[time, "ding" / "boom" / "rumble" / "pop"]`; verbs already bring their own effects |
| `quiet`, `fast` | `[[from,to]]`: silence the music on deadpan beats, or speed it up in chases |

**Actor verbs:** `move {to, dur/until, style: run/walk/hop, face}`, `follow {who, offset}`, `face {to}`, `pose {name}`, `mood {name}`,
`show`, `hide`, `launch`, `outfit {name}`.
**Poses:** idle, cheer, reach, holdup, cold, flail, dangle, stumble, give. **Moods:** happy, panic, closed, greedy (people);
deadpan, asleep, awake, chill (hens).
**Prop verbs:** `hold {who}`, `throw {to, dur, height}`, `drop`, `wobble {until}`, `glow {on}`, `snap`, `show`, `hide`.
**Effects:** `shake {k}`, `burst`.
**Shots:** close, medium, wide, low, chase.

Punchlines need more than two short words: "Tú. Ayer." was misheard, "La pusiste tú. Ayer." was not.
