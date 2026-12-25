# Tokens

| Token | Oblivion (default) | Elite | NASA |
|---|---|---|---|
| studio-bg | #030508 | #050403 | #07080a |
| canvas-bg | #06090e | #080705 | #0b0c0f |
| surface | #0b1017 | #120f0b | #14161b |
| surface-focus | #0f1723 | #1b160f | #1b1e25 |
| surface-muted | #080c12 | #0d0b08 | #0f1115 |
| fg | #eef4fb | #f6f0e6 | #f7f7f3 |
| fg-secondary | #aebed0 | #c9bca7 | #b7bdc6 |
| fg-muted (source) | #64758a | #827460 | #767d87 |
| fg-muted (for text) | #7c8da3 | #988971 | #8a919b |
| fg-invert | #05080d | #080705 | #0b0c0f |
| border | #192330 | #282016 | #252932 |
| border-strong | #2d3f56 | #4d3d28 | #444b59 |
| accent | #38e8ff | #ff9e1b | #ff4f1f |
| tension | #ff4d3d | #ff453a | #e5b94e |
| inflow | #7aa8ff | #f5d08a | #cfd6e0 |
| grid (rgb) | 162,194,230 | 222,194,150 | 205,210,220 |
| edge-dim | #1a2433 | #261f15 | #21252d |
| radius / small | 2 / 2 px | 1 / 1 px | 4 / 3 px |

The text variants of fg-muted are our adjustment, not source values.

## Two more palettes

Our own, tuned by eye to a set of instrument-wall reference videos. Same token names, in `assets/helios.css`.

| Token | Graphite | Redline |
|---|---|---|
| canvas-bg | #111111 | #150e0d |
| surface / focus / muted | #141515 / #1b2022 / #0e0f0f | #1a1110 / #2a1512 / #120b0a |
| fg / secondary / muted | #f1f3f3 / #b5bcbe / #879093 | #fff1ec / #dfb1a5 / #b07c70 |
| border / strong | #262a2b / #444b4d | #3a1d18 / #6b2c22 |
| accent | #2fb0d2 | #ff4b2b |
| tension | #ff5420 | #ffd2b8 |
| inflow | #f0deb0 | #79b7dc |
| radius | 0 | 0 |

Graphite is the default for a wall of data: neutral ground, teal volume, one orange mark. Redline is a state of the screen, see `instruments.md`.

Drawings mix the rest from these: deep = 28% accent on the ground, mid = 58%, grey = 38% fg, ash = 20% fg. `Helios.inks()` returns them.

## Type

- Large numbers: Space Grotesk 300, 30 or 48 px, tracking -0.02em. The thin number beside heavy small labels is a signature of the look.
- Space Grotesk 400-700; card title 600, tracking -0.01em, large title -0.02em. Body 13/18.
- IBM Plex Mono 400-600, tabular numbers. Uppercase labels: tracking 0.08em, header title 0.12em weight 600.
- Icons: Material Symbols Rounded, weight 300.

## Parts

- Header and footer strips: surface-muted, 1 px border on the inner side, padding 8x14. Header starts with a 6 px accent dot.
- Corner brackets: 10 px legs, 1 px, 4 px inset, accent at 0.7.
- Pill: surface, 1 px border-strong, small radius, padding 1x6; hover turns the border accent.
- Card: surface, 1 px border; focused = surface-focus + accent border; tension card = tension border at 0.48. A 2 px bar on the top edge, opacity max(attention, surge), minimum 0.45 for tension.
- Focus brackets: 5 px outside the card, 8 px legs, 1.25 px, up to 0.84 opacity.
- Button: surface + border; primary/pressed = accent fill with fg-invert text.
- Micro bars: 2 px wide, 1 px gap, max 10 px high; the important one accent, others fg-muted at 0.7.
- Meter: 1 px bars, 2 px gap; unlit border-strong 0.36, lit accent 0.76, head fg 1.0.
- List button row: surface-muted, 1 px border, accent index or arrow in mono, then the text.
- Glyphs, 12x12 grid, 1.25 stroke: circle+dot, diamond+bar, two linked circles, square brackets+dash, dashed circle, triangle.

## Dot grid

18 px base spacing, 1 px dots at about 0.11 alpha; every fourth is a 5 px cross at 0.12-0.21.
