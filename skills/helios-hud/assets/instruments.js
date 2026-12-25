/* Helios instruments: 103 drawings that read real data. Needs helios.js. No dependencies.
   const i = Helios.instrument(canvas, "ring", data, { onPick(id) {} });  i.set(data)  i.select(id)  i.destroy() */
(function () {
  "use strict";
  const H = window.Helios, TAU = Math.PI * 2, D = Math.PI / 180;
  const { sin, cos, min, max, abs, round, floor, ceil, hypot, sqrt, PI, atan2 } = Math;
  const sum = (a, f = (x) => x) => a.reduce((t, x, i) => t + f(x, i), 0);
  const top = (a, f = (x) => x) => a.reduce((t, x, i) => max(t, f(x, i)), -Infinity);
  const low = (a, f = (x) => x) => a.reduce((t, x, i) => min(t, f(x, i)), Infinity);
  const fmt = (v) => abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + "M" : abs(v) >= 1e4 ? (v / 1e3).toFixed(1) + "k" : String(+(+v).toFixed(abs(v) < 10 ? 2 : abs(v) < 100 ? 1 : 0));
  const signed = (v) => (v > 0 ? "+" : "") + fmt(v);

  /* ---- inks: everything is mixed from the palette, so a new palette needs no new code ---- */
  let ink = null;
  const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return "#" + a.map((x, i) => round(x + (b[i] - x) * t).toString(16).padStart(2, "0")).join(""); };
  function inks() {
    const c = {}; for (const k of ["bg", "surface", "fg", "fg2", "fg3", "border", "strong", "accent", "tension", "inflow", "invert", "edge"]) c[k] = H.color(k);
    c.deep = mix(c.bg, c.accent, 0.28); c.mid = mix(c.bg, c.accent, 0.58); c.grey = mix(c.bg, c.fg, 0.38); c.ash = mix(c.bg, c.fg, 0.2); c.hotdeep = mix(c.bg, c.tension, 0.32); c.hotmid = mix(c.bg, c.tension, 0.62);
    // Heat ramp: ground, deep, accent, cream. Used where a cell holds an amount.
    c.ramp = (t) => { t = H.clamp(t); return t < 0.45 ? mix(c.bg, c.deep, 0.35 + t / 0.45 * 0.65) : t < 0.8 ? mix(c.deep, c.accent, (t - 0.45) / 0.35) : mix(c.accent, c.fg, (t - 0.8) / 0.2 * 0.7); };
    return c;
  }
  H.onPalette(() => { ink = null; all.forEach((s) => { s.dirty = true; }); });

  /* ---- blend two data sets of the same shape, so a change moves instead of jumping ---- */
  function blend(a, b, t) {
    if (typeof b === "number") return typeof a === "number" ? a + (b - a) * t : b;
    if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length ? b.map((x, i) => blend(a[i], x, t)) : b;
    if (b && typeof b === "object") { const o = {}; for (const k in b) o[k] = a && typeof a === "object" && !fixed.has(k) ? blend(a[k], b[k], t) : b[k]; return o; }
    return b;
  }
  const fixed = new Set(["links", "path", "cols", "rowsN", "hot", "done", "state"]);

  /* ---- drawing context handed to every kind ---- */
  function pen(s, g, w, h, ms) {
    const c = { g, w, h, ms, p: s.p, ink, still: H.still, s };
    c.on = (id) => id != null && (s.over === id || (s.over == null && s.sel === id));
    c.sel = (id) => id != null && s.sel === id;
    c.fill = (col, a = 1) => { g.fillStyle = col; g.globalAlpha = a; return c; };
    c.line = (col, lw = 1, a = 1) => { g.strokeStyle = col; g.lineWidth = lw; g.globalAlpha = a; return c; };
    c.box = (x, y, bw, bh) => { g.fillRect(x, y, bw, bh); return c; };
    c.seg = (x, y, u, v) => { g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); return c; };
    // Hairline on the pixel grid.
    c.hair = (x, y, u, v) => c.seg(round(x) + 0.5, round(y) + 0.5, round(u) + 0.5, round(v) + 0.5);
    c.way = (pts, close) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); if (close) g.closePath(); return c; };
    c.stroke = () => { g.stroke(); return c; }; c.paint = () => { g.fill(); return c; };
    c.disc = (x, y, r) => { g.beginPath(); g.arc(x, y, max(0, r), 0, TAU); g.fill(); return c; };
    c.ring = (x, y, r) => { g.beginPath(); g.arc(x, y, max(0, r), 0, TAU); g.stroke(); return c; };
    c.wedge = (x, y, r0, r1, a, b) => { g.beginPath(); g.arc(x, y, r1, a, b); g.arc(x, y, r0, b, a, true); g.closePath(); return c; };
    c.font = (size, wt) => { g.font = size >= 20 ? "300 " + size + "px 'Space Grotesk','Segoe UI Light',sans-serif" : (wt || 400) + " " + size + "px 'IBM Plex Mono',Consolas,monospace"; };
    c.wide = (str, size = 11) => { c.font(size); return g.measureText(str).width; };
    // Text never leaves the drawing: it is shortened to o.m, then moved inside the edges.
    c.text = (str, x, y, o = {}) => {
      str = String(str); const size = o.size || 11; c.font(size, o.wt); g.textBaseline = "middle"; g.textAlign = "left";
      if (o.m) { if (o.m < 12) return 0; if (g.measureText(str).width > o.m) { while (str.length > 1 && g.measureText(str + "\u2026").width > o.m) str = str.slice(0, -1); if (str.length < 2) return 0; str += "\u2026"; } }
      const tw = g.measureText(str).width; x -= o.a === "right" ? tw : o.a === "center" ? tw / 2 : 0; x = max(0, min(w - tw, x));
      if (o.back) { g.fillStyle = o.back === true ? ink.bg : o.back; g.globalAlpha = 0.86; g.fillRect(x - 3, y - size * 0.7, tw + 6, size * 1.4); }
      g.fillStyle = o.c || ink.fg3; g.globalAlpha = o.al == null ? 1 : o.al; g.fillText(str, x, y + (size >= 20 ? 1 : 0.5)); return tw;
    };
    // Leader: up from the point, one bend, then a name, a value and a line under them.
    c.lead = (x, y, name, value, col, up) => { const w0 = max(c.wide(name), c.wide(value || "")) + 4, s = x + 16 + w0 > w ? -1 : 1, ty = up == null ? max(26, y - 34) : up, ex = x + s * 9; c.line(col, 1.2); c.way([[x, y], [x, ty + 6], [ex, ty], [ex + s * w0, ty]]).stroke(); c.text(name, ex + s * 2, ty - 8 - (value ? 0 : 0), { c: col, a: s < 0 ? "right" : "left", back: true }); if (value) c.text(value, ex + s * 2, ty + 9, { c: ink.fg, a: s < 0 ? "right" : "left", back: true }); };
    // Regions the pointer and the arrow keys can reach. Last drawn wins.
    c.hit = (id, text, x, y, bw, bh) => s.hits.push({ id, text, x, y, w: bw, h: bh });
    c.dot = (id, text, x, y, r) => s.hits.push({ id, text, cx: x, cy: y, r });
    c.shape = (id, text, pts, wide) => { const q = new Path2D(); pts.forEach((v, i) => (i ? q.lineTo(v[0], v[1]) : q.moveTo(v[0], v[1]))); if (!wide) q.closePath(); s.hits.push({ id, text, path: q, wide }); };
    c.arcHit = (id, text, x, y, r0, r1, a, b) => { const q = new Path2D(); q.arc(x, y, r1, a, b); q.arc(x, y, r0, b, a, true); q.closePath(); s.hits.push({ id, text, path: q }); };
    c.hatch = (x, y, bw, bh, col) => { g.save(); g.beginPath(); g.rect(x, y, bw, bh); g.clip(); c.line(col, 1); for (let k = -bh; k < bw; k += 4) c.seg(x + k, y + bh, x + k + bh, y); g.restore(); };
    return c;
  }
  const inside = (g, q, x, y) => {
    if (q.path) { if (!q.wide) return g.isPointInPath(q.path, x, y); g.lineWidth = q.wide; return g.isPointInStroke(q.path, x, y); }
    if (q.r != null) return hypot(x - q.cx, y - q.cy) <= max(q.r, 8);
    return x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h;
  };

  /* ---- one instance per canvas ---- */
  const kinds = {}, all = new Set();
  const seen = new IntersectionObserver((es) => es.forEach((e) => { const s = e.target._inst; if (s) { s.vis = e.isIntersecting; if (s.vis) { s.dirty = true; H.wake(); } } }), { rootMargin: "80px" });
  const sized = new ResizeObserver((es) => es.forEach((e) => { if (e.target._inst) { e.target._inst.dirty = true; H.wake(); } }));

  function instrument(cv, kind, data, o = {}) {
    const k = kinds[kind]; if (!k) throw new Error("Helios: no instrument called " + kind);
    if (cv._inst) cv._inst.api.destroy();
    const s = { cv, k, o, data, from: null, now: data, t: 1, p: H.still ? 1 : 0, sel: o.selected == null ? null : o.selected, over: null, hits: [], dirty: true, vis: false, mem: {} };
    const panel = cv.closest(".inst"), tag = o.tag === false ? null : panel && panel.querySelector("header .tag"), name = o.label || (panel && panel.querySelector("h2, h3") || {}).textContent || kind;
    const restore = tag ? tag.textContent : "";
    s.rest = restore;
    const say = (q) => { if (tag) { tag.textContent = q ? q.text : s.rest; tag.classList.toggle("live", !!q); } if (o.onHover) o.onHover(q ? q.id : null, q ? q.text : ""); };
    const over = (q) => { const id = q ? q.id : null; if (id !== s.over || (q && q.text !== s.last)) { s.over = id; s.last = q && q.text; s.dirty = true; say(q); H.wake(); } };
    const at = (e) => { const b = cv.getBoundingClientRect(), g = cv.getContext("2d"), x = e.clientX - b.left, y = e.clientY - b.top; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); let r = null; for (let i = s.hits.length - 1; i >= 0 && !r; i--) if (inside(g, s.hits[i], x, y)) r = s.hits[i]; g.restore(); return r; };
    const move = (e) => over(at(e)), out = () => over(null);
    const pick = (q) => { if (q && o.onPick) { s.sel = q.id; s.dirty = true; o.onPick(q.id); H.wake(); } };
    const click = (e) => { const q = at(e); over(q); pick(q); };
    const key = (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], ids = s.hits.filter((q, i) => s.hits.findIndex((r) => r.id === q.id) === i); // one stop per item
      if (step && ids.length) { e.preventDefault(); let i = ids.findIndex((q) => q.id === s.over); if (i < 0) i = s.sel == null ? (step > 0 ? -1 : 0) : ids.findIndex((q) => q.id === s.sel); const q = ids[(i + step + ids.length) % ids.length]; over(q); cv.setAttribute("aria-label", name + ": " + q.text); }
      else if ((e.key === "Enter" || e.key === " ") && o.onPick) { e.preventDefault(); pick(ids.find((q) => q.id === s.over)); }
      else if (e.key === "Escape") over(null);
    };
    cv.tabIndex = 0; cv.setAttribute("role", o.onPick ? "application" : "img"); cv.setAttribute("aria-label", o.summary || name); if (o.onPick) cv.classList.add("pick");
    cv.addEventListener("pointermove", move); cv.addEventListener("pointerleave", out); cv.addEventListener("click", click); cv.addEventListener("keydown", key); cv.addEventListener("blur", out);
    s.api = {
      // { jump: true } for live signals that must not be smoothed.
      set(next, how) { s.from = s.now; s.data = next; s.t = H.still || (how && how.jump) ? 1 : 0; if (s.t) s.now = next; s.dirty = true; H.wake(); return s.api; },
      select(id) { if (s.sel !== id) { s.sel = id; s.dirty = true; H.wake(); } return s.api; },
      tag(text) { s.rest = text; if (tag && s.over == null) tag.textContent = text; return s.api; },
      get data() { return s.data; },
      destroy() { all.delete(s); seen.unobserve(cv); sized.unobserve(cv); cv._inst = null; cv.removeEventListener("pointermove", move); cv.removeEventListener("pointerleave", out); cv.removeEventListener("click", click); cv.removeEventListener("keydown", key); cv.removeEventListener("blur", out); },
    };
    cv._inst = s; all.add(s); seen.observe(cv); sized.observe(cv); H.wake();
    return s.api;
  }
  // Nothing is drawn off screen, and nothing is drawn twice when nothing changed.
  let clock = 0; // stands still while paused, so nothing jumps on resume
  H.paused = false; H.pause = (on) => { H.paused = !!on; all.forEach((s) => { s.dirty = true; }); H.wake(); };
  H.loop((dt) => {
    let busy = false; if (!H.paused) clock += dt * 1000;
    for (const s of all) {
      if (!s.vis) continue;
      const live = !H.still && !H.paused && (typeof s.k.live === "function" ? s.k.live(s.data) : s.k.live), moving = s.p < 1 || s.t < 1;
      if (!s.dirty && !live && !moving) continue;
      if (!s.dirty && !moving && clock - s.at < (s.k.slow ? 31 : 15)) { busy = true; continue; } // 60 a second is enough on any screen, 30 for slow figures
      s.at = clock;
      s.p = min(1, s.p + dt / 0.7);
      if (s.t < 1) { s.t = min(1, s.t + dt / 0.45); s.now = s.t < 1 ? blend(s.from, s.data, 1 - (1 - s.t) ** 4) : s.data; }
      s.dirty = false; if (!ink) ink = inks();
      const { g, w, h } = H.fit(s.cv); if (w < 8 || h < 8) continue;
      s.hits = []; g.lineJoin = "round"; g.lineCap = "butt";
      const c = pen(s, g, w, h, H.still ? 0 : clock); c.p = 1 - (1 - s.p) ** 4;
      s.k.draw(c, s.now, s.mem); g.globalAlpha = 1;
      if (live || s.p < 1 || s.t < 1) busy = true;
    }
    return busy;
  });
  if (document.fonts) document.fonts.ready.then(() => { all.forEach((s) => { s.dirty = true; }); H.wake(); });
  const kind = (name, draw, live) => { kinds[name] = { draw, live }; };

  /* ================= COMPARE: who is bigger, who missed the mark ================= */

  // { rows: [{ name, v, target? }], max?, unit? }   a row short of its target is hot
  kind("bullet", (c, d) => {
    const { ink } = c, n = d.rows.length, rh = min(34, c.h / n), lw = min(c.w * 0.32, 110), vw = 12 + top(d.rows, (r) => c.wide(fmt(r.v) + (d.unit || ""))), x0 = lw + 8, bw = c.w - x0 - vw, m = d.max || top(d.rows, (r) => max(r.v, r.target || 0)) || 1;
    d.rows.forEach((r, i) => {
      const y = i * rh + rh / 2, bad = r.hot != null ? r.hot : r.target != null && r.v < r.target, on = c.on(r.name), x = bw * min(1, r.v / m) * c.p;
      c.fill(ink.ash, 0.5).box(x0, y - 1, bw, 2); c.fill(bad ? ink.tension : on ? ink.fg : ink.accent).box(x0, y - 3, x, 6);
      if (r.target != null) c.fill(ink.fg).box(round(x0 + bw * min(1, r.target / m)) - 1, y - 8, 2, 16);
      c.text(r.name, 0, y, { m: lw, c: on ? ink.fg : ink.fg2 }); c.text(fmt(r.v) + (d.unit || ""), c.w, y, { a: "right", c: bad ? ink.tension : ink.fg });
      c.hit(r.name, r.name + " " + fmt(r.v) + (d.unit || "") + (r.target != null ? " of " + fmt(r.target) : ""), 0, i * rh, c.w, rh);
    });
  });

  // { start: { name, v }, steps: [{ name, v }], end: "Now", unit?, shown?: number of bars }   losses are hot
  kind("waterfall", (c, d) => {
    const { ink } = c, bars = [{ name: d.start.name, a: 0, b: d.start.v, full: 1 }]; let at = d.start.v;
    d.steps.forEach((s) => { bars.push({ name: s.name, a: at, b: at + s.v, v: s.v }); at += s.v; }); bars.push({ name: d.end, a: 0, b: at, full: 2 });
    const hi = top(bars, (b) => max(b.a, b.b)), lo0 = low(bars.filter((b) => !b.full), (b) => min(b.a, b.b)), lo = max(0, lo0 - (hi - lo0) * 0.9), n = bars.length, bw = c.w / n, H0 = c.h - 34, y = (v) => 16 + H0 - (max(v, lo) - lo) / (hi - lo || 1) * H0;
    bars.forEach((b, i) => {
      if (d.shown != null && i >= d.shown) { if (bw > 26) c.text(b.name, (i + 0.5) * bw, c.h - 7, { a: "center", m: bw - 4, c: ink.strong }); return; }
      const x = i * bw + bw * 0.14, w = bw * 0.72, a = b.full ? 16 + H0 : y(b.a), z = b.full ? 16 + H0 + (y(b.b) - 16 - H0) * c.p : a + (y(b.b) - a) * c.p, up = b.v >= 0, on = c.on(b.name);
      c.fill(b.full === 2 ? ink.fg : b.full ? ink.grey : up ? ink.accent : ink.tension).box(x, min(a, z), w, max(2, abs(z - a)));
      if (i < n - 1) c.line(ink.strong).hair(x + w, y(b.b), x + bw, y(b.b));
      c.text(b.full ? fmt(b.b) : signed(b.v), x + w / 2, min(a, z) - 8, { a: "center", c: on ? ink.fg : b.full ? ink.fg2 : up ? ink.accent : ink.tension, m: bw + 6 });
      if (bw > 26) c.text(b.name, x + w / 2, c.h - 7, { a: "center", m: bw - 4, c: on ? ink.fg : ink.fg3 });
      c.hit(b.name, b.name + " " + (b.full ? fmt(b.b) : signed(b.v)) + (d.unit || ""), i * bw, 0, bw, c.h);
    });
  });

  // { left, right, rows: [{ name, a, b, hot? }] }   the biggest climb is hot unless told otherwise
  kind("slope", (c, d) => {
    const { ink } = c, v = d.rows.flatMap((r) => [r.a, r.b]), lo = low(v), hi = top(v), x0 = c.w * 0.3, x1 = c.w * 0.7, y = (q) => 28 + (hi - q) / (hi - lo || 1) * (c.h - 40);
    const set = d.rows.some((r) => r.hot), big = d.rows.reduce((t, r) => (abs(r.b - r.a) > abs(t.b - t.a) ? r : t));
    c.text(d.left, x0, 8, { a: "right" }); c.text(d.right, x1, 8); c.line(ink.border).hair(x0, 22, x0, c.h - 6).hair(x1, 22, x1, c.h - 6);
    let ly = -99, ry = -99;
    [...d.rows].sort((a, b) => b.a - a.a).forEach((r) => { r = { ...r, la: max(y(r.a), ly + 13) }; ly = r.la; c.text(r.name + " " + fmt(r.a), x0 - 8, r.la, { a: "right", m: x0 - 8, c: c.on(r.name) ? ink.fg : ink.fg3 }); });
    [...d.rows].sort((a, b) => b.b - a.b).forEach((r) => { const q = max(y(r.b), ry + 13); ry = q; c.text(fmt(r.b), x1 + 8, q, { c: c.on(r.name) ? ink.fg : ink.fg3 }); });
    for (const pass of [0, 1]) d.rows.forEach((r) => {
      const hot = set ? r.hot : r === big, on = c.on(r.name); if (!!(hot || on) !== !!pass) return;
      const a = [x0, y(r.a)], b = [x0 + (x1 - x0) * c.p, y(r.a) + (y(r.b) - y(r.a)) * c.p], col = on ? ink.fg : hot ? ink.tension : ink.mid;
      c.line(col, hot || on ? 2 : 1, 1).seg(...a, ...b); c.fill(col).disc(...a, 2.5).disc(...b, 2.5); c.shape(r.name, r.name + " " + fmt(r.a) + " > " + fmt(r.b), [a, [x1, y(r.b)]], 10);
    });
  });

  // { items: [{ name, v, hot? }], unit? }
  kind("treemap", (c, d) => {
    const { ink } = c, it = d.items.filter((i) => i.v > 0).sort((a, b) => b.v - a.v), all = sum(it, (i) => i.v), k = c.w * c.h / (all || 1), out = []; let x = 0, y = 0, w = c.w, h = c.h, row = [];
    const worst = (r, side) => { const s = sum(r, (i) => i.v * k); return top(r, (i) => { const a = i.v * k, t = s / side, l = a / t; return max(t / l, l / t); }); };
    const lay = () => { const side = min(w, h), s = sum(row, (i) => i.v * k), t = s / side; let q = 0; row.forEach((i) => { const l = i.v * k / t; out.push(w < h ? [i, x + q, y, l, t] : [i, x, y + q, t, l]); q += l; }); if (w < h) { y += t; h -= t; } else { x += t; w -= t; } row = []; };
    it.forEach((i) => { const side = min(w, h); if (row.length && worst([...row, i], side) > worst(row, side)) lay(); row.push(i); }); if (row.length) lay();
    out.forEach(([i, X, Y, W, Q], n) => {
      const on = c.on(i.name), a = H.clamp(c.p * 1.6 - n * 0.05); W -= 2; Q -= 2; if (W < 1 || Q < 1) return;
      c.fill(i.hot ? ink.hotdeep : mix(ink.bg, ink.accent, 0.3 - 0.18 * n / it.length), a).box(X, Y, W, Q); c.line(on ? ink.fg : i.hot ? ink.tension : ink.mid, 1, a); c.g.strokeRect(X + 0.5, Y + 0.5, W - 1, Q - 1);
      if (Q > 18) c.text(i.name, X + 7, Y + 12, { m: W - 12, c: i.hot ? ink.tension : ink.fg2, al: a });
      const num = fmt(i.v) + (d.unit || ""), big = Q > 54 && c.wide(num, 24) < W - 12; if (Q > 34 && c.wide(num) < W - 12) c.text(num, X + 7, Y + (big ? Q - 16 : 27), { size: big ? 24 : 11, c: ink.fg, al: a }); // a number is shown whole or not at all
      c.hit(i.name, i.name + " " + fmt(i.v) + (d.unit || "") + ", " + round(i.v / all * 100) + "%", X, Y, W, Q);
    });
  });

  // { items: [{ name, v, hot? }] }   area is the amount; colour bands by share
  kind("pack", (c, d) => {
    const { ink } = c, it = d.items.filter((i) => i.v > 0).sort((a, b) => b.v - a.v).map((i) => ({ i, r: sqrt(i.v) })), ref = it[0] ? it[0].r : 1, asp = c.w / c.h, put = [];
    it.forEach((o) => { for (let a = 0; a < 900; a += 0.24) { const q = ref * 0.045 * a, x = cos(a) * q * sqrt(asp), y = sin(a) * q / sqrt(asp); if (put.every((u) => (u.x - x) ** 2 + (u.y - y) ** 2 >= (u.r + o.r + ref * 0.05) ** 2)) { o.x = x; o.y = y; put.push(o); return; } } });
    const x0 = low(put, (o) => o.x - o.r), x1 = top(put, (o) => o.x + o.r), y0 = low(put, (o) => o.y - o.r), y1 = top(put, (o) => o.y + o.r), k = min((c.w - 2) / (x1 - x0), (c.h - 2) / (y1 - y0));
    put.forEach((o, n) => {
      const x = c.w / 2 + (o.x - (x0 + x1) / 2) * k, y = c.h / 2 + (o.y - (y0 + y1) / 2) * k, r = o.r * k * H.clamp(c.p * 1.5 - n * 0.012), on = c.on(o.i.name), hot = o.i.hot;
      c.fill(hot ? ink.hotdeep : ink.deep).disc(x, y, r); if (r > 9) c.fill(hot ? ink.tension : ink.mid).disc(x, y, r * 0.72); if (r > 20) c.fill(hot ? ink.hotdeep : ink.bg, 0.92).disc(x, y, r * 0.56);
      if (on) c.line(ink.fg, 1.5).ring(x, y, r + 1);
      if (r > 34) { c.text(fmt(o.i.v), x, y - 6, { a: "center", size: 20, c: ink.fg }); c.text(o.i.name, x, y + 12, { a: "center", m: r * 1.04, c: ink.fg2 }); } else if (r > 20) c.text(fmt(o.i.v), x, y, { a: "center", c: ink.fg, m: r * 1.1 });
      c.dot(o.i.name, o.i.name + " " + fmt(o.i.v), x, y, r);
    });
  });

  // { groups: [{ name, n, hot? }], label?, need? }   one dot is one unit
  kind("seats", (c, d) => {
    const { ink } = c, N = round(sum(d.groups, (g) => g.n)), rows = max(3, min(9, round(sqrt(N / 5)))), R = min(c.w / 2 - 4, c.h - 22), r0 = R * 0.46, pts = [], len = sum([...Array(rows).keys()], (i) => r0 + (R - r0) * i / (rows - 1)); let left = N;
    for (let i = 0; i < rows; i++) { const r = r0 + (R - r0) * i / (rows - 1), n = i === rows - 1 ? left : round(N * r / len); left -= n; for (let j = 0; j < n; j++) pts.push([PI + PI * (n > 1 ? j / (n - 1) : 0.5), r]); }
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const tone = [ink.accent, ink.mid, ink.grey, ink.inflow, ink.ash], cx = c.w / 2, cy = c.h - 14, s = max(1.5, min((R - r0) / rows * 0.36, PI * r0 / max(1, pts.length / rows) * 0.42)); let k = 0;
    d.groups.forEach((q, gi) => { let a = 0, b = 0; for (let j = 0; j < round(q.n) && k < pts.length; j++, k++) { const [t, r] = pts[k]; if (!j) a = t; b = t; if (k / N > c.p) continue; c.fill(q.hot ? ink.tension : c.on(q.name) ? ink.fg : tone[gi % 5]).disc(cx + cos(t) * r, cy + sin(t) * r, s); } c.arcHit(q.name, q.name + " " + round(q.n) + " of " + N, cx, cy, r0 - s, R + s, a - 0.03, b + 0.03); });
    if (d.need) c.line(ink.fg).hair(cx, cy - R - 4, cx, cy - r0 + 10);
    c.text(d.need || N, cx, cy - 16, { a: "center", size: 28, c: ink.fg }); if (d.label) c.text(d.label, cx, cy + 8, { a: "center", m: r0 * 2.2 });
  });

  // { left, right, rows: [{ name, a, b, hot? }] }
  kind("pyramid", (c, d) => {
    const { ink } = c, n = d.rows.length, rh = (c.h - 20) / n, mid = 46, m = top(d.rows, (r) => max(r.a, r.b)), bw = (c.w - mid) / 2;
    c.text(d.left, bw, 7, { a: "right" }); c.text(d.right, bw + mid, 7);
    d.rows.forEach((r, i) => { const y = 20 + i * rh, on = c.on(r.name), t = max(2, rh - 3); c.fill(r.hot ? ink.tension : on ? ink.fg : ink.accent).box(bw - bw * r.a / m * c.p, y, bw * r.a / m * c.p, t); c.fill(r.hot ? ink.tension : on ? ink.fg : ink.grey).box(bw + mid, y, bw * r.b / m * c.p, t); if (rh > 11) c.text(r.name, c.w / 2, y + t / 2, { a: "center", m: mid - 4, c: on ? ink.fg : ink.fg3 }); c.hit(r.name, r.name + ": " + fmt(r.a) + " / " + fmt(r.b), 0, y, c.w, rh); });
  });

  /* ================= SHARE AND FLOW: what the total is made of, where it goes ================= */

  // { items: [{ name, v, hot? }], unit?, label? }   the hot slice is pulled out with a leader line
  kind("ring", (c, d) => {
    const { ink } = c, all = sum(d.items, (i) => i.v) || 1, R = min(c.w * 0.27, c.h / 2 - 12), cx = c.w / 2, cy = c.h / 2, tone = [ink.accent, ink.mid, ink.grey, ink.deep, ink.ash]; let a = -PI / 2, k = 0;
    c.line(ink.border).ring(cx, cy, R + 6);
    d.items.forEach((i) => {
      const b = a + TAU * i.v / all * c.p, on = c.on(i.name), m = (a + b) / 2, off = i.hot ? 5 : 0, x = cx + cos(m) * off, y = cy + sin(m) * off;
      c.fill(i.hot ? ink.tension : on ? ink.fg : tone[k++ % 5]).wedge(x, y, R * 0.56, R * (i.hot ? 1.04 : 1), a + 0.015, max(a + 0.016, b - 0.015)).paint();
      const lab = i.hot || i.v / all > 0.06; if (lab && c.p > 0.9) { const s = cos(m) < 0 ? -1 : 1, px = cx + cos(m) * (R + 12), py = max(8, min(c.h - 8, cy + sin(m) * (R + 12))), ex = cx + s * (R + 22); if (i.hot) { c.line(ink.tension); c.way([[cx + cos(m) * R, cy + sin(m) * R], [px, py], [ex, py]]).stroke(); } c.text(i.name, ex + s * 3, py, { a: s < 0 ? "right" : "left", m: c.w / 2 - R - 26, c: i.hot ? ink.tension : on ? ink.fg : ink.fg3 }); }
      c.arcHit(i.name, i.name + " " + fmt(i.v) + (d.unit || "") + ", " + round(i.v / all * 100) + "%", x, y, R * 0.5, R * 1.08, a, b); a = b;
    });
    c.text(fmt(all * c.p), cx, cy - (d.label && R > 50 ? 5 : 0), { a: "center", size: R > 50 ? 26 : R > 36 ? 20 : 11, c: ink.fg }); if (d.label && R > 50) c.text(d.label, cx, cy + 14, { a: "center", m: R * 1.05 });
  });

  // { items: [{ name, v, hot? }], label?, centre? }   a clock of spokes: hours, weekdays, sectors
  kind("radial", (c, d) => {
    const { ink } = c, n = d.items.length, m = top(d.items, (i) => i.v) || 1, R = min(c.w, c.h) / 2 - 14, r0 = R * 0.38, cx = c.w / 2, cy = c.h / 2, st = TAU / n, every = ceil(n / (R > 80 ? 12 : 6));
    c.line(ink.border).ring(cx, cy, r0 - 4).ring(cx, cy, R);
    d.items.forEach((i, k) => { const a = -PI / 2 + k * st, on = c.on(i.name), r = r0 + (R - r0) * i.v / m * H.clamp(c.p * 1.8 - k / n * 0.8), g = st * 0.17; c.fill(ink.ash, 0.28).wedge(cx, cy, r0, R, a + g, a + st - g).paint(); c.fill(i.hot ? ink.tension : on ? ink.fg : ink.ramp(0.3 + 0.55 * i.v / m)).wedge(cx, cy, r0, r, a + g, a + st - g).paint(); if (k % every === 0) c.text(i.name, cx + cos(a + st / 2) * (R + 9), cy + sin(a + st / 2) * (R + 8), { a: "center" }); c.arcHit(i.name, i.name + "  " + fmt(i.v), cx, cy, r0, R, a, a + st); });
    const big = d.centre != null && c.wide(d.centre, 24) < r0 * 1.8; if (d.centre != null && (big || c.wide(d.centre) < r0 * 1.9)) c.text(d.centre, cx, cy - (big && d.label ? 4 : 0), { a: "center", size: big ? 24 : 11, c: ink.fg }); if (d.label && big) c.text(d.label, cx, cy + 14, { a: "center", m: r0 * 1.7 });
  });

  // { from: [name], to: [name], links: [[i, j, v]], hotTo?: j, unit? }
  kind("sankey", (c, d) => {
    const { ink, g } = c, all = sum(d.links, (l) => l[2]) || 1, gap = 8, lw = min(96, c.w * 0.24), x0 = lw, x1 = c.w - lw;
    const col = (names, k) => { const H0 = c.h - gap * (names.length - 1); let y = 0; return names.map((name, i) => { const v = sum(d.links.filter((l) => l[k] === i), (l) => l[2]), o = { name, y, h: v / all * H0, v, at: y }; y += o.h + gap; return o; }); }, A = col(d.from, 0), B = col(d.to, 1);
    [...d.links].sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((l) => { const a = A[l[0]], b = B[l[1]], t = l[2] / a.v * a.h, u = l[2] / b.v * b.h, y = a.at + t / 2, z = b.at + u / 2; a.at += t; b.at += u; return { l, a, b, y, z, t: min(t, u) }; }).sort((p, q) => (p.l[1] === d.hotTo) - (q.l[1] === d.hotTo)).forEach((q) => {
      const hot = q.l[1] === d.hotTo, on = c.on(q.a.name) || c.on(q.b.name) || c.on(q.a.name + ">" + q.b.name), mx = (x0 + x1) / 2; g.save(); g.beginPath(); g.rect(0, 0, x0 + (x1 - x0) * c.p, c.h); g.clip();
      c.line(hot ? ink.tension : on ? ink.accent : ink.mid, max(1, q.t), on ? 0.75 : hot ? 0.55 : 0.32); g.beginPath(); g.moveTo(x0 + 4, q.y); g.bezierCurveTo(mx, q.y, mx, q.z, x1 - 4, q.z); g.stroke(); g.restore();
      c.s.mem["l" + q.l[0] + "/" + q.l[1]] = [q.y, q.z]; const pts = []; for (let i = 0; i <= 12; i++) { const s = i / 12, e = s * s * (3 - 2 * s); pts.push([x0 + (x1 - x0) * s, q.y + (q.z - q.y) * e]); } c.shape(q.a.name + ">" + q.b.name, q.a.name + " > " + q.b.name + " " + fmt(q.l[2]) + (d.unit || ""), pts, max(6, q.t));
    });
    if (!c.still && c.p > 0.95) d.links.forEach((l, i) => { const a = c.s.mem["l" + l[0] + "/" + l[1]]; if (!a) return; const u = (c.ms / 4200 + i * 0.37) % 1, e = u * u * (3 - 2 * u); c.fill(ink.fg, sin(u * PI)).box(x0 + (x1 - x0) * u, a[0] + (a[1] - a[0]) * e, 1.8, 1.8); });
    const ends = (L, x, s) => L.forEach((o, i) => { const hot = s > 0 && i === d.hotTo, on = c.on(o.name); c.fill(hot ? ink.tension : s < 0 ? ink.accent : ink.fg).box(x - 2, o.y, 4, max(1, o.h)); const a = s < 0 ? "right" : "left", X = x + s * 8, y = o.y + o.h / 2, two = o.h > 26; c.text(o.name, X, y - (two ? 7 : 0), { a, m: lw - 10, c: hot ? ink.tension : on ? ink.fg : ink.fg2 }); if (two) c.text(fmt(o.v) + (d.unit || ""), X, y + 7, { a, m: lw - 10 }); c.hit(o.name, o.name + " " + fmt(o.v) + (d.unit || "") + ", " + round(o.v / all * 100) + "%", s < 0 ? 0 : x - 4, o.y, lw + 4, max(8, o.h)); }); ends(A, x0, -1); ends(B, x1, 1);
  }, true);

  // { names: [], v: [[from][to]], hot?: name }
  kind("chord", (c, d) => {
    const { ink, g } = c, n = d.names.length, tot = d.v.map((r, i) => sum(r) + sum(d.v, (q) => q[i])), all = sum(tot) || 1, R = min(c.w / 2 - 34, c.h / 2 - 14), cx = c.w / 2, cy = c.h / 2, gap = 0.05, k = (TAU - gap * n) / all; let a = -PI / 2;
    const seg = d.names.map((name, i) => { const o = { name, a, b: a + tot[i] * k, at: a }; a = o.b + gap; return o; }), hot = d.hot; const cut = (o, v) => { const s = o.at; o.at += v * k; return [s, o.at]; };
    const list = []; d.v.forEach((r, i) => r.forEach((v, j) => { if (v > 0) list.push({ i, j, v, p: cut(seg[i], v), q: cut(seg[j], v) }); }));
    const lit = (l) => c.on(d.names[l.i]) || c.on(d.names[l.j]), warm = (l) => c.s.over == null && c.s.sel == null && (d.names[l.i] === hot || d.names[l.j] === hot);
    list.sort((x, y) => lit(x) + warm(x) - lit(y) - warm(y)).forEach((l) => { const at = (t) => [cx + cos(t) * (R - 7), cy + sin(t) * (R - 7)]; g.beginPath(); g.arc(cx, cy, R - 7, l.p[0], l.p[1]); g.quadraticCurveTo(cx, cy, ...at(l.q[0])); g.arc(cx, cy, R - 7, l.q[0], l.q[1]); g.quadraticCurveTo(cx, cy, ...at(l.p[0])); g.closePath(); c.fill(warm(l) ? ink.tension : lit(l) ? ink.accent : ink.mid, (warm(l) || lit(l) ? 0.72 : 0.26) * c.p); g.fill(); });
    seg.forEach((o, i) => { const on = c.on(o.name), m = (o.a + o.b) / 2; c.fill(o.name === hot ? ink.tension : on ? ink.fg : ink.accent).wedge(cx, cy, R - 4, R, o.a, o.a + (o.b - o.a) * c.p).paint(); const s = cos(m); c.text(o.name, cx + s * (R + 6), cy + sin(m) * (R + 8), { a: s < -0.2 ? "right" : s > 0.2 ? "left" : "center", c: on ? ink.fg : ink.fg3, m: 60 }); c.arcHit(o.name, o.name + " " + fmt(tot[i]), cx, cy, R * 0.55, R + 12, o.a, o.b); });
  });

  // { series: [{ name, v: [], hot? }], x?: [labels] }
  kind("stream", (c, d) => {
    const { ink } = c, n = d.series[0].v.length, tot = [...Array(n).keys()].map((i) => sum(d.series, (s) => s.v[i])), m = top(tot) || 1, h = c.h - (d.x ? 18 : 0), k = h / m, tone = [ink.grey, ink.deep, ink.accent, ink.mid, ink.ash], base = tot.map((t) => h / 2 - t * k / 2), x = (i) => i / (n - 1) * c.w; let t = 0;
    c.g.save(); c.g.beginPath(); c.g.rect(0, 0, c.w * c.p, h); c.g.clip();
    d.series.forEach((s) => { const up = base.map((y, i) => [x(i), y]), dn = base.map((y, i) => [x(i), y + s.v[i] * k]); s.v.forEach((v, i) => { base[i] += v * k; }); const pts = [...up, ...dn.reverse()], on = c.on(s.name); c.way(pts, 1).fill(s.hot ? ink.tension : tone[t++ % 5], on ? 1 : 0.86).paint(); c.line(on ? ink.fg : ink.bg, 1).stroke(); c.shape(s.name, s.name + ", now " + fmt(s.v[n - 1]), pts); const w = s.v.indexOf(top(s.v)), H0 = s.v[w] * k; if (H0 > 15) c.text(s.name, max(4, min(c.w - 70, x(w))), up[w][1] + H0 / 2, { c: ink.fg, m: 90 }); });
    c.g.restore(); if (d.x) d.x.forEach((l, i) => c.text(l, i / (d.x.length - 1) * c.w, c.h - 6, { a: i ? (i === d.x.length - 1 ? "right" : "center") : "left" }));
  });

  /* ================= TIME: when it happened, whether it is getting worse ================= */

  // { v: [], min?, max?, limit?, below?, unit?, x?: [labels], now?: index }   the part past the limit is hot; after `now` is still to come
  kind("trace", (c, d) => {
    const { ink, g } = c, n = d.v.length, lo = min(d.min == null ? Infinity : d.min, low(d.v), d.limit == null ? Infinity : d.limit), hi = max(d.max == null ? -Infinity : d.max, top(d.v), d.limit == null ? -Infinity : d.limit), h = c.h - (d.x ? 18 : 2), gx = c.w - 44, y = (v) => 6 + (hi - v) / (hi - lo || 1) * (h - 12), x = (i) => i / (n - 1) * gx, pts = d.v.map((v, i) => [x(i), y(v)]);
    c.line(ink.edge); for (let i = 0; i <= 4; i++) c.hair(0, 6 + i / 4 * (h - 12), gx, 6 + i / 4 * (h - 12)); c.text(fmt(hi), c.w, 8, { a: "right" }); c.text(fmt(lo), c.w, h - 6, { a: "right" });
    const cut = d.now == null ? gx : x(d.now); if (d.now != null) c.way(pts).line(ink.fg3, 1.1, 0.8).stroke();
    const run = (col, y0, y1) => { if (y1 <= y0) return; g.save(); g.beginPath(); g.rect(0, y0, min(cut, gx * c.p), y1 - y0); g.clip(); c.way([...pts, [gx, h - 6], [0, h - 6]], 1).fill(col, 0.13).paint(); c.way(pts).line(col, 1.5).stroke(); g.restore(); };
    if (d.limit != null) { const q = y(d.limit); run(d.below ? ink.accent : ink.tension, 0, q); run(d.below ? ink.tension : ink.accent, q, c.h); g.setLineDash([3, 4]); c.line(ink.tension, 1, 0.8).hair(0, q, gx, q); g.setLineDash([]); if (q > 20 && q < h - 18) c.text(fmt(d.limit), c.w, q, { a: "right", c: ink.tension }); } else run(ink.accent, 0, c.h);
    const past = (v) => d.limit != null && (d.below ? v < d.limit : v > d.limit), last = d.now == null ? n - 1 : H.clamp(round(d.now), 0, n - 1), e = pts[last]; if (d.now != null) c.line(ink.fg, 1.2).seg(cut, 0, cut, h); if (c.p > 0.95) c.fill(past(d.v[last]) ? ink.tension : ink.fg).disc(e[0], e[1], 3);
    d.v.forEach((v, i) => { const t = (d.at ? d.at[i] + "  " : "") + fmt(v) + (d.unit || ""); c.hit(i, t, x(i) - gx / n / 2, 0, gx / n, h); if (c.on(i)) { c.line(ink.fg, 1, 0.5).hair(x(i), 0, x(i), h); c.fill(ink.fg).disc(x(i), y(v), 3); } });
    if (d.x) d.x.forEach((l, i) => c.text(l, i / (d.x.length - 1) * gx, c.h - 6, { a: i ? (i === d.x.length - 1 ? "right" : "center") : "left" }));
  });

  // { rows: [[open, high, low, close]], at?: [labels] }   filled accent = up, outline = down
  kind("candles", (c, d) => {
    const { ink, g } = c, n = d.rows.length, lo = low(d.rows, (r) => r[2]), hi = top(d.rows, (r) => r[1]), gx = c.w - 52, st = gx / n, y = (v) => 8 + (hi - v) / (hi - lo || 1) * (c.h - 16), last = d.rows[n - 1][3];
    c.line(ink.edge); for (let i = 0; i <= 3; i++) { const v = lo + (hi - lo) * i / 3; c.hair(0, y(v), gx, y(v)); if (abs(y(v) - y(last)) > 14) c.text(fmt(v), c.w, y(v), { a: "right" }); }
    d.rows.forEach((r, i) => { if (i / n > c.p) return; const x = i * st + st / 2, up = r[3] >= r[0], on = c.on(i), col = on ? ink.fg : up ? ink.accent : ink.grey, a = y(max(r[0], r[3])), b = max(1, y(min(r[0], r[3])) - a), w = max(2, st * 0.62); c.line(col).seg(x, y(r[1]), x, y(r[2])); if (up) c.fill(col).box(x - w / 2, a, w, b); else { c.fill(ink.bg).box(x - w / 2, a, w, b); c.line(col); g.strokeRect(x - w / 2 + 0.5, a + 0.5, w - 1, max(0.5, b - 1)); } c.hit(i, (d.at ? d.at[i] + "  " : "") + "O " + fmt(r[0]) + " H " + fmt(r[1]) + " L " + fmt(r[2]) + " C " + fmt(r[3]), i * st, 0, st, c.h); });
    c.line(ink.accent, 1, 0.7).hair(0, y(last), gx, y(last)); c.fill(ink.accent).box(gx + 2, y(last) - 8, c.w - gx - 2, 16); c.text(fmt(last), c.w - 3, y(last), { a: "right", c: ink.invert });
  });

  // { rows: [{ name, v: [] , hot? }], x?: [labels] }   one line per channel, nearer lines hide the ones behind
  kind("ridges", (c, d) => {
    const { ink } = c, n = d.rows.length, m = top(d.rows, (r) => top(r.v)) || 1, lw = d.rows[0].name && c.w > 260 ? 52 : 0, h = c.h - (d.x ? 18 : 2), amp = min(h * 0.34, h / n * 4), st = (h - amp) / n, w = c.w - lw, set = d.rows.some((r) => r.hot), peak = set ? null : d.rows.reduce((a, b) => (top(b.v) > top(a.v) ? b : a));
    d.rows.forEach((r, i) => { const y = amp + (i + 0.6) * st, hot = r.hot || r === peak, on = c.on(r.name), e = H.clamp(c.p * 1.7 - i / n * 0.7), pts = r.v.map((v, k) => [lw + k / (r.v.length - 1) * w, y - v / m * amp * e]); c.way([...pts, [c.w, y + 2], [lw, y + 2]], 1).fill(ink.bg).paint(); c.way(pts).line(on ? ink.fg : hot ? ink.tension : mix(ink.fg3, ink.fg, i / n * 0.6), on || hot ? 1.5 : 1).stroke(); if (lw && (st > 11 || i % ceil(12 / st) === 0 || on || hot)) c.text(r.name, 0, y - 2, { m: lw - 6, c: on ? ink.fg : hot ? ink.tension : ink.fg3, back: on || hot }); c.hit(r.name, r.name + ", peak " + fmt(top(r.v)), 0, y - st, c.w, st); });
    if (d.x) d.x.forEach((l, i) => c.text(l, lw + i / (d.x.length - 1) * w, c.h - 6, { a: i ? (i === d.x.length - 1 ? "right" : "center") : "left" }));
  });

  // { v: long signal, rows, limit, names?: [per row] }   a long record folded like a drum paper
  kind("drum", (c, d) => {
    const { ink, g } = c, R = d.rows, n = floor(d.v.length / R), lw = d.names ? 44 : 0, st = c.h / R, w = c.w - lw, k = st * 1.5 / (top(d.v, abs) || 1);
    for (let r = 0; r < R; r++) { if (r / R > c.p) break; const y = st * (r + 0.5), v = d.v.slice(r * n, (r + 1) * n), m = top(v, abs), hot = m > d.limit, on = c.on(r); g.beginPath(); v.forEach((q, i) => { const x = lw + i / (n - 1) * w, z = y - q * k; i ? g.lineTo(x, z) : g.moveTo(x, z); }); c.line(on ? ink.fg : hot ? ink.tension : ink.mid, hot ? 1.3 : 1); g.stroke(); if (lw && (st > 11 || r % ceil(12 / st) === 0)) c.text(d.names[r], 0, y, { c: hot ? ink.tension : ink.fg3, m: lw - 6 }); c.hit(r, (d.names ? d.names[r] : "Row " + (r + 1)) + ", peak " + fmt(m), 0, y - st / 2, c.w, st); }
  });

  // { rows: [{ name, v: [signed] }], band, unit?, x? }   folded areas: accent above zero, hot below
  kind("horizon", (c, d) => {
    const { ink, g } = c, n = d.rows.length, h = (c.h - (d.x ? 18 : 0)) / n, lw = min(c.w * 0.26, 96), w = c.w - lw - 48, N = 3;
    d.rows.forEach((r, i) => { const y = i * h, on = c.on(r.name), v = r.v, now = v[v.length - 1]; g.save(); g.beginPath(); g.rect(lw, y + 1, w * c.p, h - 2); g.clip(); c.fill(ink.ash, 0.25).box(lw, y + 1, w, h - 2);
      for (const s of [1, -1]) for (let b = 0; b < N; b++) { const pts = v.map((q, k) => [lw + k / (v.length - 1) * w, y + h - 1 - H.clamp((q * s - b * d.band) / d.band) * (h - 2)]); c.way([[lw, y + h - 1], ...pts, [lw + w, y + h - 1]], 1).fill(s > 0 ? [ink.deep, ink.mid, ink.accent][b] : [ink.hotdeep, ink.hotmid, ink.tension][b]).paint(); }
      g.restore(); c.text(r.name, 0, y + h / 2, { m: lw - 8, c: on ? ink.fg : ink.fg2 }); c.text(signed(now), c.w, y + h / 2, { a: "right", c: now < 0 ? ink.tension : ink.fg }); c.hit(r.name, r.name + " " + signed(low(v)) + " to " + signed(top(v)) + (d.unit || ""), 0, y, c.w, h); });
    if (d.x) d.x.forEach((l, i) => c.text(l, lw + i / (d.x.length - 1) * w, c.h - 6, { a: i ? (i === d.x.length - 1 ? "right" : "center") : "left" }));
  });

  // { tasks: [{ name, a, b, done: 0-1, hot? }], now, from, to, x?: [labels] }
  kind("gantt", (c, d) => {
    const { ink } = c, n = d.tasks.length, lw = min(110, c.w * 0.32), h = c.h - 20, rh = min(28, h / n), w = c.w - lw - 4, x = (t) => lw + H.clamp((t - d.from) / (d.to - d.from)) * w, L = d.x || [];
    L.forEach((l, i) => { const q = lw + i / (L.length - 1) * w; c.line(ink.edge).hair(q, 18, q, 18 + n * rh); c.text(l, q, 7, { a: i ? (i === L.length - 1 ? "right" : "center") : "left" }); });
    d.tasks.forEach((t, i) => { const y = 20 + i * rh + rh / 2, on = c.on(t.name), a = x(t.a), b = a + (x(t.b) - a) * c.p, col = t.hot ? ink.tension : ink.accent; c.line(on ? ink.fg : col, 1); c.g.strokeRect(round(a) + 0.5, round(y) - 4.5, max(2, b - a), 9); c.fill(col, on ? 1 : 0.85).box(a, y - 5, max(0, (b - a) * t.done), 10); c.text(t.name, 0, y, { m: lw - 8, c: on ? ink.fg : t.hot ? ink.tension : ink.fg2 }); c.hit(t.name, t.name + " " + round(t.done * 100) + "%", 0, y - rh / 2, c.w, rh); });
    const q = x(d.now); c.line(ink.fg).hair(q, 16, q, 20 + n * rh); c.fill(ink.fg).way([[q - 3, 14], [q + 4, 14], [q + 0.5, 19]], 1).paint();
  });

  // { v: [column][row 0-1], x?, y?: [labels low to high] }   newest column on the right
  kind("spectro", (c, d) => {
    const { ink } = c, n = d.v.length, m = d.v[0].length, lw = d.y ? 38 : 0, h = c.h - (d.x ? 18 : 0), w = (c.w - lw) / n, q = h / m;
    for (let i = 0; i < n * c.p; i++) for (let j = 0; j < m; j++) { const v = d.v[floor(i)][j]; if (v > 0.03) c.fill(ink.ramp(v)).box(lw + floor(i * w), floor(h - (j + 1) * q), ceil(w), ceil(q)); }
    d.v.forEach((col, i) => { const j = col.indexOf(top(col)); c.hit(i, (d.at ? d.at[i] + "  " : "") + "peak " + (d.y ? d.y[round(j / (m - 1) * (d.y.length - 1))] : j), lw + i * w, 0, w, h); if (c.on(i)) c.line(ink.fg).hair(lw + (i + 0.5) * w, 0, lw + (i + 0.5) * w, h); });
    if (d.y) d.y.forEach((l, i) => c.text(l, 0, max(7, min(h - 6, h - i / (d.y.length - 1) * h)))); if (d.x) d.x.forEach((l, i) => c.text(l, lw + i / (d.x.length - 1) * (c.w - lw), c.h - 6, { a: i ? (i === d.x.length - 1 ? "right" : "center") : "left" }));
  });

  // { bins: [count], x?, hot?: index, per? }   one dot is `per` items
  kind("dots", (c, d) => {
    const { ink } = c, n = d.bins.length, h = c.h - (d.x ? 18 : 0), st = c.w / n, m = top(d.bins) || 1, r = min(st * 0.4, h / m / 2 * 0.86), dy = min(st, h / m);
    d.bins.forEach((b, i) => { const x = (i + 0.5) * st, hot = d.hot === i, on = c.on(i), k = round(b * H.clamp(c.p * 1.6 - i / n * 0.6)); c.fill(hot ? ink.tension : on ? ink.accent : ink.fg); c.g.beginPath(); for (let j = 0; j < k; j++) { const y = h - (j + 0.5) * dy; c.g.moveTo(x + r, y); c.g.arc(x, y, r, 0, TAU); } c.g.fill(); c.hit(i, (d.at ? d.at[i] + ": " : "") + round(b * (d.per || 1)), i * st, 0, st, h); });
    if (d.x) d.x.forEach((l, i) => c.text(l, i / (d.x.length - 1) * c.w, c.h - 6, { a: i ? (i === d.x.length - 1 ? "right" : "center") : "left" }));
  });

  /* ================= STATE: what each unit is doing right now ================= */

  // { items: [{ name, v: 0-1, state?: "ok" | "low" | "fail" | "busy" | "off" }], cols? }
  kind("cells", (c, d) => {
    const { ink, g } = c, n = d.items.length, C = d.cols && c.w / d.cols > 15 ? d.cols : max(1, min(floor(c.w / 16) || 1, ceil(sqrt(n * c.w / c.h / 1.15)))), R = ceil(n / C), w = c.w / C, h = min(c.h / R, w * 1.6);
    d.items.forEach((q, i) => { const x = (i % C) * w + 2, y = floor(i / C) * h + 2, W = w - 4, Q = h - 4, on = c.on(q.name), fail = q.state === "fail", lowv = q.state === "low", f = Q * q.v * H.clamp(c.p * 1.8 - i / n * 0.8);
      if (fail) { c.fill(ink.hotdeep).box(x, y, W, Q); c.hatch(x, y, W, Q, ink.tension); } else if (q.state !== "off") c.fill(lowv ? ink.tension : q.state === "busy" ? ink.accent : ink.mid, 0.9).box(x, y + Q - f, W, f); if (q.state === "busy") c.hatch(x, y + Q - f, W, f, ink.bg);
      c.line(on || c.sel(q.name) ? ink.fg : fail || lowv ? ink.tension : ink.strong, 1); g.strokeRect(round(x) + 0.5, round(y) + 0.5, round(W) - 1, round(Q) - 1); if (W > c.wide(q.name) + 6 && Q > 16) c.text(q.name, x + W / 2, y + 9, { a: "center", c: fail || q.state === "off" ? ink.fg2 : ink.fg, back: fail }); c.hit(q.name, q.name + " " + round(q.v * 100) + "%" + (q.state && q.state !== "ok" ? ", " + q.state : ""), x, y, W, Q); });
  });

  // { rows: [name], cols: [name], v: [[0-1]], hot?: [row, col] }
  kind("matrix", (c, d) => {
    const { ink, g } = c, lw = min(64, top(d.rows, (r) => c.wide(r)) + 8), w = (c.w - lw) / d.cols.length, h = (c.h - 18) / d.rows.length;
    d.rows.forEach((r, i) => { const y = 18 + i * h; if (h > 10) c.text(r, 0, y + h / 2, { m: lw - 6, c: s(i, -1) ? ink.fg : ink.fg3 }); d.cols.forEach((q, j) => { const x = lw + j * w, v = d.v[i][j], id = i * 1000 + j, hot = d.hot && d.hot[0] === i && d.hot[1] === j; c.fill(hot ? ink.tension : ink.ramp(v), H.clamp(c.p * 2 - (i + j) / (d.rows.length + d.cols.length))).box(x + 1, y + 1, w - 2, h - 2); if (c.on(id)) { c.line(ink.fg); g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); } c.hit(id, r + " / " + q + " " + fmt(v), x, y, w, h); }); });
    const every = ceil((top(d.cols, (q) => c.wide(q)) + 6) / w); d.cols.forEach((q, j) => { if (j % every === 0) c.text(q, lw + (j + 0.5) * w, 8, { a: "center", c: s(-1, j) ? ink.fg : ink.fg3 }); });
    function s(i, j) { const o = c.s.over; return o != null && (floor(o / 1000) === i || (i < 0 && o % 1000 === j)); }
  });

  // { text: "00:32", hot? }   digits, colon, dot, minus and space; unlit segments stay visible
  const SEG = { 0: 63, 1: 6, 2: 91, 3: 79, 4: 102, 5: 109, 6: 125, 7: 7, 8: 127, 9: 111, "-": 64, " ": 0, E: 121, A: 119, L: 56, C: 57, F: 113, H: 118, P: 115 };
  kind("segments", (c, d) => {
    const { ink } = c, chars = [...d.text], u = sum(chars, (q) => (/[:.]/.test(q) ? 0.36 : 1)) + (chars.length - 1) * 0.16, W = min(c.w / u, (c.h - 4) * 0.56), Q = W / 0.56, t = max(2, W * 0.13), g = max(1, t * 0.14), col = d.hot ? ink.tension : ink.fg; let x = (c.w - W * u) / 2; const y = (c.h - Q) / 2, m = (Q - t) / 2;
    const bar = (X, Y, L, v) => { const q = t / 2; c.way(v ? [[X, Y + g], [X + q, Y + q + g], [X + q, Y + L - q - g], [X, Y + L - g], [X - q, Y + L - q - g], [X - q, Y + q + g]] : [[X + g, Y], [X + q + g, Y - q], [X + L - q - g, Y - q], [X + L - g, Y], [X + L - q - g, Y + q], [X + q + g, Y + q]], 1).paint(); };
    chars.forEach((q) => { if (q === ":" || q === ".") { c.fill(col); if (q === ":") c.box(x + W * 0.18 - t / 2, y + Q * 0.3, t, t); c.box(x + W * 0.18 - t / 2, q === ":" ? y + Q * 0.62 : y + Q - t, t, t); x += W * 0.52; return; } const b = SEG[q] || 0, l = x + t / 2, r = x + W - t / 2, a = y + t / 2; [[l, a, 0], [r, a, 1], [r, a + m, 1], [l, a + 2 * m, 0], [l, a + m, 1], [l, a, 1], [l, a + m, 0]].forEach(([X, Y, v], i) => { const on = (b >> i) & 1; c.fill(on ? col : ink.ash, on ? 1 : 0.24); bar(X, Y, v ? m : r - l, v); }); x += W * 1.16; });
    c.s.cv.setAttribute("aria-label", d.text);
  });

  // { v, min?, max, warn?, unit?, label? }   the band past `warn` is hot
  kind("gauge", (c, d) => {
    const { ink } = c, lo = d.min || 0, R = min(c.w / 2 - 6, (c.h - 6) / 1.62), cx = c.w / 2, cy = R + 4, A = 150 * D, S = 240 * D, k = (v) => A + H.clamp((v - lo) / (d.max - lo)) * S, hot = d.warn != null && d.v >= d.warn, a = k(lo + (d.v - lo) * c.p);
    for (let i = 0; i <= 48; i++) { const q = A + S * i / 48, big = i % 8 === 0, v = lo + (d.max - lo) * i / 48, red = d.warn != null && v >= d.warn; c.line(q <= a ? (red ? ink.tension : ink.accent) : red ? ink.hotmid : ink.strong, big ? 2 : 1).seg(cx + cos(q) * R * (big ? 0.82 : 0.88), cy + sin(q) * R * (big ? 0.82 : 0.88), cx + cos(q) * R, cy + sin(q) * R); if (big && R > 62) c.text(fmt(v), cx + cos(q) * R * 0.68, cy + sin(q) * R * 0.68, { a: "center", c: red ? ink.tension : ink.fg3 }); }
    c.line(hot ? ink.tension : ink.fg, 3).seg(cx + cos(a) * R * 0.78, cy + sin(a) * R * 0.78, cx + cos(a) * (R + 4), cy + sin(a) * (R + 4));
    c.text(fmt(lo + (d.v - lo) * c.p), cx, cy + R * 0.02, { a: "center", size: max(20, round(R * 0.3)), c: hot ? ink.tension : ink.fg }); c.text((d.label || "") + (d.unit ? " " + d.unit : ""), cx, cy + R * 0.45, { a: "center", m: R * 1.2 }); c.dot("v", fmt(d.v) + (d.unit || "") + (d.warn != null ? ", limit " + fmt(d.warn) : ""), cx, cy, R);
  });

  // { cols: [{ name, v: 0-1 }], n?, warn?: 0-1 }   blocks stacked from the floor; the top block holds the level
  kind("levels", (c, d) => {
    const { ink } = c, n = d.n || 16, w = c.w / d.cols.length, h = (c.h - 18) / n, W = min(w - 4, 34);
    d.cols.forEach((q, i) => { const x = i * w + (w - W) / 2, lit = round(q.v * n * c.p), on = c.on(q.name); for (let j = 0; j < n; j++) { const red = d.warn != null && (j + 1) / n > d.warn, y = (n - 1 - j) * h; c.fill(j >= lit ? ink.ash : red ? ink.tension : j === lit - 1 || on ? ink.fg : ink.accent, j >= lit ? 0.25 : 1).box(x, y, W, max(1, h - 2)); } c.text(q.name, i * w + w / 2, c.h - 6, { a: "center", m: w - 2, c: on ? ink.fg : ink.fg3 }); c.hit(q.name, q.name + " " + round(q.v * 100) + "%", i * w, 0, w, c.h); });
  });

  // { rows: [{ name, v: [0 | 1], hot? }], at?: index }   on and off over time
  kind("logic", (c, d) => {
    const { ink, g } = c, n = d.rows.length, lw = min(84, c.w * 0.3), h = c.h / n, w = c.w - lw;
    d.rows.forEach((r, i) => { const N = r.v.length, st = w / N, a = i * h + h * 0.26, b = i * h + h * 0.76, on = c.on(r.name), bit = (v) => (round(v) ? a : b); c.line(ink.edge).hair(lw, b + 3, c.w, b + 3); g.save(); g.beginPath(); g.rect(lw, i * h, w * c.p, h); g.clip(); r.v.forEach((v, k) => { if (round(v)) c.fill(r.hot ? ink.tension : ink.accent, 0.12).box(lw + k * st, a, st, b - a); }); g.beginPath(); r.v.forEach((v, k) => { const y = round(bit(v)) + 0.5; k ? g.lineTo(lw + k * st, y) : g.moveTo(lw, y); g.lineTo(lw + (k + 1) * st, y); }); c.line(r.hot ? ink.tension : on ? ink.fg : ink.accent, 1.4); g.stroke(); g.restore(); c.text(r.name, 0, i * h + h / 2, { m: lw - 8, c: on ? ink.fg : r.hot ? ink.tension : ink.fg2 }); c.hit(r.name, r.name + ", on " + round(sum(r.v) / N * 100) + "% of the time", 0, i * h, c.w, h); });
    if (d.at != null) { const x = lw + d.at / d.rows[0].v.length * w; c.line(ink.tension, 1.3).hair(x, 0, x, c.h); c.fill(ink.tension).way([[x - 4, 0], [x + 5, 0], [x + 0.5, 6]], 1).paint(); }
  });

  /* ================= SPACE: where it is ================= */

  // Land on a 3 degree grid, one bit a cell, worked out from Natural Earth 1:110m (public domain).
  const LAND = "00000000000000000000000000000000000000000000000000000000000000000001fe0ff800000000000000000000000fe3fffc00d00000180000000000192fc7fff80000002003800000000018bec07ff800000201fff4100003c003cbf83fe0000c0037ffffff8087ffffffae3f80007fcff7ffffffff03ffffffbc1c0600effffffffffffe07fffff8300c0003dfffffffffff5c0083fff83a000022cfffffffffe0400000fffe3f0000209fffffffff80c000007fffbf80005ffffffffffff08000001ffffc00001ffffffffffff00000001ffffc00001ffd7bffffffd00000001ffff800005df877ffffff900000001fffe000007073fbfffff6000000001fffe000007097fbfffffa200000000fffc000003e00fffffff0c000000007ff8000007f98fffffff90000000001f0800000fffef7fffff80000000000f0000001fffff8fffff0000000000060400001ffff7f1fdfc0000000000072080001ffff3e0f1e8000000000001e000003ffffbc0e1f08000000000003000003fffff00607000000000000011d0001fffff80601000000000000003f0000fffff80000040000000000003fe00043fff00008300000000000003fe00001ffe00006e00000000000007ff80001ffc00002688000000000007ffe0000ff800002007000000000007fff0000ff800000c03800000000003fff0000ff800000000000000000001ffe0000ffc80000019000000000000ffe0000ff98000007d8000000000007fe0000ff1000000ff8000000000007fc00007f3000003ffc00000000000ff000007e0000003ffe00000000000ff000007e0000003ffe00000000000fe000003c0000001ffe00000000000fc0000020000000103c00000000001f80000000000000001c02000000001e00000000000000000002000000000c00000000000000000004000000001c000000000000000000080000000018000000000000000000000000000018000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000004000000000f01fffff800000000000e000002efffefffffffc00000102f4f0001fffffffffffffff0001ffffff8001fffffffffffffffe0023fffffc01c3fffffffffffffffc0007fffffff3fffffffffffffffffe0ffdfffffffffffffffffffffffffffffffffffffffffffffffffffffffff";
  const land = []; for (let j = 0; j < 60; j++) for (let i = 0; i < 120; i++) if ((parseInt(LAND[j * 30 + (i >> 2)], 16) >> (3 - (i & 3))) & 1) { const la = 88.5 - j * 3; if (la > -78 && i % round(1 / max(0.2, cos(la * D))) === 0) land.push([la, i * 3 - 178.5]); }
  const vec = ([la, lo]) => [cos(la * D) * sin(lo * D), sin(la * D), cos(la * D) * cos(lo * D)];
  // { places: [{ name, at: [lat, lon] }], routes: [{ name, from, to, done?: 0-1, hot? }], lat?, lon?, spin? }
  kind("globe", (c, d, m) => {
    const { ink, g } = c, R = min(c.w, c.h) / 2 - 12, cx = c.w / 2, cy = c.h / 2, P = Object.fromEntries(d.places.map((p) => [p.name, vec(p.at)]));
    const want = c.s.sel != null && d.routes.find((r) => r.name === c.s.sel); let lat = d.lat || 20, lon = d.lon || 0; if (want) { const a = P[want.from], b = P[want.to], q = a.map((v, i) => v + b[i]), l = hypot(...q) || 1; lat = Math.asin(q[1] / l) / D * 0.8; lon = atan2(q[0], q[2]) / D; }
    if (m.lon == null || c.still) { m.lon = lon; m.lat = lat; } const dl = ((lon - m.lon + 540) % 360) - 180, dt = m.ms ? min(0.05, (c.ms - m.ms) / 1000) : 0; m.ms = c.ms; m.lon += dl * (1 - Math.exp(-3.4 * dt)); m.lat += (lat - m.lat) * (1 - Math.exp(-3.4 * dt)); m.go = abs(dl) > 0.05 || abs(lat - m.lat) > 0.05;
    const sl = sin(m.lon * D), cl = cos(m.lon * D), sp = sin(m.lat * D), cp = cos(m.lat * D), pj = ([x, y, z], k = 1) => { const X = x * cl - z * sl, Z = x * sl + z * cl; return [cx + X * R * k, cy - (y * cp - Z * sp) * R * k, y * sp + Z * cp]; };
    c.line(ink.strong).ring(cx, cy, R); c.line(ink.border).ring(cx, cy, R + 7); for (let i = 0; i < 72; i++) { const a = i * 5 * D, l = i % 18 ? 3 : 8; c.line(i % 18 ? ink.border : ink.accent).seg(cx + cos(a) * (R + 7), cy + sin(a) * (R + 7), cx + cos(a) * (R + 7 - l), cy + sin(a) * (R + 7 - l)); }
    const arc = (f, n) => { g.beginPath(); let up = true; for (let i = 0; i <= n; i++) { const q = pj(f(i / n)); if (q[2] < 0) up = true; else { up ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); up = false; } } g.stroke(); };
    c.line(ink.border, 1, 0.8); for (let i = -60; i <= 60; i += 30) arc((t) => vec([i, t * 360]), 60); for (let i = 0; i < 360; i += 30) arc((t) => vec([t * 180 - 90, i]), 30);
    const s = max(1.3, R / 120); for (const l of land) { const q = pj(l.v || (l.v = vec(l))); if (q[2] > 0) c.fill(ink.mid, (0.5 + q[2] * 0.5) * c.p).box(q[0] - s / 2, q[1] - s / 2, s, s); }
    const ends = new Set();
    for (const pass of [0, 1]) d.routes.forEach((r) => {
      const on = c.on(r.name), lit = on || r.hot; if (lit !== !!pass) return; const a = P[r.from], b = P[r.to], w = Math.acos(H.clamp(sum(a, (v, i) => v * b[i]), -1, 1)) || 0.001, at = (t) => { const k = 1 + sin(t * PI) * w * 0.045, u = sin((1 - t) * w) / sin(w) * k, v = sin(t * w) / sin(w) * k; return a.map((q, i) => q * u + b[i] * v); }, pts = []; for (let i = 0; i <= 40; i++) { const q = pj(at(i / 40)); if (q[2] > -0.05) pts.push(q); }
      const col = r.hot ? ink.tension : on ? ink.fg : ink.accent; c.line(col, lit ? 1 : 0.8, lit ? 0.5 : 0.35); arc(at, 40); if (r.done != null) { c.line(col, lit ? 2.2 : 1.2); arc((t) => at(t * r.done * c.p), 40); const q = pj(at(r.done * c.p)); if (q[2] > 0) { c.fill(r.hot ? ink.tension : ink.fg).disc(q[0], q[1], lit ? 3.5 : 2); if (lit) c.line(col).ring(q[0], q[1], 8); c.dot(r.name, r.name + " " + r.from + " > " + r.to + " " + round(r.done * 100) + "%", q[0], q[1], 9); } } if (lit) { ends.add(r.from); ends.add(r.to); } if (pts.length > 1) c.shape(r.name, r.name + " " + r.from + " > " + r.to + (r.done != null ? " " + round(r.done * 100) + "%" : ""), pts, 9);
    });
    d.places.forEach((p) => { const q = pj(P[p.name]); if (q[2] < 0) return; const lit = ends.has(p.name); c.fill(lit ? ink.fg : ink.fg3).disc(q[0], q[1], lit ? 2.5 : 1.6); if (lit || (R > 150 && q[2] > 0.35)) c.text(p.name, q[0] + 7, q[1] - 8, { c: lit ? ink.fg : ink.fg3, back: lit }); });
    if (m.go) H.wake(); c.s.dirty = c.s.dirty || m.go;
  });

  // { blips: [{ name, deg, r: 0-1, hot? }], rings?: [label], sweep? }   blips fade until the beam returns
  kind("radar", (c, d) => {
    const { ink, g } = c, R = min(c.w, c.h) / 2 - 14, cx = c.w / 2, cy = c.h / 2, a = c.still ? -60 : c.ms * 0.045 % 360;
    c.line(ink.border); for (let i = 1; i <= 4; i++) { c.ring(cx, cy, R * i / 4); if (R > 60 && d.rings && d.rings[i - 1]) c.text(d.rings[i - 1], cx + 4, cy - R * i / 4 + 8); } c.seg(cx - R, cy, cx + R, cy).seg(cx, cy - R, cx, cy + R); for (let i = 0; i < 72; i++) { const q = i * 5 * D; c.line(i % 6 ? ink.border : ink.strong).seg(cx + cos(q) * R, cy + sin(q) * R, cx + cos(q) * (R + (i % 6 ? 3 : 6)), cy + sin(q) * (R + (i % 6 ? 3 : 6))); }
    for (let i = 0; i < 26; i++) { const q = (a - 90 - i * 2) * D; c.fill(ink.accent, 0.2 * (1 - i / 26)); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, q - 2.2 * D, q); g.closePath(); g.fill(); } c.line(ink.accent, 1.4).seg(cx, cy, cx + cos((a - 90) * D) * R, cy + sin((a - 90) * D) * R);
    d.blips.forEach((b) => { const q = (b.deg - 90) * D, x = cx + cos(q) * R * b.r, y = cy + sin(q) * R * b.r, on = c.on(b.name), age = ((a - b.deg) % 360 + 360) % 360 / 360, al = c.still || on || b.hot ? 1 : 1 - age * 0.65, col = b.hot ? ink.tension : on ? ink.fg : ink.accent; c.fill(col, al).box(x - 2.5, y - 2.5, 5, 5); if (on || b.hot) { c.line(col); g.strokeRect(round(x) - 7.5, round(y) - 7.5, 15, 15); } if (R > 80 || on || b.hot) c.text(b.name, x + 11, y, { c: col, al, back: on }); c.dot(b.name, b.name + " bearing " + round(b.deg) + ", " + round(b.r * 100) + "% range", x, y, 9); });
  }, true);

  // { z: [row][col], levels?, path?: [[x, y] 0-1], marks?: [{ name, x, y, hot? }], area?: [[x, y]] }
  kind("contour", (c, d) => {
    const { ink, g } = c, R = d.z.length - 1, C = d.z[0].length - 1, f = d.z.flat(), lo = low(f), hi = top(f), N = d.levels || 9, sx = c.w / C, sy = c.h / R;
    c.fill(ink.deep, 0.22).box(0, 0, c.w, c.h); c.line(ink.border, 1, 0.6); for (let i = 1; i < 8; i++) c.hair(c.w * i / 8, 0, c.w * i / 8, c.h).hair(0, c.h * i / 8, c.w, c.h * i / 8);
    for (let n = 1; n <= N; n++) { const L = lo + (hi - lo) * n / (N + 1); g.beginPath(); for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const v = [d.z[j][i], d.z[j][i + 1], d.z[j + 1][i + 1], d.z[j + 1][i]], q = [], e = (a, b, x0, y0, x1, y1) => { if ((v[a] > L) !== (v[b] > L)) { const t = (L - v[a]) / (v[b] - v[a]); q.push((i + x0 + (x1 - x0) * t) * sx, (j + y0 + (y1 - y0) * t) * sy); } }; e(0, 1, 0, 0, 1, 0); e(1, 2, 1, 0, 1, 1); e(2, 3, 1, 1, 0, 1); e(3, 0, 0, 1, 0, 0); for (let k = 0; k + 3 < q.length; k += 4) { g.moveTo(q[k], q[k + 1]); g.lineTo(q[k + 2], q[k + 3]); } } c.line(n % 4 ? ink.mid : ink.accent, 1, (n % 4 ? 0.6 : 0.8) * H.clamp(c.p * 2 - n / N)); g.stroke(); }
    const xy = (p) => [p[0] * c.w, p[1] * c.h]; if (d.area) { const q = d.area.map(xy); c.way(q, 1).fill(ink.tension, 0.12).paint(); g.save(); c.way(q, 1); g.clip(); c.hatch(0, 0, c.w, c.h, mix(ink.bg, ink.tension, 0.45)); g.restore(); c.way(q, 1).line(ink.tension, 1.4).stroke(); }
    if (d.path) { const q = d.path.map(xy); if (d.go != null) { g.setLineDash([5, 5]); c.way(q).line(ink.fg2, 1.3, 0.8).stroke(); g.setLineDash([]); } const n = max(0.001, (q.length - 1) * c.p * (d.go == null ? 1 : H.clamp(d.go))), k = floor(n), t = n - k, cut = q.slice(0, k + 1); if (q[k + 1]) cut.push([q[k][0] + (q[k + 1][0] - q[k][0]) * t, q[k][1] + (q[k + 1][1] - q[k][1]) * t]); c.way(cut).line(ink.bg, 5, 0.7).stroke(); c.line(ink.fg, 1.6).stroke(); c.fill(ink.fg).disc(...cut[cut.length - 1], 3); }
    (d.marks || []).forEach((m) => { const [x, y] = xy([m.x, m.y]), on = c.on(m.name), col = m.hot ? ink.tension : on ? ink.fg : ink.accent; c.line(col, 1.4).ring(x, y, 5); c.fill(col).disc(x, y, 1.6); c.text(m.name, x + 10, y, { c: m.hot ? ink.tension : ink.fg, back: true }); c.dot(m.name, m.name + (m.v != null ? " " + m.v : ""), x, y, 11); });
  });

  // Isometric helpers shared by blocks and towers.
  const iso = (c, n, m, zh) => { const u = min(c.w / (n + m), (c.h - zh) / ((n + m) / 2)) , ox = c.w / 2 + (m - n) * u / 2, oy = zh + (c.h - zh - (n + m) * u / 2) / 2; return { u, at: (x, y, z) => [ox + (x - y) * u, oy + (x + y) * u / 2 - z] }; };
  // { z: [row][col], mark?: [row, col], label?, unit? }   a height field in blocks; the marked block is hot
  kind("blocks", (c, d) => {
    const { ink } = c, R = d.z.length, C = d.z[0].length, f = d.z.flat(), lo = low(f), hi = top(f), zh = min(c.h * 0.34, 90), { at } = iso(c, R, C, zh); let tip = null;
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const v = (d.z[j][i] - lo) / (hi - lo || 1), z = 4 + v * (zh - 6) * H.clamp(c.p * 1.8 - (i + j) / (R + C) * 0.8), id = j * 1000 + i, hot = d.mark && d.mark[0] === j && d.mark[1] === i, on = c.on(id), col = hot ? ink.tension : on ? ink.fg : v < 0.08 ? ink.ash : mix(ink.deep, ink.accent, v * 0.9), q = [at(i, j, z), at(i + 1, j, z), at(i + 1, j + 1, z), at(i, j + 1, z)], l = [q[3], q[2], at(i + 1, j + 1, 0), at(i, j + 1, 0)], r = [q[2], q[1], at(i + 1, j, 0), at(i + 1, j + 1, 0)];
      c.way(l, 1).fill(mix(ink.bg, col, 0.45)).paint(); c.way(r, 1).fill(mix(ink.bg, col, 0.28)).paint(); c.way(q, 1).fill(col).paint(); if (R * C < 500) { c.line(ink.bg, 0.6, 0.8); c.stroke(); } if (hot) tip = at(i + 0.5, j + 0.5, z); c.shape(id, (d.rowNames ? d.rowNames[j] : "Row " + (j + 1)) + " / " + (d.colNames ? d.colNames[i] : i + 1) + " " + fmt(d.z[j][i]) + (d.unit || ""), q); }
    if (tip && d.label) { c.line(ink.tension).seg(tip[0], tip[1], tip[0], 14); c.text(d.label, tip[0] + 6, 9, { c: ink.tension, back: true }); }
  });

  // { items: [{ name, x, y, v, hot? }], unit? }   x and y are 0-1 on the floor, v is the height
  kind("towers", (c, d) => {
    const { ink, g } = c, zh = c.h * 0.42, { u, at } = iso(c, 10, 10, zh), m = top(d.items, (i) => i.v) || 1, rx = u * 0.62, ry = rx / 2; let tip = null;
    c.line(ink.border); for (let i = 0; i <= 10; i += 2) { c.seg(...at(i, 0, 0), ...at(i, 10, 0)); c.seg(...at(0, i, 0), ...at(10, i, 0)); }
    [...d.items].sort((a, b) => a.x + a.y - b.x - b.y).forEach((i, k) => { const [x, y] = at(i.x * 10, i.y * 10, 0), z = max(2, i.v / m * (zh - 16) * H.clamp(c.p * 1.6 - k / d.items.length * 0.6)), on = c.on(i.name), col = i.hot ? ink.tension : on ? ink.fg : ink.grey; c.fill(mix(ink.bg, col, 0.5)); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI); g.lineTo(x - rx, y - z); g.lineTo(x + rx, y - z); g.closePath(); g.fill(); c.fill(mix(ink.bg, col, 0.32)).box(x, y - z, rx * 0.98, z); c.fill(col); g.beginPath(); g.ellipse(x, y - z, rx, ry, 0, 0, TAU); g.fill(); if (i.hot || on) tip = tip && !on ? tip : [x, y - z, i, on]; c.hit(i.name, i.name + " " + fmt(i.v) + (d.unit || ""), x - rx, y - z - ry, rx * 2, z + ry * 2); });
    if (tip) { const col = tip[2].hot ? ink.tension : ink.fg; c.lead(tip[0], tip[1], tip[2].name, fmt(tip[2].v) + (d.unit || ""), col, 18); }
  });

  // { centre, bodies: [{ name, r: 0-1, turn: 0-1, hot? }] }   turn = how far through its cycle; due at the marker
  kind("orbit", (c, d) => {
    const { ink, g } = c, rx = c.w / 2 - 10, ry = min(c.h / 2 - 12, rx * 0.62), cx = c.w / 2, cy = c.h / 2, sq = ry / rx; c.line(ink.strong, 1); g.setLineDash([2, 4]); c.seg(cx, cy - ry - 6, cx, cy); g.setLineDash([]); if (d.due) c.text(d.due, cx + 6, 7);
    c.fill(ink.tension, 0.18).disc(cx, cy, 13); c.fill(ink.tension).disc(cx, cy, 7);
    d.bodies.forEach((b) => { const R = rx * (0.2 + 0.8 * b.r), on = c.on(b.name), a = -PI / 2 + TAU * b.turn * c.p, x = cx + cos(a) * R, y = cy + sin(a) * R * sq, col = b.hot ? ink.tension : on ? ink.fg : ink.accent; c.line(ink.deep, 1); g.beginPath(); g.ellipse(cx, cy, R, R * sq, 0, 0, TAU); g.stroke(); c.line(col, on || b.hot ? 1.8 : 1.2); g.beginPath(); g.ellipse(cx, cy, R, R * sq, 0, -PI / 2, a); g.stroke(); c.fill(col).disc(x, y, 3.5); if (c.w > 200 || on) c.text(b.name, x + (x + 14 + c.wide(b.name) > c.w ? -9 : 9), y - 8, { a: x + 14 + c.wide(b.name) > c.w ? "right" : "left", c: b.hot ? ink.tension : on ? ink.fg : ink.fg2, back: true }); c.dot(b.name, b.name + " " + round(b.turn * 100) + "% of its cycle", x, y, 11); });
    if (d.centre && c.w > 200) c.text(d.centre, cx, cy + 22, { a: "center", back: true });
  });

  // { z: [near to far][left to right], path?: [column per row], unit? }   looking along the ground
  kind("mesh", (c, d) => {
    const { ink, g } = c, R = d.z.length, C = d.z[0].length, hi = top(d.z.flat()) || 1, hz = c.h * 0.36, at = (i, j, v) => { const t = j / (R - 1), k = 1 / (1 + t * 3.4), y = hz + (c.h - hz) * (k - 1 / 4.4) / (1 - 1 / 4.4); return [c.w / 2 + (i / (C - 1) - 0.5) * c.w * 1.9 * (0.2 + 0.8 * k), y - v / hi * c.h * 0.34 * (0.25 + k * 0.75) * c.p]; };
    for (let j = R - 1; j >= 0; j--) { const pts = d.z[j].map((v, i) => at(i, j, v)), al = 1 - j / R * 0.7; c.way([...pts, [pts[C - 1][0], c.h + 2], [pts[0][0], c.h + 2]], 1).fill(ink.bg, 0.9).paint(); if (j) { c.line(ink.mid, 1, al * 0.45); g.beginPath(); d.z[j].forEach((v, i) => { if (i % 2) return; const a = at(i, j, v), b = at(i, j - 1, d.z[j - 1][i]); g.moveTo(...a); g.lineTo(...b); }); g.stroke(); } c.way(pts).line(c.on(j) ? ink.fg : ink.accent, 1, c.on(j) ? 1 : al * 0.8).stroke(); }
    if (d.path) { const pts = d.path.map((i, j) => { const a = floor(i), t = i - a, z = d.z[j]; return at(i, j, z[a] + ((z[a + 1] == null ? z[a] : z[a + 1]) - z[a]) * t); }), n = max(2, round(pts.length * c.p)); c.way(pts.slice(0, n)).line(ink.bg, 5, 0.6).stroke(); c.line(ink.tension, 2).stroke(); const e = pts[n - 1]; c.fill(ink.tension).disc(e[0], e[1], 3); }
    d.z.forEach((r, j) => { const y = at(0, j, 0)[1], n = j + 1 < R ? at(0, j + 1, 0)[1] : y - 6; c.hit(j, (d.names ? d.names[j] : "Slice " + (j + 1)) + ", highest " + fmt(top(r)) + (d.unit || ""), 0, n, c.w, y - n); });
  });

  /* ================= RELATIONS: what is connected to what ================= */

  // { nodes: [{ name, x, y, v?: 0-1, hot? }], links: [[i, j]] }   x and y are 0-1; v fills the node like a clock
  kind("network", (c, d) => {
    const { ink } = c, r = min(13, min(c.w, c.h) * 0.05), P = d.nodes.map((n) => [r + 6 + n.x * (c.w - 2 * r - 12), r + 6 + n.y * (c.h - 2 * r - 26)]), act = d.nodes.findIndex((n) => c.on(n.name)), near = new Set(act < 0 ? [] : d.links.flatMap((l) => (l[0] === act ? [l[1]] : l[1] === act ? [l[0]] : [])));
    for (const pass of [0, 1]) d.links.forEach(([i, j]) => { const on = i === act || j === act, hot = d.nodes[i].hot && d.nodes[j].hot; if ((on || hot) !== !!pass) return; const a = P[i], b = P[j]; c.line(on ? ink.fg : hot ? ink.tension : ink.strong, on || hot ? 1.5 : 1).seg(a[0], a[1], a[0] + (b[0] - a[0]) * c.p, a[1] + (b[1] - a[1]) * c.p); });
    d.nodes.forEach((n, i) => { const [x, y] = P[i], on = i === act, col = n.hot ? ink.tension : ink.accent, q = r * (on ? 1.15 : 1); c.fill(n.hot ? ink.hotdeep : ink.deep).disc(x, y, q); if (n.v != null) c.fill(col).wedge(x, y, 0, q, -PI / 2, -PI / 2 + TAU * n.v * c.p).paint(); c.fill(ink.bg).disc(x, y, q * 0.34); c.line(on || near.has(i) ? ink.fg : col, 1).ring(x, y, q); c.text(n.name, x, y + r + 9, { a: "center", c: on ? ink.fg : n.hot ? ink.tension : ink.fg3, back: true }); c.dot(n.name, n.name + (n.v != null ? " " + round(n.v * 100) + "%" : ""), x, y, r + 3); });
  });

  // { layers: [[name]], path?: [index per layer], titles? }   every option, and the one taken
  kind("layers", (c, d) => {
    const { ink } = c, n = d.layers.length, padX = min(64, c.w * 0.14), P = d.layers.map((l, i) => l.map((_, j) => [padX + i / (n - 1) * (c.w - 2 * padX), 26 + (j + 0.5) / l.length * (c.h - 34)])), path = d.path || [];
    let act = null; d.layers.forEach((l, i) => l.forEach((q, j) => { if (c.on(q)) act = [i, j]; })); c.line(ink.strong, 1, 0.55);
    for (let i = 0; i < n - 1; i++) P[i].forEach((a, j) => P[i + 1].forEach((b, k) => { const on = act && ((act[0] === i && act[1] === j) || (act[0] === i + 1 && act[1] === k)); c.line(on ? ink.accent : ink.strong, 1, on ? 0.9 : 0.4).seg(...a, ...b); }));
    if (path.length) { const q = path.map((j, i) => P[i][j]), m = (q.length - 1) * c.p, k = floor(m), cut = q.slice(0, k + 1); if (q[k + 1]) cut.push([q[k][0] + (q[k + 1][0] - q[k][0]) * (m - k), q[k][1] + (q[k + 1][1] - q[k][1]) * (m - k)]); c.way(cut).line(ink.tension, 2.4).stroke(); }
    d.layers.forEach((l, i) => { if (d.titles && c.w > 200) c.text(d.titles[i], P[i][0][0], 8, { a: "center" }); l.forEach((q, j) => { const [x, y] = P[i][j], hit = path[i] === j, on = c.on(q); c.fill(hit ? ink.tension : on ? ink.fg : ink.grey).disc(x, y, hit || on ? 5 : 4); if (hit || on || (l.length < 6 && c.w > 200)) c.text(q, x, y + 13, { a: "center", c: hit ? ink.tension : on ? ink.fg : ink.fg3, back: true, m: c.w / n }); c.dot(q, q, x, y, 11); }); });
  });

  // { names: [], links: [[i, j, v]], hot?: name }   order on a line, arcs for the pairs
  kind("arcs", (c, d) => {
    const { ink, g } = c, n = d.names.length, y = c.h - 24, x = (i) => 10 + i / (n - 1) * (c.w - 20), m = top(d.links, (l) => l[2]) || 1, act = d.names.findIndex((q) => c.on(q)), hi = act >= 0 ? act : d.names.indexOf(d.hot), k = min(1, y * 2 / (c.w - 20) * 1.0), wide = top(d.names, (q) => c.wide(q)) + 6, every = ceil(wide / ((c.w - 20) / (n - 1)));
    for (const pass of [0, 1]) d.links.forEach(([i, j, v]) => { const on = i === hi || j === hi; if (on !== !!pass) return; const a = x(min(i, j)), b = x(max(i, j)), r = (b - a) / 2; c.line(on ? (act >= 0 ? ink.fg : ink.tension) : ink.accent, 0.8 + v / m * 2.6, on ? 1 : 0.38); g.beginPath(); g.ellipse((a + b) / 2, y, r, r * k * 0.97, 0, PI, PI + PI * c.p); g.stroke(); });
    const deg = d.names.map((_, i) => sum(d.links, (l) => (l[0] === i || l[1] === i ? l[2] : 0))), M = top(deg) || 1; d.names.forEach((q, i) => { const on = i === hi; c.fill(on ? (act >= 0 ? ink.fg : ink.tension) : ink.fg2).disc(x(i), y, 2 + 3 * deg[i] / M); if (on || (i % every === 0 && (hi < 0 || abs(x(i) - x(hi)) > wide))) c.text(q, x(i), c.h - 7, { a: "center", c: on ? ink.fg : ink.fg3 }); c.hit(q, q + ", " + fmt(deg[i]) + " in " + d.links.filter((l) => l[0] === i || l[1] === i).length + " links", x(i) - (c.w - 20) / (n - 1) / 2, y - 22, (c.w - 20) / (n - 1), 46); });
  });

  // { axes: [{ name, min, max }], rows: [{ name, v: [], hot? }] }   one line per item across every measure
  kind("parallel", (c, d) => {
    const { ink } = c, n = d.axes.length, x = (i) => 22 + i / (n - 1) * (c.w - 44), y = (i, v) => 22 + (1 - H.clamp((v - d.axes[i].min) / (d.axes[i].max - d.axes[i].min || 1))) * (c.h - 44), any = c.s.over != null || c.s.sel != null;
    for (const pass of [0, 1]) d.rows.forEach((r) => { const on = c.on(r.name), lit = on || r.hot; if (!!lit !== !!pass) return; const pts = r.v.map((v, i) => [x(i), y(i, v)]); c.g.save(); c.g.beginPath(); c.g.rect(0, 0, c.w * c.p, c.h); c.g.clip(); c.way(pts).line(on ? ink.fg : r.hot ? ink.tension : ink.accent, on ? 2 : 1, on ? 1 : any ? 0.25 : r.hot ? 0.75 : 0.42).stroke(); c.g.restore(); c.shape(r.name, r.name + " " + r.v.map(fmt).join(" / "), pts, 7); });
    d.axes.forEach((a, i) => { c.line(ink.strong).hair(x(i), 18, x(i), c.h - 18); const o = { a: i ? (i === n - 1 ? "right" : "center") : "left", back: true }, X = i ? (i === n - 1 ? c.w : x(i)) : 0; c.text(a.name, X, 7, { ...o, c: ink.fg2, m: c.w / n }); c.text(fmt(a.min), X, c.h - 7, o); });
  });

  // { axes: [name], max?, rows: [{ name, v: [], hot? }] }
  kind("profile", (c, d) => {
    const { ink } = c, n = d.axes.length, R = min(c.w / 2 - 46, c.h / 2 - 18), cx = c.w / 2, cy = c.h / 2 + 2, m = d.max || top(d.rows, (r) => top(r.v)), at = (i, r) => [cx + cos(-PI / 2 + i / n * TAU) * r, cy + sin(-PI / 2 + i / n * TAU) * r];
    for (let k = 1; k <= 4; k++) c.way(d.axes.map((_, i) => at(i, R * k / 4)), 1).line(k === 4 ? ink.strong : ink.border).stroke(); d.axes.forEach((a, i) => { c.line(ink.border).seg(cx, cy, ...at(i, R)); const [x, y] = at(i, R + 10), s = cos(-PI / 2 + i / n * TAU); c.text(a, x, y, { a: s < -0.1 ? "right" : s > 0.1 ? "left" : "center" }); });
    [...d.rows].sort((a, b) => (c.on(a.name) || a.hot ? 1 : 0) - (c.on(b.name) || b.hot ? 1 : 0)).forEach((r) => { const pts = r.v.map((v, i) => at(i, R * H.clamp(v / m) * c.p)), col = c.on(r.name) ? ink.fg : r.hot ? ink.tension : ink.accent; c.way(pts, 1).fill(col, r.hot || c.on(r.name) ? 0.24 : 0.1).paint(); c.line(col, r.hot || c.on(r.name) ? 1.8 : 1).stroke(); if (r.hot || c.on(r.name)) { c.fill(col); pts.forEach((p) => c.disc(p[0], p[1], 2)); } c.shape(r.name, r.name + " " + r.v.map(fmt).join(" / "), pts); });
  });

  // { root: { name, hot?, kids?: [] } }   elbows from left to right; a hot leaf lights the way back to the root
  kind("tree", (c, d) => {
    const { ink, g } = c, leaves = []; let deep = 0; (function walk(n, k) { deep = max(deep, k); if (n.kids && n.kids.length) n.kids.forEach((q) => walk(q, k + 1)); else leaves.push(n); })(d.root, 0);
    const lab = min(120, c.w * (c.w < 160 ? 0.46 : 0.3)), h = c.h / leaves.length, sx = (c.w - lab - 6) / (deep || 1); let li = 0; const nodes = [], hotIn = (n) => n.hot || (n.kids || []).some(hotIn), onIn = (n) => c.on(n.name) || (n.kids || []).some(onIn);
    const place = (n, k) => { const kids = (n.kids || []).map((q) => place(q, k + 1)), o = { n, kids, x: 4 + k * sx, y: kids.length ? sum(kids, (q) => q.y) / kids.length : (li++ + 0.5) * h, hot: hotIn(n), on: onIn(n) }; nodes.push(o); return o; }; place(d.root, 0);
    for (const pass of [0, 1]) nodes.forEach((o) => o.kids.forEach((q) => { const lit = q.hot || q.on; if (!!lit !== !!pass) return; const mx = o.x + (q.x - o.x) * 0.5; c.line(q.on ? ink.fg : q.hot ? ink.tension : ink.mid, lit ? 1.6 : 1, H.clamp(c.p * 2 - o.x / c.w)); g.beginPath(); g.moveTo(o.x, o.y); g.lineTo(mx, o.y); g.lineTo(mx, q.y); g.lineTo(q.x, q.y); g.stroke(); }));
    nodes.forEach((o) => { const col = o.on ? ink.fg : o.hot ? ink.tension : ink.accent; c.fill(col).box(o.x - 2, o.y - 2, 5, 5); const leaf = !o.kids.length; if (leaf || sx > 46) c.text(o.n.name, leaf ? o.x + 8 : max(0, o.x - 2), leaf ? o.y : o.y - 9, { c: o.on ? ink.fg : o.hot ? ink.tension : leaf ? ink.fg2 : ink.fg3, m: leaf ? c.w - o.x - 8 : sx * 0.9, back: !leaf }); c.hit(o.n.name, o.n.name + (o.n.v != null ? " " + o.n.v : ""), o.x - 6, o.y - max(8, h / 2), leaf ? c.w - o.x + 6 : 30, max(16, h)); });
  });

  // { poles: [{ name, x, y, q }], probe?: [x, y] }   lines run from what gives (+) to what takes (-)
  kind("field", (c, d) => {
    const { ink } = c, P = d.poles.map((p) => ({ ...p, X: 16 + p.x * (c.w - 32), Y: 16 + p.y * (c.h - 32) })), m = top(P, (p) => abs(p.q)) || 1, sc = 1;
    c.line(ink.border, 1, 0.5); for (let i = 1; i < 8; i++) c.hair(c.w * i / 8, 0, c.w * i / 8, c.h).hair(0, c.h * i / 8, c.w, c.h * i / 8);
    P.filter((p) => p.q > 0).forEach((p) => { const n = max(4, round(18 * p.q / m)); for (let k = 0; k < n; k++) { const a = TAU * (k + 0.5) / n; let x = p.X + cos(a) * 7, y = p.Y + sin(a) * 7, end = null; const pts = [[x, y]]; for (let s = 0; s < 420 * c.p && !end; s++) { let u = 0, v = 0; for (const o of P) { const dx = x - o.X, dy = y - o.Y, r2 = dx * dx + dy * dy, f = o.q / (r2 * sqrt(r2) + 1); u += dx * f; v += dy * f; if (o.q < 0 && r2 < 49) end = o; } const l = hypot(u, v) || 1; x += u / l * 3.5 * sc; y += v / l * 3.5 * sc; if (x < -60 || y < -60 || x > c.w + 60 || y > c.h + 60) break; pts.push([x, y]); } const on = c.on(p.name) || (end && c.on(end.name)); c.way(pts).line(on ? ink.fg : end && end.hot ? ink.tension : ink.accent, on ? 1.4 : 1, on ? 0.95 : 0.55).stroke(); } });
    P.forEach((p) => { const col = p.hot ? ink.tension : p.q > 0 ? ink.fg : ink.accent, r = 4 + 5 * abs(p.q) / m; c.fill(ink.bg).disc(p.X, p.Y, r + 3); c.line(col, 1.5).ring(p.X, p.Y, r); if (p.q > 0) c.fill(col).disc(p.X, p.Y, r * 0.5); c.text(p.name + " " + signed(p.q), p.X + r + 6, p.Y, { c: p.hot ? ink.tension : ink.fg, back: true }); c.dot(p.name, p.name + " " + signed(p.q), p.X, p.Y, 13); });
  });

  /* ================= MORE COMPARE AND SHARE ================= */

  // { v: [], hot?: index, x?, at?: [labels], line?: [], ghost?: [], limit?, unit? }   plain columns, one of them hot
  kind("bars", (c, d) => {
    const { ink } = c, n = d.v.length, h = c.h - (d.x ? 16 : 0), m = max(top(d.v), d.limit || 0, d.ghost ? top(d.ghost) : 0, d.line ? top(d.line) : 0) || 1, st = c.w / n, W = max(1, st - (st > 6 ? 3 : 1)), y = (v) => h - v / m * (h - 4);
    d.v.forEach((v, i) => { const q = (h - y(v)) * H.clamp(c.p * 1.6 - i / n * 0.6), on = c.on(i), hot = d.hot === i || (d.limit != null && v > d.limit); c.fill(hot ? ink.tension : on ? ink.fg : ink.mid).box(i * st, h - q, W, q); if (st > 6) c.fill(hot ? ink.tension : ink.accent).box(i * st, h - q, W, 1.5); c.hit(i, (d.at ? d.at[i] + "  " : "") + fmt(v) + (d.unit || ""), i * st, 0, st, h); });
    if (d.ghost) d.ghost.forEach((v, i) => { c.line(ink.fg3, 1, 0.8); c.g.strokeRect(round(i * st) + 0.5, round(y(v)) + 0.5, max(1, round(W) - 1), round(h - y(v)) - 1); });
    if (d.line) c.way(d.line.map((v, i) => [(i + 0.5) * st, y(v)])).line(ink.inflow, 1.2).stroke();
    if (d.limit != null) c.line(ink.tension, 1, 0.8).hair(0, y(d.limit), c.w, y(d.limit)); if (d.x) xlabels(c, d.x, 0, c.w);
  });
  const xlabels = (c, L, a, b) => L.forEach((l, i) => c.text(l, a + (L.length > 1 ? i / (L.length - 1) : 0) * (b - a), c.h - 6, { a: i ? (i === L.length - 1 ? "right" : "center") : "left", m: (b - a) / L.length }));

  // { series: [{ name, v: [], hot? }], x?, fill?: true, min?, max? }   several lines on one scale
  kind("lines", (c, d) => {
    const { ink } = c, f = d.series.flatMap((s) => s.v), lo = d.min == null ? low(f) : d.min, hi = d.max == null ? top(f) : d.max, h = c.h - (d.x ? 16 : 2), tone = [ink.accent, ink.fg2, ink.inflow, ink.grey], y = (v) => 5 + (hi - v) / (hi - lo || 1) * (h - 10);
    c.line(ink.edge); for (let i = 0; i <= 3; i++) c.hair(0, 5 + i / 3 * (h - 10), c.w, 5 + i / 3 * (h - 10)); c.g.save(); c.g.beginPath(); c.g.rect(0, 0, c.w * c.p, c.h); c.g.clip();
    d.series.map((s, k) => ({ s, k })).sort((a, b) => !!(a.s.hot || c.on(a.s.name)) - !!(b.s.hot || c.on(b.s.name))).forEach(({ s, k }) => { const on = c.on(s.name), col = on ? ink.fg : s.hot ? ink.tension : tone[k % 4], pts = s.v.map((v, i) => [i / (s.v.length - 1) * c.w, y(v)]); if (d.fill) c.way([...pts, [c.w, h], [0, h]], 1).fill(col, 0.28).paint(); c.way(pts).line(col, on || s.hot ? 1.8 : 1.2).stroke(); c.shape(s.name, s.name + ", now " + fmt(s.v[s.v.length - 1]), pts, 8); });
    c.g.restore(); if (d.x) xlabels(c, d.x, 0, c.w);
  });

  // { points: [{ name, x, y: 0-1, r?: 0-1, hot? }], xName?, yName? }
  kind("scatter", (c, d) => {
    const { ink } = c, R = min(c.w, c.h) * 0.17, X = (p) => 4 + p.x * (c.w - 8), Y = (p) => 4 + (1 - p.y) * (c.h - 8); c.line(ink.border); c.g.strokeRect(0.5, 0.5, c.w - 1, c.h - 1); c.hair(c.w / 2, 0, c.w / 2, c.h).hair(0, c.h / 2, c.w, c.h / 2);
    [...d.points].sort((a, b) => (b.r || 0) - (a.r || 0)).forEach((p) => { const r = max(2, sqrt(p.r || 0) * R) * c.p, on = c.on(p.name), col = p.hot ? ink.tension : r > 12 ? ink.grey : ink.accent; c.fill(col, r > 12 ? 0.55 : 1).disc(X(p), Y(p), r); if (r > 5 || on) c.line(on ? ink.fg : col, 1).ring(X(p), Y(p), r); if (on) c.text(p.name, X(p) + r + 5, Y(p), { c: ink.fg, back: true }); c.dot(p.name, p.name + "  " + fmt(p.x) + " / " + fmt(p.y), X(p), Y(p), r); });
    if (d.xName) c.text(d.xName, c.w - 4, c.h - 9, { a: "right", back: true }); if (d.yName) c.text(d.yName, 5, 9, { back: true });
  });

  // { groups: [{ name, v: [values], hot? }], unit? }   median, middle half, reach, and the strays
  kind("boxes", (c, d) => {
    const { ink, g } = c, f = d.groups.flatMap((q) => q.v), lo = low(f), hi = top(f), h = c.h - 16, st = c.w / d.groups.length, y = (v) => 5 + (hi - v) / (hi - lo || 1) * (h - 10); c.line(ink.edge); for (let i = 0; i < 4; i++) c.hair(0, 5 + i / 3 * (h - 10), c.w, 5 + i / 3 * (h - 10));
    d.groups.forEach((q, i) => { const s = [...q.v].sort((a, b) => a - b), at = (t) => { const k = t * (s.length - 1), a = floor(k); return s[a] + ((s[a + 1] == null ? s[a] : s[a + 1]) - s[a]) * (k - a); }, a = at(0.25), m = at(0.5), b = at(0.75), w = (b - a) * 1.5, inn = s.filter((v) => v >= a - w && v <= b + w), x = (i + 0.5) * st, W = min(18, st * 0.45), on = c.on(q.name), col = q.hot ? ink.tension : on ? ink.fg : ink.accent; c.line(col).seg(x, y(inn[0]), x, y(a)).seg(x, y(b), x, y(inn[inn.length - 1])).seg(x - W / 4, y(inn[0]), x + W / 4, y(inn[0])).seg(x - W / 4, y(inn[inn.length - 1]), x + W / 4, y(inn[inn.length - 1])); c.fill(q.hot ? ink.hotdeep : ink.deep).box(x - W / 2, y(b), W, max(1, y(a) - y(b))); c.line(col); g.strokeRect(x - W / 2, y(b), W, max(1, y(a) - y(b))); c.line(ink.fg, 2).seg(x - W / 2, y(m), x + W / 2, y(m)); c.fill(ink.tension); s.filter((v) => v < a - w || v > b + w).forEach((v) => c.disc(x, y(v), 2)); if (st > c.wide(q.name) + 2 || i % 2 === 0) c.text(q.name, x, c.h - 6, { a: "center", c: on ? ink.fg : ink.fg3 }); c.hit(q.name, q.name + " middle " + fmt(m) + ", half within " + fmt(a) + " to " + fmt(b) + (d.unit || ""), i * st, 0, st, c.h); });
  });

  // { groups: [{ name, v: [0-1], hot?: [index] }], limit?: 0-1 }   one dot per event, one column per group
  kind("strip", (c, d) => {
    const { ink } = c, h = c.h - 16, st = c.w / d.groups.length; c.line(ink.edge); for (let i = 0; i <= 4; i++) c.hair(0, i / 4 * (h - 1), c.w, i / 4 * (h - 1));
    d.groups.forEach((q, i) => { const x = (i + 0.5) * st, on = c.on(q.name); let out = 0; q.v.forEach((v, k) => { const hot = d.limit != null ? v > d.limit : (q.hot || []).includes(k), jx = (((k * 7919) % 97) / 97 - 0.5) * st * 0.45; out += hot; c.fill(hot ? ink.tension : on ? ink.fg : ink.accent, hot ? 1 : 0.8).box(x + jx - 1, 2 + (1 - v) * (h - 5) - 1, hot ? 4 : 2, hot ? 4 : 2); }); c.text(q.name, x, c.h - 6, { a: "center", m: st - 2, c: on ? ink.fg : ink.fg3 }); c.hit(q.name, q.name + ", " + q.v.length + " events" + (out ? ", " + out + " out of range" : ""), i * st, 0, st, c.h); });
    if (d.limit != null) c.line(ink.tension, 1, 0.7).hair(0, 2 + (1 - d.limit) * (h - 5), c.w, 2 + (1 - d.limit) * (h - 5));
  });

  // { items: [{ name, kids: [{ name, v, hot? }] }], label? }   groups inside, their parts outside
  kind("sunburst", (c, d) => {
    const { ink } = c, val = (q) => sum(q.kids, (k) => k.v), all = sum(d.items, val) || 1, R = min(c.w, c.h) / 2 - 6, cx = c.w / 2, cy = c.h / 2, tone = [ink.accent, ink.mid, mix(ink.accent, ink.fg, 0.35), ink.deep]; let a = -PI / 2;
    d.items.forEach((q, i) => { const b = a + val(q) / all * TAU * c.p, on = c.on(q.name); let s = a; c.fill(on ? ink.fg : tone[i % 4]).wedge(cx, cy, R * 0.38, R * 0.7, a + 0.01, max(a + 0.011, b - 0.01)).paint(); c.arcHit(q.name, q.name + " " + fmt(val(q)) + ", " + round(val(q) / all * 100) + "%", cx, cy, R * 0.38, R * 0.7, a, b); q.kids.forEach((k, j) => { const e = s + k.v / all * TAU * c.p, id = q.name + " / " + k.name; c.fill(k.hot ? ink.tension : c.on(id) ? ink.fg : j % 2 ? ink.ash : ink.grey).wedge(cx, cy, R * 0.73, R, s + 0.008, max(s + 0.009, e - 0.008)).paint(); c.arcHit(id, id + " " + fmt(k.v), cx, cy, R * 0.72, R, s, e); s = e; }); a = b; });
    c.text(fmt(all), cx, cy - (d.label && R > 60 ? 5 : 0), { a: "center", size: R > 70 ? 24 : R > 40 ? 14 : 11, c: ink.fg }); if (d.label && R > 60) c.text(d.label, cx, cy + 13, { a: "center", m: R * 0.7 });
  });

  // { bids: [[price, amount]], asks: [[price, amount]], unit? }   two sides that meet at the price
  kind("depth", (c, d) => {
    const { ink } = c, run = (l) => { let t = 0; return l.map(([p, v]) => [p, (t += v)]); }, B = run([...d.bids].sort((a, b) => b[0] - a[0])), A = run([...d.asks].sort((a, b) => a[0] - b[0])), lo = B[B.length - 1][0], hi = A[A.length - 1][0], m = max(B[B.length - 1][1], A[A.length - 1][1]), h = c.h - 16, x = (p) => (p - lo) / (hi - lo) * c.w, y = (v) => h - v / m * (h - 14) * c.p, mid = (B[0][0] + A[0][0]) / 2;
    [[B, ink.accent, "Buy"], [A, ink.inflow, "Sell"]].forEach(([l, col, n]) => { const pts = []; l.forEach(([p, v], i) => { if (i) pts.push([x(p), y(l[i - 1][1])]); pts.push([x(p), y(v)]); }); const area = [[pts[0][0], h], ...pts, [pts[pts.length - 1][0], h]]; c.way(area, 1).fill(col, 0.25).paint(); c.way(pts).line(col, 1.4).stroke(); c.shape(n, n + " " + fmt(l[l.length - 1][1]) + (d.unit || ""), area); }); c.line(ink.tension).hair(x(mid), 0, x(mid), h); c.text(fmt(mid), x(mid) + 5, 7, { c: ink.tension, back: true }); c.text(fmt(lo), 0, c.h - 6); c.text(fmt(hi), c.w, c.h - 6, { a: "right" });
  });

  // { sets: [{ name, n }] (2 or 3), both: number, hot?: true }   overlap of sources; circles are not to scale
  kind("venn", (c, d) => {
    const { ink, g } = c, n = d.sets.length, r = min(c.w / 3.5, c.h / (n > 2 ? 3.7 : 2.4)), cx = c.w / 2, cy = c.h / 2 + (n > 2 ? r * 0.12 : 0), P = d.sets.map((_, i) => (n > 2 ? [cx + cos(-PI * 5 / 6 + i * TAU / 3) * r * 0.68, cy + sin(-PI * 5 / 6 + i * TAU / 3) * r * 0.68] : [cx + (i ? 1 : -1) * r * 0.6, cy]));
    g.save(); P.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); }); c.fill(d.hot === false ? ink.accent : ink.tension, 0.75 * c.p).box(0, 0, c.w, c.h); g.restore();
    d.sets.forEach((s, i) => { const [x, y] = P[i], on = c.on(s.name), ox = x - cx, oy = y - cy, l = hypot(ox, oy) || 1; c.line(on ? ink.fg : i % 2 ? ink.fg2 : ink.accent, 1.4).ring(x, y, r); c.text(fmt(s.n), x + ox / l * r * 0.4, y + oy / l * r * 0.4, { a: "center", c: ink.fg }); c.text(s.name, x + ox / l * r * 0.55, y + oy / l * r * 0.4 + 13, { a: "center", m: r }); c.dot(s.name, s.name + " " + fmt(s.n), x, y, r); }); c.text(fmt(d.both), cx, cy, { a: "center", c: ink.fg, size: 12, wt: 600 }); c.dot("both", "In all: " + fmt(d.both), cx, cy, r * 0.3);
  });

  // { items: [{ name, v, hot? }], unit? }   a treemap that stands up; height repeats the amount
  kind("slabs", (c, d) => {
    const { ink } = c, it = d.items.filter((i) => i.v > 0).sort((a, b) => b.v - a.v), all = sum(it, (i) => i.v), out = []; (function cut(l, x, y, w, h) { if (l.length === 1) { out.push([l[0], x, y, w, h]); return; } const t = sum(l, (i) => i.v); let s = 0, k = 0; while (k < l.length - 1 && s < t / 2) s += l[k++].v; const f = s / t; if (w > h) { cut(l.slice(0, k), x, y, w * f, h); cut(l.slice(k), x + w * f, y, w * (1 - f), h); } else { cut(l.slice(0, k), x, y, w, h * f); cut(l.slice(k), x, y + h * f, w, h * (1 - f)); } })(it, 0, 0, 10, 10);
    const zh = min(60, c.h * 0.24), { at } = iso(c, 10, 10, zh); out.sort((a, b) => a[1] + a[2] - b[1] - b[2] || a[1] - b[1]); let tip = null;
    out.forEach(([i, x, y, w, h], n) => { const z = (6 + (zh - 10) * sqrt(i.v / it[0].v)) * c.p, x1 = x + w - 0.12, y1 = y + h - 0.12, on = c.on(i.name), col = i.hot ? ink.tension : on ? ink.fg : mix(ink.ash, ink.grey, (n % 4) / 3), q = [at(x, y, z), at(x1, y, z), at(x1, y1, z), at(x, y1, z)]; c.way([q[3], q[2], at(x1, y1, 0), at(x, y1, 0)], 1).fill(mix(ink.bg, col, 0.6)).paint(); c.way([q[2], q[1], at(x1, y, 0), at(x1, y1, 0)], 1).fill(mix(ink.bg, col, 0.38)).paint(); c.way(q, 1).fill(col).paint(); if (i.hot || (on && !tip)) tip = [at((x + x1) / 2, (y + y1) / 2, z), i]; c.shape(i.name, i.name + " " + fmt(i.v) + (d.unit || "") + ", " + round(i.v / all * 100) + "%", q); });
    if (tip) { const [p, i] = tip, col = i.hot ? ink.tension : ink.fg; c.lead(p[0], p[1], i.name, fmt(i.v) + (d.unit || ""), col, 18); }
  });

  // { rows: [{ name, v: 0-1, hot? }], label? }   concentric arcs, longest outside
  kind("rings", (c, d) => {
    const { ink } = c, n = d.rows.length, R = min(c.w, c.h) / 2 - 3, st = R * 0.68 / n, cx = c.w / 2, cy = c.h / 2, A = -PI / 2, act = d.rows.find((r) => c.on(r.name)) || d.rows.find((r) => r.hot) || d.rows[0];
    d.rows.forEach((r, i) => { const q = R - i * st, e = A + TAU * 0.999 * r.v * c.p, on = c.on(r.name); c.fill(ink.ash, 0.45).wedge(cx, cy, q - st * 0.68, q, 0, TAU).paint(); c.fill(r.hot ? ink.tension : on ? ink.fg : ink.accent).wedge(cx, cy, q - st * 0.68, q, A, max(A + 0.01, e)).paint(); c.arcHit(r.name, r.name + " " + round(r.v * 100) + "%", cx, cy, q - st, q, 0, TAU - 0.001); }); c.text(round(act.v * 100) + "%", cx, cy, { a: "center", size: R > 70 ? 22 : 11, c: act.hot ? ink.tension : ink.fg });
  });

  /* ================= MORE TIME ================= */

  // { rows: [{ name, v: [], hot? }], x?, step?: true }   one lane per signal, each on its own scale
  kind("lanes", (c, d) => {
    const { ink } = c, n = d.rows.length, lw = c.w > 170 ? min(64, top(d.rows, (r) => c.wide(r.name)) + 8) : 0, h = (c.h - (d.x ? 16 : 0)) / n, w = c.w - lw;
    d.rows.forEach((r, i) => { const lo = low(r.v), hi = top(r.v), on = c.on(r.name), pts = []; r.v.forEach((v, k) => { const x = lw + k / (r.v.length - 1) * w * c.p, y = i * h + h * 0.88 - (v - lo) / (hi - lo || 1) * h * 0.76; if (d.step && k) pts.push([x, pts[pts.length - 1][1]]); pts.push([x, y]); }); c.line(ink.edge).hair(lw, (i + 1) * h - 1, c.w, (i + 1) * h - 1); c.way(pts).line(r.hot ? ink.tension : on ? ink.fg : i % 2 ? ink.accent : ink.fg2, r.hot || on ? 1.6 : 1.1).stroke(); if (lw) c.text(r.name, 0, i * h + h / 2, { m: lw - 6, c: r.hot ? ink.tension : on ? ink.fg : ink.fg3 }); c.hit(r.name, r.name + ", now " + fmt(r.v[r.v.length - 1]), 0, i * h, c.w, h); }); if (d.x) xlabels(c, d.x, lw, c.w);
  });

  // { v: [0-1 loudness], at?: 0-1, from?, to?: 0-1 }   sound or activity, mirrored; the part in view is boxed
  kind("wave", (c, d) => {
    const { ink, g } = c, n = d.v.length, st = c.w / n, m = c.h / 2, inn = (i) => d.from != null && i / n >= d.from && i / n <= d.to;
    d.v.forEach((v, i) => { const h = max(1, v * (m - 3) * c.p); c.fill(inn(i) ? ink.fg : ink.accent, inn(i) ? 1 : 0.8).box(i * st, m - h, max(1, st * 0.62), h * 2); }); c.line(ink.strong).hair(0, m, c.w, m); if (d.from != null) { c.line(ink.fg2); g.strokeRect(d.from * c.w, 1, (d.to - d.from) * c.w, c.h - 2); } if (d.at != null) c.line(ink.tension, 1.4).seg(d.at * c.w, 0, d.at * c.w, c.h); c.hit("wave", "loudest at " + round(d.v.indexOf(top(d.v)) / n * 100) + "%", 0, 0, c.w, c.h);
  });

  // { v: [0-1], hot?: index, from?, to?: index }   a line of narrow cells: keys, frames, checks, days
  kind("stripes", (c, d) => {
    const { ink, g } = c, n = d.v.length, st = c.w / n; d.v.forEach((v, i) => { const hot = d.hot === i; if (i / n > c.p) return; c.fill(hot ? ink.tension : c.on(i) ? ink.fg : ink.ramp(0.12 + v * 0.8)).box(i * st, hot ? 0 : 3, max(1, st - (st > 4 ? 1.5 : 0.4)), c.h - (hot ? 0 : 6)); c.hit(i, (d.at ? d.at[i] : "No. " + (i + 1)) + "  " + fmt(v), i * st, 0, st, c.h); }); if (d.from != null) { c.line(ink.fg, 1.5); g.strokeRect(d.from * st - 1, 1, (d.to - d.from + 1) * st + 1, c.h - 2); }
  });

  // { past: [[x, y] 0-1], next: [[x, y, spread 0-1]], label? }   what happened, and a cone for what may
  kind("cone", (c, d) => {
    const { ink, g } = c, xy = (p) => [p[0] * c.w, p[1] * c.h], P = d.past.map(xy), now = P[P.length - 1], k = min(c.w, c.h); c.line(ink.border, 1, 0.6); for (let i = 1; i < 6; i++) c.hair(c.w * i / 6, 0, c.w * i / 6, c.h).hair(0, c.h * i / 6, c.w, c.h * i / 6);
    let q = [now[0], now[1], 2]; const hull = d.next.map((n) => { const [x, y] = xy(n), r = n[2] * k * c.p; return [now[0] + (x - now[0]) * c.p, now[1] + (y - now[1]) * c.p, r]; }), L = [], R = []; [q, ...hull].forEach((p, i, a) => { const e = a[min(i + 1, a.length - 1)], b = a[max(0, i - 1)], t = atan2(e[1] - b[1], e[0] - b[0]); L.push([p[0] + sin(t) * p[2], p[1] - cos(t) * p[2]]); R.unshift([p[0] - sin(t) * p[2], p[1] + cos(t) * p[2]]); });
    c.way([...L, ...R], 1).fill(ink.accent, 0.16).paint(); const e = hull[hull.length - 1]; c.fill(ink.accent, 0.16).disc(e[0], e[1], e[2]); g.setLineDash([3, 4]); c.way([now, ...hull]).line(ink.accent, 1.2).stroke(); g.setLineDash([]); hull.forEach((p, i) => { c.line(ink.accent, 1, 0.8).ring(p[0], p[1], p[2]); c.dot("n" + i, (d.names ? d.names[i] : "Step " + (i + 1)) + ", give or take " + round(d.next[i][2] * 100) + "%", p[0], p[1], max(8, p[2])); });
    c.way(P).line(ink.tension, 1.8).stroke(); c.fill(ink.tension); P.forEach((p) => c.disc(p[0], p[1], 2)); c.fill(ink.fg).disc(now[0], now[1], 3.5); c.line(ink.tension).ring(now[0], now[1], 8); if (d.label) c.text(d.label, now[0] + 12, now[1] + 10, { c: ink.fg, back: true });
  });

  // { root: { name, v, hot?, kids?: [] } }   time spent, parents over their parts
  kind("flame", (c, d) => {
    const { ink } = c; let deep = 0; (function w(n, k) { deep = max(deep, k + 1); (n.kids || []).forEach((q) => w(q, k + 1)); })(d.root, 0); const tall = c.h > c.w * 1.4, L = tall ? c.h : c.w, S = (tall ? c.w : c.h) / deep;
    (function go(n, k, a, b) { const on = c.on(n.name), l = (b - a) * c.p; if (l < 1) return; const col = n.hot ? ink.tension : on ? ink.fg : mix(ink.deep, ink.accent, (k * 0.31 + n.name.length * 0.13) % 0.7), r = tall ? [k * S, a, S - 1.5, l - 1.5] : [a, k * S, l - 1.5, S - 1.5]; c.fill(col).box(...r); if (r[3] > 13) c.text(n.name, r[0] + 4, r[1] + (tall ? 9 : r[3] / 2), { m: r[2] - 7, c: n.hot || on ? ink.invert : ink.fg }); c.hit(n.name, n.name + " " + fmt(n.v) + (d.unit || ""), ...r); let s = a; (n.kids || []).forEach((q) => { const e = s + q.v / n.v * (b - a); go(q, k + 1, s, e); s = e; }); })(d.root, 0, 0, L);
  });

  // { stops: [name], trains: [{ name, at: 1.4, hot? }] }   at 1.4 = past the second stop, 40% to the third
  kind("metro", (c, d) => {
    const { ink } = c, n = d.stops.length, tall = c.h > c.w, L = (tall ? c.h : c.w) - 24, at = (v) => { const q = 12 + v / (n - 1) * L; return tall ? [14, q] : [q, c.h / 2]; }, st = L / (n - 1); c.line(ink.grey, 3).seg(...at(0), ...at((n - 1) * c.p));
    d.stops.forEach((s, i) => { const [x, y] = at(i), on = c.on(s); c.fill(ink.bg).disc(x, y, 4); c.line(on ? ink.fg : ink.fg2, 1.5).ring(x, y, 4); if (tall) c.text(s, x + 24, y, { m: c.w - x - 24, c: on ? ink.fg : ink.fg3 }); else c.text(s, x, y + (i % 2 ? 1 : -1) * 22, { a: i ? (i === n - 1 ? "right" : "center") : "left", m: st * 1.9, c: on ? ink.fg : ink.fg3 }); c.dot(s, s, x, y, 7); });
    d.trains.forEach((t) => { const [x, y] = at(H.clamp(t.at, 0, n - 1) * c.p), col = t.hot ? ink.tension : c.on(t.name) ? ink.fg : ink.accent, a = floor(t.at), b = min(n - 1, a + 1); c.fill(col); tall ? c.box(x - 4, y - 9, 8, 18) : c.box(x - 9, y - 4, 18, 8); if (!tall && c.h > 90) c.text(t.name, x, y + (a % 2 ? -1 : 1) * 11 + (a % 2 ? -1 : 1) * 26, { a: "center", c: col }); c.dot(t.name, t.name + (t.at % 1 ? ", " + d.stops[a] + " > " + d.stops[b] : ", at " + d.stops[a]), x, y, 11); });
  });

  /* ================= MORE STATE ================= */

  // { v, max, marks?: [{ name, v, hot? }], unit? }   a fill level; hot when it is over a hot mark
  kind("tank", (c, d) => {
    const { ink, g } = c, x = 4, W = min(c.w * 0.5, 90), y = (v) => 6 + (1 - v / d.max) * (c.h - 12), hot = (d.marks || []).some((m) => m.hot && d.v >= m.v), t = c.still ? 0 : c.ms / 700, Y = y(d.v * c.p), pts = []; for (let i = 0; i <= 16; i++) pts.push([x + i / 16 * W, Y + sin(i * 0.9 + t) * 1.4]); c.way([...pts, [x + W, c.h - 6], [x, c.h - 6]], 1).fill(hot ? ink.hotdeep : ink.deep).paint(); c.way(pts).line(hot ? ink.tension : ink.accent, 1.6).stroke(); c.line(ink.strong, 1.5); c.way([[x, 4], [x, c.h - 6], [x + W, c.h - 6], [x + W, 4]]).stroke();
    (d.marks || []).forEach((m) => { c.line(m.hot ? ink.tension : ink.fg3).hair(x, y(m.v), x + W + 8, y(m.v)); c.text(m.name + " " + fmt(m.v), x + W + 12, y(m.v), { c: m.hot ? ink.tension : ink.fg3, m: c.w - x - W - 12 }); }); c.text(fmt(d.v) + (d.unit || ""), x + W / 2, min(c.h - 18, Y + 18), { a: "center", size: W > 60 ? 20 : 11, c: ink.fg }); c.hit("v", fmt(d.v) + " of " + fmt(d.max) + (d.unit || ""), 0, 0, c.w, c.h);
  }, true);

  // { layers: [size 0-1], done: number, unit? }   built from the ground up; the layer in progress is hot
  kind("voxels", (c, d) => {
    const { ink } = c, n = d.layers.length, u = min(c.w / 2.1, c.h * 0.4), z = (c.h - u - 8) / n, cx = c.w / 2, by = c.h - u / 2 - 4, dn = d.done * c.p;
    const slab = (i, s, col, al) => { const r = u * s, y0 = by - i * z, y1 = y0 - z * 0.86; c.way([[cx - r, y1], [cx, y1 + r / 2], [cx, y0 + r / 2], [cx - r, y0]], 1).fill(mix(ink.bg, col, 0.62), al).paint(); c.way([[cx + r, y1], [cx, y1 + r / 2], [cx, y0 + r / 2], [cx + r, y0]], 1).fill(mix(ink.bg, col, 0.4), al).paint(); c.way([[cx, y1 - r / 2], [cx + r, y1], [cx, y1 + r / 2], [cx - r, y1]], 1).fill(col, al).paint(); };
    d.layers.forEach((s, i) => { if (i < dn) slab(i, s, i >= ceil(dn) - 1 && d.done < n ? ink.tension : c.on(i) ? ink.fg : ink.mid, 1); else { const r = u * s, y = by - i * z; c.way([[cx, y - r / 2], [cx + r, y], [cx, y + r / 2], [cx - r, y]], 1).line(ink.strong, 1, 0.45).stroke(); } c.hit(i, "Layer " + (i + 1) + " of " + n + (i < d.done - 1 ? ", done" : i < d.done ? ", in progress" : ""), cx - u, by - (i + 1) * z, u * 2, z); });
  });

  // { v, min, max, step, unit?, across?: true }   a scale that slides behind a fixed pointer: heading, height
  kind("tape", (c, d) => {
    const { ink } = c, ac = d.across || c.h < 90, L = ac ? c.w : c.h, k = 34 / d.step, m = L / 2; c.fill(ink.surface).box(0, 0, c.w, c.h);
    for (let v = ceil((d.v - m / k) / d.step) * d.step; v <= d.v + m / k; v += d.step) { if (v < d.min || v > d.max) continue; const q = m + (ac ? 1 : -1) * (v - d.v) * k * c.p; if (ac) { c.line(ink.fg3).hair(q, 0, q, 8).hair(q + 17, 0, q + 17, 4); c.text(fmt(v), q, 17, { a: "center" }); } else { c.line(ink.fg3).hair(0, q, 8, q).hair(0, q - 17, 4, q - 17); c.text(fmt(v), 13, q); } }
    const s = fmt(d.v) + (d.unit || ""), tw = c.wide(s, 12) + 12; c.fill(d.hot ? ink.tension : ink.accent); if (ac) { c.box(m - tw / 2, c.h / 2 - 3, tw, 20); c.line(d.hot ? ink.tension : ink.accent, 1.5).seg(m, 0, m, c.h / 2); c.text(s, m, c.h / 2 + 7, { a: "center", size: 12, c: ink.invert }); } else { c.box(c.w - tw, m - 10, tw, 20); c.line(d.hot ? ink.tension : ink.accent, 1.5).seg(0, m, c.w - tw, m); c.text(s, c.w - 6, m, { a: "right", size: 12, c: ink.invert }); } c.hit("v", s, 0, 0, c.w, c.h);
  });

  // { pitch, roll, heading? }   degrees; the horizon as seen from the seat
  kind("attitude", (c, d) => {
    const { ink, g } = c, R = min(c.w, c.h) / 2 - 3, cx = c.w / 2, cy = c.h / 2, k = R / 32; g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip(); c.fill(ink.deep, 0.8).box(cx - R, cy - R, 2 * R, 2 * R); g.translate(cx, cy); g.rotate(-d.roll * D * c.p); g.translate(0, d.pitch * k * c.p); c.fill(ink.ash).box(-2 * R, 0, 4 * R, 4 * R); c.line(ink.fg, 1.4).seg(-2 * R, 0, 2 * R, 0); for (let p = -30; p <= 30; p += 10) if (p) { const l = R * (p % 20 ? 0.18 : 0.3); c.line(ink.fg2).seg(-l, -p * k, l, -p * k); } g.restore();
    c.line(ink.strong).ring(cx, cy, R); for (let a = -60; a <= 60; a += 15) { const q = (a - 90) * D; c.line(ink.fg3).seg(cx + cos(q) * R, cy + sin(q) * R, cx + cos(q) * R * 0.9, cy + sin(q) * R * 0.9); } const hot = abs(d.roll) > 30 || abs(d.pitch) > 20; c.line(hot ? ink.tension : ink.inflow, 2.5).seg(cx - R * 0.5, cy, cx - R * 0.18, cy).seg(cx + R * 0.18, cy, cx + R * 0.5, cy); c.fill(hot ? ink.tension : ink.inflow).disc(cx, cy, 2.5); c.dot("v", "pitch " + signed(d.pitch) + ", roll " + signed(d.roll) + (d.heading != null ? ", heading " + round(d.heading) : ""), cx, cy, R);
  });

  // { v, min, max, warn?, unit? }   a needle on a card, for a value that swings
  kind("needle", (c, d) => {
    const { ink } = c, R = min(c.w * 0.56, c.h - 18), cx = c.w / 2, cy = c.h - 8, a = (v) => (-140 + H.clamp((v - d.min) / (d.max - d.min)) * 100) * D, pt = (q, r) => [cx + cos(q) * r, cy + sin(q) * r]; c.fill(ink.surface).box(0, 0, c.w, c.h);
    for (let i = 0; i <= 20; i++) { const v = d.min + (d.max - d.min) * i / 20, q = a(v), red = d.warn != null && v >= d.warn; c.line(red ? ink.tension : ink.fg2, i % 5 ? 1 : 1.6).seg(...pt(q, R), ...pt(q, R - (i % 5 ? 5 : 9))); if (i % 5 === 0 && R > 95) c.text(fmt(v), ...pt(q, R - 18), { a: "center", c: red ? ink.tension : ink.fg3 }); } const hot = d.warn != null && d.v >= d.warn; c.line(hot ? ink.tension : ink.fg, 1.6).seg(cx, cy, ...pt(a(d.min + (d.v - d.min) * c.p), R - 3)); c.fill(ink.fg).disc(cx, cy, 3); if (R > 46) c.text(fmt(d.v) + (d.unit || ""), cx, cy - R * 0.34, { a: "center", c: hot ? ink.tension : ink.fg, back: ink.surface }); c.hit("v", fmt(d.v) + (d.unit || ""), 0, 0, c.w, c.h);
  });

  // { items: [{ name, h, m }] }   a clock per place
  kind("clocks", (c, d) => {
    const { ink } = c, n = d.items.length, C = max(1, min(n, round(sqrt(n * c.w / c.h)))), R = ceil(n / C), W = c.w / C, Q = c.h / R, r = min(W / 2 - 3, Q / 2 - 9); d.items.forEach((q, i) => { const x = (i % C + 0.5) * W, y = floor(i / C) * Q + r + 2, day = q.h >= 7 && q.h < 19, on = c.on(q.name), hand = (t, l, w, col) => c.line(col, w).seg(x, y, x + sin(t * TAU) * l, y - cos(t * TAU) * l); if (day) c.fill(ink.deep, 0.7).disc(x, y, r); c.line(on ? ink.fg : ink.strong).ring(x, y, r); for (let k = 0; k < 12; k++) { const t = k / 12 * TAU; c.line(ink.fg3).seg(x + sin(t) * r, y - cos(t) * r, x + sin(t) * r * 0.86, y - cos(t) * r * 0.86); } hand((q.h % 12 + q.m / 60) / 12, r * 0.5, 2, ink.fg); hand(q.m / 60, r * 0.78, 1.2, ink.accent); c.text(q.name, x, y + r + 8, { a: "center", m: W - 2, c: on ? ink.fg : ink.fg3 }); const t = String(floor(q.h)).padStart(2, "0") + ":" + String(floor(q.m)).padStart(2, "0"); c.hit(q.name, q.name + " " + t, (i % C) * W, floor(i / C) * Q, W, Q); });
  });

  // { v: 0-1, waxing?: true }   how much of a disc is lit: a cycle, a phase
  kind("moon", (c, d) => {
    const { ink, g } = c, R = min(c.w, c.h) / 2 - 4, x = c.w / 2, y = c.h / 2, k = 1 - 2 * H.clamp(d.v) * c.p, s = d.waxing === false ? -1 : 1; c.fill(ink.ash, 0.6).disc(x, y, R); c.fill(ink.fg); g.beginPath(); g.arc(x, y, R, -PI / 2, PI / 2, s < 0); g.ellipse(x, y, abs(k) * R, R, 0, PI / 2, -PI / 2, (k > 0) === (s > 0)); g.fill(); c.line(ink.strong).ring(x, y, R + 3); c.dot("v", round(d.v * 100) + "% lit", x, y, R);
  });

  // { rings: [[0-1]], names?: [ring], hot?: [ring, index], label? }   a matrix wrapped round: sectors, racks, days
  kind("disc", (c, d) => {
    const { ink } = c, R = min(c.w, c.h) / 2 - 4, n = d.rings.length, r0 = R * 0.34, st = (R - r0) / n, cx = c.w / 2, cy = c.h / 2; d.rings.forEach((q, i) => q.forEach((v, j) => { const a = -PI / 2 + j / q.length * TAU, b = a + TAU / q.length, r = r0 + i * st, id = i * 1000 + j, hot = d.hot && d.hot[0] === i && d.hot[1] === j; if (j / q.length > c.p) return; c.fill(hot ? ink.tension : c.on(id) ? ink.fg : ink.ramp(v * 0.85)).wedge(cx, cy, r + 1, r + st - 1, a + 0.012, b - 0.012).paint(); c.arcHit(id, (d.names ? d.names[i] : "Ring " + (i + 1)) + ", sector " + (j + 1) + "  " + round(v * 100) + "%", cx, cy, r, r + st, a, b); })); c.line(ink.strong).ring(cx, cy, R + 2); if (d.label) c.text(d.label, cx, cy, { a: "center", size: R > 80 ? 22 : 11, c: ink.fg });
  });

  /* ================= MORE SPACE ================= */

  // { z: [row][col 0-1], hot?: 0-1, marks?: [{ name, x, y }], lines?: true }   a smooth field in colour
  kind("heat", (c, d, m) => {
    const { ink, g } = c, R = d.z.length, C = d.z[0].length, hot = d.hot == null ? 2 : d.hot; if (m.z !== d.z || m.bg !== ink) { m.z = d.z; m.bg = ink; const cv = m.cv || (m.cv = document.createElement("canvas")); cv.width = C; cv.height = R; const q = cv.getContext("2d"); d.z.forEach((r, j) => r.forEach((v, i) => { q.fillStyle = v >= hot ? mix(ink.hotmid, ink.tension, H.clamp((v - hot) / (1.01 - hot))) : ink.ramp(v * 0.85); q.fillRect(i, j, 1, 1); })); } g.globalAlpha = c.p; g.imageSmoothingEnabled = true; g.drawImage(m.cv, 0, 0, c.w, c.h);
    if (d.lines !== false) { c.line(ink.bg, 1, 0.55); for (const L of [0.35, 0.6, 0.8]) for (let j = 0; j < R - 1; j++) for (let i = 0; i < C - 1; i++) { const a = d.z[j][i] > L; if (a !== d.z[j][i + 1] > L) c.seg((i + 1) / C * c.w, j / R * c.h, (i + 1) / C * c.w, (j + 1) / R * c.h); if (a !== d.z[j + 1][i] > L) c.seg(i / C * c.w, (j + 1) / R * c.h, (i + 1) / C * c.w, (j + 1) / R * c.h); } }
    for (let j = 0; j < R; j += ceil(R / 12)) for (let i = 0; i < C; i += ceil(C / 12)) { const w = ceil(C / 12), h = ceil(R / 12); c.hit(j * 1000 + i, round(d.z[j][i] * 100) + "%", i / C * c.w, j / R * c.h, w / C * c.w, h / R * c.h); } (d.marks || []).forEach((q) => { c.line(ink.fg, 1.4).ring(q.x * c.w, q.y * c.h, 5); c.text(q.name, q.x * c.w + 9, q.y * c.h, { c: ink.fg, back: true }); });
  });

  // { v: [0-1], cols, hot?: index, at?: [labels] }   a honeycomb of cells
  kind("hive", (c, d) => {
    const { ink } = c, n = d.v.length, C = d.cols, R = ceil(n / C), r = min(c.w / (C + 0.5) / sqrt(3), c.h / (R * 1.5 + 0.5)), w = r * sqrt(3), ox = (c.w - w * (C + 0.5)) / 2, oy = (c.h - r * (R * 1.5 + 0.5)) / 2; d.v.forEach((v, i) => { const j = floor(i / C), x = ox + (i % C + (j % 2 ? 1 : 0.5)) * w, y = oy + r + j * 1.5 * r, q = []; for (let k = 0; k < 6; k++) q.push([x + sin(k * PI / 3) * r * 0.92, y + cos(k * PI / 3) * r * 0.92]); c.way(q, 1).fill(d.hot === i ? ink.tension : c.on(i) ? ink.fg : ink.ramp(v), H.clamp(c.p * 2 - i / n)).paint(); if (v < 0.05) c.line(ink.border).stroke(); c.shape(i, (d.at ? d.at[i] : "Cell " + (i + 1)) + "  " + round(v * 100) + "%", q); });
  });

  // { sites: [{ name, x, y: 0-1, hot? }] }   each place owns the ground nearest to it
  kind("regions", (c, d) => {
    const { ink } = c, P = d.sites.map((s) => [s.x * c.w, s.y * c.h]); const all = d.sites.map((s, i) => { let q = [[0, 0], [c.w, 0], [c.w, c.h], [0, c.h]]; P.forEach((p, j) => { if (j === i) return; const mx = (p[0] + P[i][0]) / 2, my = (p[1] + P[i][1]) / 2, nx = p[0] - P[i][0], ny = p[1] - P[i][1], f = (v) => (v[0] - mx) * nx + (v[1] - my) * ny, o = []; q.forEach((a, k) => { const b = q[(k + 1) % q.length], u = f(a), v = f(b); if (u <= 0) o.push(a); if (u * v < 0) o.push([a[0] + (b[0] - a[0]) * u / (u - v), a[1] + (b[1] - a[1]) * u / (u - v)]); }); q = o; }); return { s, q, p: P[i] }; });
    all.sort((a, b) => !!(a.s.hot || c.on(a.s.name)) - !!(b.s.hot || c.on(b.s.name))).forEach(({ s, q, p }) => { const on = c.on(s.name); if (q.length < 3) return; const ar = abs(sum(q, (a, k) => { const b = q[(k + 1) % q.length]; return a[0] * b[1] - b[0] * a[1]; })) / 2 / (c.w * c.h); c.way(q, 1).fill(s.hot ? ink.hotdeep : on ? ink.deep : ink.surface, c.p).paint(); c.line(s.hot ? ink.tension : on ? ink.fg : ink.strong, s.hot || on ? 1.5 : 1).stroke(); c.fill(s.hot ? ink.tension : ink.fg).disc(p[0], p[1], 2.2); c.text(s.name, p[0] + 6, p[1] - 8, { c: s.hot ? ink.tension : ink.fg2 }); c.shape(s.name, s.name + ", " + round(ar * 100) + "% of the area", q); });
  });

  const flat = []; for (let j = 0; j < 58; j++) for (let i = 0; i < 120; i++) if ((parseInt(LAND[j * 30 + (i >> 2)], 16) >> (3 - (i & 3))) & 1) flat.push([88.5 - j * 3, i * 3 - 178.5]);
  // { hour: 0-24 (UTC), tilt?: -23..23, places: [{ name, at: [lat, lon], hot? }] }   the world, with night over it
  kind("daylight", (c, d) => {
    const { ink } = c, X = (lo) => (lo + 180) / 360 * c.w, Y = (la) => (90 - la) / 180 * c.h, s = max(1.2, c.w / 190), sun = 180 - d.hour * 15, tl = d.tilt == null || abs(d.tilt) < 1 ? 1 : d.tilt; for (const l of flat) c.fill(ink.mid, 0.8 * c.p).box(X(l[1]) - s / 2, Y(l[0]) - s / 2, s, s);
    const pts = []; for (let lo = -180; lo <= 180; lo += 4) pts.push([X(lo), Y(Math.atan(-cos((lo - sun) * D) / Math.tan(tl * D)) / D)]); const e = tl > 0 ? c.h : 0; c.way([...pts, [c.w, e], [0, e]], 1).fill(ink.deep, 0.6).paint(); c.way(pts).line(ink.accent, 1.5).stroke(); const sx = X(((sun + 540) % 360) - 180); c.line(ink.tension, 1.4).ring(sx, Y(tl), 6); c.fill(ink.tension).disc(sx, Y(tl), 2);
    d.places.forEach((p) => { const x = X(p.at[1]), y = Y(p.at[0]), h = (d.hour + p.at[1] / 15 + 24) % 24, on = c.on(p.name); c.fill(p.hot ? ink.tension : ink.fg).disc(x, y, 2.4); if (c.w > 260 || on) c.text(p.name, x + 6, y - 7, { c: p.hot ? ink.tension : on ? ink.fg : ink.fg2, back: on }); c.dot(p.name, p.name + ", about " + String(floor(h)).padStart(2, "0") + ":" + String(floor(h % 1 * 60)).padStart(2, "0"), x, y, 10); });
  });

  // { stars: [{ name?, az, alt, size? 0-1 }], shapes?: [[i, j]], track?: [[az, alt]], label? }   the sky from below, zenith in the middle
  kind("dome", (c, d) => {
    const { ink } = c, R = min(c.w, c.h) / 2 - 12, cx = c.w / 2, cy = c.h / 2, xy = (az, alt) => { const r = (90 - alt) / 90 * R; return [cx + sin(az * D) * r, cy - cos(az * D) * r]; }; c.fill(ink.surface).disc(cx, cy, R); c.line(ink.border); [1, 2, 3].forEach((i) => c.ring(cx, cy, R * i / 3)); for (let a = 0; a < 180; a += 30) c.seg(...xy(a, 0), ...xy(a + 180, 0)); c.line(ink.strong).ring(cx, cy, R); [["N", 0], ["E", 90], ["S", 180], ["W", 270]].forEach(([t, a]) => c.text(t, cx + sin(a * D) * (R + 7), cy - cos(a * D) * (R + 7), { a: "center" }));
    (d.shapes || []).forEach(([i, j]) => { const a = d.stars[i], b = d.stars[j]; c.line(ink.mid).seg(...xy(a.az, a.alt), ...xy(b.az, b.alt)); }); d.stars.forEach((s, i) => { const [x, y] = xy(s.az, s.alt), on = s.name && c.on(s.name); c.fill(ink.fg, 0.4 + 0.6 * (s.size || 0)).disc(x, y, 0.7 + 1.6 * (s.size || 0)); if (s.name) { if (R > 90 || on) c.text(s.name, x + 6, y, { c: on ? ink.fg : ink.fg3 }); c.dot(s.name, s.name + ", " + round(s.alt) + " up", x, y, 9); } });
    if (d.track) { const q = d.track.map((t) => xy(...t)), k = max(2, round(q.length * c.p)); c.way(q.slice(0, k)).line(ink.tension, 1.8).stroke(); const e = q[k - 1]; c.fill(ink.tension).disc(...e, 3); c.line(ink.tension).ring(...e, 7); if (d.label) c.text(d.label, e[0] + 11, e[1], { c: ink.tension, back: true }); }
  });

  // Turn a point round the upright axis and tip it towards the viewer.
  const spin = (p, a, t) => { const x = p[0] * cos(a) - p[2] * sin(a), z = p[0] * sin(a) + p[2] * cos(a); return [x, p[1] * cos(t) - z * sin(t), p[1] * sin(t) + z * cos(t)]; };
  // { verts: [[x, y, z] -1..1], edges: [[i, j]], hot?: [vertex index], balls?: [size 0-1], calls?: [{ at: index, name, text?, hot? }], still?: true }
  kind("wire", (c, d) => {
    const { ink } = c, k = min(c.w, c.h) * (d.calls ? 0.44 : 0.42), a = d.still || c.still ? 0.6 : c.ms / 4200, P = d.verts.map((v) => { const q = spin(v, a, 0.42); return [c.w / 2 + q[0] * k * c.p, c.h / 2 - q[1] * k * c.p, q[2]]; }), hot = new Set(d.hot || []); [...d.edges].sort((e, f) => P[f[0]][2] + P[f[1]][2] - P[e[0]][2] - P[e[1]][2]).forEach(([i, j]) => { const red = hot.has(i) && hot.has(j); c.line(red ? ink.tension : ink.accent, red ? 1.6 : 1.1, H.clamp(0.75 - (P[i][2] + P[j][2]) * 0.22, 0.25, 1)).seg(P[i][0], P[i][1], P[j][0], P[j][1]); });
    if (d.balls) P.map((p, i) => [p, i]).sort((u, v) => v[0][2] - u[0][2]).forEach(([p, i]) => { const r = d.balls[i] * k * 0.2; if (r > 0) { c.fill(hot.has(i) ? ink.tension : mix(ink.grey, ink.fg, H.clamp(0.4 - p[2] * 0.4))).disc(p[0], p[1], r); c.line(ink.bg).ring(p[0], p[1], r); } });
    (d.calls || []).forEach((q, i) => { if (c.w < 220 && !q.hot) return; const p = P[q.at], L = i % 2 === 0, x = L ? 0 : c.w, y = i < 2 ? 10 : c.h - 18, col = q.hot ? ink.tension : ink.fg2, w = c.wide(q.name) + 6, on = c.on(q.name); c.line(on ? ink.fg : col, 1, 0.8); c.way([[p[0], p[1]], [L ? w + 14 : c.w - w - 14, y], [L ? w : c.w - w, y]]).stroke(); c.text(q.name, x, y, { a: L ? "left" : "right", c: on ? ink.fg : col }); if (q.text && c.h > 150) c.text(q.text, x, y + 13, { a: L ? "left" : "right", c: q.hot ? ink.tension : ink.fg3 }); c.hit(q.name, q.name + (q.text ? ", " + q.text : ""), L ? 0 : c.w - w, y - 8, w, 28); }); if (!d.calls) c.hit("model", d.verts.length + " points, " + d.edges.length + " edges", 0, 0, c.w, c.h);
  }, (d) => !d.still);

  // { points: [[x, y, z] -1..1], plane?: -1..1 }   a scan; the slice at `plane` is lit
  kind("cloud", (c, d) => {
    const { ink, g } = c, k = min(c.w * 0.46, c.h * 0.62), a = c.still ? 0.5 : c.ms / 6000, cx = c.w / 2, cy = c.h * 0.56, Q = d.plane == null ? null : d.plane; if (Q != null) { c.line(ink.tension, 1.4, 0.9); const y = cy - Q * k * cos(0.5); g.beginPath(); g.ellipse(cx, y, k * 0.95, k * 0.95 * sin(0.5), 0, 0, TAU); g.stroke(); } c.line(ink.strong); g.beginPath(); g.ellipse(cx, cy + k * 0.7 * cos(0.5), k * 1.05, k * 1.05 * sin(0.5), 0, 0, TAU); g.stroke();
    const tone = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => mix(ink.mid, ink.fg, i / 7)); let n = 0; d.points.slice(0, ceil(d.points.length * c.p)).forEach((p) => { const q = spin([p[0] * 0.8, p[1] * 0.8, p[2] * 0.8], a, 0.5), lit = Q != null && abs(p[1] * 0.8 - Q) < 0.05; n += lit; c.fill(lit ? ink.tension : tone[round(H.clamp(0.3 - q[2] * 0.4) * 7)], lit ? 1 : 0.85).box(cx + q[0] * k, cy - q[1] * k, lit ? 2 : 1.4, lit ? 2 : 1.4); }); c.hit("scan", d.points.length + " points" + (Q != null ? ", " + n + " in the slice" : ""), 0, 0, c.w, c.h);
  }, true);

  // { z: [row][col], cut?: row index, levels?, unit? }   a hill in stacked contour steps, with a cut through it
  kind("massif", (c, d, m) => {
    const { ink, g } = c, R = d.z.length - 1, C = d.z[0].length - 1, hi = top(d.z.flat()) || 1, N = d.levels || 14, zh = c.h * 0.46, { at } = iso(c, 10, 10, zh), P = (i, j, v) => at(i / C * 10, j / R * 10, v / hi * (zh - 14) * c.p); c.way([at(0, 0, 0), at(10, 0, 0), at(10, 10, 0), at(0, 10, 0)], 1).fill(ink.surface).paint(); c.line(ink.strong).stroke();
    const key = [c.w, c.h, c.p, N].join(); if (m.z !== d.z || m.key !== key) { m.z = d.z; m.key = key; m.steps = []; for (let n = 0; n < N; n++) { const L = hi * (n + 0.5) / N, w = new Path2D(); for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const v = [d.z[j][i], d.z[j][i + 1], d.z[j + 1][i + 1], d.z[j + 1][i]], q = [], e = (a, b, x0, y0, x1, y1) => { if ((v[a] > L) !== (v[b] > L)) { const t = (L - v[a]) / (v[b] - v[a]); q.push(P(i + x0 + (x1 - x0) * t, j + y0 + (y1 - y0) * t, L)); } }; e(0, 1, 0, 0, 1, 0); e(1, 2, 1, 0, 1, 1); e(2, 3, 1, 1, 0, 1); e(3, 0, 0, 1, 0, 0); for (let k = 0; k + 1 < q.length; k += 2) { w.moveTo(...q[k]); w.lineTo(...q[k + 1]); } } m.steps.push(w); } }
    // The hill is painted once and kept as a picture; only the cut is drawn every time.
    if (m.done !== m.steps || m.ink !== ink) { m.done = m.steps; m.ink = ink; const cv = m.cv || (m.cv = document.createElement("canvas")), k = devicePixelRatio || 1; cv.width = round(c.w * k); cv.height = round(c.h * k); const q = cv.getContext("2d"); q.scale(k, k); q.lineJoin = q.lineCap = "round"; m.steps.forEach((w, n) => { for (const back of [1, 0]) { q.strokeStyle = back ? ink.deep : mix(ink.accent, ink.fg, n / N * 0.6); q.lineWidth = back ? 5 : 1.3; q.globalAlpha = back ? 0.8 : 1; q.stroke(w); } }); }
    g.globalAlpha = 1; g.drawImage(m.cv, 0, 0, c.w, c.h);
    if (d.cut != null) { const r = d.z[min(R, round(d.cut))], pts = r.map((v, i) => P(i, d.cut, v)), a = at(0, d.cut / R * 10, 0), b = at(10, d.cut / R * 10, 0); c.way([a, b, [b[0], b[1] - zh], [a[0], a[1] - zh]], 1).fill(ink.tension, 0.12).paint(); c.line(ink.tension, 1, 0.6).stroke(); c.way(pts).line(ink.tension, 2).stroke(); c.text("Cut, top " + fmt(top(r)) + (d.unit || ""), a[0] + 4, a[1] - zh + 10, { c: ink.tension, back: true }); }
    d.z.forEach((r, j) => c.shape(j, "Row " + (j + 1) + ", top " + fmt(top(r)) + (d.unit || ""), [P(0, j, 0), P(C, j, 0)], 6));
  });

  /* ================= MORE RELATIONS ================= */

  // { nodes: [{ name, x, y: 0-1, text?, hot?, off? }], links: [[i, j]] }   boxes joined by right-angled pipes; a wide, low panel turns the plan on its side
  kind("process", (c, d) => {
    const { ink, g } = c, bw = min(92, c.w * 0.27), bh = min(34, c.h * (c.w > c.h * 4 ? 0.26 : 0.16)), two = bh > 27, side = c.w > c.h * 4, P = d.nodes.map((n) => [bw / 2 + 1 + (side ? n.y : n.x) * (c.w - bw - 2), bh / 2 + 1 + (side ? n.x : n.y) * (c.h - bh - 2)]), t = c.still ? 0.5 : c.ms / 2600 % 1;
    d.links.forEach(([i, j]) => { const a = P[i], b = P[j], act = c.on(d.nodes[i].name) || c.on(d.nodes[j].name), dead = d.nodes[i].off || d.nodes[i].hot, down = abs(b[1] - a[1]) > abs(b[0] - a[0]), q = down ? [a, [a[0], (a[1] + b[1]) / 2], [b[0], (a[1] + b[1]) / 2], b] : [a, [(a[0] + b[0]) / 2, a[1]], [(a[0] + b[0]) / 2, b[1]], b]; c.way(q).line(act ? ink.fg : dead ? ink.strong : ink.mid, act ? 1.8 : 1.3).stroke(); if (!dead) { const l = q.slice(1).map((p, k) => hypot(p[0] - q[k][0], p[1] - q[k][1])); let s = t * sum(l), k = 0; while (k < 2 && s > l[k]) s -= l[k++]; const f = l[k] ? s / l[k] : 0; c.fill(ink.fg).disc(q[k][0] + (q[k + 1][0] - q[k][0]) * f, q[k][1] + (q[k + 1][1] - q[k][1]) * f, 1.8); } });
    d.nodes.forEach((n, i) => { const [x, y] = P[i], on = c.on(n.name), col = n.hot ? ink.tension : on ? ink.fg : n.off ? ink.strong : ink.accent; c.fill(n.hot ? ink.hotdeep : ink.bg).box(x - bw / 2, y - bh / 2, bw, bh); c.line(col, n.hot || on ? 1.6 : 1); g.strokeRect(round(x - bw / 2) + 0.5, round(y - bh / 2) + 0.5, round(bw) - 1, round(bh) - 1); const sub = two && n.text; c.text(n.name, x, y - (sub ? 7 : 0), { a: "center", m: bw - 6, c: n.off ? ink.fg3 : ink.fg }); if (sub) c.text(n.text, x, y + 7, { a: "center", m: bw - 6, c: n.hot ? ink.tension : ink.fg3 }); c.hit(n.name, n.name + (n.text ? ", " + n.text : ""), x - bw / 2, y - bh / 2, bw, bh); });
  }, true);

  // { paths: [{ name, pts: [[x, y]], hot? }], mark?: [x, y], cols? }   one curve per box when cols is set, else all together
  kind("phase", (c, d) => {
    const { ink, g } = c, n = d.paths.length, C = d.cols || 1, R = d.cols ? ceil(n / C) : 1, W = c.w / C, Q = c.h / R, ext = (l) => { const f = l.flatMap((p) => p.pts), x0 = low(f, (p) => p[0]), x1 = top(f, (p) => p[0]), y0 = low(f, (p) => p[1]), y1 = top(f, (p) => p[1]); return [x0, x1 - x0 || 1, y0, y1 - y0 || 1]; }, all = ext(d.paths); if (!d.cols) { c.line(ink.edge); for (let i = 1; i < 6; i++) c.hair(c.w * i / 6, 0, c.w * i / 6, c.h).hair(0, c.h * i / 6, c.w, c.h * i / 6); }
    d.paths.forEach((p, i) => { const e = d.cols ? ext([p]) : all, x0 = d.cols ? (i % C) * W : 0, y0 = d.cols ? floor(i / C) * Q : 0, w = d.cols ? W : c.w, h = d.cols ? Q : c.h, m = d.cols ? min(10, w * 0.14) : 8, on = c.on(p.name), xy = (q) => [x0 + m + (q[0] - e[0]) / e[1] * (w - 2 * m), y0 + h - m - (q[1] - e[2]) / e[3] * (h - 2 * m)], pts = p.pts.slice(0, max(2, ceil(p.pts.length * c.p))).map(xy); if (d.cols) { c.line(p.hot ? ink.tension : ink.border); g.strokeRect(x0 + 1.5, y0 + 1.5, w - 3, h - 3); } c.way(pts).line(p.hot ? ink.tension : on ? ink.fg : ink.accent, p.hot || on ? 1.6 : 1.1, p.hot || on || d.cols ? 1 : 0.75).stroke(); c.fill(p.hot ? ink.tension : ink.fg).disc(...pts[pts.length - 1], 2.4); if (d.cols) c.hit(p.name, p.name, x0, y0, w, h); else c.shape(p.name, p.name, pts, 7); if (!d.cols && d.mark && i === n - 1) { const q = xy(d.mark); c.line(ink.fg, 1.4).ring(q[0], q[1], 6); } });
  });

  /* ================= PANELS, WALLS AND THE PARTS PEOPLE TOUCH ================= */

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // reads: [[label, value, unit?, bad?]]   rows: [{ name, v, text?, hot? }]
  function fillReads(box, reads) {
    const old = [...box.children]; if (old.length === reads.length && reads.every((r, i) => old[i].firstChild.textContent === r[0] && typeof r[1] === "number")) { reads.forEach(([, n, , bad], i) => { old[i].classList.toggle("bad", !!bad); count(old[i].querySelector(".n"), n); }); return; }
    box.replaceChildren(...reads.map(([k, n, u, bad]) => { const r = el("div", "read" + (bad ? " bad" : "")); r.append(el("span", "k", k), el("span", "n", typeof n === "number" ? fmt(n) : n)); if (typeof n === "number") r.lastChild._v = n; if (u) r.append(el("span", "u", u)); return r; }));
  }
  // table: { cols: [names], rows: [[cells]], now?: row, bad?: [rows] }
  function fillTable(t, q) { const tr = (c, cells, tag) => { const r = el("tr", c); cells.forEach((v, i) => r.append(el(tag, i && typeof (q.rows[0] || cells)[i] === "number" ? "num" : "", typeof v === "number" ? fmt(v) : v))); return r; }; t.replaceChildren(tr("", q.cols, "th"), ...q.rows.map((r, i) => tr((q.now === i ? "now" : "") + ((q.bad || []).includes(i) ? " bad" : ""), r, "td"))); }
  function fillRows(box, rows) { const m = top(rows, (r) => abs(r.v)) || 1; box.replaceChildren(...rows.map((r) => { const l = el("li", r.hot ? "bad" : ""), b = el("i"); b.style.setProperty("--v", abs(r.v) / m); l.append(el("span", "", r.name), b, el("span", "num", r.text || fmt(r.v))); return l; })); }
  // One call for the usual panel: title line, large numbers, drawing, ranked rows.
  function panel(host, o) {
    const p = el("section", "inst" + (o.alert ? " alert" : "") + (o.at && o.at[2] < 2 ? " slim" : "")), h = el("header"), cv = el("canvas"); h.append(el("h2", "", o.title), el("span", "tag", o.tag || "")); p.append(h); if (o.at) { const [x, y, w, t] = o.at; p.style.cssText = "--x:" + (x + 1) + ";--y:" + (y + 1) + ";--w:" + w + ";--t:" + t; }
    const reads = el("div", "reads"), rows = el("ul", "ranks"); if (o.reads) { fillReads(reads, o.reads); p.append(reads); } if (o.kind) p.append(cv); if (o.rows) { fillRows(rows, o.rows); p.append(rows); } const table = el("table", "rows"), foot = el("footer"), bar = el("i", "beat"); if (o.table) { fillTable(table, o.table); p.append(table); } if (o.body) p.append(o.body); const feet = (f) => foot.replaceChildren(...f.map((x) => el("span", "", x))); if (o.foot) { feet(o.foot); p.append(foot); } if (o.beat) p.append(bar); host.append(p);
    const i = o.kind ? instrument(cv, o.kind, o.data, o) : null;
    // swap: another drawing in the same place, announced by a short flood of colour.
    const out = { el: p, inst: i, bar, swap(n) { if (out.inst) out.inst.destroy(); if (!cv.parentNode) p.append(cv); if (n.title) h.firstChild.textContent = n.title; h.lastChild.textContent = n.tag || ""; reads.remove(); rows.remove(); table.remove(); if (n.reads) { fillReads(reads, n.reads); h.after(reads); } p.classList.remove("flood"); void p.offsetWidth; p.classList.add("flood"); out.inst = instrument(cv, n.kind, n.data, n); return out; }, set(n) { if (n.table) fillTable(table, n.table); if (n.foot) feet(n.foot); if (n.data && out.inst) out.inst.set(n.data, n); if (n.reads) fillReads(reads, n.reads); if (n.rows) fillRows(rows, n.rows); if (n.alert != null) p.classList.toggle("alert", n.alert); } }; return out;
  }
  // The 12 x 7 wall. Every panel needs at: [column, row, width, height], counted from 0.
  function wall(host, list) { host.classList.add("wall", "modular"); host.replaceChildren(); return list.map((o) => panel(host, o)); }

  // A log that keeps the newest lines in view until someone scrolls up.
  function log(box, o = {}) { box.classList.add("log"); box.tabIndex = 0; box.setAttribute("role", "log"); return { add(text, q = {}) { const end = box.scrollHeight - box.scrollTop - box.clientHeight < 24, l = el("li", q.hot ? "bad" : ""); if (q.time) l.append(el("time", "", q.time)); l.append(el("span", "", text)); box.append(l); while (box.children.length > (o.max || 200)) box.firstChild.remove(); if (end) box.scrollTop = box.scrollHeight; } }; }
  // Play, step and drag through a recording: transport(div, { length, rate, label(i), onSeek(i) })
  function transport(box, o) {
    box.classList.add("transport"); let i = o.start || 0, timer = 0; const b = (t, n, f) => { const e = el("button", "btn", t); e.type = "button"; e.setAttribute("aria-label", n); e.onclick = f; return e; }, r = el("input"), out = el("output", "mono"); r.type = "range"; r.min = 0; r.max = o.length - 1; r.setAttribute("aria-label", o.name || "Position");
    const go = (n) => { i = min(o.length - 1, max(0, n)); r.value = i; r.style.setProperty("--v", i / (o.length - 1)); out.textContent = o.label ? o.label(i) : i + 1 + " / " + o.length; r.setAttribute("aria-valuetext", out.textContent); if (o.onSeek) o.onSeek(i); if (i === o.length - 1) stop(); }, stop = () => { clearInterval(timer); timer = 0; play.textContent = "Play"; play.setAttribute("aria-label", "Play"); }, start = () => { if (i === o.length - 1) go(0); timer = setInterval(() => go(i + 1), 1000 / (o.rate || 8)); play.textContent = "Pause"; play.setAttribute("aria-label", "Pause"); };
    const play = b("Play", "Play", () => (timer ? stop() : start())); r.oninput = () => { stop(); go(+r.value); }; box.append(b("-1", "One step back", () => { stop(); go(i - 1); }), play, b("+1", "One step on", () => { stop(); go(i + 1); }), r, out); go(i); return { go, play: start, stop, get at() { return i; } };
  }
  Object.assign(H, { panel, wall, log, transport });

  /* ================= SCENES AND FIGURES: the shapes that give a wall its character ================= */

  const rnd = (i) => { const x = sin(i * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
  const turnOn = (p, a, t) => { const b = (a + 1) % 3, e = (a + 2) % 3, q = [...p]; q[b] = p[b] * cos(t) - p[e] * sin(t); q[e] = p[b] * sin(t) + p[e] * cos(t); return q; };

  // { v: 0-1 }   sand: the share of the time that is gone
  kind("hourglass", (c, d) => {
    const { ink, g } = c, h = c.h - 10, w = min(c.w * 0.8, h * 0.56), x = c.w / 2, t = 5, m = t + h / 2, v = H.clamp(d.v), half = (y) => { const u = abs(y - m) / (h / 2); return 2 + (w / 2 - 2) * sqrt(max(0, 1 - (1 - u) ** 2.2)); };
    const edge = (s) => { const p = []; for (let i = 0; i <= 40; i++) { const y = t + i / 40 * h; p.push([x + s * half(y), y]); } return p; }, L = edge(-1), R = edge(1).reverse(), sand = mix(ink.bg, ink.inflow, 0.7);
    g.save(); c.way([...L, ...R], 1); g.clip(); c.fill(ink.surface).box(0, 0, c.w, c.h); const top1 = t + h / 2 * (0.12 + 0.88 * v), pile = h / 2 * 0.86 * sqrt(v) * c.p; c.fill(sand);
    if (v < 0.995) { c.way([[x - w, top1 - 3], [x, top1 + min(12, (m - top1) * 0.4)], [x + w, top1 - 3], [x + w, m], [x - w, m]], 1).paint(); c.box(x - 0.8, m, 1.6, h / 2 - pile); } c.way([[x - w, t + h], [x - w, t + h - pile * 0.55], [x, t + h - pile], [x + w, t + h - pile * 0.55], [x + w, t + h]], 1).paint();
    c.fill(ink.bg, 0.45); for (let i = 0; i < 260; i++) c.box(x + (rnd(i) - 0.5) * w, t + rnd(i + 500) * h, 1.2, 1.2); if (v < 0.995 && !c.still) { c.fill(ink.fg); for (let i = 0; i < 5; i++) c.box(x + (rnd(i + floor(c.ms / 90)) - 0.5) * 3, m + ((c.ms / 6 + i * 23) % max(1, h / 2 - pile)), 1.3, 2.4); } g.restore();
    c.line(ink.fg2, 1.4); c.way(L).stroke(); c.way(R).stroke(); c.line(ink.fg, 2).seg(x - w / 2 - 4, t, x + w / 2 + 4, t).seg(x - w / 2 - 4, t + h, x + w / 2 + 4, t + h); c.hit("v", round(v * 100) + "% gone", x - w / 2, 0, w, c.h);
  }, (d) => d.v > 0 && d.v < 1);

  // { v?: 0-1 }   a puzzle cube that scrambles and solves itself
  kind("cube", (c, d, m) => {
    const { ink } = c, k = min(c.w, c.h) * 0.21, T = 620, n = c.still ? 0 : floor(c.ms / T), N = 28, mv = (i) => { const j = i % N, f = j < N / 2 ? j : N - 1 - j; return [floor(rnd(f * 3 + 1) * 3), floor(rnd(f * 5 + 2) * 3) - 1, (rnd(f + 9) < 0.5 ? 1 : -1) * (j < N / 2 ? 1 : -1)]; }, col = [ink.accent, ink.tension, ink.inflow, ink.fg, mix(ink.tension, ink.inflow, 0.5), ink.mid];
    const base = n - n % N; if (m.n == null || m.n < base || m.n > n) { m.n = base; m.s = []; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const p = [0, 0, 0], q = [0, 0, 0]; p[a] = s; q[a] = s; p[(a + 1) % 3] = i; p[(a + 2) % 3] = j; m.s.push({ p, q, k: a * 2 + (s > 0) }); } }
    while (m.n < n) { const [a, l, s] = mv(m.n++); m.s.forEach((e) => { if (round(e.p[a]) === l) { e.p = turnOn(e.p, a, s * PI / 2).map(round); e.q = turnOn(e.q, a, s * PI / 2).map(round); } }); }
    const [a, l, s] = mv(n), u = c.still ? 0 : min(1, (c.ms % T) / T * 1.25), ang = s * PI / 2 * u * u * (3 - 2 * u), yaw = c.still ? 0.7 : c.ms / 3600, see = (p) => spin(p, yaw, 0.55), out = [];
    m.s.forEach((e) => { const on = round(e.p[a]) === l, f = (p) => see(on ? turnOn(p, a, ang) : p), z = f(e.q); if (z[2] > 0) return; const ax = e.q.findIndex((v) => v), b = [0, 0, 0], r = [0, 0, 0]; b[(ax + 1) % 3] = 1; r[(ax + 2) % 3] = 1; const quad = (h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = f(e.p.map((v, w) => v + e.q[w] * 0.5 + (b[w] * i + r[w] * j) * h)); return [c.w / 2 + q[0] * k * c.p, c.h / 2 - q[1] * k * c.p]; }); out.push([f(e.p)[2], quad(0.5), quad(0.42), col[e.k]]); });
    out.sort((p, q) => q[0] - p[0]).forEach(([, A, B, q]) => { c.way(A, 1).fill(ink.bg).paint(); c.way(B, 1).fill(q).paint(); }); c.hit("cube", (n % N < N / 2 ? "scrambling" : "solving") + ", move " + (n % N + 1) + " of " + N, 0, 0, c.w, c.h);
  }, true);

  // { pairs: ["AT", "CG", ...], at?: index }   two strands and what joins them
  kind("helix", (c, d) => {
    const { ink } = c, n = d.pairs.length, x = (i) => 8 + i / (n - 1) * (c.w - 16), y = c.h / 2, R = min(c.h / 2 - 12, 46), t = c.still ? 0 : c.ms / 1800, a = (i) => i * 0.52 + t; c.line(ink.strong).hair(8, c.h - 4, c.w - 8, c.h - 4);
    for (const s of [0, PI]) { const p = []; for (let i = 0; i <= n * 4; i++) p.push([x(i / 4 * (n - 1) / n), y + sin(a(i / 4 * (n - 1) / n) + s) * R * c.p]); c.way(p).line(s ? ink.accent : ink.fg2, 1.2).stroke(); }
    d.pairs.forEach((q, i) => { const s = sin(a(i)) * R * c.p, z = cos(a(i)), on = d.at === i || c.on(i), col = on ? ink.tension : q === "AT" || q === "TA" ? ink.accent : ink.fg3; c.line(col, on ? 1.8 : 1, on ? 1 : 0.35 + abs(z) * 0.4).seg(x(i), y - s, x(i), y + s); c.fill(ink.fg, 0.6 + z * 0.4).disc(x(i), y + s, 1.8 + z * 0.8); c.fill(ink.fg, 0.6 - z * 0.4).disc(x(i), y - s, 1.8 - z * 0.8); c.hit(i, "Pair " + (i + 1) + "  " + q, x(i) - c.w / n / 2, 0, c.w / n, c.h); }); if (d.at != null) { c.line(ink.tension); c.g.strokeRect(round(x(d.at)) - 3.5, c.h - 9.5, 7, 7); }
  }, true);

  // { marks?: [{ name, r: 0-1, a: degrees, hot? }], arms? }   stars wound in arms, seen from above
  kind("galaxy", (c, d) => {
    const { ink } = c, R = min(c.w / 2, c.h / 1.2) - 4, cx = c.w / 2, cy = c.h / 2, t = c.still ? 0 : c.ms / 14000, A = d.arms || 3, at = (r, a) => [cx + cos(a) * r * R, cy + sin(a) * r * R * 0.62];
    for (let i = 0; i < 900 * c.p; i++) { const r = rnd(i) ** 0.7, a = (i % A) / A * TAU + r * 5.2 + (rnd(i + 3000) - 0.5) * (0.9 - r * 0.4) + t / (0.3 + r), [x, y] = at(r, a), w = rnd(i + 7000); c.fill(r < 0.16 ? ink.inflow : w > 0.9 ? ink.fg : ink.accent, 0.35 + w * 0.6).box(x, y, w > 0.9 ? 1.8 : 1.1, w > 0.9 ? 1.8 : 1.1); }
    (d.marks || []).forEach((m) => { const [x, y] = at(m.r, m.a * D), on = c.on(m.name), col = m.hot ? ink.tension : on ? ink.fg : ink.fg2; c.line(col, 1.3).ring(x, y, 5); if (c.w > 130 || m.hot || on) c.text(m.name, x + 9, y, { c: col, back: true }); c.dot(m.name, m.name, x, y, 10); });
  }, true);

  // { v: 0-1, points: [[x, y] -1..1] }   ridges under a scan line; found points are marked
  kind("fingerprint", (c, d) => {
    const { ink, g } = c, H0 = min(c.h - 6, c.w * 1.2), W = H0 * 0.74, cx = c.w / 2, cy = c.h / 2, y1 = cy - H0 / 2 + H0 * H.clamp(d.v); const lines = (col, al) => { c.line(col, 1.1, al); for (let k = 1; k < 19; k++) { g.beginPath(); for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU, r = k / 13, w = 1 + 0.09 * sin(a * 3 + k * 0.3) + 0.05 * sin(a * 5 - k), x = cx + cos(a) * r * w * W / 2, y = cy + H0 * 0.07 + sin(a) * r * w * H0 / 2 * (sin(a) > 0 ? 1.15 : 0.9); if ((k * 5 + i) % 23 === 0) g.moveTo(x, y); else i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } };
    g.save(); g.beginPath(); g.ellipse(cx, cy, W / 2, H0 / 2, 0, 0, TAU); g.clip(); lines(ink.fg3, 0.45 * c.p); g.save(); g.beginPath(); g.rect(0, 0, c.w, y1); g.clip(); lines(ink.accent, 1); g.restore(); g.restore(); let n = 0;
    d.points.forEach(([px, py], i) => { const x = cx + px * W * 0.4, y = cy + py * H0 * 0.4; if (y > y1) return; n++; c.line(ink.tension, 1.3).ring(x, y, 3.2); c.dot(i, "Point " + (i + 1), x, y, 7); }); if (d.v < 1) { c.line(ink.tension, 1.5).seg(cx - W * 0.68, y1, cx + W * 0.68, y1); } c.s.cv.setAttribute("aria-label", n + " of " + d.points.length + " points found");
  });

  // { v: 0-1, back?: true }   tape moving from one reel to the other
  kind("reels", (c, d) => {
    const { ink } = c, R = min(c.h * 0.4, c.w * 0.2), X = [c.w * 0.27, c.w * 0.73], y = R + 6, hub = R * 0.36, t = c.still ? 0 : c.ms / 1000 * (d.back ? -1 : 1), fill = [1 - d.v, d.v].map((v) => sqrt(hub * hub + (R * R * 0.88 - hub * hub) * v)), by = min(c.h - 6, y + R + 8);
    c.line(ink.accent, 1.2).seg(X[0] - fill[0], y, X[0] - fill[0], by - 6).seg(X[0] - fill[0], by - 6, c.w / 2 - 14, by).seg(c.w / 2 - 14, by, c.w / 2 + 14, by).seg(c.w / 2 + 14, by, X[1] + fill[1], by - 6).seg(X[1] + fill[1], by - 6, X[1] + fill[1], y); c.fill(ink.accent).box(c.w / 2 - 9, by - 7, 18, 7);
    X.forEach((x, i) => { const w = t * 70 / fill[i]; c.line(ink.fg3).ring(x, y, R); c.fill(ink.mid).disc(x, y, fill[i] * c.p); c.line(ink.accent, 1, 0.5); for (let r = hub + 4; r < fill[i]; r += 4) c.ring(x, y, r); c.fill(ink.bg).disc(x, y, hub); c.line(ink.fg, 2); for (let k = 0; k < 3; k++) { const a = w + k * TAU / 3; c.seg(x, y, x + cos(a) * hub * 0.8, y + sin(a) * hub * 0.8); } c.fill(ink.tension).disc(x, y, 3); c.dot(i, (i ? "Take-up" : "Supply") + " reel " + round((i ? d.v : 1 - d.v) * 100) + "%", x, y, R); });
  }, true);

  // { yaw, pitch, roll }   three rings, one inside the other
  kind("gimbal", (c, d) => {
    const { ink, g } = c, R = min(c.w / 2.3, c.h / 2) - 6, cx = c.w / 2, cy = c.h / 2, ring = (r, f, col, lw) => { g.beginPath(); let e; for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, q = spin(f([cos(a) * r, sin(a) * r, 0]), 0.5, 0.3); i ? g.lineTo(cx + q[0] * R, cy - q[1] * R) : g.moveTo(cx + q[0] * R, cy - q[1] * R); if (i === 12) e = q; } c.line(col, lw); g.stroke(); c.fill(col).disc(cx + e[0] * R, cy - e[1] * R, 3); }, y = d.yaw * D * c.p, p = d.pitch * D * c.p, r = d.roll * D * c.p, hot = abs(d.pitch) > 80;
    c.line(ink.strong); g.setLineDash([2, 4]); c.seg(cx, 2, cx, c.h - 2); g.setLineDash([]); ring(1, (v) => turnOn(v, 1, y), ink.fg2, 1.3); ring(0.8, (v) => turnOn(turnOn(v, 0, p), 1, y), ink.accent, 1.5); ring(0.6, (v) => turnOn(turnOn(turnOn(v, 2, r), 0, p + PI / 2), 1, y), hot ? ink.tension : ink.inflow, 1.5); c.dot("v", "yaw " + round(d.yaw) + ", pitch " + round(d.pitch) + ", roll " + round(d.roll), cx, cy, R);
  });

  // { n?, hot?: index }   strings of rising length that drift apart and fall back in step every 24 s
  kind("pendulums", (c, d) => {
    const { ink } = c, n = d.n || 12, t = c.still ? 3.2 : c.ms / 1000, w = c.w * 0.62, x0 = (c.w - w) / 2, amp = min(0.34, x0 * 0.92 / (c.h - 20)); c.line(ink.fg2, 1.5).seg(x0 - 6, 6, x0 + w + 6, 6);
    for (let i = 0; i < n; i++) { const L = (c.h - 20) * (0.98 - i * 0.44 / n), a = amp * cos(TAU * t * (12 + i) / 24) * c.p, x = x0 + i / (n - 1) * w, X = x + sin(a) * L, Y = 6 + cos(a) * L, hot = d.hot === i, on = c.on(i); c.line(hot ? ink.tension : ink.fg3, 1, 0.8).seg(x, 6, X, Y); c.fill(hot ? ink.tension : on ? ink.fg : ink.accent).disc(X, Y, hot ? 4.5 : 3.4); c.dot(i, "No. " + (i + 1) + ", " + (24 / (12 + i)).toFixed(2) + " s", X, Y, 8); }
  }, true);

  // { n, max, hot?: index }   seeds placed one golden angle apart
  kind("seeds", (c, d) => {
    const { ink } = c, R = min(c.w, c.h) / 2 - 6, cx = c.w / 2, cy = c.h / 2, t = c.still ? 0 : c.ms / 9000, k = R / sqrt(d.max); c.line(ink.border).ring(cx, cy, R + 3); for (let i = 1; i <= d.n * c.p; i++) { const a = i * 2.39996 + t, r = sqrt(i) * k, hot = d.hot === i || i > d.n - 3; c.fill(hot ? ink.tension : ink.accent, 0.35 + 0.65 * i / d.max).disc(cx + cos(a) * r, cy + sin(a) * r, max(0.9, k * (0.24 + 0.2 * i / d.max))); } c.dot("n", d.n + " of " + d.max, cx, cy, R);
  }, true);

  // { v: 0-1, twigs: [[at 0-1, length 0-1]] }   one arm grown, then turned six times
  kind("snowflake", (c, d) => {
    const { ink } = c, R = min(c.w, c.h) / 2 - 6, cx = c.w / 2, cy = c.h / 2, L = R * 0.92 * H.clamp(d.v) * c.p, t = c.still ? 0 : c.ms / 16000; c.line(ink.strong).ring(cx, cy, R); for (let i = 0; i < 24; i++) { const a = i * 15 * D; c.line(ink.fg3).seg(cx + cos(a) * R, cy + sin(a) * R, cx + cos(a) * (R - 3), cy + sin(a) * (R - 3)); }
    for (let k = 0; k < 6; k++) { const a = k * PI / 3 + t; c.line(ink.fg, 1.6).seg(cx, cy, cx + cos(a) * L, cy + sin(a) * L); d.twigs.forEach(([p, l]) => { const r = p * R * 0.92, g = min(1, max(0, (L - r) / (R * 0.3))) * l * R * 0.4; if (g > 0) for (const s of [-1, 1]) { const x = cx + cos(a) * r, y = cy + sin(a) * r, b = a + s * PI / 3; c.line(ink.accent, 1.2).seg(x, y, x + cos(b) * g, y + sin(b) * g); } }); } c.dot("v", "grown " + round(d.v * 100) + "%", cx, cy, R);
  }, true);

  // { items: [{ name, rpm, v: 0-1, hot? }] }   a row of machines that turn at their real speed
  kind("turbines", (c, d) => {
    const { ink } = c, n = d.items.length, st = c.w / n, R = min(st * 0.4, c.h * 0.32), hy = R + 5, by = c.h - 24; c.line(ink.strong).hair(0, by, c.w, by);
    d.items.forEach((q, i) => { const x = (i + 0.5) * st, a = (c.still ? 0 : c.ms / 60000 * q.rpm * TAU) + i, on = c.on(q.name), col = q.hot ? ink.tension : on ? ink.fg : ink.fg2; c.line(ink.fg3, 1.6).seg(x, hy, x, by); for (let k = 0; k < 3; k++) { const b = a + k * TAU / 3, e = [x + cos(b) * R * c.p, hy + sin(b) * R * c.p], s = [cos(b + PI / 2) * R * 0.08, sin(b + PI / 2) * R * 0.08]; c.way([[x, hy], [x + cos(b) * R * 0.25 + s[0], hy + sin(b) * R * 0.25 + s[1]], e], 1).fill(col).paint(); } c.fill(ink.fg).disc(x, hy, 2); c.fill(ink.ash, 0.6).box(x - st * 0.38, by + 5, st * 0.76, 3); c.fill(q.hot ? ink.tension : ink.accent).box(x - st * 0.38, by + 5, st * 0.76 * q.v * c.p, 3); c.text(q.name, x, c.h - 7, { a: "center", m: st - 2, c: q.hot ? ink.tension : on ? ink.fg : ink.fg3 }); c.hit(q.name, q.name + " " + fmt(q.rpm) + " rpm, " + round(q.v * 100) + "%", i * st, 0, st, c.h); });
  }, true);

  // { cols, wall: [0 | 1], seen: [cell in order], path?: [cell], from, to }   looking for a way through
  kind("search", (c, d) => {
    const { ink, g } = c, C = d.cols, R = d.wall.length / C, s = min(c.w / C, c.h / R), ox = (c.w - s * C) / 2, oy = (c.h - s * R) / 2, xy = (i) => [ox + (i % C) * s, oy + floor(i / C) * s], n = d.seen.length, order = new Map(d.seen.map((q, i) => [q, i]));
    d.wall.forEach((w, i) => { const [x, y] = xy(i), k = order.get(i); c.fill(w ? ink.ash : k != null ? (k > n - 8 && !d.path ? ink.fg : ink.deep) : ink.surface, w ? 0.9 : k != null ? 1 : 0.8).box(x + 0.5, y + 0.5, s - 1, s - 1); }); if (d.path && d.path.length > 1) c.way(d.path.map((i) => { const [x, y] = xy(i); return [x + s / 2, y + s / 2]; }).slice(0, max(2, ceil(d.path.length * c.p)))).line(ink.tension, max(1.6, s * 0.28)).stroke();
    [[d.from, ink.fg], [d.to, ink.tension]].forEach(([i, col]) => { const [x, y] = xy(i); c.fill(col).box(x + s * 0.2, y + s * 0.2, s * 0.6, s * 0.6); }); c.hit("map", n + " cells looked at" + (d.path ? ", way found in " + d.path.length + " steps" : ""), ox, oy, s * C, s * R);
  });

  // { rule: 0-255, cols, row: number }   each line follows from the one above; the middle column is marked
  kind("automaton", (c, d, m) => {
    const { ink, g } = c, C = d.cols, s = c.w / C, R = ceil(c.h / s) + 1, key = d.rule + "/" + C; if (m.key !== key) { m.key = key; m.all = [Uint8Array.from({ length: C }, (_, i) => (i === C >> 1 || rnd(i + d.rule) > 0.72 ? 1 : 0))]; } const top0 = floor(d.row), need = top0 + R; while (m.all.length < min(need, 6000)) { const a = m.all[m.all.length - 1], b = new Uint8Array(C); for (let i = 0; i < C; i++) b[i] = (d.rule >> ((a[(i + C - 1) % C] << 2) | (a[i] << 1) | a[(i + 1) % C])) & 1; m.all.push(b); }
    const off = (d.row - top0) * s; for (const pass of [0, 1]) { g.beginPath(); for (let j = 0; j < R; j++) { const r = m.all[(top0 + j) % m.all.length]; for (let i = 0; i < C; i++) if (r[i] && (i === C >> 1) === !!pass) g.rect(i * s, j * s - off, s - 0.7, s - 0.7); } c.fill(pass ? ink.tension : ink.accent, c.p); g.fill(); } c.hit("rows", "line " + top0 + ", rule " + d.rule, 0, 0, c.w, c.h);
  });

  // { points: [[x, y, z] x and z -1..1, y 0-1 up], hot?: index, label? }   things in the air, each tied to the ground
  kind("swarm", (c, d) => {
    const { ink } = c, k = min(c.w * 0.4, c.h * 0.62), a = c.still ? 0.5 : c.ms / 9000, cx = c.w / 2, gy = c.h * 0.78, P = (p) => { const x = p[0] * cos(a) - p[2] * sin(a), z = p[0] * sin(a) + p[2] * cos(a); return [cx + x * k, gy - z * k * 0.3 - p[1] * c.h * 0.6 * c.p, z]; };
    c.line(ink.border, 1, 0.8); for (let i = -4; i <= 4; i++) c.seg(...P([i / 4 * 1.25, 0, -1.25]).slice(0, 2), ...P([i / 4 * 1.25, 0, 1.25]).slice(0, 2)).seg(...P([-1.25, 0, i / 4 * 1.25]).slice(0, 2), ...P([1.25, 0, i / 4 * 1.25]).slice(0, 2));
    let tip; d.points.map((p, i) => [P(p), P([p[0], 0, p[2]]), i]).sort((u, v) => v[0][2] - u[0][2]).forEach(([p, q, i]) => { const hot = d.hot === i, on = c.on(i), near = H.clamp(0.75 - p[2] * 0.35); c.line(hot ? ink.tension : ink.fg3, hot ? 1.6 : 1, hot ? 1 : near * 0.3).seg(p[0], p[1], q[0], q[1]); c.fill(hot ? ink.tension : on ? ink.fg : ink.accent, hot || on ? 1 : 0.35 + near * 0.65).box(p[0] - 3, p[1] - 0.8, 6, 1.6); if (hot) tip = p; c.dot(i, "Unit " + (i + 1) + ", " + round(d.points[i][1] * 100) + " m up", p[0], p[1], 6); }); if (tip) c.lead(tip[0], tip[1], "UNIT " + (d.hot + 1), d.label || round(d.points[d.hot][1] * 100) + " m", ink.tension);
  }, true);

  // { left: [[names], [winners], ...], right: same, winner? }   both halves meet in the middle; undecided = null
  kind("bracket", (c, d) => {
    const { ink, g } = c, n = d.left.length, mid = min(c.w * 0.2, 96), sw = (c.w - mid) / 2 / n, bw = min(sw * 0.72, 62), bh = min(15, c.h / d.left[0].length * 0.62); const side = (R, s) => R.forEach((r, i) => r.forEach((q, j) => { const x = s < 0 ? i * sw : c.w - i * sw - bw, y = (j + 0.5) / r.length * c.h, through = i < n - 1 ? R[i + 1][j >> 1] === q && q != null : d.winner === q && q != null, col = through ? ink.accent : ink.strong; if (i < n - 1) { const y1 = ((j >> 1) + 0.5) / R[i + 1].length * c.h, ex = s < 0 ? x + bw : x, nx = s < 0 ? (i + 1) * sw : c.w - (i + 1) * sw, mx = (ex + nx) / 2; c.line(col, through ? 1.4 : 1); c.way([[ex, y], [mx, y], [mx, y1], [nx, y1]]).stroke(); } else c.line(col, through ? 1.4 : 1).seg(s < 0 ? x + bw : x, y, c.w / 2 + s * mid / 2, y); c.fill(through ? ink.mid : q == null ? ink.bg : ink.surface).box(x, y - bh / 2, bw, bh); c.line(col); g.strokeRect(round(x) + 0.5, round(y - bh / 2) + 0.5, round(bw) - 1, round(bh) - 1); if (q != null) { if (bh > 11) c.text(q, x + bw / 2, y, { a: "center", m: bw - 4, c: through || c.on(q) ? ink.fg : ink.fg3 }); c.hit(q + i, q + (through ? ", through" : ""), x, y - bh / 2, bw, bh); } })); side(d.left, -1); side(d.right, 1);
    const h = min(c.h * 0.5, 58); c.fill(ink.surface).box(c.w / 2 - mid / 2, c.h / 2 - h / 2, mid, h); c.line(d.winner ? ink.tension : ink.strong, 1.4); g.strokeRect(c.w / 2 - mid / 2, c.h / 2 - h / 2, mid, h); c.text(d.winner || "?", c.w / 2, c.h / 2, { a: "center", size: mid > 70 ? 20 : 11, c: d.winner ? ink.fg : ink.fg3 });
  });

  // { rungs: [{ out: name, on: [0 | 1 per contact], or?: 0 | 1, hot? }] }   a rung is lit when every contact lets it through
  kind("ladder", (c, d) => {
    const { ink } = c, n = d.rungs.length, h = c.h / n, x0 = 5, x1 = c.w - 5; c.line(ink.accent, 2.4).seg(x0, 2, x0, c.h - 2); c.line(ink.fg3, 2.4).seg(x1, 2, x1, c.h - 2);
    d.rungs.forEach((r, i) => { const y = (i + 0.4) * h, k = r.on.length, st = (x1 - x0 - 26) / (k + 0.4); let live = true, x = x0; const go = (a, b) => c.line(live ? (r.hot ? ink.tension : ink.accent) : ink.strong, live ? 2 : 1).seg(a, y, b, y); r.on.forEach((v, j) => { const q = x0 + (j + 0.7) * st; go(x, q - 4); c.line(v ? ink.fg : ink.fg3, 1.5).seg(q - 4, y - 5, q - 4, y + 5).seg(q + 4, y - 5, q + 4, y + 5); if (!v) c.seg(q - 5, y + 5, q + 5, y - 5); if (!j && r.or != null && h > 24) { const w = live && r.or; c.line(w ? ink.accent : ink.strong, w ? 2 : 1); c.way([[q - 12, y], [q - 12, y + h * 0.42], [q - 4, y + h * 0.42]]).stroke(); c.way([[q + 4, y + h * 0.42], [q + 12, y + h * 0.42], [q + 12, y]]).stroke(); c.line(w ? ink.fg : ink.fg3, 1.5).seg(q - 4, y + h * 0.42 - 4, q - 4, y + h * 0.42 + 4).seg(q + 4, y + h * 0.42 - 4, q + 4, y + h * 0.42 + 4); live = live && (v || r.or); } else live = live && !!v; x = q + 4; }); go(x, x1 - 20); c.line(live ? (r.hot ? ink.tension : ink.fg) : ink.fg3, 1.5).ring(x1 - 13, y, 6); if (live) c.fill(r.hot ? ink.tension : ink.accent).disc(x1 - 13, y, 3.5); c.line(live ? ink.fg : ink.strong).seg(x1 - 7, y, x1, y); c.hit(i, r.out + (live ? ", on" : ", off"), 0, i * h, c.w, h); });
  });

  // { rows: [{ name, deg, kt, hot? }] }   wind by height: the staff points into the wind, feathers count the speed
  kind("barbs", (c, d) => {
    const { ink } = c, n = d.rows.length, h = c.h / n, L = min(h * 1.1, 26), x = c.w / 2; c.line(ink.border).hair(x, 0, x, c.h);
    d.rows.forEach((r, i) => { const y = (i + 0.5) * h, a = (r.deg - 90) * D * c.p, on = c.on(r.name), col = r.hot ? ink.tension : on ? ink.fg : ink.accent, u = [cos(a), sin(a)], v = [cos(a + 1.2), sin(a + 1.2)]; c.line(col, 1.5).seg(x, y, x + u[0] * L, y + u[1] * L); let k = r.kt, p = L; while (k >= 50) { c.way([[x + u[0] * p, y + u[1] * p], [x + u[0] * (p - 2) + v[0] * 8, y + u[1] * (p - 2) + v[1] * 8], [x + u[0] * (p - 5), y + u[1] * (p - 5)]], 1).fill(col).paint(); k -= 50; p -= 6; } while (k >= 5) { const q = k >= 10 ? 8 : 4.5; c.line(col, 1.3).seg(x + u[0] * p, y + u[1] * p, x + u[0] * p + v[0] * q, y + u[1] * p + v[1] * q); k -= 10; p -= 3.4; } c.fill(ink.fg).disc(x, y, 1.6); c.text(r.name, 0, y, { c: on ? ink.fg : ink.fg3 }); c.text(round(r.kt), c.w, y, { a: "right", c: r.hot ? ink.tension : ink.fg2 }); c.hit(r.name, r.name + ", " + round(r.kt) + " kt from " + round(r.deg), 0, i * h, c.w, h); });
  });

  // { speed?: 1 }   flow round a post, with the swirls it sheds on alternate sides
  kind("wake", (c, d) => {
    const { ink, g } = c, tall = c.h > c.w, L = tall ? c.h : c.w, W = tall ? c.w : c.h, r = W * 0.075, gap = W * 0.6, t = c.still ? 0.35 : (c.ms / 2600 * (d.speed || 1)) % 2, V = []; const p0 = [L * 0.12, W / 2]; for (let k = -1; k < L / gap * 2; k++) { const x = p0[0] + r * 2 + (k + t) * gap / 2 * 1; if (x > p0[0] + r) V.push([x, W / 2 + (k % 2 ? 1 : -1) * W * 0.12, (k % 2 ? 1 : -1) * W * W * 0.62 * min(1, (x - p0[0]) / (W * 0.7))]); }
    const xy = (x, y) => (tall ? [y, x] : [x, y]); c.line(ink.border); g.strokeRect(0.5, 0.5, c.w - 1, c.h - 1); const N = 26; for (let i = 0; i < N; i++) { let x = 0, y = (i + 0.5) / N * W; const q = [xy(x, y)], core = abs(y - W / 2) < W * 0.24; for (let s = 0; s < 190 && x < L * c.p; s++) { let u = 1, v = 0; const X = x - p0[0], Y = y - p0[1], r2 = max(r * r, X * X + Y * Y), f = r * r / r2; u += -f * (X * X - Y * Y) / r2; v += -2 * f * X * Y / r2; for (const o of V) { const a = x - o[0], b = y - o[1], e = o[2] / (W * (a * a + b * b + W * W * 0.006)); u += -b * e * 0.34; v += a * e * 0.34; } const l = hypot(u, v) || 1; x += u / l * L / 130; y += v / l * L / 130; if (x < 0 || y < 0 || y > W) break; q.push(xy(x, y)); } c.way(q).line(core ? ink.accent : ink.strong, core ? 1.2 : 1, core ? 0.95 : 0.8).stroke(); }
    c.fill(ink.bg).disc(...xy(...p0), r); c.line(ink.fg, 1.8).ring(...xy(...p0), r); V.forEach((o, i) => { const q = xy(o[0], o[1]); if (o[0] > L) return; c.line(o[2] > 0 ? ink.tension : ink.fg2, 1.2).ring(q[0], q[1], 4); c.dot(i, "Swirl " + (i + 1) + (o[2] > 0 ? ", clockwise" : ", counterclockwise"), q[0], q[1], 10); });
  }, true);

  // { light?: degrees, label? }   a ball drawn only in dots: size is brightness
  kind("halftone", (c, d) => {
    const { ink } = c, R = min(c.w, c.h) / 2 - 6, cx = c.w / 2, cy = c.h / 2, t = c.still ? 0.4 : c.ms / 5200, l = (d.light == null ? -40 : d.light) * D, S = [cos(l) * 0.75, 0.5, -sin(l) * 0.2 - 0.5]; c.line(ink.strong).ring(cx, cy, R + 2); for (let la = -84; la <= 84; la += 8) { const n = max(4, round(44 * cos(la * D))); for (let i = 0; i < n; i++) { const a = i / n * TAU + t, p = [cos(la * D) * cos(a), sin(la * D), cos(la * D) * sin(a)]; if (p[2] > 0) continue; const b = max(0.06, p[0] * S[0] + p[1] * S[1] + p[2] * S[2]); c.fill(b > 0.75 ? ink.fg : ink.accent, 0.35 + b * 0.65).disc(cx + p[0] * R, cy - p[1] * R, (0.4 + b * 2.2) * R / 62 * c.p); } } c.dot("ball", d.label || "ball", cx, cy, R);
  }, true);

  // { items: [{ name, r: 0-1, v: 0-1, tone?: "warm", hot? }] }   bodies on a line, each with where it is
  kind("planets", (c, d) => {
    const { ink, g } = c, n = d.items.length, h = c.h / n, x = min(26, c.w * 0.24); c.line(ink.border).hair(x, 0, x, c.h); d.items.forEach((q, i) => { const y = (i + 0.5) * h, r = max(2.5, q.r * min(h * 0.44, x - 3)), on = c.on(q.name), col = q.hot ? ink.tension : q.tone === "warm" ? ink.inflow : mix(ink.accent, ink.fg, 0.5); c.fill(mix(ink.bg, col, 0.3)).disc(x, y, r); g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); c.fill(mix(ink.bg, col, 0.65)).disc(x - r * 0.25, y - r * 0.2, r); c.fill(col).disc(x - r * 0.45, y - r * 0.35, r * 0.85); g.restore(); const a = x * 2 + 4, w = c.w - a - 2; c.text(q.name, a, y - 8, { m: w, c: q.hot ? ink.tension : on ? ink.fg : ink.fg2 }); c.line(ink.strong).hair(a, y + 4, a + w, y + 4); c.line(q.hot ? ink.tension : ink.accent, 1.6).seg(a, y + 4.5, a + w * q.v * c.p, y + 4.5); c.fill(ink.fg).box(a + w * q.v * c.p - 1, y, 2, 9); c.hit(q.name, q.name + " " + round(q.v * 100) + "% round", 0, i * h, c.w, h); });
  });

  // { rings: [[words]], hot?: [ring, index], label? }   words on rings; the marked one comes to the top
  kind("dial", (c, d, m) => {
    const { ink, g } = c, R = min(c.w, c.h) / 2 - 4, cx = c.w / 2, cy = c.h / 2, n = d.rings.length; m.a = m.a || d.rings.map(() => 0); const shown = R < 62 ? 1 : n; const dt = m.ms && !c.still ? min(0.05, (c.ms - m.ms) / 1000) : 1; m.ms = c.ms || 1; d.rings.slice(0, shown).forEach((w, i) => { const r = R * (0.92 - i * 0.62 / n), st = TAU / w.length, want = d.hot && d.hot[0] === i ? -d.hot[1] * st : m.a[i] + (i % 2 ? -1 : 1) * 0.12 * (dt < 1 ? dt : 0), df = ((want - m.a[i] + PI) % TAU + TAU) % TAU - PI; m.a[i] += df * (d.hot && d.hot[0] === i ? 1 - Math.exp(-5 * dt) : 1); const each = ceil(c.wide(top(w, (q) => q.length) ? w.reduce((a, b) => (b.length > a.length ? b : a)) : "") / (r * st)); c.line(ink.border).ring(cx, cy, r + 8);
      w.forEach((q, j) => { const hot = d.hot && d.hot[0] === i && d.hot[1] === j, a = m.a[i] + j * st; if (!hot && j % max(1, each)) return; g.save(); g.translate(cx, cy); g.rotate(a); c.font(11, hot ? 600 : 400); g.textAlign = "center"; g.textBaseline = "middle"; c.fill(hot ? ink.tension : ink.fg3, c.p); g.fillText(q, 0, -r); g.restore(); c.dot(q, q, cx + sin(a) * r, cy - cos(a) * r, 9); }); }); c.fill(ink.tension).way([[cx - 4, 0], [cx + 4, 0], [cx, 5]], 1).paint(); if (d.label && R > 44) c.text(d.label, cx, cy, { a: "center", size: R > 80 ? 22 : 12, c: ink.fg });
  }, true);

  // { n?, hot?: index }   rings that rise, grow and let go
  kind("chamber", (c, d) => {
    const { ink } = c, n = d.n || 40, t = c.still ? 2 : c.ms / 1000; c.line(ink.border); for (let i = 1; i < 4; i++) c.hair(0, c.h * i / 4, c.w, c.h * i / 4); c.hair(c.w / 2, 0, c.w / 2, c.h); for (let i = 0; i < n; i++) { const T = 9 + rnd(i) * 16, u = (t / T + rnd(i + 90)) % 1, big = rnd(i + 40) ** 4, r = (2.5 + big * min(c.w * 0.32, 34)) * (0.5 + u * 0.8), x = rnd(i + 20) * c.w + sin(t * 0.7 + i) * 4, y = c.h * (1.05 - u * 1.12), hot = d.hot === i, on = c.on(i); c.line(hot ? ink.tension : on ? ink.fg : i % 3 ? ink.accent : ink.fg3, hot ? 1.8 : 1.1, min(1, u * 6, (1 - u) * 5) * c.p).ring(x, y, r); if (r < 8) c.fill(hot ? ink.tension : ink.fg2).disc(x, y, 1.1); c.dot(i, "No. " + (i + 1) + ", size " + round(r), x, y, r); }
  }, true);

  // { layers: [{ name, grain: 0-1, h: share, hot? }], falling?: number }   settled ground, finer towards the top
  kind("strata", (c, d) => {
    const { ink } = c, lw = c.w > 120 ? 44 : 0, w = c.w - lw, y0 = c.h * 0.24, all = sum(d.layers, (l) => l.h); let y = y0, id = 0; const t = c.still ? 1 : c.ms / 1000; for (let i = 0; i < (d.falling == null ? 26 : d.falling); i++) { const u = (t / (2 + rnd(i) * 3) + rnd(i + 50)) % 1; c.line(ink.fg2, 1, 0.8).ring(rnd(i + floor(t / 5) * 0) * w, u * y0, 1 + rnd(i + 7) * 1.8); }
    d.layers.forEach((l) => { const h = l.h / all * (c.h - y0), r = 0.8 + l.grain * min(9, w * 0.1), on = c.on(l.name), col = l.hot ? ink.tension : on ? ink.fg : ink.fg3, st = r * 2.05; for (let j = 0; j * st * 0.88 + r < h; j++) for (let i = 0; i * st + r < w + r; i++) { const x = i * st + r + (j % 2 ? r : 0), q = 0.72 + rnd(id++) * 0.28; if (x + r > w || (j + 1) * st * 0.88 > h * c.p + st) continue; if (r < 2) c.fill(col, 0.3 + rnd(id) * 0.6).box(x, y + j * st * 0.88, 1.2, 1.2); else c.line(col, 1, 0.45 + rnd(id) * 0.5).ring(x, y + j * st * 0.88 + r, r * q); } c.line(l.hot ? ink.tension : ink.strong).hair(0, y, c.w, y); if (lw) c.text(l.name, w + 5, y + 10, { m: lw - 4, c: l.hot ? ink.tension : on ? ink.fg : ink.fg3 }); c.hit(l.name, l.name + ", " + round(l.h / all * 100) + "%", 0, y, c.w, h); y += h; });
  }, (d) => d.falling !== 0);

  // { verts, faces: [[i, j, k...]], hot?: face index }   a solid with light on it; see Helios.shapes
  kind("solid", (c, d) => {
    const { ink } = c, k = min(c.w, c.h) * 0.44, a = c.still ? 0.6 : c.ms / 3800, P = d.verts.map((v) => spin(v, a, 0.4)); d.faces.map((f, i) => { const p = f.map((j) => P[j]), u = p[1].map((v, n) => v - p[0][n]), w = p[2].map((v, n) => v - p[0][n]); let q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = hypot(...q) || 1, m = p[0].map((_, n) => sum(p, (e) => e[n]) / p.length); q = q.map((v) => v / l); if (sum(q, (v, n) => v * m[n]) < 0) q = q.map((v) => -v); return { i, p, q, z: m[2] }; }).filter((f) => f.q[2] < 0.02).sort((e, f) => f.z - e.z).forEach((f) => { const b = H.clamp(0.25 + 0.75 * max(0, f.q[0] * -0.4 + f.q[1] * 0.6 - f.q[2] * 0.7)), hot = d.hot === f.i, on = c.on(f.i), pts = f.p.map((p) => [c.w / 2 + p[0] * k * c.p, c.h / 2 - p[1] * k * c.p]); c.way(pts, 1).fill(mix(ink.bg, hot ? ink.tension : on ? ink.accent : ink.fg, hot ? 0.4 + b * 0.6 : b)).paint(); c.line(ink.bg, 0.8, 0.6).stroke(); c.shape(f.i, "Face " + (f.i + 1), pts); });
  }, true);

  // { stations: [{ name, deg, km }], max, every?: seconds }   a first and a second wave leaving one point
  kind("quake", (c, d) => {
    const { ink } = c, R = min(c.w, c.h) / 2 - 6, cx = c.w / 2, cy = c.h / 2, T = d.every || 8, u = c.still ? 0.6 : (c.ms / 1000 % T) / T, p = u * 1.7 * d.max, s = u * d.max; c.line(ink.border); for (let i = 1; i <= 4; i++) c.ring(cx, cy, R * i / 4); c.seg(cx - R, cy, cx + R, cy).seg(cx, cy - R, cx, cy + R); if (p < d.max) c.line(ink.accent, 1.6, 1 - p / d.max * 0.6).ring(cx, cy, p / d.max * R); c.line(ink.fg, 1.6, 1 - u * 0.8).ring(cx, cy, s / d.max * R); c.line(ink.tension, 1.5).ring(cx, cy, 5); c.fill(ink.tension).disc(cx, cy, 2);
    d.stations.forEach((q) => { const a = (q.deg - 90) * D, r = q.km / d.max * R, x = cx + cos(a) * r, y = cy + sin(a) * r, hit = s > q.km ? 2 : p > q.km ? 1 : 0, col = c.on(q.name) || hit === 2 ? ink.fg : hit ? ink.accent : ink.fg3; c.way([[x, y - 5], [x + 4.5, y + 3], [x - 4.5, y + 3]], 1); if (hit) c.fill(col).paint(); else c.line(col, 1.2).stroke(); if (R > 60) c.text(q.name, x + 8, y, { c: col }); c.dot(q.name, q.name + ", " + q.km + " km" + (hit === 2 ? ", both waves in" : hit ? ", first wave in" : ""), x, y, 9); });
  }, true);

  // { rows: [{ name, v: [], tone?: "warm" | "soft", hot? }], secs? }   a monitor: the beam rewrites the line and leaves a gap
  kind("sweep", (c, d) => {
    const { ink, g } = c, n = d.rows.length, lw = c.w > 220 ? 40 : 0, w = c.w - lw, h = c.h / n, u = c.still ? 1 : (c.ms / 1000 / (d.secs || 4)) % 1, bx = lw + u * w; c.line(ink.edge); for (let i = 0; i <= 12; i++) c.hair(lw + i / 12 * w, 0, lw + i / 12 * w, c.h);
    d.rows.forEach((r, i) => { const lo = low(r.v), hi = top(r.v), N = r.v.length, col = r.hot ? ink.tension : r.tone === "warm" ? ink.inflow : r.tone === "soft" ? ink.fg2 : ink.accent, pt = (k) => [lw + k / (N - 1) * w, i * h + h * 0.88 - (r.v[k] - lo) / (hi - lo || 1) * h * 0.76], cut = floor(u * (N - 1)), gap = max(2, round(N * 0.035)), a = [], b = []; for (let k = 0; k <= cut; k++) a.push(pt(k)); for (let k = min(N - 1, cut + gap); k < N; k++) b.push(pt(k)); if (b.length > 1) c.way(b).line(col, 1.2, 0.42).stroke(); if (a.length > 1) c.way(a).line(col, 1.5).stroke(); if (lw) c.text(r.name, 0, i * h + h / 2, { m: lw - 5, c: c.on(r.name) ? ink.fg : ink.fg3 }); c.fill(ink.fg).disc(...pt(cut), 2); c.hit(r.name, r.name + " " + fmt(r.v[cut]), 0, i * h, c.w, h); }); if (!c.still) c.line(ink.tension, 1.3).seg(bx, 0, bx, c.h);
  }, true);

  // { k, n? }   point i joined to point i x k, on one circle
  kind("loops", (c, d) => {
    const { ink, g } = c, n = d.n || 140, R = min(c.w, c.h) / 2 - 5, cx = c.w / 2, cy = c.h / 2, at = (i) => [cx - cos(i / n * TAU) * R, cy + sin(i / n * TAU) * R]; c.line(ink.strong).ring(cx, cy, R); for (const s of [0, 1]) { g.beginPath(); for (let i = 0; i < n * c.p; i++) if ((i < n / 2) === !s) { const a = at(i), b = at(i * d.k); g.moveTo(...a); g.lineTo(...b); } c.line(s ? ink.fg2 : ink.accent, 0.9, 0.6); g.stroke(); } c.dot("k", "times " + d.k.toFixed(2), cx, cy, R);
  });

  // { rings: [[0-1]], hot?: [ring, index] }   square frames going away from you, nearest first
  kind("tunnel", (c, d) => {
    const { ink } = c, n = d.rings.length, S = min(c.w, c.h) / 2 - 3, cx = c.w / 2, cy = c.h / 2, t = c.still ? 0 : c.ms / 2400 % 1, at = (z) => S * 1.25 / (1 + max(0, z) * 0.62); for (let i = n - 1; i >= 0; i--) { const q = d.rings[(i + (c.still ? 0 : floor(c.ms / 2400))) % n], a = min(S, at(i - t)), b = min(S, at(i - t + 0.72)); if (a - b < 0.6) continue; const m = q.length / 4, al = H.clamp(1.1 - i / n) * c.p; q.forEach((v, j) => { const s = floor(j / m), u0 = (j % m) / m * 2 - 1, u1 = (j % m + 0.92) / m * 2 - 1, p = (u, r) => [[u * r, -r], [r, u * r], [-u * r, r], [-r, -u * r]][s].map((e, k) => (k ? cy : cx) + e); c.way([p(u0, a), p(u1, a), p(u1, b), p(u0, b)], 1).fill(ink.ramp(0.1 + v * 0.85), al).paint(); }); } c.line(ink.fg2).ring(cx, cy, 5); c.hit("t", n + " frames deep", cx - S, cy - S, 2 * S, 2 * S);
  }, true);

  // { hot?: [atom, atom], calls?, verts?, edges?, balls? }   balls and sticks; a stand-in molecule when no atoms are given
  kind("molecule", (c, d, m) => kinds.wire.draw(c, { ...H.shapes.molecule, ...d }, m), true);

  H.shapes = (() => {
    const t = (1 + sqrt(5)) / 2, k = 1 / hypot(1, t), V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => v.map((x) => x * k)), F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const sv = [...V], sf = []; F.forEach((f) => { const m = [0, 1, 2].map((n) => sum(f, (i) => V[i][n]) / 3), l = hypot(...m), i = sv.push(m.map((x) => x / l * 1.05)) - 1; f.forEach((a, j) => sf.push([a, f[(j + 1) % 3], i])); });
    const e = new Map(); F.forEach((f) => f.forEach((a, j) => { const b = f[(j + 1) % 3]; e.set(min(a, b) + "/" + max(a, b), [a, b]); }));
    // Six-ring with one tail: a stand-in for a small molecule. Use with wire: { ...Helios.shapes.molecule, hot: [6, 7] }
    const mv = [], me = [], mb = []; for (let i = 0; i < 6; i++) { mv.push([cos(i * PI / 3 + PI / 6) * 0.42, sin(i * PI / 3 + PI / 6) * 0.42, 0]); mb.push(0.62); } for (let i = 0; i < 6; i++) me.push([i, (i + 1) % 6]); const at = (i, r, b) => { const l = hypot(...mv[i]), j = mv.push(mv[i].map((x) => x / l * r)) - 1; mb.push(b); me.push([i, j]); return j; }; const n = at(1, 0.8, 0.7); [0, 2, 3, 5].forEach((i) => at(i, 0.72, 0.38)); const o = at(4, 0.8, 0.62); [[0.22, 0.98, 0.1], [-0.22, 0.98, -0.1]].forEach((p) => { me.push([n, mv.push(p) - 1]); mb.push(0.38); }); [[0.24, -0.96, 0.12], [-0.24, -0.96, 0.12], [0, -0.92, -0.26]].forEach((p) => { me.push([o, mv.push(p) - 1]); mb.push(0.38); });
    return { icosa: { verts: V, faces: F, edges: [...e.values()] }, star: { verts: sv, faces: sf }, molecule: { verts: mv, edges: me, balls: mb } };
  })();

  for (const k of ["wake", "seeds", "galaxy", "snowflake", "halftone", "cloud", "swarm", "hourglass", "strata", "chamber", "tank", "process", "sankey", "tunnel", "solid", "wire", "molecule"]) kinds[k].slow = true;

  /* ================= MOTION: what makes a wall feel alive ================= */

  // Roll a number to its new value. Keeps the decimals of the target.
  function count(node, to, ms = 520) {
    const from = node._v == null ? to : node._v, dec = (fmt(to).split(".")[1] || "").replace(/\D/g, "").length; node._v = to; cancelAnimationFrame(node._r); if (H.still || from === to || document.hidden) { node.textContent = fmt(to); return; }
    const t0 = performance.now(); (function go(t) { const u = H.clamp((t - t0) / ms), v = from + (to - from) * (1 - (1 - u) ** 4); node.textContent = u < 1 && abs(to) < 1e4 ? v.toFixed(dec) : fmt(u < 1 ? v : to); if (u < 1) node._r = requestAnimationFrame(go); })(t0);
  }

  // One rhythm for a group of panels: beat({ every: 6, on(i), bar, hold })
  // It waits while someone points at or tabs into `hold`, while the tab is hidden, and it starts stopped under reduced motion.
  const beats = new Set(); let ticking = false;
  function beat(o) {
    const b = { t: 0, i: o.start || 0, run: !H.still, dead: false, api: null }, hold = o.hold; let over = false, inside = false; const a = () => { over = true; }, z = () => { over = false; }, f = (e) => { inside = e.target.matches && e.target.matches(":focus-visible"); }, l = () => { inside = false; }; if (hold) { hold.addEventListener("pointerenter", a); hold.addEventListener("pointerleave", z); hold.addEventListener("focusin", f); hold.addEventListener("focusout", l); }
    const show = () => { if (o.bar) o.bar.style.setProperty("--v", b.run ? min(1, b.t / o.every) : 0); };
    b.tick = (dt) => { if (!b.run || H.paused || over || inside) return; b.t += dt; if (b.t >= o.every) { b.t = 0; b.i++; o.on(b.i); } show(); };
    b.api = { next() { b.t = 0; b.i++; o.on(b.i); show(); }, play() { b.run = true; H.wake(); }, pause() { b.run = false; show(); }, get running() { return b.run; }, stop() { beats.delete(b); if (hold) { hold.removeEventListener("pointerenter", a); hold.removeEventListener("pointerleave", z); hold.removeEventListener("focusin", f); hold.removeEventListener("focusout", l); } } };
    beats.add(b); if (!ticking) { ticking = true; H.loop((dt) => { let live = false; beats.forEach((q) => { q.tick(dt); live = live || q.run; }); return live; }); } H.wake(); return b.api;
  }
  Object.assign(H, { count, beat });

  H.instrument = instrument; H.kinds = kinds; H.mix = mix; H.inks = () => ink || (ink = inks()); H.fmt = fmt;
})();
