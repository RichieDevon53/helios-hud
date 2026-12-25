# Instruments

103 drawings in `assets/instruments.js`. Each takes plain data, scales to its canvas, follows the palette, animates between data sets, and answers hover and arrow keys. Look here before drawing a chart by hand.

## Set up

Copy `assets/` into the project, then:

```html
<link rel="stylesheet" href="helios.css"><link rel="stylesheet" href="instruments.css">
<div class="wall">
  <section class="inst grow w6">
    <header><h2>Freezer temperature</h2><span class="tag">limit -18</span></header>
    <canvas id="t" style="--h:200px"></canvas>
  </section>
</div>
<script src="helios.js"></script><script src="instruments.js"></script>
<script>
const t = Helios.instrument(document.getElementById("t"), "trace", { v: [-21, -20, -17], limit: -18, unit: " C" });
t.set(next);                  // blends from the old values
t.set(next, { jump: true });  // live signals: no blending
</script>
```

Options: `onPick(id)` makes items clickable and Enter works too. `onHover(id, text)`. `selected`. `label`, `summary` for screen readers. Methods: `set`, `select(id)`, `tag(text)`, `destroy()`.

While someone points at an item, its value replaces the text in `.tag`, then the old text returns. So leave `.tag` in the header of every panel.

## Choose by question

`hot: true` on an item draws it in the tension colour. `x: [labels]` puts labels along the bottom where it is listed.

**Compare: who is bigger, who missed the mark**

| Kind | Use for | Data |
|---|---|---|
| bullet | actual against target; a miss turns hot by itself | `{ rows: [{ name, v, target?, hot? }], max?, unit? }` |
| waterfall | how a start value became an end value | `{ start: { name, v }, steps: [{ name, v }], end: "Close", unit?, shown?: bars so far }` |
| slope | two moments; the biggest mover is hot | `{ left, right, rows: [{ name, a, b, hot? }] }` |
| treemap | shares with many parts | `{ items: [{ name, v, hot? }], unit? }` |
| pack | many sizes, no order | `{ items: [{ name, v, hot? }] }` |
| seats | counted units and a line to cross | `{ groups: [{ name, n, hot? }], need?, label? }` |
| pyramid | two groups, mirrored | `{ left, right, rows: [{ name, a, b, hot? }] }` |
| bars | plain columns with one hot | `{ v: [], hot?: index, ghost?: [], limit?, line?: [], x?, at?, unit? }` |
| scatter | two measures, size as a third | `{ points: [{ name, x: 0-1, y: 0-1, r?: 0-1, hot? }], xName?, yName? }` |
| boxes | spread per group, and strays | `{ groups: [{ name, v: [], hot? }], unit? }` |
| strip | every event as a dot | `{ groups: [{ name, v: [0-1] }], limit?: 0-1 }` |
| slabs | a treemap that stands up; hero panels | `{ items: [{ name, v, hot? }], unit? }` |
| venn | what 2 or 3 sources share | `{ sets: [{ name, n }], both: n, hot?: false }` |

**Share and flow: what it is made of, where it goes**

| Kind | Use for | Data |
|---|---|---|
| ring | up to six parts, one pulled out | `{ items: [{ name, v, hot? }], label?, unit? }` |
| radial | hours, weekdays, directions | `{ items: [{ name, v, hot? }], centre?, label? }` |
| sankey | amounts from one set to another | `{ from: [name], to: [name], links: [[from, to, v]], hotTo?: index, unit? }` |
| chord | traffic both ways inside one set | `{ names, v: [[from][to]], hot?: name }` |
| sunburst | groups inside, parts outside | `{ items: [{ name, kids: [{ name, v, hot? }] }], label? }` |
| rings | a few shares of 100% in one circle | `{ rows: [{ name, v: 0-1, hot? }] }` |
| depth | two sides that meet at a price | `{ bids: [[price, n]], asks: [[price, n]], unit? }` |
| stream | a mix that changes | `{ series: [{ name, v: [], hot? }], x? }` |

**Time: when it happened, is it getting worse**

