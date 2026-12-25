/* Helios HUD: motion and drawing shared by the samples. No dependencies. */
(function () {
  "use strict";
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const near = (v, to, eps) => (Math.abs(v - to) < eps ? to : v);
  // Same speed at any frame rate. dt in seconds.
  const ease = (v, to, rate, dt) => (still ? to : v + (to - v) * (1 - Math.exp(-rate * dt)));

  /* ---- one frame loop that sleeps when nothing moves ---- */
  const jobs = [];
  let running = false, last = 0, inside = false, again = false;
  function frame(t) {
    const dt = clamp((t - last) / 1000, 0, 0.05); // the first frame can carry a time before wake()
    last = t; inside = true; again = false;
    let busy = false;
    for (const f of jobs) if (f(dt, t)) busy = true;
    inside = false; running = busy || again;
    if (running) requestAnimationFrame(frame);
  }
  // Called from inside a frame it only asks for one more, so the clock is not reset.
  function wake() { if (inside) again = true; else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function loop(f) { jobs.push(f); wake(); }

  /* ---- palettes ---- */
  const names = { oblivion: "Oblivion", elite: "Elite", nasa: "NASA", graphite: "Graphite" };
  const states = { redline: 1 }; // whole-screen states: set by the app, never offered as a choice or remembered
  let cache = {};
  const color = (n) => cache[n] || (cache[n] = getComputedStyle(root).getPropertyValue("--" + n).trim());
  const watchers = [];
  function use(key, keep) {
    if (!names[key] && !states[key]) key = "oblivion";
    root.dataset.palette = key; cache = {};
    if (keep && names[key]) try { localStorage.setItem("helios-palette", key); } catch (e) { /* private window */ }
    document.querySelectorAll("[data-pick]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pick === key)));
    watchers.forEach((f) => f()); wake();
  }
  function palettes(box) {
    box.classList.add("choice"); box.setAttribute("role", "group"); box.setAttribute("aria-label", "Palette");
    for (const k in names) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = names[k]; b.dataset.pick = k; b.setAttribute("aria-pressed", String(root.dataset.palette === k)); b.onclick = () => use(k, true); box.append(b);
    }
  }

  /* ---- print-out: the line keeps its room, the newest letters are in the accent ---- */
  function print(el, delay = 0, dur = 220) {
    const text = el.textContent;
    if (still || !text) return;
    if (el._print) { cancelAnimationFrame(el._print); }
    const a = document.createElement("span"), h = document.createElement("span"), r = document.createElement("span");
    h.className = "print-head"; r.className = "print-rest"; r.textContent = text; el.replaceChildren(a, h, r);
    const t0 = performance.now() + delay, tail = text.length <= 10 ? 1 : 2;
    (function tick() {
      const p = (performance.now() - t0) / dur;
      if (p >= 1) { el.textContent = text; el._print = 0; return; }
      if (p > 0) {
        const n = Math.ceil((1 - (1 - p) * (1 - p)) * text.length), k = Math.max(0, n - tail);
        a.textContent = text.slice(0, k); h.textContent = text.slice(k, n); r.textContent = text.slice(n);
      }
      el._print = requestAnimationFrame(tick);
    })();
  }

  /* ---- status glyphs on a 12 x 12 grid ---- */
  const shapes = {
    run: '<circle cx="6" cy="6" r="4.5"/><circle class="dot" cx="6" cy="6" r="1.6"/><path class="turn" d="M6 1.5A4.5 4.5 0 0 1 10.5 6"/>',
    wait: '<path d="M6 1.2 10.8 6 6 10.8 1.2 6Z M6 3.6V8.4"/>',
    done: '<circle cx="6" cy="6" r="4.5"/><path d="M3.8 6.2 5.4 7.8 8.3 4.4"/>',
    fail: '<path d="M6 1.6 10.5 9.8H1.5Z"/>',
    idle: '<path d="M4.2 1.8H1.8V10.2H4.2 M7.8 1.8H10.2V10.2H7.8 M4.2 6H7.8"/>',
    next: '<circle cx="6" cy="6" r="4.5" stroke-dasharray="2 2.2"/>',
  };
  const glyph = (k) => '<svg class="glyph" viewBox="0 0 12 12" aria-hidden="true">' + shapes[k] + "</svg>";

  /* ---- canvas helpers ---- */
  function fit(cv) {
    const k = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    const g = cv.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    return { g, w, h };
  }

  /* ---- dot grid with a lens that pushes the dots aside ---- */
  function field(cv) {
    const R = 162; let x = 0, y = 0, tx = 0, ty = 0, on = 0, want = 0, dirty = true;
    const host = cv.parentElement;
    host.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const b = host.getBoundingClientRect(); tx = e.clientX - b.left; ty = e.clientY - b.top;
      if (on === 0) { x = tx; y = ty; } want = 1; wake();
    });
    host.addEventListener("pointerleave", () => { want = 0; wake(); });
    new ResizeObserver(() => { dirty = true; wake(); }).observe(host);
    watchers.push(() => { dirty = true; });
    loop((dt, ms) => {
      on = near(ease(on, want, 16, dt), want, 0.01); x = near(ease(x, tx, 23, dt), tx, 0.1); y = near(ease(y, ty, 23, dt), ty, 0.1);
      if (!on && !dirty) return false;
      dirty = false;
      const { g, w, h } = fit(cv), grid = color("grid"), accent = color("accent");
      for (let i = 0; i * 18 < w; i++) for (let j = 0; j * 18 < h; j++) {
        let px = 9 + i * 18, py = 9 + j * 18, glow = 0; const big = i % 4 === 1 && j % 4 === 1;
        if (on) {
          const dx = px - x, dy = py - y, d = Math.hypot(dx, dy);
          if (d < R && d > 1) { const u = 1 - d / R, p = Math.sin(u * Math.PI) * 10 * on; px += (dx / d) * p; py += (dy / d) * p; glow = u * u * (3 - 2 * u) * on; }
        }
        if (glow > 0.1) { g.fillStyle = accent; g.globalAlpha = 0.11 + glow * 0.5; } else { g.fillStyle = "rgb(" + grid + ")"; g.globalAlpha = big ? 0.21 : 0.13; }
        px = Math.round(px); py = Math.round(py);
        if (big) { g.fillRect(px - 2, py, 5, 1); g.fillRect(px, py - 2, 1, 5); } else g.fillRect(px, py, 1, 1);
      }
      if (on) ring(g, x, y, R * 0.55, on, ms, accent);
      g.globalAlpha = 1;
      return on > 0;
    });
  }
  // Each palette has its own reticle.
  function ring(g, x, y, r, a, ms, c) {
    const key = root.dataset.palette, D = Math.PI / 180;
    const arc = (rad, from, to) => { g.beginPath(); g.arc(x, y, rad, from * D, to * D); g.stroke(); };
    const tick = (deg, r0, r1) => { const p = Math.cos(deg * D), q = Math.sin(deg * D); g.beginPath(); g.moveTo(x + p * r0, y + q * r0); g.lineTo(x + p * r1, y + q * r1); g.stroke(); };
    g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 1; g.globalAlpha = 0.36 * a;
    if (key === "elite") {
      for (const s of [0, 180]) { arc(r, s - 43.5, s + 43.5); for (let d = -36; d <= 36; d += 12) tick(s + d, r - (d ? 4 : 9), r); }
    } else if (key === "nasa") {
      const q = Math.round(r * 0.85), l = 14, X = Math.round(x), Y = Math.round(y);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.fillRect(sx < 0 ? X - q : X + q - l, Y + sy * q, l, 1); g.fillRect(X + sx * q, sy < 0 ? Y - q : Y + q - l, 1, l); }
      for (let i = -4; i <= 4; i++) g.fillRect(X + i * 12, Y + q - (i ? 4 : 8), 1, i ? 4 : 8);
    } else {
      for (let i = 0; i < 4; i++) arc(r, i * 90 + 16, i * 90 + 74);
      for (let d = 0; d < 360; d += 15) tick(d, r - (d % 90 ? 3 : 8), r);
      const t = still ? 0 : ms * 0.0004 / D; arc(r * 0.92, t, t + 27); arc(r * 0.92, t + 180, t + 207);
    }
  }

  /* ---- fisheye list: total height never changes, one row gets the spare room ---- */
  function fisheye(box, o) {
    const base = o.base, gap = o.gap, spare = o.spare;
    const rows = [...box.children].map((el) => ({ el, y: -1, h: base, a: 0 }));
    let focus = o.home(), moving = true;
    box.style.position = "relative"; box.style.height = rows.length * (base + gap) - gap + spare + "px";
    rows.forEach((r) => Object.assign(r.el.style, { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" }));
    const set = (i) => { if (i >= 0 && i !== focus) { focus = i; if (o.focus) o.focus(i); moving = true; wake(); } };
    box.addEventListener("pointermove", (e) => {
      const y = e.clientY - box.getBoundingClientRect().top;
      const hit = (r) => y >= r.y - gap / 2 && y < r.y + r.h + gap / 2;
      if (!hit(rows[focus])) set(rows.findIndex(hit)); // changes only when the cursor leaves the open row
    });
    box.addEventListener("pointerleave", () => set(o.home()));
    box.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) set(rows.findIndex((r) => r.el.contains(e.target))); });
    loop((dt, ms) => {
      if (moving) {
        moving = false; let y = 0;
        rows.forEach((r, i) => {
          const h = base + (i === focus ? spare : 0), a = i === focus ? 1 : 0;
          if (r.y < 0) { r.y = y; r.h = h; r.a = a; }
          r.y = near(ease(r.y, y, 11.5, dt), y, 0.3); r.h = near(ease(r.h, h, 11.5, dt), h, 0.3); r.a = near(ease(r.a, a, 17, dt), a, 0.01);
          if (r.y !== y || r.h !== h || r.a !== a) moving = true;
          r.el.style.transform = "translateY(" + r.y + "px)"; r.el.style.height = r.h + "px"; r.el.style.setProperty("--a", r.a);
          r.el.classList.toggle("open", i === focus); y += h + gap;
        });
      }
      return (o.frame && o.frame(rows, dt, ms)) || moving;
    });
    return { rows, home: () => set(o.home()), focus: set };
  }

  const pick = new URLSearchParams(location.search).get("palette");
  let saved = null; try { saved = localStorage.getItem("helios-palette"); } catch (e) { /* private window */ }
  document.querySelectorAll("[data-palettes]").forEach(palettes);
  use(pick || saved || root.dataset.palette || "oblivion");
  document.querySelectorAll("canvas.field").forEach(field);
  window.Helios = { still, clamp, ease, near, wake, loop, color, use, palettes, onPalette: (f) => watchers.push(f), print, glyph, fit, fisheye };
})();
