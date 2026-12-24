# Helios HUD

**Make your agent build interfaces that look like flight instruments.**

Helios HUD is a design skill for coding agents. Ask for the look and your agent gets exact colours, type, spacing and motion for near-black panels, 1 px lines and a single bright accent. It works for web pages and for desktop apps.

![Agent deck in the Oblivion palette](docs/agents.png)

The rule that shapes everything else: **decoration has to carry data.** A bar shows a real value. A spark runs along a wire only while something is working. If there is nothing to show, the element is left out.

## Samples

Four working screens made with the skill. Each one is a plain HTML file with no build step or dependencies.

| | |
|---|---|
| ![Greenhouse](docs/greenhouse.png) | ![Telescope setup](docs/telescope.png) |
| **[Greenhouse](examples/greenhouse.html)**, in Elite. Read a day of soil moisture, then open the valve and watch the bed recover. | **[Telescope setup](examples/telescope.html)**, in NASA. A form that checks what you type and draws the target to scale in your eyepiece. |
| ![Step sequencer](docs/sequencer.png) | ![Sample index](docs/index.png) |
| **[Step sequencer](examples/sequencer.html)**, in Oblivion. A drum machine you can hear. The scope and meters read the actual sound. | **[Index](examples/index.html)**. A list that opens under the cursor without changing height, over a grid that bends around it. |

The picture at the top is the **[Agent deck](examples/agents.html)**, where you can approve a command and follow the plan to the end.

To try them, clone the repo and open `examples/index.html`:

```sh
git clone https://github.com/RichieDevon53/helios-hud.git
```

## Three palettes

| Palette | Accent | Alert | Corners |
|---|---|---|---|
| Oblivion (default) | `#38e8ff` cyan | `#ff4d3d` red | 2 px |
| Elite | `#ff9e1b` amber | `#ff453a` red | 1 px |
| NASA | `#ff4f1f` orange | `#e5b94e` gold | 4 px |

They share the same token names, so switching is one attribute: `<html data-palette="elite">`. The alert colour is kept for things that failed or need a person.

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
| [desktop-app.md](skills/helios-hud/references/desktop-app.md) | Panels, overlays, fonts, and switching palettes in a desktop app |

For your own page, start from [helios.css](examples/helios.css) and [helios.js](examples/helios.js). For a desktop app, see [Vizor](https://github.com/RichieDevon53/Vizor), a Windows tray app in this style.

## Credit

The look comes from chuanqisun's [Helios study](https://code.chuanqisun.com/continuous-ui/). The palettes and timings were read from that page; none of its code is included here.

Code and text are under the [MIT license](LICENSE). Space Grotesk and IBM Plex Mono are bundled under the SIL Open Font License, see [examples/fonts](examples/fonts).
