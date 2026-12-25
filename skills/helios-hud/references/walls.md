# Walls

How to build a screen that looks like the 11 reference videos the instruments came from. Read this when the user wants "the video look", a control room, an operations wall, or a dense HUD. `examples/walls.html` shows all 11 with made-up data and copies any layout as code.

## What makes the look

1. **One frame: 12 x 7 square modules.** Every wall uses it. Panels are whole modules (4 x 3, 1 x 5, 1 x 1), with a gap of about 5% of a module. Nothing is placed off the grid and no module is left empty.
2. **One large scene, 12 to 24 modules**, off centre. It is spatial: a globe, terrain, a map, a sky. It holds the subject.
3. **Tall slim columns.** At least one panel is 1 wide and 4 to 7 high: a log, a tape, a drum record, a list of departures. This is what ordinary dashboards lack, and it does most of the work.
4. **Small squares in a cluster.** Three to six 1 x 1 panels sit together, each a single drawing: gauge, moon, clocks, radar. They set the scale for the large one.
5. **A panel is a stack, not a chart.** Title line, one to three thin large numbers, the drawing, then ranked rows with thin bars. `Helios.panel` builds this.
6. **No two neighbours share a shape.** Round beside gridded, lines beside solids, a table beside a scene.
7. **Colour is rationed.** About 80% ground, 12% teal, 6% grey and white, 2% orange. Orange marks one item in a panel, and many panels have none. Cream is a rare fourth: a second signal, a sun, sand.
8. **Everything moves a little, at different speeds.** A beam turns, a trace advances, a selection steps through a list every 1 to 3 seconds and its numbers print out. The frame never moves.

The videos use text of about 6 px. Do not copy that: 11 px is the floor here, so give text fewer places instead.

## Build one

```html
<link rel="stylesheet" href="helios.css"><link rel="stylesheet" href="instruments.css">
<div id="wall"></div>
<script src="helios.js"></script><script src="instruments.js"></script><script src="walls.js"></script>
<script>
const wall = Helios.wall(document.getElementById("wall"), [
  { at: [2, 0, 4, 4], kind: "globe", title: "Ships at sea", tag: "4 routes", data: ships,
    reads: [["Under way", 4], ["Late", 1, "", true]],          // label, value, unit, bad
    rows: [{ name: "Aster", v: 82 }, { name: "Boreal", v: 41, hot: true }],
    onPick: choose },
  // ...
]);
wall[0].set({ data: next, reads: [["Under way", 3]], alert: true });
</script>
```

`at` is `[column, row, width, height]` counted from 0. `Helios.layouts.orbit.panels` gives a ready list of `[column, row, width, height, kind]`. Give every panel a title and data of your own. `body: element` puts any DOM in a panel: a log, a table, controls.

Steps:

1. Name the subject and give it the large scene.
2. Pick the layout below whose scene and columns fit. Keep its shapes and swap the drawings for ones that answer the user's questions (`instruments.md`).
3. Write one selection and pass it to every panel through `onPick`, `select` and `set`.
4. Start one timer for live data and call `set(next, { jump: true })` for signals.
5. Check at the real screen size. A module needs 110 px, so a wall needs a window about 1300 px wide. Under 1100 px it flows into two columns by itself, under 640 px into one.

A wall of 15 to 23 panels is for a room or a second monitor, where people watch. For a page where people work, take the frame and the panel stack but use 6 to 9 panels.

## The 11 layouts

"Shown" is what the reference had in its panels, and it is the list to draw ideas from. "Move" is what to copy in motion.

**survey** - Terrain, towers, field lines. Shown: moon phase with a month strip and tide curves, block terrain with a flight arc, a table of flights with progress bars, a city of cylinders with one red, a column of planets, packed circles, a DNA strip, a share rose, a tower built in layers, magnetic field lines, a brain-wave column, replay buttons beside a schedule. Move: the tower gains a layer, the layer in progress is red.

**control** - Many jobs on one watch. Shown: weather map with fronts, patient monitor, structure scan with a slicing ring, eight faders, approach radar with a height profile below it, landing order with a large countdown, storm track with a cone, cash bridge, tape machine, traffic light plan, earthquake rings, a training run with its confusion matrix, battery cells, a dam with its level, targets, a pendulum's phase picture, seats in a chamber. Move: each panel runs its own loop; the bridge builds one bar at a time.