| Kind | Use for | Data |
|---|---|---|
| trace | one signal with a limit | `{ v: [], limit?, below?: true, now?: index, min?, max?, unit?, at?: [labels], x? }` |
| lines | two to four lines on one scale | `{ series: [{ name, v: [], hot? }], fill?, min?, max?, x? }` |
| lanes | several signals, a lane each | `{ rows: [{ name, v: [], hot? }], step?, x? }` |
| wave | loudness or activity, mirrored | `{ v: [0-1], at?: 0-1, from?, to? }` |
| stripes | many small states in one line | `{ v: [0-1], hot?: index, from?, to?: index, at? }` |
| cone | what happened, and how unsure the rest is | `{ past: [[x, y]], next: [[x, y, spread]], names?, label? }` |
| flame | time spent, parts under parents; turns upright in a slim panel | `{ root: { name, v, hot?, kids?: [] }, unit? }` |
| metro | things moving through fixed stops | `{ stops: [name], trains: [{ name, at: 1.4, hot? }] }` |
| candles | open, high, low, close | `{ rows: [[o, h, l, c]], at? }` |
| ridges | many similar signals, find the odd one | `{ rows: [{ name, v: [], hot? }], x? }` |
| drum | a long record folded into rows | `{ v: [], rows: 24, limit, names? }` |
| horizon | many rows of plus and minus | `{ rows: [{ name, v: [] }], band, unit?, x? }` |
| gantt | a plan with a now line | `{ tasks: [{ name, a, b, done: 0-1, hot? }], from, to, now, x? }` |
| spectro | strength across a range | `{ v: [column][row 0-1], x?, y? }` |
| dots | a spread people can count | `{ bins: [], per?, hot?: index, x? }` |

**State: what each unit is doing now**

| Kind | Use for | Data |
|---|---|---|
| cells | identical units with a level | `{ items: [{ name, v: 0-1, state?: "ok", "low", "fail", "busy", "off" }], cols? }` |
| matrix | every pair of two lists | `{ rows, cols, v: [[0-1]], hot?: [row, col] }` |
| segments | one value read across a room | `{ text: "01:40", hot? }` |
| tank | how full, against marks | `{ v, max, marks?: [{ name, v, hot? }], unit? }` |
| voxels | something built up in layers | `{ layers: [0-1], done }` |
| tape | an exact value on a sliding scale | `{ v, min, max, step, across?, hot?, unit? }` |
| attitude | tilt | `{ pitch, roll, heading? }` |
| needle | a value that swings | `{ v, min, max, warn?, unit? }` |
| clocks | the hour in several places | `{ items: [{ name, h, m }] }` |
| moon | how far a cycle has come | `{ v: 0-1, waxing? }` |
| disc | a grid wrapped round a centre | `{ rings: [[0-1]], names?, hot?: [ring, i], label? }` |
| gauge | one value in a safe range | `{ v, min?, max, warn?, unit?, label? }` |
| levels | several fast levels | `{ cols: [{ name, v: 0-1 }], n?, warn? }` |
| logic | on and off, lined up | `{ rows: [{ name, v: [0, 1], hot? }], at?: index }` |

**Space: where it is**

| Kind | Use for | Data |
|---|---|---|
| globe | routes between places; turns to the selected one | `{ places: [{ name, at: [lat, lon] }], routes: [{ name, from, to, done?: 0-1, hot? }], lat?, lon? }` |
| daylight | the world with night over it | `{ hour: UTC, tilt?, places: [{ name, at: [lat, lon], hot? }] }` |
| dome | the sky from below | `{ stars: [{ name?, az, alt, size? }], shapes?: [[i, j]], track?: [[az, alt]], label? }` |
| massif | a hill in steps, cut open; put the cut row in a `trace` below | `{ z: [row][col], cut?: row, levels?, unit? }` |
| wire | a turning model with notes on its parts | `{ verts: [[x, y, z]], edges: [[i, j]], hot?: [i], balls?, calls?: [{ at: i, name, text?, hot? }], still? }` |
| cloud | a scan, and the slice in view | `{ points: [[x, y, z]], plane?: -1..1 }` |
| heat | a smooth field; above `hot` turns hot | `{ z: [row][col 0-1], hot?, marks?, lines? }` |
| hive | many alike things, packed | `{ v: [0-1], cols, hot?: index, at? }` |
| regions | each place owns the nearest ground | `{ sites: [{ name, x, y, hot? }] }` |
| radar | direction and distance from one point | `{ blips: [{ name, deg, r: 0-1, hot? }], rings? }` |
| contour | ground, a route, named points | `{ z: [row][col], path?: [[x, y]], marks?: [{ name, x, y, hot? }], area?: [[x, y]], go?: 0-1 travelled, levels? }` |
| blocks | a value for each square of a floor | `{ z: [row][col], mark?: [row, col], label?, unit? }` |
| towers | amounts at places on a floor plan | `{ items: [{ name, x, y, v, hot? }], unit? }` |
| orbit | things that repeat, due at the top | `{ bodies: [{ name, r: 0-1, turn: 0-1, hot? }], centre?, due? }` |
| mesh | the ground ahead, with the way through | `{ z: [near to far][left to right], path?: [column per row], unit? }` |

