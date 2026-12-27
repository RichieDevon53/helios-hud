# Helios HUD

**Make your agent build interfaces that look like flight instruments.**

Helios HUD is a design skill for coding agents. Ask for the look and your agent gets exact colours, type, spacing and motion for near-black panels, 1 px lines and a single bright accent. It works for web pages and for desktop apps.

![Cargo control in the Graphite palette](docs/cargo.png)

The rule that shapes everything else: **decoration has to carry data.** A bar shows a real value. A spark runs along a wire only while something is working. If there is nothing to show, the element is left out.

## 11 walls

Control-room screens on a frame of 12 by 7 squares: one large scene, slim columns, small dials around them. Open [examples/walls.html](examples/walls.html), pick one and copy its layout.

![A wall around a machine, its route and its health](docs/wall-scout.png)

| | |
|---|---|
| ![Exchange wall](docs/wall-exchange.png) | ![Incident wall](docs/wall-incident.png) |

```js
Helios.wall(element, [
  { at: [0, 0, 4, 3], kind: "globe", title: "Ships at sea", data: ships },
  { at: [4, 0, 1, 7], kind: "drum", title: "Engine vibration", data: engine },
]);
```

## It moves

The rhythm was measured in real control-room footage: about a third of a wall runs, a third steps every 3, 6 or 12 seconds, a third waits. Panels follow each other, so the cut through a hill draws the profile below it. A thin bar counts down to each change, a panel waits while you point at it, and one button pauses everything.

![A hill, the cut through it, and the profile that follows](docs/wall-section.png)

## 103 instruments

Globes, contour maps, flows, folded signals, seven-segment clocks, networks. Each one takes plain data, follows the palette, moves from old values to new ones, and answers the mouse and the arrow keys.

![Part of the instrument gallery](docs/instruments.png)

```js
Helios.instrument(canvas, "trace", { v: temperatures, limit: 8, unit: " C" });
```

They are sorted by the question they answer: compare, share and flow, time, state, space, relations. Open [examples/instruments.html](examples/instruments.html) to try them all and copy the code of any one. The agent gets the same list in [instruments.md](skills/helios-hud/references/instruments.md), so it picks a drawing that fits the question instead of another bar chart.

## A screen that changes state

In [Cargo control](examples/cargo.html), a hold full of vaccines is getting warm. Open the incident and the whole screen turns red: the time left appears, and the places to land are compared against it. Choose one, and the screen goes back to normal.

![The same screen with an incident open](docs/cargo-incident.png)

## More samples

Working screens made with the skill. Each one is a plain HTML file with no build step or dependencies.

| | |
|---|---|
| ![Greenhouse](docs/greenhouse.png) | ![Telescope setup](docs/telescope.png) |
| **[Greenhouse](examples/greenhouse.html)**, in Elite. Read a day of soil moisture, then open the valve and watch the bed recover. | **[Telescope setup](examples/telescope.html)**, in NASA. A form that checks what you type and draws the target to scale in your eyepiece. |
| ![Step sequencer](docs/sequencer.png) | ![Sample index](docs/index.png) |
| **[Step sequencer](examples/sequencer.html)**, in Oblivion. A drum machine you can hear. The scope and meters read the actual sound. | **[Index](examples/index.html)**. A list that opens under the cursor without changing height, over a grid that bends around it. |

There is also the **[Agent deck](examples/agents.html)**, where you can approve a command and follow the plan to the end.

![Agent deck in the Oblivion palette](docs/agents.png)

To try them, clone the repo and open `examples/index.html`:

```sh
git clone https://github.com/RichieDevon53/helios-hud.git
```

## On the desktop: Vizor

