// The action games. Each phone runs its own copy of the level (built from a
// shared seed) so controls feel instant; the big screen draws everyone at once
// from the positions phones stream in. The boss fight is simulated on the
// screen (see boss.js) and phones act as controllers.
import {avatar, picture, boss as bossArt, fist, itemIcon, icon} from "./art.js";
import {rng, boosts} from "./stages.js";

const INK = "#240d41", CREAM = "#fff9ee";
const SEND_EVERY = .1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const face = i => faceImg(i);
let beep = () => {};
const esc = v => String(v).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);


function canvasOf(el) {
  const canvas = el.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const size = {w: 1, h: 1};
  function fit() {
    const r = canvas.getBoundingClientRect();
    const dpr = document.documentElement.classList.contains("lite") ? 1 : Math.min(2, window.devicePixelRatio || 1);
    size.w = Math.max(1, r.width); size.h = Math.max(1, r.height);
    canvas.width = Math.round(size.w * dpr); canvas.height = Math.round(size.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  const watcher = new ResizeObserver(fit);
  watcher.observe(canvas);
  return {canvas, ctx, size, stop: () => watcher.disconnect()};
}
function loop(fn) {
  let raf, last = performance.now();
  const frame = now => { fn(Math.min(.05, (now - last) / 1000), now); last = now; raf = requestAnimationFrame(frame); };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
// Pre-drawn sprites: shapes are painted once into a small canvas and then
// stamped, which is far cheaper for slow TV devices than redrawing paths.
const sprites = new Map();
function sprite(key, w, h, paint) {
  const scale = document.documentElement.classList.contains("lite") ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const id = key + "|" + Math.round(w) + "x" + Math.round(h) + "@" + scale;
  let s = sprites.get(id);
  if (!s) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w * scale)); c.height = Math.max(1, Math.ceil(h * scale));
    const x = c.getContext("2d");
    x.scale(scale, scale);
    paint(x, w, h);
    s = c;
    sprites.set(id, s);
    if (sprites.size > 600) sprites.delete(sprites.keys().next().value);
  }
  return s;
}
const faces = new Map();
const faceImg = i => { if (!faces.has(i)) faces.set(i, picture(avatar(i))); return faces.get(i); };
function draw(ctx, img, x, y, size, alpha = 1, turn = 0) {
  if (!img.complete || !img.naturalWidth) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
  ctx.restore();
}
function box(ctx, x, y, w, h, r, fill, line = 0) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) { ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke(); }
}
function text(ctx, value, x, y, size, color = CREAM, align = "center") {
  ctx.font = `${size}px "Lilita One", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = size * .24;
  ctx.strokeStyle = INK;
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}
// Big-screen tiles: one row up to four players, two rows after that.
function tiles(n, w, h) {
  const cols = n > 4 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / cols), gap = 14;
  const tw = (w - gap * (cols + 1)) / cols, th = (h - gap * (rows + 1)) / rows;
  return Array.from({length: n}, (_, i) => ({x: gap + (i % cols) * (tw + gap), y: gap + Math.floor(i / cols) * (th + gap), w: tw, h: th}));
}
// Phones report a few times a second; glide between reports.
function follower() {
  const list = new Map();
  return {
    list,
    set(players) {
      for (const [id, [x, y, s, f]] of Object.entries(players || {})) {
        const p = list.get(+id);
        if (!p) list.set(+id, {x, y, tx: x, ty: y, s, f, hop: 1});
        else {
          // A new spot means a hop: animate it even though reports are 10 a second.
          if (Math.abs(p.tx - x) + Math.abs(p.ty - y) > .45 && Math.abs(p.ty - y) < 40) p.hop = 0;
          Object.assign(p, {tx: x, ty: y, s, f});
        }
      }
    },
    step(dt, wrap = 0) {
      for (const p of list.values()) {
        p.hop = Math.min(1, (p.hop ?? 1) + dt / .16);
        if (wrap && Math.abs(p.tx - p.x) > wrap / 2) p.x = p.tx;
        p.x = ease(p.x, p.tx, 14, dt);
        p.y = Math.abs(p.ty - p.y) > 40 ? p.ty : ease(p.y, p.ty, 14, dt);
      }
    }
  };
}
function clockFrom(state) {
  // Seconds since the stage started, by this device's clock.
  const start = performance.now() - (state.limit * 1000 - (state.remaining ?? state.limit * 1000));
  return () => (performance.now() - start) / 1000;
}

// ---------------------------------------------------------------- Sky Hop
const HW = 100, GRAVITY = 150, JUMP = 88;
class Sky {
  constructor(seed) {
    this.random = rng(seed);
    this.list = [{x: 41, y: 0, w: 18, k: "n", i: 0}];
    this.top = 0;
  }
  grow() {
    const r = this.random, h = this.top;
    const y = h + 8 + r() * (5 + Math.min(11, h / 45));
    const w = Math.max(11, 18 - h / 110);
    const roll = r();
    const k = h < 30 ? "n" : roll < .1 ? "s" : roll < .25 ? "c" : roll < .42 ? "m" : "n";
    const amp = k === "m" ? 8 + r() * 14 : 0;
    const x = amp + r() * (HW - w - 2 * amp);
    this.list.push({x, y, w, k, amp, sp: .8 + r() * .9, ph: r() * 6.3, i: this.list.length});
    this.top = y;
    // A crumbling cloud never stands alone: a solid one sits close by.
    if (k === "c") {
      const y2 = y + 2 + r() * 3;
      this.list.push({x: (x + 30 + r() * 30) % (HW - w), y: y2, w, k: "n", i: this.list.length});
      this.top = y2;
    }
  }
  near(lo, hi) {
    while (this.top < hi + 30) this.grow();
    return this.list.filter(p => p.y >= lo && p.y <= hi);
  }
  x(p, t) { return p.k === "m" ? p.x + Math.sin(t * p.sp + p.ph) * p.amp : p.x; }
}
function cloudSprite(kind, w, h) {
  return sprite("cloud-" + kind, w, h * 2.2, (c, W, H) => {
    const top = H - h - 3, line = Math.max(2, h * .16);
    const fill = {n: CREAM, s: CREAM, c: "#c4b8e0", m: "#8ff3f7"}[kind], shade = {n: "#e4d8f6", s: "#e4d8f6", c: "#a596c8", m: "#4fd7de"}[kind];
    // One outline around the whole puff: stroke it thick underneath, fill on top.
    const shape = () => {
      c.beginPath();
      c.roundRect(line, top, W - line * 2, h, h / 2);
      for (const [x, r] of [[.32, .17], [.62, .22]]) { c.moveTo(W * (x - r), top + h * .5); c.arc(W * x, top + h * .5, W * r, Math.PI, 0); c.closePath(); }
    };
    shape(); c.lineWidth = line * 2; c.lineJoin = "round"; c.strokeStyle = INK; c.stroke();
    shape(); c.fillStyle = fill; c.fill();
    c.save(); shape(); c.clip(); c.fillStyle = shade; c.fillRect(0, top + h * .55, W, h); c.fillStyle = "rgba(255,255,255,.7)";
    c.beginPath(); c.ellipse(W * .3, top - W * .06, W * .07, W * .035, -.3, 0, 7); c.fill(); c.restore();
    if (kind === "c") {
      c.lineWidth = line * .8;
      c.beginPath(); c.moveTo(W * .45, top - h * .5); c.lineTo(W * .52, top + h * .3); c.lineTo(W * .44, top + h); c.stroke();
      c.beginPath(); c.moveTo(W * .75, top); c.lineTo(W * .7, top + h * .6); c.stroke();
    }
    if (kind === "m") {
      c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = line * .7; c.lineCap = "round";
      c.beginPath(); c.moveTo(W * .1, top + h * .4); c.lineTo(W * .22, top + h * .4); c.moveTo(W * .8, top + h * .4); c.lineTo(W * .9, top + h * .4); c.stroke();
    }
  });
}
function springSprite(w, s) {
  return sprite("spring", w * .5, w * .55, (c, W, H) => {
    const line = Math.max(2, s * .6), cx = W / 2;
    c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath(); c.moveTo(cx - W * .25, H - 2);
    for (let k = 1; k <= 4; k++) c.lineTo(cx + (k % 2 ? W * .25 : -W * .25), H - 2 - (H * .62) * k / 4);
    c.lineWidth = line * 2.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = line * 1.2; c.strokeStyle = "#ffcf22"; c.stroke();
    box(c, W * .1, line, W * .8, H * .3, H * .12, "#ff5794", line);
  });
}
// Faraway things that drift past slowly as you climb.
const FAR = [{y: 140, x: .78, r: .16, c: "#ffcf22", ring: false}, {y: 420, x: .2, r: .1, c: "#ff8fbf", ring: true},
  {y: 760, x: .72, r: .2, c: "#7df1f5", ring: true}, {y: 1100, x: .3, r: .13, c: "#b3f238", ring: false}, {y: 1500, x: .65, r: .18, c: "#ffae32", ring: true}];
function drawSky(ctx, rect, sky, cam, t, people, broken) {
  const s = rect.w / HW, view = rect.h / s;
  ctx.save();
  ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
  // Dusk at the bottom, deep space by a thousand.
  const depth = clamp(cam / 1000, 0, 1);
  const g = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  g.addColorStop(0, `hsl(${255 - depth * 20} 72% ${24 - depth * 14}%)`);
  g.addColorStop(1, `hsl(${290 - depth * 40} 70% ${46 - depth * 26}%)`);
  ctx.fillStyle = g;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  for (const f of FAR) {
    const y = rect.y + rect.h - (f.y - cam * .3) * s;
    const r = f.r * Math.min(rect.w, rect.h * .6) * .8;
    if (y < rect.y - r * 2 || y > rect.y + rect.h + r * 2) continue;
    const img = sprite("planet-" + f.c + f.ring, r * 3, r * 3, (c, W, H) => {
      c.globalAlpha = .6;
      c.beginPath(); c.arc(W / 2, H / 2, r, 0, 7); c.fillStyle = f.c; c.fill();
      c.beginPath(); c.arc(W / 2 + r * .25, H / 2 + r * .2, r * .8, 0, 7); c.fillStyle = "rgba(36,13,65,.25)"; c.fill();
      if (f.ring) { c.beginPath(); c.ellipse(W / 2, H / 2, r * 1.45, r * .35, -.35, 0, 7); c.lineWidth = r * .12; c.strokeStyle = "rgba(255,249,238,.7)"; c.stroke(); }
    });
    ctx.drawImage(img, rect.x + f.x * rect.w - r * 1.5, y - r * 1.5, r * 3, r * 3);
  }
  // Twinkling stars at two depths.
  for (let i = 0; i < 34; i++) {
    const far = i % 2, sp = far ? .12 : .3;
    const sx = rect.x + ((i * 37.3) % 100) / 100 * rect.w;
    const sy = rect.y + (((i * 61.7 + cam * s * sp) % rect.h) + rect.h) % rect.h;
    ctx.globalAlpha = (.35 + .35 * Math.sin(t * (1.5 + i % 5) + i)) * (.4 + depth * .6) + .2;
    ctx.fillStyle = i % 7 ? CREAM : "#ffcf22";
    const z = far ? 2 : 3;
    ctx.fillRect(sx, sy, z, z);
  }
  ctx.globalAlpha = 1;
  const Y = y => rect.y + rect.h - (y - cam) * s;
  // A little flag every hundred.
  for (let m = Math.ceil(cam / 100) * 100; m < cam + view; m += 100) {
    if (!m) continue;
    const y = Y(m);
    ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fillRect(rect.x, y - 1, rect.w, 2);
    box(ctx, rect.x + 6, y - s * 5.5, s * 11, s * 5, s * 1.5, "rgba(36,13,65,.6)");
    text(ctx, m, rect.x + 6 + s * 5.5, y - s * 3, Math.max(11, s * 3.4), "rgba(255,249,238,.85)");
  }
  for (const p of sky.near(cam - 10, cam + view + 10)) {
    if (broken?.has(p.i)) continue;
    const x = rect.x + sky.x(p, t) * s, y = Y(p.y), w = p.w * s, h = 3.6 * s;
    const img = cloudSprite(p.k, w, h);
    ctx.drawImage(img, x, y + h - img.height / img.width * w, w, img.height / img.width * w);
    if (p.k === "s") ctx.drawImage(springSprite(w, s), x + w * .25, y - w * .5, w * .5, w * .55);
  }
  for (const p of people) {
    const x = rect.x + p.x * s, size = 11 * s;
    // Squash on landing, stretch while flying up.
    const vy = p.vy ?? 0, stretch = clamp(1 + vy / 500, .85, 1.2);
    const y = Y(p.y) - 5.4 * s;
    ctx.globalAlpha = p.ghost ? .35 : 1;
    if (p.f & 4) {
      const flick = .8 + Math.sin(t * 40) * .2;
      for (const side of [-.2, .2]) {
        ctx.beginPath(); ctx.moveTo(x + size * (side - .1), y + size * .35); ctx.lineTo(x + size * side, y + size * (.4 + .8 * flick)); ctx.lineTo(x + size * (side + .1), y + size * .35);
        ctx.fillStyle = "#ffae32"; ctx.fill(); ctx.lineWidth = Math.max(2, s * .6); ctx.strokeStyle = INK; ctx.stroke();
      }
    }
    if (p.f & 8) {
      ctx.beginPath(); ctx.arc(x, y - size * .65, size * .75, Math.PI, 0);
      ctx.fillStyle = "#ff6aaa"; ctx.fill(); ctx.lineWidth = Math.max(2, s * .7); ctx.strokeStyle = INK; ctx.stroke();
    }
    const blink = p.f & 1 && Math.floor(t * 10) % 2;
    if (!blink) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1 / Math.sqrt(stretch), stretch);
      draw(ctx, face(p.avatar), 0, 0, size); ctx.restore();
    }
    if (p.ghost && p.name) text(ctx, p.name, x, y - size * .75, Math.max(11, s * 3.2), "rgba(255,249,238,.85)");
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function hopPhone(el, state, send) {
  const {ctx, size, canvas, stop: unfit} = canvasOf(el);
  const sky = new Sky(state.seed);
  const me = state.players.find(p => p.id === state.me);
  const has = k => me.items.includes(k);
  const jump = JUMP * (has("springs") ? 1.12 : 1);
  const p = {x: 50, y: 0, vx: 0, vy: jump, best: 0, frozen: 0, jetT: 0, chuteT: 0, chute: has("parachute")};
  let jet = has("jetpack"), cam = 0, timer = 0, dir = 0;
  const broken = new Set(), held = new Map(), keys = new Set();
  const people = follower();
  const now = clockFrom(state);
  const score = el.querySelector(".score b");
  const jetButton = el.querySelector("[data-jet]");
  const steer = () => { dir = keys.has("ArrowLeft") ? -1 : keys.has("ArrowRight") ? 1 : [...held.values()].at(-1) || 0; };
  canvas.onpointerdown = e => { held.set(e.pointerId, e.clientX < size.w / 2 ? -1 : 1); steer(); };
  canvas.onpointermove = e => { if (held.has(e.pointerId)) { held.set(e.pointerId, e.clientX < size.w / 2 ? -1 : 1); steer(); } };
  canvas.onpointerup = canvas.onpointercancel = canvas.onpointerleave = e => { held.delete(e.pointerId); steer(); };
  const key = down => e => {
    if (!["ArrowLeft", "ArrowRight", " "].includes(e.key)) return;
    e.preventDefault();
    if (e.key === " " && down) return fire();
    down ? keys.add(e.key) : keys.delete(e.key);
    steer();
  };
  const onDown = key(true), onUp = key(false);
  addEventListener("keydown", onDown); addEventListener("keyup", onUp);
  function fire() {
    if (!jet || p.frozen > 0) return;
    jet = false; p.jetT = 1.6;
    jetButton?.remove();
  }
  if (jetButton) jetButton.onclick = fire;
  function fall() {
    if (p.chute) { p.chute = false; p.chuteT = 1.2; p.vy = jump * 1.75; navigator.vibrate?.(40); return; }
    p.frozen = 1.1;
    navigator.vibrate?.([60, 40, 60]);
    const spot = sky.near(cam + 6, cam + 200).find(q => q.k === "n" && !broken.has(q.i)) || sky.near(cam, cam + 400)[0];
    p.x = sky.x(spot, now()) + spot.w / 2; p.y = spot.y; p.vy = jump;
  }
  const stopLoop = loop(dt => {
    const t = now(), view = size.h / (size.w / HW);
    if (p.frozen > 0) p.frozen -= dt;
    else {
      p.vx = ease(p.vx, dir * 78, 14, dt);
      p.x = (p.x + p.vx * dt + HW) % HW;
      if (p.jetT > 0) { p.jetT -= dt; p.vy = 125; } else p.vy -= GRAVITY * dt;
      if (p.chuteT > 0) p.chuteT -= dt;
      const before = p.y;
      p.y += p.vy * dt;
      if (p.vy < 0) for (const q of sky.near(p.y - 4, before + 1)) {
        const dx = ((p.x - (sky.x(q, t) + q.w / 2)) % HW + HW * 1.5) % HW - HW / 2;
        if (broken.has(q.i) || before < q.y || p.y > q.y || Math.abs(dx) > q.w / 2 + 3) continue;
        p.y = q.y;
        p.vy = jump * (q.k === "s" ? 1.65 : 1);
        beep(q.k === "s" ? [523, 784, 1046] : [700], .04);
        if (q.k === "c") broken.add(q.i);
        break;
      }
      cam = Math.max(cam, p.y - view * .38);
      if (p.y < cam - 6) fall();
      if (Math.floor(p.y) > p.best) { p.best = Math.floor(p.y); score.textContent = p.best; }
    }
    people.step(dt, HW);
    const flags = (p.frozen > 0 ? 1 : 0) | (p.jetT > 0 ? 4 : 0) | (p.chuteT > 0 ? 8 : 0);
    const ghosts = state.players.filter(q => q.id !== me.id && people.list.has(q.id))
      .map(q => ({...people.list.get(q.id), avatar: q.avatar, name: q.name, ghost: true}));
    drawSky(ctx, {x: 0, y: 0, w: size.w, h: size.h}, sky, cam, t, [...ghosts, {...p, vy: p.frozen > 0 ? 0 : p.vy, f: flags, avatar: me.avatar}], broken);
    if ((timer += dt) >= SEND_EVERY) { timer = 0; send({x: p.x, y: p.y, s: p.best, f: flags}); }
  });
  return {
    live(data) { people.set(data.players); },
    stop() { stopLoop(); unfit(); removeEventListener("keydown", onDown); removeEventListener("keyup", onUp); }
  };
}

function hopScreen(el, state) {
  const {ctx, size, stop: unfit} = canvasOf(el);
  const sky = new Sky(state.seed);
  const now = clockFrom(state);
  const people = follower();
  const cams = new Map();
  let best = {};
  const stopLoop = loop(dt => {
    const t = now(), list = state.players.filter(p => !p.late);
    people.step(dt, HW);
    const leader = Math.max(1, ...Object.values(best));
    tiles(list.length, size.w, size.h).forEach((rect, i) => {
      const player = list[i], p = people.list.get(player.id) || {x: 50, y: 0, f: 0};
      const view = rect.h / (rect.w / HW);
      cams.set(player.id, Math.max(cams.get(player.id) || 0, p.y - view * .38));
      ctx.save();
      ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 18); ctx.clip();
      drawSky(ctx, rect, sky, cams.get(player.id), t, [{...p, avatar: player.avatar}]);
      ctx.restore();
      ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 18);
      ctx.lineWidth = 4; ctx.strokeStyle = (best[player.id] || 0) >= leader ? "#ffcf22" : INK; ctx.stroke();
      header(ctx, rect, player, best[player.id] || 0, (best[player.id] || 0) >= leader && leader > 1);
    });
  });
  return {
    live(data) { people.set(data.players); best = data.best || {}; },
    stop() { stopLoop(); unfit(); }
  };
}
function header(ctx, rect, player, value, lead) {
  const h = Math.min(54, rect.h * .14);
  box(ctx, rect.x + 8, rect.y + 8, rect.w - 16, h, h / 2, "rgba(36,13,65,.78)");
  draw(ctx, face(player.avatar), rect.x + 8 + h / 2, rect.y + 8 + h / 2, h * .82);
  ctx.save();
  ctx.font = `800 ${h * .36}px Nunito, system-ui, sans-serif`;
  ctx.fillStyle = CREAM; ctx.textBaseline = "middle"; ctx.textAlign = "left";
  ctx.fillText(player.name, rect.x + 14 + h, rect.y + 8 + h / 2, rect.w - h * 3.2);
  ctx.restore();
  text(ctx, (lead ? "★ " : "") + value, rect.x + rect.w - 20, rect.y + 8 + h / 2, h * .5, lead ? "#ffcf22" : CREAM, "right");
}

// ---------------------------------------------------------------- Road Rush
const COLS = 9;
const CARS = ["#ff5794", "#ffcf22", "#45e8ef", "#b3f238", "#ffae32", "#bc92ff"];
class Road {
  constructor(seed) {
    this.random = rng(seed);
    this.rows = [];
    for (let i = 0; i < 3; i++) this.grass(i ? .12 : 0);
  }
  grass(density = .2) {
    const r = this.random;
    const trees = new Set();
    for (let c = 0; c < COLS; c++) if (r() < density) trees.add(c);
    if (trees.size > 5) trees.clear();
    // Decoration only: flowers and tufts don't block anything. Drawn from the
    // row number so every device sees the same meadow without using the seed.
    const n = this.rows.length;
    this.rows.push({k: "grass", trees, deco: [(n * 5) % COLS, (n * 7 + 3) % COLS].filter(c => !trees.has(c)), rock: n % 3 === 0});
  }
  lane(k, dir) {
    const r = this.random, d = Math.min(1, this.rows.length / 110);
    if (k === "road") {
      const len = r() < .25 ? 2.2 : 1.3;
      this.rows.push({k, dir, len, sp: 1.3 + r() * 1.5 + d * 2.4, gap: 2.4 + r() * 3 - d * .9, off: r() * 10, color: Math.floor(r() * CARS.length)});
    } else {
      const len = 2.4 + r() * 1.4 - d * .6;
      this.rows.push({k, dir, len, sp: .9 + r() * .9 + d * 1.1, gap: 1.3 + r() * 1.3 + d * 1.1, off: r() * 10});
    }
  }
  row(i) {
    while (this.rows.length <= i) {
      const r = this.random, prev = this.rows.at(-1).k, roll = r();
      if (prev !== "grass" && roll < .45) this.grass();
      else {
        const k = roll < .72 ? "road" : "water", count = 1 + Math.floor(r() * (k === "road" ? 3.4 : 2.6));
        let dir = r() < .5 ? 1 : -1;
        for (let j = 0; j < count; j++) { this.lane(k, dir); dir = -dir; }
        if (k === "water") this.grass(.1);
      }
    }
    return this.rows[i];
  }
  things(row, t) {
    if (row.k === "grass") return [];
    const spacing = row.len + row.gap, period = Math.ceil((COLS + row.len) / spacing) * spacing;
    return Array.from({length: Math.round(period / spacing)}, (_, j) => {
      const x = ((row.off + j * spacing + row.dir * row.sp * t) % period + period) % period - row.len;
      return {x, w: row.len, j};
    });
  }
}
function carSprite(color, len, cell) {
  const w = len * cell, h = cell;
  return sprite("car-" + color + len, w, h, (c, W, H) => {
    const line = Math.max(2, H * .06), truck = len > 2;
    c.fillStyle = "rgba(0,0,0,.28)"; c.beginPath(); c.roundRect(W * .06, H * .22, W * .9, H * .7, H * .2); c.fill();
    c.fillStyle = INK;
    for (const wx of truck ? [.12, .42, .78] : [.16, .7]) { c.beginPath(); c.roundRect(W * wx, H * .08, H * .32, H * .84, H * .08); c.fill(); }
    if (truck) {
      box(c, W * .04, H * .16, W * .66, H * .66, H * .1, "#fff9ee", line);
      c.fillStyle = color; c.fillRect(W * .04 + line, H * .4, W * .66 - line * 2, H * .16);
      box(c, W * .72, H * .2, W * .25, H * .6, H * .14, color, line);
      box(c, W * .86, H * .28, W * .07, H * .44, H * .04, "#c8f6ff", line * .6);
    } else {
      box(c, W * .04, H * .16, W * .92, H * .66, H * .22, color, line);
      box(c, W * .3, H * .26, W * .4, H * .46, H * .12, "rgba(255,255,255,.35)");
      box(c, W * .62, H * .26, W * .16, H * .46, H * .08, "#c8f6ff", line * .6);
      box(c, W * .16, H * .3, W * .1, H * .38, H * .06, "#c8f6ff", line * .6);
    }
    c.fillStyle = "#ffef9a"; c.fillRect(W * .9, H * .2, W * .05, H * .14); c.fillRect(W * .9, H * .64, W * .05, H * .14);
    c.fillStyle = "#ff4d5e"; c.fillRect(W * .05, H * .22, W * .03, H * .12); c.fillRect(W * .05, H * .64, W * .03, H * .12);
  });
}
function logSprite(len, cell) {
  return sprite("log" + len.toFixed(2), len * cell, cell, (c, W, H) => {
    const line = Math.max(2, H * .06);
    c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.roundRect(W * .04, H * .24, W * .94, H * .68, H * .3); c.fill();
    box(c, W * .02, H * .14, W * .96, H * .68, H * .32, "#a8642f", line);
    c.strokeStyle = "#7a4520"; c.lineWidth = line * .7; c.lineCap = "round";
    for (let k = 1; k < len * 2; k++) { const x = W * k / (len * 2); c.beginPath(); c.moveTo(x, H * .3 + (k % 2) * H * .12); c.lineTo(x + H * .3, H * .3 + (k % 2) * H * .12); c.stroke(); }
    c.beginPath(); c.ellipse(W * .9, H * .48, H * .14, H * .26, 0, 0, 7); c.fillStyle = "#e0a15f"; c.fill(); c.lineWidth = line * .6; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.ellipse(W * .9, H * .48, H * .06, H * .12, 0, 0, 7); c.strokeStyle = "#a8642f"; c.stroke();
  });
}
function treeSprite(cell) {
  return sprite("tree", cell, cell * 1.2, (c, W, H) => {
    const line = Math.max(2, W * .06), cx = W / 2, cy = H * .5;
    c.fillStyle = "rgba(0,0,0,.22)"; c.beginPath(); c.ellipse(cx + W * .06, H * .86, W * .4, W * .14, 0, 0, 7); c.fill();
    box(c, cx - W * .08, cy + W * .15, W * .16, W * .3, W * .05, "#8a5a2b", line * .8);
    c.beginPath(); c.arc(cx, cy, W * .4, 0, 7); c.fillStyle = "#1f8a4c"; c.fill(); c.lineWidth = line; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(cx + W * .06, cy + W * .06, W * .28, 0, 7); c.fillStyle = "#187240"; c.fill();
    c.beginPath(); c.arc(cx - W * .12, cy - W * .12, W * .15, 0, 7); c.fillStyle = "#3fcf78"; c.fill();
  });
}
function rowSprite(kind, w, cell, i) {
  // Rows are stamped from a few pre-drawn strips.
  const variant = kind === "grass" ? i % 2 : 0;
  return sprite("row-" + kind + variant, w, cell + 1, (c, W, H) => {
    if (kind === "grass") {
      c.fillStyle = variant ? "#47c26f" : "#3fb565"; c.fillRect(0, 0, W, H);
      c.fillStyle = variant ? "#3fb565" : "#4bcb75";
      for (let k = 0; k < 14; k++) { const x = ((k * 53 + variant * 31) % 100) / 100 * W, y = ((k * 37) % 80 + 10) / 100 * H; c.fillRect(x, y, Math.max(2, H * .05), Math.max(3, H * .12)); }
    } else if (kind === "road") {
      c.fillStyle = "#3b2f5c"; c.fillRect(0, 0, W, H);
      c.fillStyle = "rgba(0,0,0,.12)"; for (let k = 0; k < 18; k++) c.fillRect(((k * 61) % 100) / 100 * W, ((k * 29) % 90) / 100 * H, 3, 3);
    } else {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#3aa0ff"); g.addColorStop(1, "#2a7ee6");
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
  });
}
function drawRoad(ctx, rect, road, cam, t, people) {
  const cell = rect.w / COLS, rows = Math.ceil(rect.h / cell) + 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
  const Y = r => rect.y + rect.h - (r - cam + 1) * cell;
  const line = Math.max(2, cell * .07);
  const first = Math.max(0, Math.floor(cam) - 1), last = cam + rows;
  for (let i = first; i < last; i++) {
    const row = road.row(i), y = Y(i);
    ctx.drawImage(rowSprite(row.k, rect.w, cell, i), rect.x, y, rect.w, cell + 1);
    if (row.k === "road") {
      // Kerbs where the road meets grass, dashes between lanes.
      if (road.row(i + 1).k !== "road") { ctx.fillStyle = "#d9cdee"; ctx.fillRect(rect.x, y - cell * .06, rect.w, cell * .1); }
      if (i > 0 && road.row(i - 1).k !== "road") { ctx.fillStyle = "#d9cdee"; ctx.fillRect(rect.x, y + cell * .96, rect.w, cell * .1); }
      if (road.row(i + 1).k === "road") { ctx.fillStyle = "rgba(255,249,238,.55)"; for (let k = 0; k < COLS; k++) ctx.fillRect(rect.x + (k + .3) * cell, y - cell * .025, cell * .4, cell * .05); }
    }
    if (row.k === "water") {
      ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 2; ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const wx = rect.x + (((k * 2.3 + t * row.dir * .4) % COLS + COLS) % COLS) * cell;
        ctx.moveTo(wx, y + cell * .5); ctx.quadraticCurveTo(wx + cell * .25, y + cell * .35, wx + cell * .5, y + cell * .5);
      }
      ctx.stroke();
    }
    if (row.k === "grass") {
      for (const c of row.deco || []) {
        const fx = rect.x + (c + .5) * cell, fy = y + cell * .5;
        if (row.rock && c === row.deco[0]) { ctx.fillStyle = "#9b8cc4"; ctx.beginPath(); ctx.ellipse(fx, fy + cell * .1, cell * .18, cell * .12, 0, 0, 7); ctx.fill(); continue; }
        ctx.fillStyle = c % 2 ? "#fff9ee" : "#ffcf22";
        for (const [dx, dy] of [[-.12, -.06], [.1, .08], [-.02, .16]]) { ctx.beginPath(); ctx.arc(fx + dx * cell, fy + dy * cell, cell * .05, 0, 7); ctx.fill(); }
      }
    }
  }
  // Things sit on top of every row's ground, so a tall tree never gets cut off.
  for (let i = first; i < last; i++) {
    const row = road.row(i), y = Y(i);
    for (const c of row.trees || []) ctx.drawImage(treeSprite(cell), rect.x + c * cell, y - cell * .3, cell, cell * 1.2);
    for (const thing of road.things(row, t)) {
      const x = rect.x + thing.x * cell, w = thing.w * cell;
      if (row.k === "road") {
        const img = carSprite(CARS[(row.color + thing.j) % CARS.length], thing.w, cell);
        if (row.dir > 0) ctx.drawImage(img, x, y, w, cell);
        else { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, w, cell); ctx.restore(); }
      } else ctx.drawImage(logSprite(thing.w, cell), x, y + Math.sin(t * 3 + thing.j) * cell * .03, w, cell);
    }
  }
  for (const p of people) {
    const hop = clamp(p.hop ?? 1, 0, 1), lift = Math.sin(hop * Math.PI) * cell * .35;
    const blink = p.f & 1 && Math.floor(t * 10) % 2;
    const px = rect.x + p.x * cell, py = Y(p.y) + cell * .5;
    ctx.globalAlpha = p.ghost ? .35 : 1;
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(px, py + cell * .32, cell * .3 * (1 - lift / cell * .5), cell * .1, 0, 0, 7); ctx.fill();
    if (!blink) {
      // A little squash as it lands.
      const squash = hop > .8 && hop < 1 ? 1 - (1 - hop) * 1.2 : 1;
      ctx.save(); ctx.translate(px, py - lift); ctx.scale(2 - squash, squash); draw(ctx, face(p.avatar), 0, 0, cell * .9); ctx.restore();
    }
    if (p.f & 1) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; star(ctx, px + Math.cos(a) * cell * .4, py - cell * .5 + Math.sin(a) * cell * .12, cell * .1, "#ffcf22"); }
    if (p.f & 16) { ctx.beginPath(); ctx.arc(px, py - lift, cell * .55, 0, 7); ctx.strokeStyle = "#45e8ef"; ctx.lineWidth = line; ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function roadPhone(el, state, send) {
  const {ctx, size, canvas, stop: unfit} = canvasOf(el);
  const road = new Road(state.seed);
  const me = state.players.find(p => p.id === state.me);
  const has = k => me.items.includes(k);
  const pace = has("slowmo") ? .7 : 1;
  const p = {row: 0, x: 4.5, best: 0, frozen: 0, safe: 0, hop: 1, from: null, helmet: has("helmet")};
  let leaps = has("leap") ? 3 : 0, cam = 0, timer = 0, start = null;
  const people = follower();
  const now = clockFrom(state);
  const score = el.querySelector(".score b");
  const leapButton = el.querySelector("[data-leap]");
  const free = (row, x) => !(road.row(row).trees?.has(Math.floor(x)));
  function move(dr, dc) {
    if (p.frozen > 0 || p.hop < 1) return;
    const row = Math.max(0, p.row + dr);
    let x = p.x + dc;
    if (road.row(row).k !== "water") x = Math.floor(clamp(x, 0, COLS - .01)) + .5;
    if (x < 0 || x > COLS || !free(row, x) || (row === p.row && !dc)) return;
    p.from = {row: p.row, x: p.x};
    beep([620], .03);
    p.row = row; p.x = x; p.hop = 0;
    if (row > p.best) { p.best = row; score.textContent = row; }
  }
  function crash() {
    if (p.safe > 0) return;
    if (p.helmet) { p.helmet = false; p.safe = 1.3; navigator.vibrate?.(50); return; }
    p.frozen = 1.2;
    beep([220, 150], .1);
    navigator.vibrate?.([70, 40, 70]);
  }
  function respawn() {
    let row = p.row;
    while (row > 0 && road.row(row).k !== "grass") row--;
    const cols = [...Array(COLS).keys()].filter(c => free(row, c)).sort((a, b) => Math.abs(a + .5 - p.x) - Math.abs(b + .5 - p.x));
    p.row = row; p.x = (cols[0] ?? 4) + .5; p.safe = 1;
  }
  canvas.onpointerdown = e => { start = {x: e.clientX, y: e.clientY}; };
  canvas.onpointerup = e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    start = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return move(1, 0);
    if (Math.abs(dx) > Math.abs(dy)) move(0, Math.sign(dx)); else move(dy < 0 ? 1 : -1, 0);
  };
  const onKey = e => {
    const dir = {ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1]}[e.key];
    if (dir) { e.preventDefault(); move(...dir); }
    if (e.key === " ") { e.preventDefault(); leap(); }
  };
  addEventListener("keydown", onKey);
  function leap() {
    if (!leaps || p.frozen > 0 || p.hop < 1 || !free(p.row + 2, p.x)) return;
    leaps--;
    move(2, 0);
    p.safe = Math.max(p.safe, .25);
    if (leapButton) leapButton.querySelector("b").textContent = leaps;
    if (!leaps) leapButton?.remove();
  }
  if (leapButton) leapButton.onclick = leap;
  const stopLoop = loop(dt => {
    const t = now() * pace;
    if (p.hop < 1) p.hop = Math.min(1, p.hop + dt / .13);
    if (p.safe > 0) p.safe -= dt;
    if (p.frozen > 0) { p.frozen -= dt; if (p.frozen <= 0) respawn(); }
    else if (p.hop >= 1) {
      const row = road.row(p.row);
      const under = road.things(row, t).find(o => p.x > o.x + .15 && p.x < o.x + o.w - .15);
      if (row.k === "road" && under) crash();
      if (row.k === "water") {
        if (under) p.x += row.dir * row.sp * pace * dt;
        if (!under || p.x < 0 || p.x > COLS) crash();
      }
    }
    const shownRow = p.hop < 1 && p.from ? p.from.row + (p.row - p.from.row) * p.hop : p.row;
    const shownX = p.hop < 1 && p.from ? p.from.x + (p.x - p.from.x) * p.hop : p.x;
    cam = ease(cam, Math.max(0, shownRow - 3), 8, dt);
    people.step(dt);
    const flags = (p.frozen > 0 ? 1 : 0) | (pace < 1 ? 2 : 0) | (p.safe > 0 && !p.frozen ? 16 : 0);
    const ghosts = state.players.filter(q => q.id !== me.id && people.list.has(q.id))
      .map(q => ({...people.list.get(q.id), avatar: q.avatar, ghost: true}));
    drawRoad(ctx, {x: 0, y: 0, w: size.w, h: size.h}, road, cam, t, [...ghosts, {x: shownX, y: shownRow, hop: p.hop, f: flags, avatar: me.avatar}]);
    if ((timer += dt) >= SEND_EVERY) { timer = 0; send({x: shownX, y: shownRow, s: p.best, f: flags}); }
  });
  return {
    live(data) { people.set(data.players); },
    stop() { stopLoop(); unfit(); removeEventListener("keydown", onKey); }
  };
}

function roadScreen(el, state) {
  const {ctx, size, stop: unfit} = canvasOf(el);
  const road = new Road(state.seed);
  const now = clockFrom(state);
  const people = follower();
  const cams = new Map();
  let best = {};
  const stopLoop = loop(dt => {
    const list = state.players.filter(p => !p.late);
    people.step(dt);
    const leader = Math.max(1, ...Object.values(best));
    tiles(list.length, size.w, size.h).forEach((rect, i) => {
      const player = list[i], p = people.list.get(player.id) || {x: 4.5, y: 0, f: 0};
      cams.set(player.id, ease(cams.get(player.id) || 0, Math.max(0, p.y - 3), 6, dt));
      ctx.save();
      ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 18); ctx.clip();
      drawRoad(ctx, rect, road, cams.get(player.id), now() * (p.f & 2 ? .7 : 1), [{...p, avatar: player.avatar}]);
      ctx.restore();
      ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 18);
      ctx.lineWidth = 4; ctx.strokeStyle = (best[player.id] || 0) >= leader ? "#ffcf22" : INK; ctx.stroke();
      header(ctx, rect, player, best[player.id] || 0, (best[player.id] || 0) >= leader && leader > 1);
    });
  });
  return {
    live(data) { people.set(data.players); best = data.best || {}; },
    stop() { stopLoop(); unfit(); }
  };
}

// ---------------------------------------------------------------- Big Shush
const AWARDS = {hitter: ["Heavy Hitter", "glove"], untouchable: ["Untouchable", "bounce"], brain: ["Big Brain", "peek"]};

function fightPhone(el, state, send) {
  const me = state.players.find(p => p.id === state.me);
  const pad = el.querySelector(".pad"), alert = el.querySelector(".alert"), hearts = el.querySelector(".hearts");
  const bar = el.querySelector(".hp i"), picks = el.querySelector(".boosts"), quiz = el.querySelector(".recall");
  const clash = el.querySelector(".clash");
  let hits = 0, lane = me.id % 2, sentLane = -1, pick = null, last = null, asked = null, answered = null, mode = "";
  function place() { pad.querySelectorAll("button").forEach((b, i) => b.classList.toggle("here", i === lane)); }
  place();
  const bump = button => { button.classList.remove("pow"); void button.offsetWidth; button.classList.add("pow"); };
  pad.onpointerdown = e => {
    const button = e.target.closest("button");
    if (!button) return;
    e.preventDefault();
    lane = Number(button.dataset.side);
    hits++;
    place();
    bump(button);
  };
  clash.onpointerdown = e => { e.preventDefault(); hits++; bump(clash); navigator.vibrate?.(8); };
  picks.onclick = e => {
    const b = e.target.closest("[data-boost]");
    if (!b || pick) return;
    pick = b.dataset.boost;
    send({h: 0, l: lane, u: pick});
    picks.hidden = true;
  };
  quiz.onclick = e => {
    const b = e.target.closest("[data-answer]");
    if (!b || answered !== null) return;
    answered = Number(b.dataset.answer);
    send({h: 0, l: lane, a: answered});
    b.classList.add("mine");
    quiz.classList.add("locked");
  };
  const onKey = e => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { lane = e.key === "ArrowLeft" ? 0 : 1; hits++; place(); }
    if (e.key === " ") { e.preventDefault(); hits++; }
  };
  addEventListener("keydown", onKey);
  const pump = setInterval(() => {
    if (hits || lane !== sentLane) { send({h: Math.min(hits, 4), l: lane}); hits = Math.max(0, hits - 4); sentLane = lane; }
  }, 100);
  return {
    live(data) {
      const mine = data.players.find(p => p.id === me.id);
      if (!mine) return;
      bar.style.setProperty("--hp", data.hp / data.max);
      el.dataset.level = data.level;
      hearts.innerHTML = Array.from({length: Math.max(mine.hearts, 0)}, () => itemIcon("heart")).join("");
      if (last && mine.hearts < last.hearts) { navigator.vibrate?.([80, 40, 80]); el.classList.remove("ouch"); void el.offsetWidth; el.classList.add("ouch"); }
      const a = data.attack, q = data.question;
      const sided = a?.kind === "slam" || a?.kind === "traffic";
      mode = data.state === "quiz" || data.state === "boost" ? "quiz" : data.state === "clash" ? "clash" : data.state === "won" ? "won" :
        data.state === "intro" ? "intro" : mine.ko > 0 ? "ko" : a?.kind === "shush" && a.live ? "shush" : a?.kind === "quake" ? "quake" :
        a?.kind === "bomb" ? "bomb" : data.dazed ? "daze" : "fight";
      el.dataset.mode = mode;
      pad.querySelectorAll("button").forEach((b, i) => {
        b.classList.toggle("danger", sided && a.side === i);
        b.classList.toggle("soak", a?.kind === "bomb" && a.side === i);
      });
      const away = a?.side ? "LEFT" : "RIGHT", toward = a?.side ? "RIGHT" : "LEFT";
      let message = "";
      if (data.state === "won") message = "KNOCKOUT!";
      else if (data.state === "intro") message = "Get ready…";
      else if (data.state === "clash") message = "MASH! Push it back!";
      else if (data.state === "quiz") message = "Memory blast!";
      else if (data.state === "boost") message = mine.right ? (pick ? "Waiting for the team…" : "Right! Pick an upgrade") : "Missed it!";
      else if (data.banner) message = data.banner.text + "!";
      else if (mine.ko > 0) message = `Knocked out! Back in ${Math.ceil(mine.ko / 1000)}`;
      else if (a?.kind === "slam") message = a.live ? "SLAM!" : `Fist incoming! Go ${away}!`;
      else if (a?.kind === "traffic") message = a.live ? "HONK!" : `Car coming! Go ${away}!`;
      else if (a?.kind === "quake") message = a.live ? "BOOM!" : "Ground pound! TAP to jump!";
      else if (a?.kind === "shush") message = a.live ? "SHHH! Freeze!" : "It’s about to shush…";
      else if (a?.kind === "bomb") message = `Echo bomb! ${a.need} on the ${toward} (${a.under}/${a.need})`;
      else if (data.dazed) message = "DAZED! HIT IT!";
      alert.textContent = message;
      clash.hidden = data.state !== "clash";
      // Memory blast: answer on the phone.
      if (data.state === "quiz" && q && asked !== q.text) {
        asked = q.text; answered = null;
        quiz.classList.remove("locked");
        quiz.innerHTML = `<small class="tag">Memory blast!</small><h2>${esc(q.text)}</h2>${q.prompt ? `<p>${esc(q.prompt)}</p>` : ""}` +
          q.choices.map((c, i) => `<button type="button" data-answer="${i}">${esc(c)}</button>`).join("");
      }
      quiz.hidden = data.state !== "quiz";
      if (data.state === "boost" && mine.right && !pick && picks.hidden && !picks.dataset.shown) {
        picks.hidden = false; picks.dataset.shown = "1";
        picks.innerHTML = Object.entries(boosts).map(([k, b]) =>
          `<button type="button" data-boost="${k}">${itemIcon(k)}<b>${b.name}</b><small>${b.text}</small></button>`).join("");
      }
      if (data.state !== "boost") { picks.hidden = true; pick = null; delete picks.dataset.shown; }
      last = mine;
    },
    stop() { clearInterval(pump); removeEventListener("keydown", onKey); }
  };
}

function carAt(ctx, x, y, w, h, color, dir) {
  const line = Math.max(3, h * .07);
  ctx.save();
  ctx.translate(x, y);
  if (dir < 0) ctx.scale(-1, 1);
  ctx.fillStyle = "rgba(0,0,0,.25)";
  ctx.beginPath(); ctx.ellipse(0, h * .5, w * .5, h * .12, 0, 0, 7); ctx.fill();
  for (const wx of [-.3, .3]) { ctx.beginPath(); ctx.arc(w * wx, h * .32, h * .2, 0, 7); ctx.fillStyle = INK; ctx.fill(); ctx.beginPath(); ctx.arc(w * wx, h * .32, h * .08, 0, 7); ctx.fillStyle = "#9b8cc4"; ctx.fill(); }
  box(ctx, -w / 2, -h * .1, w, h * .48, h * .18, color, line);
  box(ctx, -w * .3, -h * .5, w * .52, h * .48, h * .16, color, line);
  box(ctx, w * .02, -h * .42, w * .17, h * .32, h * .06, "#c8f6ff", line * .6);
  box(ctx, -w * .24, -h * .42, w * .2, h * .32, h * .06, "#c8f6ff", line * .6);
  ctx.fillStyle = "#ffef9a"; ctx.fillRect(w / 2 - line * 2.2, -h * .02, line * 1.6, h * .16);
  // Headlight beam.
  const g = ctx.createLinearGradient(w / 2, 0, w * 1.4, 0);
  g.addColorStop(0, "rgba(255,239,154,.5)"); g.addColorStop(1, "rgba(255,239,154,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(w / 2, -h * .02); ctx.lineTo(w * 1.4, -h * .3); ctx.lineTo(w * 1.4, h * .45); ctx.lineTo(w / 2, h * .14); ctx.fill();
  ctx.restore();
}

// Memory blasts and the awards are cards over the fight on the big screen.
function recallCard(data, state) {
  const q = data.question;
  if (!q) return "";
  const reveal = data.state === "boost";
  const who = i => data.players.filter(p => p.answer === i).map(p => state.players.find(x => x.id === p.id)).filter(Boolean)
    .map(p => avatar(p.avatar)).join("");
  return `<small class="tag">Memory blast</small><h2>${esc(q.text)}</h2>${q.prompt ? `<p class="prompt">${esc(q.prompt)}</p>` : ""}
    <ol>${q.choices.map((c, i) => `<li class="${reveal ? i === q.answer ? "right" : "wrong" : ""}"><b>${esc(c)}</b><span>${reveal ? who(i) : ""}</span></li>`).join("")}</ol>
    ${reveal ? `<p class="strike">${data.strike ? `Memory strike! −${data.strike}` : "Nobody remembered…"}</p>` :
      `<div class="waiting">${data.players.map(p => { const i = state.players.find(x => x.id === p.id); return i ? `<i class="${p.answered ? "in" : ""}">${avatar(i.avatar)}</i>` : ""; }).join("")}</div>`}`;
}
function awardCards(data, state) {
  const cards = Object.entries(data.awards || {}).filter(([, id]) => id !== null).map(([k, id], i) => {
    const p = state.players.find(x => x.id === id);
    return p ? `<div class="award" style="--i:${i}">${itemIcon(AWARDS[k][1])}<b>${AWARDS[k][0]}</b>${avatar(p.avatar)}<span>${esc(p.name)}</span></div>` : "";
  });
  return `<div class="awards">${cards.join("")}</div>`;
}

// A small drum-and-bass loop for the finale that speeds up every phase.
function music(audio) {
  let ctx = null, timer = null, step = 0, at = 0, level = 1, mood = "fight", noise = null, master = null;
  const BASS = [[45, 0, 45, 0, 48, 0, 45, 43], [45, 45, 52, 45, 48, 48, 43, 47], [45, 57, 45, 55, 48, 60, 43, 55]];
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function note(type, f, t, len, vol, slide) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(master); o.start(t); o.stop(t + len + .02);
  }
  function hat(t, vol) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = "highpass"; f.frequency.value = 7000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + .06);
  }
  function tick() {
    const a = audio();
    if (!a) return;
    if (ctx !== a) {
      ctx = a; at = ctx.currentTime + .05;
      master = ctx.createGain(); master.gain.value = .16; master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * .1, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (mood === "off") return;
    const bpm = mood === "clash" ? 168 : [112, 128, 146][level - 1], beat = 60 / bpm / 4;
    if (at < ctx.currentTime) at = ctx.currentTime + .02;
    while (at < ctx.currentTime + .2) {
      const s = step % 16, quiet = mood === "calm";
      if (!quiet && (s % 4 === 0 || (level === 3 && s === 10))) note("sine", 150, at, .16, .9, 45);
      if (!quiet && level > 1 && (s === 4 || s === 12)) hat(at, .5);
      if (s % 2 === 1 || (level > 1 && !quiet)) hat(at, quiet ? .08 : .18);
      if (s % 2 === 0) { const n = BASS[level - 1][(s / 2) % 8]; if (n) note("triangle", hz(n - (quiet ? 0 : 12)), at, beat * 1.8, quiet ? .12 : .32); }
      if (mood === "clash" && s % 2 === 0) note("square", hz(69 + (s % 8)), at, beat, .05);
      at += beat; step++;
    }
  }
  timer = setInterval(tick, 50);
  return {
    set(l, m) { level = Math.max(1, Math.min(3, l)); mood = m; },
    stop() { clearInterval(timer); if (master) { master.gain.setTargetAtTime(0, ctx.currentTime, .1); setTimeout(() => master.disconnect(), 600); } }
  };
}

function fightScreen(el, state, fx) {
  const {ctx, size, stop: unfit} = canvasOf(el);
  const card = el.querySelector(".recall");
  const faces = new Map();
  const faceOf = (name, level) => { const k = name + level; if (!faces.has(k)) faces.set(k, picture(bossArt(name, level))); return faces.get(k); };
  const fistImg = picture(fist), heart = picture(itemIcon("heart"));
  const pops = [], dust = [], rings = [];
  const rain = Array.from({length: 70}, () => ({x: Math.random(), y: Math.random(), s: .8 + Math.random() * .6}));
  const embers = Array.from({length: 40}, () => ({x: Math.random(), y: Math.random(), s: .3 + Math.random() * .7}));
  const tune = music(fx.audio || (() => null));
  let data = null, prev = new Map(), shake = 0, hurtT = 0, seen = 0, t = 0, mark = null, won0 = false, flash = 0, comboPop = 0, lastCombo = 0;
  let cardKey = "", car = {}, quizzed = false, bolt = 0, wonAt = 0, lastState = "";
  const stopLoop = loop(dt => {
    t += dt;
    const {w, h} = size;
    ctx.clearRect(0, 0, w, h);
    if (!data) return;
    const a = data.attack, level = data.level, won = data.state === "won";
    tune.set(level, won ? "off" : data.state === "clash" ? "clash" : data.state === "fight" ? "fight" : "calm");
    if (a?.live && seen !== a.id) {
      seen = a.id;
      if (a.kind === "slam" || a.kind === "quake") { shake = a.kind === "quake" ? .7 : .45; beep([110, 82], .14); }
      if (a.kind === "quake") rings.push({t: 0});
      if (a.kind === "traffic") beep([440, 440, 349], .1);
      if (a.kind === "shush") beep([330, 300, 270], .18);
      if (a.kind === "bomb") { flash = .5; beep(a.under >= a.need ? [523, 659, 784] : [140, 90], .12); }
      if (a.kind === "slam") for (let i = 0; i < 10; i++) dust.push({x: (a.side ? .73 : .27) + (Math.random() - .5) * .2, y: .74, vx: (Math.random() - .5) * .3, vy: -Math.random() * .25, t: 0});
    }
    if (data.state !== lastState) {
      if (data.state === "quiz") beep([523, 659, 523, 659], .09);
      if (data.state === "clash") beep([392, 523, 784], .08);
      if (won) { wonAt = t; beep([392, 523, 659, 784, 1046], .12); }
      lastState = data.state;
    }
    shake = Math.max(0, shake - dt); hurtT = Math.max(0, hurtT - dt); flash = Math.max(0, flash - dt); comboPop = Math.max(0, comboPop - dt);
    ctx.save();
    if (shake) ctx.translate((Math.random() - .5) * 26 * shake, (Math.random() - .5) * 26 * shake);
    // Weather by phase: rain and lightning in the storm, embers in the meltdown.
    if (level === 2 && !won) {
      ctx.strokeStyle = "rgba(160,200,255,.28)"; ctx.lineWidth = 2; ctx.beginPath();
      for (const r of rain) { r.y = (r.y + dt * 1.4 * r.s) % 1; const x = r.x * w - r.y * 40, y = r.y * h; ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 26 * r.s); }
      ctx.stroke();
      if ((bolt -= dt) < 0) { bolt = 2.5 + Math.random() * 3; flash = Math.max(flash, .18); }
    }
    if (level === 3 && !won) {
      const g = ctx.createLinearGradient(0, h * .5, 0, h);
      g.addColorStop(0, "rgba(255,60,90,0)"); g.addColorStop(1, `rgba(255,60,90,${.22 + Math.sin(t * 3) * .06})`);
      ctx.fillStyle = g; ctx.fillRect(0, h * .5, w, h * .5);
      ctx.fillStyle = "#ffae32";
      for (const e of embers) { e.y = (e.y - dt * .12 * e.s + 1) % 1; ctx.globalAlpha = e.y * .8; ctx.fillRect(e.x * w + Math.sin(t * 2 + e.x * 9) * 12, e.y * h, 4 * e.s, 4 * e.s); }
      ctx.globalAlpha = 1;
    }
    // Floor and danger zones.
    const floor = h * .73, half = [w * .04, w * .5];
    box(ctx, w * .04, floor, w * .92, h * .26, 28, "rgba(36,13,65,.6)");
    ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.fillRect(w * .5 - 2, floor + 12, 4, h * .24);
    const pulse = a?.live ? .55 : .2 + .15 * Math.sin(t * 18);
    if (a?.kind === "slam" || a?.kind === "traffic") box(ctx, half[a.side], floor, w * .46, h * .26, 28, `rgba(255,77,94,${pulse})`);
    if (a?.kind === "quake") box(ctx, w * .04, floor, w * .92, h * .26, 28, `rgba(255,174,50,${pulse})`);
    if (a?.kind === "bomb") {
      const ok = a.under >= a.need;
      box(ctx, half[a.side], floor, w * .46, h * .26, 28, ok ? `rgba(179,242,56,${.25 + pulse * .3})` : `rgba(69,232,239,${pulse})`);
    }
    if (a?.kind === "shush" && a.live) { ctx.fillStyle = "rgba(20,10,60,.5)"; ctx.fillRect(0, 0, w, h); }
    // The boss.
    const bob = Math.sin(t * (1.8 + level * .5)) * h * .012;
    const dazed = data.dazed > 0;
    const faceName = won ? "out" : dazed ? "daze" : hurtT > 0 ? "hurt" : a?.kind === "shush" ? "shush" : a && !a.live ? "roar" : data.state === "clash" ? "roar" : "grin";
    if (mark === null) mark = data.hp;
    if (mark - data.hp >= data.max * .03) { mark = data.hp; hurtT = .25; }
    if (data.hp > mark) mark = data.hp;
    const rise = a?.kind === "quake" ? (a.live ? -h * .02 : (1 - a.warn / 1700) * h * .14) : 0;
    const bw = Math.min(w * .36, h * .5 * 1.26) * (1 + (level - 1) * .05);
    const fall = won ? Math.min(1, (t - wonAt) * .7) : 0;
    const bx = w / 2 + (dazed ? Math.sin(t * 7) * w * .01 : 0), by = h * .36 + bob - rise + fall * h * .25;
    if (dazed) { ctx.beginPath(); ctx.arc(bx, by, bw * .62, 0, 7); ctx.fillStyle = `rgba(255,207,34,${.15 + .1 * Math.sin(t * 12)})`; ctx.fill(); }
    if (a?.kind === "quake" && !a.live) { ctx.fillStyle = "rgba(20,4,45,.35)"; ctx.beginPath(); ctx.ellipse(w / 2, floor + 6, bw * (.3 + (1 - a.warn / 1700) * .2), 14, 0, 0, 7); ctx.fill(); }
    draw(ctx, faceOf(faceName, level), bx, by, bw * 1.02, won ? 1 - fall * .5 : 1, won ? fall * .4 : 0);
    if (dazed) {
      for (let k = 0; k < 3; k++) {
        const ang = t * 4 + k * 2.1;
        star(ctx, bx + Math.cos(ang) * bw * .32, by - bw * .2 + Math.sin(ang) * bw * .07, h * .022, "#ffcf22");
      }
      ctx.globalAlpha = .6 + .4 * Math.sin(t * 14);
      text(ctx, "DAZED! HIT IT!", w / 2, h * .66, h * .06, "#ffcf22");
      ctx.globalAlpha = 1;
    }
    // Telegraphs.
    if (a?.kind === "slam") {
      const fx2 = a.side ? w * .73 : w * .27;
      const fy = a.live ? floor - h * .02 : h * .22 - (1 - a.warn / 1700) * h * .06;
      draw(ctx, fistImg, fx2, fy, bw * .34, 1, a.live ? 0 : Math.sin(t * 20) * .06);
    }
    if (a?.kind === "shush") {
      if (!a.live) for (let k = 0; k < 3; k++) {
        const r = ((t * 1.2 + k / 3) % 1);
        ctx.beginPath(); ctx.arc(bx, by + bw * .2, bw * (.3 + r * .7), 0, 7);
        ctx.strokeStyle = `rgba(200,246,255,${(1 - r) * .5})`; ctx.lineWidth = 6; ctx.stroke();
      }
      text(ctx, a.live ? "SHHHHH!" : "…", w / 2, h * .1, h * .09, a.live ? "#c8f6ff" : CREAM);
    }
    if (a?.kind === "quake" && !a.live) text(ctx, "JUMP!", w / 2, h * .66, h * .07, "#ffae32");
    if (a?.kind === "traffic") {
      const dir = a.side ? -1 : 1, lane = a.side ? [w * .5, w * .96] : [w * .04, w * .5];
      const cy = floor + h * .1, ch = h * .12, cw = ch * 2.1;
      if (!a.live) {
        const ex = dir > 0 ? lane[0] + cw * .25 : lane[1] - cw * .25;
        ctx.globalAlpha = .5 + .5 * Math.sin(t * 20);
        text(ctx, dir > 0 ? "→" : "←", ex, cy, h * .09, "#ffef9a");
        ctx.globalAlpha = 1;
      } else {
        if (car.id !== a.id) car = {id: a.id, t: 0};
        car.t += dt;
        const run = (lane[1] - lane[0] + cw * 2) * Math.min(1, car.t / .55);
        carAt(ctx, dir > 0 ? lane[0] - cw + run : lane[1] + cw - run, cy, cw, ch, level === 3 ? "#ff5d5d" : "#ff5794", dir);
      }
    }
    if (a?.kind === "bomb") {
      const cx = a.side ? w * .73 : w * .27, k = a.live ? 1 : 1 - a.warn / 1800;
      const oy = h * .12 + (floor - h * .2) * k * k;
      if (!a.live) {
        ctx.beginPath(); ctx.ellipse(cx, floor + h * .13, w * .2 * k + 10, h * .05 * k + 4, 0, 0, 7);
        ctx.strokeStyle = a.under >= a.need ? "#b3f238" : "#45e8ef"; ctx.lineWidth = 5; ctx.setLineDash([14, 10]); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(cx, oy, h * .05, 0, 7); ctx.fillStyle = "#45e8ef"; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, oy, h * .05 + 10 + Math.sin(t * 16) * 4, 0, 7); ctx.strokeStyle = "rgba(69,232,239,.6)"; ctx.lineWidth = 4; ctx.stroke();
        text(ctx, `${a.under}/${a.need}`, cx, oy, h * .04, INK);
        text(ctx, "STAND HERE", cx, floor - h * .04, h * .04, a.under >= a.need ? "#b3f238" : "#45e8ef");
      } else text(ctx, a.under >= a.need ? "BLOCKED!" : "BOOM!", cx, floor - h * .06, h * .07, a.under >= a.need ? "#b3f238" : "#ff5d5d");
    }
    // The beam clash: the meeting point shows who's winning.
    if (data.state === "clash") {
      const mouth = by + bw * .28, ground = floor + h * .02, meet = mouth + (ground - mouth) * data.push;
      const wob = Math.sin(t * 30) * 6;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#ff5d5d"; ctx.lineWidth = h * .06 + wob; ctx.beginPath(); ctx.moveTo(bx, mouth); ctx.lineTo(bx, meet); ctx.stroke();
      ctx.strokeStyle = "#ffd0d6"; ctx.lineWidth = h * .02; ctx.beginPath(); ctx.moveTo(bx, mouth); ctx.lineTo(bx, meet); ctx.stroke();
      ctx.strokeStyle = "#ffcf22"; ctx.lineWidth = h * .07 - wob; ctx.beginPath(); ctx.moveTo(bx, ground); ctx.lineTo(bx, meet); ctx.stroke();
      ctx.strokeStyle = "#fff9ee"; ctx.lineWidth = h * .025; ctx.beginPath(); ctx.moveTo(bx, ground); ctx.lineTo(bx, meet); ctx.stroke();
      ctx.lineCap = "butt";
      for (let k = 0; k < 8; k++) star(ctx, bx + (Math.random() - .5) * h * .16, meet + (Math.random() - .5) * h * .08, h * (.01 + Math.random() * .02), k % 2 ? "#fff9ee" : "#ffcf22");
      text(ctx, "MASH!", w * .2, h * .45, h * .1 + Math.sin(t * 20) * 4, "#ffcf22");
      text(ctx, "MASH!", w * .8, h * .45, h * .1 + Math.cos(t * 20) * 4, "#ffcf22");
    }
    // Health bar with a notch for each phase.
    const bar = {x: w * .2, y: h * .03, w: w * .6, h: h * .045};
    box(ctx, bar.x, bar.y, bar.w, bar.h, bar.h / 2, "rgba(36,13,65,.85)", 4);
    if (data.hp > 0) box(ctx, bar.x + 4, bar.y + 4, Math.max(bar.h, (bar.w - 8) * data.hp / data.max), bar.h - 8, bar.h / 2, ["#b3f238", "#45e8ef", "#ff5794"][level - 1]);
    for (const cut of [1 / 3, 2 / 3]) { ctx.fillStyle = INK; ctx.fillRect(bar.x + bar.w * cut - 2, bar.y, 4, bar.h); }
    text(ctx, `Phase ${level} · ${["Grumble", "Static Storm", "Meltdown"][level - 1]}`, w / 2, bar.y + bar.h + h * .03, h * .028, "rgba(255,249,238,.75)");
    // Team combo.
    if (data.combo > lastCombo && data.combo >= 10 && Math.floor(data.combo / 10) > Math.floor(lastCombo / 10)) comboPop = .25;
    lastCombo = data.combo;
    if (data.combo >= 5 && data.state === "fight") {
      const s = 1 + comboPop * 1.5;
      text(ctx, "COMBO", w * .1, h * .3, h * .03, "rgba(255,249,238,.8)");
      text(ctx, data.combo, w * .1, h * .37, h * .075 * s, data.combo >= 60 ? "#ff5794" : data.combo >= 25 ? "#ffcf22" : CREAM);
    }
    // Players by side; tapping lifts them into the air.
    const sides = [[], []];
    for (const p of data.players) {
      const info = state.players.find(q => q.id === p.id);
      if (info) sides[p.lane].push({...p, info});
    }
    sides.forEach((group, side) => group.forEach((p, i) => {
      const n = group.length, span = w * .38;
      const x = (side ? w * .53 : w * .07) + span * (i + .5) / Math.max(n, 1);
      const sz = Math.min(h * .12, span / Math.max(n, 1) * .7);
      const lift = p.ko > 0 ? 0 : data.state === "clash" ? Math.abs(Math.sin(t * 14 + i)) * sz * .15 : p.air ? sz * .3 : 0;
      const y = floor + h * .1 - lift;
      const old = prev.get(p.id);
      if (old && p.dmg > old.dmg && pops.length < 18 && data.state === "fight") pops.push({x: bx + (side ? 1 : -1) * bw * (.1 + Math.random() * .3), y: by + (Math.random() - .3) * bw * .35, t: 0, jump: p.id, crit: dazed});
      const punch = pops.some(q => q.jump === p.id && q.t < .15) ? -sz * .12 : 0;
      ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(x, floor + h * .1 + sz * .48, sz * .38 * (1 - lift / sz * .6), sz * .1, 0, 0, 7); ctx.fill();
      draw(ctx, face(p.info.avatar), x, y + punch + Math.sin(t * 9 + i) * (p.ko > 0 ? 0 : 3), sz, p.ko > 0 ? .4 : 1, p.ko > 0 ? 1.4 : 0);
      if (p.hit < 400) { ctx.beginPath(); ctx.arc(x, y, sz * .6, 0, 7); ctx.fillStyle = "rgba(255,77,94,.45)"; ctx.fill(); }
      for (let k = 0; k < p.hearts; k++) draw(ctx, heart, x + (k - (p.hearts - 1) / 2) * sz * .26, floor + h * .1 + sz * .62, sz * .24);
      if (p.pick && data.state === "boost") draw(ctx, picture(itemIcon(p.pick)), x, y - sz * .8, sz * .45);
      ctx.save(); ctx.font = `800 ${Math.max(12, sz * .2)}px Nunito, system-ui, sans-serif`; ctx.fillStyle = CREAM; ctx.textAlign = "center";
      ctx.fillText(p.info.name, x, floor + h * .1 + sz * .95); ctx.restore();
    }));
    prev = new Map(data.players.map(p => [p.id, p]));
    for (const pop of pops) {
      pop.t += dt;
      ctx.globalAlpha = clamp(1 - pop.t * 2.6, 0, 1);
      star(ctx, pop.x, pop.y, h * (pop.crit ? .05 : .035) * (.6 + pop.t * 2), pop.crit ? "#ff5794" : "#ffcf22");
      ctx.globalAlpha = 1;
    }
    for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t > .4) pops.splice(i, 1);
    for (const d of dust) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; ctx.globalAlpha = clamp(1 - d.t * 1.6, 0, 1); ctx.beginPath(); ctx.arc(d.x * w, d.y * h, h * .02 * (1 + d.t * 2), 0, 7); ctx.fillStyle = "#b9add6"; ctx.fill(); }
    ctx.globalAlpha = 1;
    for (let i = dust.length - 1; i >= 0; i--) if (dust[i].t > .6) dust.splice(i, 1);
    for (const r of rings) { r.t += dt; ctx.beginPath(); ctx.ellipse(w / 2, floor + h * .12, w * .5 * r.t * 2, h * .06 * r.t * 2, 0, 0, 7); ctx.strokeStyle = `rgba(255,174,50,${clamp(1 - r.t * 2, 0, 1)})`; ctx.lineWidth = 8; ctx.stroke(); }
    for (let i = rings.length - 1; i >= 0; i--) if (rings[i].t > .5) rings.splice(i, 1);
    if (flash) { ctx.fillStyle = `rgba(230,240,255,${flash * .7})`; ctx.fillRect(-50, -50, w + 100, h + 100); }
    // Phase title cards.
    if (data.banner && !won) {
      const bh = h * .2, by2 = h * .4;
      ctx.fillStyle = "rgba(20,4,45,.82)"; ctx.fillRect(0, by2 - bh / 2, w, bh);
      ctx.fillStyle = ["#b3f238", "#45e8ef", "#ff5794"][level - 1]; ctx.fillRect(0, by2 - bh / 2, w, 6); ctx.fillRect(0, by2 + bh / 2 - 6, w, 6);
      if (data.banner.sub) text(ctx, data.banner.sub.toUpperCase(), w / 2, by2 - bh * .24, h * .035, "rgba(255,249,238,.8)");
      text(ctx, data.banner.text, w / 2, by2 + bh * .1, h * .09, "#ffcf22");
    }
    if (won) text(ctx, "KNOCKOUT!", w / 2, h * .2, h * .12 * Math.min(1, (t - wonAt) * 4), "#ffcf22");
    ctx.restore();
    // Cards over the fight only redraw when something on them changes.
    const showAwards = won && t - wonAt > 1.2;
    const key = data.state === "quiz" || data.state === "boost" ? JSON.stringify([data.state, data.question, data.players.map(p => [p.answered, p.answer])]) :
      showAwards ? "awards" : "";
    if (key !== cardKey) {
      cardKey = key;
      card.innerHTML = key === "awards" ? awardCards(data, state) : key ? recallCard(data, state) : "";
      card.classList.toggle("for-awards", key === "awards");
      card.hidden = !key;
    }
  });
  return {
    live(next) { data = next; },
    stop() { stopLoop(); unfit(); tune.stop(); }
  };
}
function star(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? r * .45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = Math.max(2, r * .15); ctx.strokeStyle = INK; ctx.stroke();
}

// ---------------------------------------------------------------- Mounting
export function arenaMarkup(state) {
  const kind = state.kind, phone = !!state.me;
  if (!phone) return `<section class="arena ${kind}"><canvas></canvas>${kind === "boss" ? `<div class="recall" hidden></div>` : ""}</section>`;
  const me = state.players.find(p => p.id === state.me);
  const has = k => me.items.includes(k);
  if (kind === "boss") return `<section class="arena fight" data-mode="fight">
    <div class="hp"><i></i></div><p class="alert" aria-live="polite"></p>
    <div class="pad"><button type="button" data-side="0" aria-label="Hit from the left">${avatar(me.avatar)}<b>HIT</b></button><button type="button" data-side="1" aria-label="Hit from the right">${avatar(me.avatar)}<b>HIT</b></button></div>
    <div class="hearts"></div><button type="button" class="clash" hidden>${avatar(me.avatar)}<b>PUSH!</b></button>
    <div class="boosts" hidden></div><div class="recall" hidden></div></section>`;
  const extra = kind === "hop" && has("jetpack") ? `<button type="button" class="power" data-jet>${itemIcon("jetpack")}Jetpack</button>` :
    kind === "road" && has("leap") ? `<button type="button" class="power" data-leap>${itemIcon("leap")}Leap ×<b>3</b></button>` : "";
  return `<section class="arena ${kind}"><canvas></canvas>
    <div class="score">${kind === "hop" ? icon("arrow") : ""}<b>0</b></div>${extra}</section>`;
}

export function mountArena(el, state, send, fx = {}) {
  const phone = !!state.me;
  if (fx.beep) beep = fx.beep;
  const make = {hop: [hopPhone, hopScreen], road: [roadPhone, roadScreen], boss: [fightPhone, fightScreen]}[state.kind];
  return phone ? make[0](el, state, send) : make[1](el, state, fx);
}
