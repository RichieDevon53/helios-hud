---
name: helios-hud
description: Use when user wants the Helios HUD look. Apply tokens.
version: 1.0.0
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

- Near-black canvas, 1 px borders, 1-4 px radii. No shadows, no gradients, no blur, no large glow.
- One accent hue. A second hue (tension) means only: needs a person, or failed. A third (inflow) marks incoming links.
- Two typefaces: Space Grotesk for names and prose, IBM Plex Mono for codes, numbers, labels and commands.
- Decoration carries data: bars, meters and wires must show real values. If there is no real value, leave the element out.
- Hover colours change instantly; movement is exponential easing, never bounce.

## Procedure

1. Read `references/tokens.md` and copy one palette (default Oblivion) or all three with a switcher. Keep token names so palettes stay swappable.
2. Build the shell: header strip, body on the dot grid, footer strip, corner brackets.
3. Map the product's states to the glyphs and to accent/tension before drawing.
4. Add motion from `references/motion.md`, in this order of value: print-out text, fisheye list, surge ring, wires with sparks, lens.
5. Honour reduced motion: show the final state at once.
   For desktop apps, overlays, forms, or a palette switcher, read `references/desktop-app.md` first.
6. Verify from rendered frames in every palette, not from code.

## Pitfalls

- The source uses 8.5-10 px labels. Use 11 px or more for anything a person must read, and lighten fg-muted for text (values in tokens.md).
- Keep the grid and lens under text. Dots or ring lines crossing words read as dirt.
- Never hide or animate slowly the text of a command awaiting approval.
- A fisheye list must keep its total height constant, or rows slide under the cursor and flicker.
- The two Plex weights can have different baselines in GDI+; measure drawn pixels and align.

## Working implementation

For the web: the [sample screens](https://github.com/RichieDevon53/helios-hud/tree/main/examples). `helios.css` holds the tokens and parts, `helios.js` the grid, lens, print-out text and fisheye list.

For the desktop: [Vizor](https://github.com/RichieDevon53/Vizor), a Windows tray app in C# and GDI+: `src/Theme.cs` holds the palettes and drawing primitives.