[Vizor](https://github.com/RichieDevon53/Vizor) is a Windows tray app in this style, drawn in C# with GDI+. It shows what your coding agents are doing and has a separate window for breaks. The screenshots use sample data.

![The Vizor widget: sessions, meeting notes and jobs](docs/vizor-widget.png)

The same widget in Oblivion, Elite and NASA:

![The Vizor widget in three palettes](docs/vizor-palettes.png)

| | |
|---|---|
| ![Orbit](docs/vizor-orbit.png) | ![Bridge](docs/vizor-bridge.png) |
| **Orbit**. Sessions are planets, subagents are ships, and a red planet needs you. | **Bridge**. All sessions on one table, with the task queue as rockets. |
| ![City](docs/vizor-city.png) | ![Pet](docs/vizor-pet.png) |
| **City**. One session from the inside: buildings are changed files, the road is the to-do list. | **Pet**. Inky the octopus works at his station, one arm per busy session. |
| ![Music in Oblivion](docs/vizor-music.png) | ![Music in Elite](docs/vizor-horizon.png) |
| **Music, sonar view**, in Oblivion. | **Music, horizon view**, in Elite. |
| ![Chess](docs/vizor-chess.png) | ![Mines](docs/vizor-mines.png) |
| **Chess**, in Elite. It shows what the engine would have played. | **Mines**, in NASA. Play it yourself or watch the solver. |

## Palettes

| Palette | Accent | Alert | Corners |
|---|---|---|---|
| Oblivion (default) | `#38e8ff` cyan | `#ff4d3d` red | 2 px |
| Elite | `#ff9e1b` amber | `#ff453a` red | 1 px |
| NASA | `#ff4f1f` orange | `#e5b94e` gold | 4 px |
| Graphite | `#2fb0d2` teal | `#ff5420` orange | square |
| Redline | `#ff4b2b` red | `#ffd2b8` pale | square |

They share the same token names, so switching is one attribute: `<html data-palette="elite">`. The alert colour is kept for things that failed or need a person. Redline is not a theme to pick: an app turns it on while something is wrong.

## Install

Copy `skills/helios-hud` into your agent's skills folder:

- Claude Code: `~/.claude/skills/`
- Hermes Agent: `~/.hermes/skills/`, or `%LOCALAPPDATA%\hermes\skills\` on Windows

Then ask for it by name:

> Build a dashboard for my home battery in the Helios HUD look.

## What the agent reads

| File | Contents |
|---|---|
| [SKILL.md](skills/helios-hud/SKILL.md) | When to use it, the character of the style, the procedure, and pitfalls |
| [tokens.md](skills/helios-hud/references/tokens.md) | Palettes, type, and the measurements of every part |
| [motion.md](skills/helios-hud/references/motion.md) | Easing rates, print-out text, the fisheye list, the lens, and wires |
| [instruments.md](skills/helios-hud/references/instruments.md) | Which drawing answers which question, the data each one takes, and how to compose a wall |
| [walls.md](skills/helios-hud/references/walls.md) | What makes a dense wall work, the 11 layouts, and what each one is good for |
| [details.md](skills/helios-hud/references/details.md) | The small print of a panel, the eight movements and their timings |
| [panels.md](skills/helios-hud/references/panels.md) | An inventory of every panel in the 11 walls and the drawing to use for each |
| [desktop-app.md](skills/helios-hud/references/desktop-app.md) | Panels, overlays, fonts, and switching palettes in a desktop app |

The code comes with the skill, in [assets](skills/helios-hud/assets): `helios.css` and `helios.js` for the shell, lists and motion, `instruments.css` and `instruments.js` for the panels, controls and drawings, `walls.js` for the layouts. For a desktop app, see [Vizor](https://github.com/RichieDevon53/Vizor), a Windows tray app in this style.

## Credit

The look comes from chuanqisun's [Helios study](https://code.chuanqisun.com/continuous-ui/). The palettes and timings were read from that page; none of its code is included here. The instruments, Graphite and Redline are our own drawings and values, inspired by instrument-wall videos.

Code and text are under the [MIT license](LICENSE). Space Grotesk and IBM Plex Mono are bundled under the SIL Open Font License, see [assets/fonts](skills/helios-hud/assets/fonts). The land on the globe is worked out from [Natural Earth](https://www.naturalearthdata.com/), which is in the public domain.
