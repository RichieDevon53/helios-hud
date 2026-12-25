# Motion

Frame-rate independent easing everywhere: `v += (target - v) * (1 - exp(-rate * dt))`, dt in seconds.

| What | Rate or time |
|---|---|
| attention (focus) | 17 (range 9-28) |
| position | attention rate x 1.15 |
| list glide / reorder | 11.5 |
| lens position / strength | attention x 1.4 / 16 |
| score numbers | 10 |
| surge decay | `surge *= exp(-5.5 * dt)`, starts at 0.95 |
| wire energise | 420 ms, linear |
| sparks | `u = (ms * 0.00058 + i * 0.17 + p * 0.5) % 1`, two per wire |
| slow reticle arcs | 0.0004 rad per ms |

## Print-out reveal

Each element starts when its tier becomes visible; hide it again only 8 px below the threshold.

- Text: characters shown = ceil(easeOutQuad(p) * length). The last 2 (1 if the string is 10 or shorter) are accent. The unprinted rest keeps its space, so nothing shifts. Title 170 ms, claim 260 ms, labels 130-165 ms.
- Numbers count up with easeOutQuart, 220-310 ms.
- Bars grow from their start edge with easeOutQuart, 260-310 ms.
- Rows fade 90 ms. Stagger 24-35 ms per item.
- easeOutQuad = 1-(1-t)^2, easeOutQuart = 1-(1-t)^4.

## Drawings

- First appearance: 700 ms, easeOutQuart. Things grow from their own origin (bars from the base, routes from the start, wedges from twelve o'clock), staggered across the drawing.
- New data: 450 ms, every number eases from its old value. Labels do not move unless their item does.
- On a working page only a scan loops (radar beam); everything else stops when it has nothing new to say. On a wall people watch, use the rhythm in `details.md`.
- Off screen nothing is painted.

## Fisheye list

Total height is fixed: n * base + one spare budget. The focused row takes the budget; more height reveals more detail (title, then claim, then figures). Focus only changes when the cursor leaves the focused row's current bounds, which keeps it stable. With no cursor, focus the row that matters most.

## Lens

Inside radius R (source 162 px; about 46 px ring and 90 px field on a 350 px widget), with u = 1 - d/R: push dots outward by sin(u*pi) * 10 px and tint them accent by u*u*(3-2u). Ring per palette:

- Oblivion: four quarter arcs with gaps, ticks every 15 degrees, two slow inner arcs.
- Elite: two side arcs of about 87 degrees with ticks every 12 degrees.
- NASA: square brackets with a ruler along the bottom.

## Wires

Quadratic curve. Idle: 1 px edge-dim. Live: 4.5 px at 0.24, then 1.6 px at 0.95, then sparks (white 1.9 px core, 4.2 px halo at 0.28). When the wave arrives, set surge on the target.

## Sound (optional, Monolith pack)

Short sine pulses with a 0.28 second harmonic and exponential decay. Done 880 then 1174.66 Hz; ask 587.33 then 880 Hz; fail 880 then 698.46 Hz.
