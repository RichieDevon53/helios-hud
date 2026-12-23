# Helios HUD

An agent skill that gives any app a cockpit-instrument look: near-black panels, 1 px lines, one accent colour, and motion that carries real data. It works for web pages and for desktop apps.

## What is inside

| File | Contents |
|---|---|
| [SKILL.md](skills/helios-hud/SKILL.md) | When to use it, the character of the style, the procedure, and pitfalls |
| [tokens.md](skills/helios-hud/references/tokens.md) | Three palettes (Oblivion, Elite, NASA), type, and parts |
| [motion.md](skills/helios-hud/references/motion.md) | Easing rates, print-out text, fisheye list, lens, and wires |
| [desktop-app.md](skills/helios-hud/references/desktop-app.md) | Panels, overlays, fonts, and switching palettes in a desktop app |

## Install

Copy `skills/helios-hud` into your agent's skills folder:

- Claude Code: `~/.claude/skills/`
- Hermes Agent: `~/.hermes/skills/`, or `%LOCALAPPDATA%\hermes\skills\` on Windows

Then ask for "the Helios HUD look".

## Credit

The look comes from chuanqisun's [Helios study](https://code.chuanqisun.com/continuous-ui/). The palettes and timings were read from that page; none of its code is included here. [Vizor](https://github.com/RichieDevon53/Vizor) is an app built in this style.
