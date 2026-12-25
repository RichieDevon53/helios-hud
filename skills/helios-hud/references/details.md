# Small details and motion

What separates a screen that has the look from one that only has the colours. Read from enlarged frames of 11 reference videos; the timings were measured from them, not guessed. `examples/walls.html` runs all of it.

## Anatomy of a panel, top to bottom

1. **Corner legs** at the outer corners, about 8 px, grey. No box. Panels sit about 6 px apart, so four legs meet and form a small cross.
2. **Title line**: name in light grey capitals, then a middle dot and a qualifier (`HOLD 2 · LAST 3 HOURS`). At the right end a short code in the accent: a range, a unit, a step (`4 OF 12`). A hairline runs under it across wide panels.
3. **Readouts**: a tiny grey label, under it a thin number three to four times taller, then a dim unit on the same baseline. One of the group may be hot.
4. **The drawing**, using the full width.
5. **A second, smaller drawing that explains the first** in the larger panels: the height under a map, the history under a dial, the spread beside a cloud.
6. **Rows**: 3 to 7 of them. Rank, name, thin bar, number. Bars are 3 to 4 px high on a dark track.
7. **Foot**: two notes, left and right. Under them a 2 px bar that fills until the next change.

`Helios.panel` takes `title, tag, reads, kind, data, rows, table, foot, beat` and builds this order.

## Marks that repeat everywhere

| Detail | How it looks | In the kit |
|---|---|---|
| Leader line | up from the point, one bend, a short run; name above the run in the mark's colour, value under it in white | `c.lead(x, y, name, value, colour)`; built into towers, slabs, swarm |
| What is still to come | same shape in grey: the rest of a curve, the later part of a year, an empty frame round a bar | `now` in trace, `ghost` in bars, `shown` in waterfall |
| Way left to go | travelled part solid, the rest dashed | `go` in contour |
| Time cursor | 1 px line across every lane with a small triangle on top; values are read where it crosses | `at` in logic, `sweep`, `now` in trace |
| Current row | 2 px hot mark at the left edge, lighter ground, white text; the rest stays grey | `table: { now }` |
| Part of a whole | `06/20` with the second half dim; decimals smaller or dimmer than the whole number | text of a readout |
| Limits | hairline in the hot colour, and only what passes it turns hot | `limit`, `warn` |
| Closed area | outline plus diagonal hatching, never a solid block | `area` in contour, `fail` in cells |
| Scale | ticks every step, longer every fifth, numbers only at the long ones | gauge, tape, needle |
| Track behind a bar | always drawn, about 25% grey, so length can be judged | bullet, rows, levels |
| Selection | four small corners or a thin square round the thing, not a filled block | radar, helix |
| Colour key | a short strip from dark to light with `low` and `high` | draw beside heat and spectro |
| Cream | second signal, sand, sunlight, one group among many. Never a warning | `inflow`, `tone: "warm"` |

Lines are 1 px, the marked one 1.6 to 2 px. Dots are 2 to 5 px. Fills behind lines are 10 to 25% of the line's colour. Labels stop at the panel's edge and shorten before they wrap.

## Motion, as measured

The frame was divided into its 84 modules and each was compared five times a second.

| Measure | Result |
|---|---|
| Modules that never rest | 21 to 40 of 84 in nine of the ten normal walls, 57 in `scout` |
| Modules that hardly move | 2 to 20 of 84 |
| Change per 0.2 s, whole screen | 2 to 6% of the pixels |
| Gap between steps | 3 s most often, then 6 s and 12 s |
| Whole-screen cuts | none in the normal walls; `incident` at 30 s and 60 s |

So: about a third of the wall runs, a third steps, a third waits. Steps share one family of times (3, 6, 12), which is why the wall feels like one machine. Never use a different odd interval per panel.

### The eight movements

1. **Scan**: a beam, a cursor or a plane passes over still data. 3 to 12 s a pass. radar, sweep, massif, cloud, fingerprint.
2. **Feed**: the newest value enters at one side, the rest shifts. trace, lanes, spectro, drum, automaton.
3. **Turn**: solids and globes, 10 to 60 s a round. Slower the larger they are. solid, wire, swarm, galaxy.
4. **Walk**: the hot mark goes to the next item every 3 s, and every readout, row and leader line in the panel goes with it. towers, pack, network, regions.
5. **Build**: one piece at a time until complete, a short rest, then again. waterfall, voxels, bracket, tree, search, snowflake.
6. **Re-sort**: every 6 to 12 s all values change and glide to their new place in 450 ms. slope, sankey, stream, swarm.
7. **Flow**: small dots ride the links. The link itself is still. sankey, process, reels.
8. **Swing**: a value wanders round its middle; two slow sines added, never pure noise. needle, gauge, attitude, tape.

Inside a step: the old mark goes grey at once, numbers roll for 520 ms, shapes glide for 450 ms, new text prints out in 170 to 260 ms. Nothing bounces, fades slowly or slides in from outside.

### Panels that follow each other

This matters more than any single effect. In the references the cut through the hill draws the profile below it, the position on the map moves the cursor on the height curve, the drone in the scene is the red row in the list. Give one panel the lead and derive the others from its data:

```js
const lead = wall[1], follow = wall[8];
Helios.beat({ every: 3, bar: lead.bar, hold: lead.el, on() {
  const next = nextRow(lead.inst.data);
  lead.set({ data: next, reads: readsOf(next) });     // numbers roll by themselves
  follow.inst.set(profileOf(next), { jump: true });
} });
```

### The parts

- `Helios.beat({ every, on(i), bar, hold })`: one step per interval. Fills `bar`, waits while someone points at or tabs into `hold`, waits while the tab is hidden, starts stopped under reduced motion. Returns `next, play, pause, stop`.
- `Helios.count(node, value)`: rolls a number. `panel.set({ reads })` does it for you.
- `inst.set(data)` glides. `inst.set(data, { jump: true })` for feeds of 5 to 20 a second.
- `panel.swap({ kind, data, title })`: another drawing in the same place after a short flood of colour. For real changes of phase only.
- `Helios.pause(true)`: stops every drawing and every beat. A wall that moves for more than 5 s needs a visible Pause button.

With real data, let the data set the pace: step when something changed, and use the 3 s walk only to tour a list nobody is touching.