**Relations: what is connected to what**

| Kind | Use for | Data |
|---|---|---|
| network | nodes with a level, and links | `{ nodes: [{ name, x, y, v?: 0-1, hot? }], links: [[i, j]] }` |
| process | machines or jobs joined by pipes | `{ nodes: [{ name, x, y, text?, hot?, off? }], links: [[i, j]] }` |
| phase | one value against another; small multiples with `cols` | `{ paths: [{ name, pts: [[x, y]], hot? }], cols?, mark? }` |
| layers | every option per step, and the one taken | `{ layers: [[name]], path?: [index per layer], titles? }` |
| arcs | pairs along an ordered list | `{ names, links: [[i, j, v]], hot?: name }` |
| parallel | items across several measures | `{ axes: [{ name, min, max }], rows: [{ name, v: [], hot? }] }` |
| profile | strengths and gaps of two or three things | `{ axes: [name], rows: [{ name, v: [], hot? }], max? }` |
| tree | the path from a cause to the result | `{ root: { name, hot?, kids?: [] } }` |
| field | pull between givers (+) and takers (-) | `{ poles: [{ name, x, y, q, hot? }] }` |

**Figures: what gives a wall its character**

Most of these move by themselves. They earn their place when they carry a value (sand left, layers settled, wind per height). One or two per screen is enough; the rest should answer questions.

| Kind | Use for | Data |
|---|---|---|
| hourglass | time running out | `{ v: 0-1 gone }` |
| reels | how much moved from one side to the other | `{ v: 0-1, back? }` |
| helix | a sequence of pairs, one being read | `{ pairs: ["AT"], at?: index }` |
| ladder | what must be true before something switches on | `{ rungs: [{ out, on: [0, 1], or?: 0 or 1, hot? }] }` |
| bracket | who went through, from both sides | `{ left: [[names], [winners], ...], right, winner? }`, null = undecided |
| barbs | direction and strength per height | `{ rows: [{ name, deg, kt, hot? }] }` |
| turbines | machines at their own speed | `{ items: [{ name, rpm, v: 0-1, hot? }] }` |
| planets | bodies in order, each with its progress | `{ items: [{ name, r: 0-1, v: 0-1, tone?: "warm", hot? }] }` |
| strata | what settled, in order | `{ layers: [{ name, grain: 0-1, h, hot? }], falling? }` |
| search | looking for a way through | `{ cols, wall: [0, 1], seen: [cells in order], path?, from, to }` |
| swarm | things in the air, tied to the ground | `{ points: [[x, y up, z]], hot?: index, label? }` |
| quake | two waves reaching stations | `{ stations: [{ name, deg, km }], max, every? }` |
| sweep | a monitor whose beam rewrites the line | `{ rows: [{ name, v: [], tone?, hot? }], secs? }` |
| fingerprint | a scan and the points it found | `{ v: 0-1, points: [[x, y]] }` |
| dial | words on rings, the chosen one on top | `{ rings: [[words]], hot?: [ring, index], label? }` |
| gimbal | three turns at once | `{ yaw, pitch, roll }` |
| solid | a lit solid | `{ ...Helios.shapes.icosa, hot?: face }`, also `star` |
| molecule | balls and sticks | `{ hot?: [atom, atom], calls? }`, or your own `verts, edges, balls` |
| wake | flow round a post | `{ speed? }` |
| automaton | a pattern where each line follows from the last | `{ rule, cols, row }` |
| seeds, snowflake | growth | `{ n, max }`, `{ v: 0-1, twigs: [[at, length]] }` |
| galaxy, halftone, chamber | many small things | `{ marks? }`, `{ light? }`, `{ n, hot? }` |
| pendulums, loops, tunnel, cube | rhythm, pattern, depth, progress | `{ n, hot? }`, `{ k }`, `{ rings: [[0-1]] }`, `{ }` |

