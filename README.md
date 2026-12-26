# 🥥 Coconut Climb

**Eric's Florida Jobs #2.** The grove is loaded and the coconuts have to come down.
Climb each palm, chop the coconuts loose, and catch them in the cart — Eric's second
Florida job, after *Prince of Pressure*.

One self-contained `index.html` — no external assets, everything drawn and sounded
procedurally in the browser.

## How to play

- A grove of **5 palms** (different heights) holds **21 coconuts**.
- **Park the cart under a tree first**, then climb the trunk and chop coconuts loose.
- A coconut that lands **in the cart** banks **100 points** — chain catches to build a
  combo worth **+15 per step**.
- Every falling coconut paints a pulsing **landing marker** on the ground under its
  drop, and the cart's catch is forgiving — close counts.
- A coconut that hits the **ground** can still be picked up by walking over it, but it's
  only worth **40** and it breaks your combo.
- A coconut that lands **on Eric's head** while he's standing on the ground costs a
  **helmet**. He has 3. (He's safe up the tree — coconuts fall beside the trunk.)
- Bank all 21 coconuts to clear the grove: clear bonus for a fast time and helmets left.
  Lose all 3 helmets and the day is done.

## Controls

### Desktop

| Action | Keys |
| --- | --- |
| Walk / push cart | ◀ ▶ or A / D |
| Shimmy along the crown | ◀ ▶ or A / D (at the top) |
| Climb up / down the trunk | ▲ ▼ or W / S |
| Get on a trunk | Walk to it, then ▲ / W |
| Chop a coconut | SPACE, X, or J (at the crown) |
| Pause | P or Esc (also auto-pauses when the tab loses focus) |
| Sound on/off | M |

### Mobile

On-screen touch buttons: **◀ ▶** move / push cart, **▲ ▼** climb, **CHOP** to chop.
The ⏸ and 🔊 buttons in the top bar pause and mute. Help text stays on one compact
line at the bottom of the screen.

## Sound

Fully synthesized WebAudio — no audio files: the chop *thock*, a falling-coconut
whistle, the catch *ding*, the bonk, pickup blips, and win/game-over jingles.

## Files

- `index.html` — the whole game (~30 KB)
- `test-headless.js` — headless test suite (Node vm + DOM/canvas stubs)

## Tests

```sh
node test-headless.js
```

42 checks: clean boot, climbing, chopping releases a coconut, cart catch scoring,
bonk + combo reset, ground pickups, cart pushing, pause freeze/resume, a full
21-coconut grove clear through the real mechanics, the three-bonk game over, and
two negative controls (no chop → nothing falls; a mutated build with bonks
disabled → a coconut on the head costs no helmet).

## License

MIT — see [LICENSE](LICENSE).
