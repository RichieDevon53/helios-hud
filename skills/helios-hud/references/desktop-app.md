# Helios on a desktop app

What the source page does not cover, learned while applying the style to a WinForms tray app.

## Panels and forms

- Panel: header strip (dot, product name in tracked mono, one real reading on the right), body, footer strip with text actions. Put the corner brackets on the outline itself: at a 4 px inset they collide with header text in small windows.
- Put child controls 2 px inside the window so the outline and brackets stay visible, and repaint the whole window when its height animates, or old brackets remain as marks along the edge.
- Fields: surface fill, border outline, accent outline on focus. Dropdown: same box plus a chevron. Switch: square track and square knob, accent when on.
- Let one helper cap every corner radius at the palette's radius, so existing rounded controls adapt without edits.
- Continuous feel: begin with a small status card and grow it into the full panel; let the launching window shrink and travel to that card instead of closing.
- An auto-hiding panel can use the 2 px top bar as its remaining-time indicator.

## Drawing over other apps

- Accent lines vanish on white windows. Draw a canvas-coloured rim of about 2 px under every accent line.
- Target lock: brackets close in from outside, then the leader line, then a tag with the label and a real confidence value. Nothing may cross the target.

## Switching palettes at runtime

- Expose colours as properties that read the current palette, not as readonly fields.
- Controls copy colours when built. On a switch, walk the control tree and replace each old palette colour with its counterpart, then check that none remain.

## Fonts

- Embedded fonts need both `PrivateFontCollection` (GDI+) and `AddFontMemResourceEx` (text boxes and TextRenderer).
- Private fonts get no emoji fallback in GDI+: split emoji out of the text and draw them with Segoe UI Emoji, never half a surrogate pair.
- Space Grotesk is taller than Segoe UI: turn off `AutoSize` on borderless text boxes and give them height, or descenders are cut.

## Lens over real content

- Paint the lens above rows and below their text. Let opaque labels hug their text so they do not punch holes in the grid.
- Repaint only while the lens moves, and only the rows it touches.

## Working implementation

[Vizor](https://github.com/RichieDevon53/Vizor), in `src`: `Theme.cs`, `AnswerWindow.cs`, `PointWindow.cs`, `Ui.cs`.