**network** - Tall strips beside one big scene. Shown: sunspot scatter, world map with the day edge, circuit board with a parts list, a year as a tall heat grid, a swarm of drones in rings above a floor with a long roster, a correlation matrix, traffic by class as a stream, world clocks, a honeycomb, a tall cellular pattern, a pump plan, a power grid, very tall parallel lines in red, wind turbines, satellites, a path search, three overlapping sets. Move: the roster scrolls and its red line follows the drone in the scene.

**section** - One solid, cut open, then explained below it. Shown: lift shafts, a hill in stacked steps with a red cutting plane, the cut as a filled profile right under it, sixteen small slices with the current one framed, ladder logic, a tournament, wind barbs by height, lap lights, a needle, an hourglass, a code being decoded, a console, a cluster tree, packets between nodes, swirls behind a pole, a climb curve, box plots, a collision. Move: the plane sweeps; profile, slice and numbers follow it. This link between panels is the lesson of this wall.

**orbit** - A globe in charge, rings in a column. Shown: four slope charts stacked with one red riser each, a dotted globe with a route and a large "from > to", force fields, nested circles, a node network with levels, a column of six donuts, a tall field between two poles, bubbles, layers of sediment, three solid cards. Move: a new route is picked, the globe turns to it, coordinates count.

**exchange** - Flows and signals. Shown: chord with sector totals, a wide sankey with red losses, candles with volume, a bank of segment digits, 48 disks with one failed, gimbal, two needle meters, a bar code, logic lanes with a cursor, a day of ground motion as a full-height column, a spectrogram, an artificial horizon, a sky with a satellite passing, code rotors, two profiles over each other, a train line with its next arrivals, a building plan, a fingerprint, an attractor. Move: the cursor crosses all logic lanes; the satellite's height is drawn below the sky at the same time.

**station** - A slim column on every side. Shown: a wire solid with its corners listed, a full-height departure board with one red delay, planets around a red sun with an alignment curve, dials in dials, a ring of words, a hexagon relief, a rev counter, five step responses with the bad one red, a tide table, an eclipse, a full-height strip map with a boat on its course, lanes of runs, concentric arcs, magnetic survey with a table, eight small curves, a ballistic arc. Move: the boat stays put and the strip map slides under it.

**scout** - A machine, its route and its health. Shown: a wire drone with callouts and one red rotor, four rotor strips below it, energy by hour with a limit, a fuel arc, sound with a window, a dot map, a spectrum, a contour map with a no-fly area and the height profile under it, a height tape, a sector scan, stacked level blocks, a status column of sixteen units, particle counts, a round rack of cells, a heading tape. Move: the drone turns slowly; the fault stays red from every side.

**archive** - Rankings and one odd line. Shown: 45 ridge lines with one red channel, the same channels as bars at the right, a two-ring sunburst with a pulled leader line, packed boxes with one red, circles titled "count is not area", a radial bar clock, a strip of events, a long table with a red row, a ranked bar race, a spirograph, a field with three wells. Move: rank changes slide rows past each other.

**launch** - A checklist beside the way ahead. Shown: countdown with a checklist where the current step is filled, terrain flown over along a red path, burn curves, folded horizon rows, a ground track, a large treemap, a tall thermal strip with a scale, signal dots, an eye pattern, a space-filling curve, nearest-site areas, a neural net with one path, an order book, a molecule, a sorting run as a tall wedge, a docking cross, a radio dial, a population pyramid. Move: the checklist steps down once a second and the scene answers it.

**incident** - Redline. Shown: a dotted globe held by stations, a profiler column, a map narrowing to a point of origin, feature maps, a self-organising honeycomb, a countdown, a key search strip, a terminal, waterfalls in red and blue, a filling context window, an attention grid, a decision tree. Move: this is the only wall that rearranges itself. Every 10 to 15 seconds it enters a new phase, one panel floods solid red for a moment, and panels are replaced. Use that for real phases only: detected, locating, decided.

## Not drawn, and what to use

| In the videos | Use |
|---|---|
| hourglass, tape reels | `tank`, `transport` |
| DNA, molecule, crystal, gimbal, polyhedron, brain | `wire` with your own `verts` and `edges`, `balls` for atoms |
| Rubik's cube, galaxy, fingerprint, snowflake, spirograph | nothing; they show off and answer no question |
| QR and bar codes | a proper code library; `stripes` for the look |
| tournament, cluster tree | `tree` |
| ladder logic, circuit board, signal plan | `process`, `logic` |
| wind barbs, swirls | `field`, `lanes` |
| planets in a column, train of moons | `metro`, `moon` |
| pendulums, attractors, orbits of a system | `phase` |
| terminal, departures, roster | `Helios.log`, `table.rows` |