`x` and `y` positions run from 0 to 1.

## Rules of the wall

1. **One hot mark per panel, at most.** Accent is volume, grey is context, tension is the one thing to look at. If everything is fine, the wall has no tension colour at all.
2. **One panel leads.** Give the subject 6 columns and two rows (`w6 tall`). Fill the rest with 3 and 4 column panels.
3. **Mix the shapes.** Put a round, a long, a gridded and a stacked drawing next to each other. Four bar charts in a row are a report, not a wall.
4. **Panels share one selection.** Picking a flight, a server or a patient in one panel changes the others. A wall of unrelated charts is wallpaper.
5. **Every panel answers a question the user has.** 6 to 9 panels is a working screen. A room display takes 15 to 23, on the 12 x 7 frame in `walls.md`.
6. **The number is the loudest text.** `.read` gives a thin 30 px number, `.read.big` 48 px, with a small mono label above and the unit after it.
7. **Say it in words where someone must act.** The hot panel holds one sentence about what is wrong and the button that deals with it.

## DOM parts in instruments.css

- `.wall`: 12 columns. A panel is 3 wide; `w2 w4 w5 w6 w8 w9 w12` change it, `tall` spans two rows. Two columns under 1100 px, one under 640 px.
- `.inst`: panel with corner legs and no box. `.alert` turns the legs hot. `.grow` lets the canvas fill spare height above `--h`.
- `.reads > .read`: spans `.k` label, `.n` number, `.u` unit. `.bad` for a number out of range.
- `table.rows`: small table; `tr.bad`, `tr[aria-selected="true"]`.
- `ol.seq`: steps with `li.done`, `li.now`, `li.bad`.

## Panels, walls and controls

- `Helios.panel(host, { title, tag, kind, data, reads, rows, body, onPick })` builds title line, numbers, drawing and ranked rows in one call. Also takes `table: { cols, rows, now?, bad? }`, `foot: [left, right]` and `beat: true`. Returns `{ el, inst, bar, set({ data, reads, rows, table, foot, alert }), swap({ kind, data, title }) }`.
- `Helios.wall(host, [{ at: [col, row, w, h], ... }])` places panels on the 12 x 7 frame. See `walls.md`.
- `Helios.log(ul, { max })` returns `{ add(text, { time, hot }) }`. It follows the newest line until the reader scrolls up.
- `Helios.transport(div, { length, rate, start, name, label(i), onSeek(i) })`: play, step and drag. Feed every panel from the one position to replay an event.
- `<label class="switch"><input type="checkbox" role="switch"><i></i>Pump</label>`
- `<input type="range" class="fader" aria-label="Bass">`: set the style `--v` (0-1) on input to light the track.

- Motion: `Helios.beat`, `Helios.count`, `Helios.pause`. See `details.md`.

## Redline

`Helios.use("redline")` turns the whole screen red while an incident is open. Accent becomes red and the hot mark becomes pale, the brightest thing on the screen.

- Enter it only when a person opens or confirms an incident. Leave it the moment it is resolved: keep the old palette name and call `Helios.use(before)`.
- Swap panels too: put away what does not help, bring in the time left and the options compared.
- Hide the palette switcher meanwhile. Redline is never offered as a choice and never saved.

## Pitfalls

- Drawings that are off screen are not painted. For a full-page screenshot, make the viewport as tall as the page first.
- `wire`, `cloud`, `tank`, `process` and `radar` move all the time. Two or three of them on a working screen are enough.
- Item names are their ids. Keep them unique within a drawing, or hover lights up two.
- Pass 11 px or larger text only; the kit never draws smaller. Under about 240 px wide, use fewer items instead of smaller labels.
- `trace`, `cells`, `globe` with a timer: use `{ jump: true }`, or every tick restarts the blend.
- `network` does not lay itself out. Give positions that keep links from crossing.
- `field` shows pull, not measured flow. For real amounts use `sankey`.
- A canvas is a picture to a screen reader. Put the same facts in a table or sentence nearby when they matter.
