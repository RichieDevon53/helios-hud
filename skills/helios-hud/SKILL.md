---
name: helios-hud
description: Use when user wants the Helios HUD look. Apply tokens.
version: 2.2.0
author: Richie Devon Sumantri, Hermes Agent
license: MIT
platforms: [windows, macos, linux]
metadata:
  hermes:
    tags: [design, theme, hud, motion, dark, web, winforms]
---

# Helios HUD

A cockpit-instrument style for apps, widgets and dashboards. Values were read from the source CSS and JS of https://code.chuanqisun.com/continuous-ui/, not estimated from screenshots. Reuse the values and behaviour; write your own code, because the licence of that repo was not checked.

## When to Use

The user says "helios", "helios-hud", or asks for the cockpit/HUD look in any project. Do not apply it to projects that already have their own design system unless asked.

## Character

- Near-black canvas, 1 px borders, 0-4 px radii. No shadows, no gradients, no blur, no large glow.
- One accent hue. A second hue (tension) means only: needs a person, or failed. A third (inflow) marks incoming links.
- Two typefaces: Space Grotesk for names and prose (weight 300 for large numbers), IBM Plex Mono for codes, numbers, labels and commands.
- Data is drawn as instruments, not as boxes with charts in them: corner legs, a title line, a thin large number, then the drawing. Volume in the accent, context in grey, one hot mark.
- Decoration carries data: bars, meters and wires must show real values. If there is no real value, leave the element out.
- Hover colours change instantly; movement is exponential easing, never bounce.

## Procedure

1. For the web, copy `assets/` into the project: `helios.css` and `helios.js` (shell, lists, motion), `instruments.css` and `instruments.js` (panels, controls, motion and 103 drawings), `walls.js` (11 layouts), `fonts/`. No build step. Do not rewrite these from memory.
2. Read `references/tokens.md` and pick a palette: Oblivion for apps and lists, Graphite for screens full of data, Elite or NASA for a warmer look. Keep token names so palettes stay swappable.
3. Build the shell: header strip, body on the dot grid, footer strip, corner brackets.
4. Map the product's states to the glyphs and to accent/tension before drawing.
5. If the screen shows numbers, places, time or relations, read `references/instruments.md`. Write down the questions the user has, pick one drawing per question from its tables, let one panel lead, and connect them all to one selection. Mix the shapes; do not fall back on bars and lines for everything.
   If the user wants the look of the reference videos, a control room or a dense wall, read `references/walls.md` first and start from one of its 11 layouts with `Helios.wall`. Then read `references/details.md` for the small print and the motion, and the section of your wall in `references/panels.md`. A wall that stands still, or whose panels ignore each other, is not finished.
6. Add motion from `references/motion.md`, in this order of value: print-out text, fisheye list, surge ring, wires with sparks, lens.
7. Honour reduced motion: show the final state at once.
   For desktop apps, overlays, forms, or a palette switcher, read `references/desktop-app.md` first.
8. Verify from rendered frames in every palette, not from code.

## Pitfalls

- Do not fill a wall with drawings nobody asked a question about, or with random numbers that look busy. Made-up data belongs in samples and is labelled as made up.
- Movement without a Pause button, or on a page where people read and type. Keep the running wall for screens people watch; on working pages move only what changed.
- More than one hot mark in a panel means none of them is read.
- The source uses 8.5-10 px labels. Use 11 px or more for anything a person must read, and lighten fg-muted for text (values in tokens.md).
- Keep the grid and lens under text. Dots or ring lines crossing words read as dirt.
- Never hide or animate slowly the text of a command awaiting approval.
- A fisheye list must keep its total height constant, or rows slide under the cursor and flicker.
- The two Plex weights can have different baselines in GDI+; measure drawn pixels and align.

## Working implementation

For the web: `assets/`, and the [sample screens](https://github.com/RichieDevon53/helios-hud/tree/main/examples) built with it. `instruments.html` shows every drawing with a copy button; `walls.html` shows the 11 walls in motion and copies their layouts, `live.js` holds how each drawing moves; `cargo.html` is a full wall with one selection, a decision and the Redline state.

For the desktop: [Vizor](https://github.com/RichieDevon53/Vizor), a Windows tray app in C# and GDI+: `src/Theme.cs` holds the palettes and drawing primitives.
