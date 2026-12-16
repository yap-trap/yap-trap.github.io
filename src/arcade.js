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
const face = i => picture(avatar(i));
let beep = () => {};

function canvasOf(el) {
  const canvas = el.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const size = {w: 1, h: 1};
  function fit() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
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
        if (!p) list.set(+id, {x, y, tx: x, ty: y, s, f});
        else Object.assign(p, {tx: x, ty: y, s, f});
      }
    },
    step(dt, wrap = 0) {
      for (const p of list.values()) {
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
function drawSky(ctx, rect, sky, cam, t, people, broken) {
  const s = rect.w / HW, view = rect.h / s;
  ctx.save();
  ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
  const depth = clamp(cam / 900, 0, 1);
  const g = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
  g.addColorStop(0, `hsl(${262 - depth * 30} 70% ${22 - depth * 10}%)`);
  g.addColorStop(1, `hsl(${265 - depth * 20} 68% ${40 - depth * 18}%)`);
  ctx.fillStyle = g;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = "rgba(255,255,255,.55)";
  for (let i = 0; i < 26; i++) {
    const sx = rect.x + (i * 37.3 % 100) / 100 * rect.w;
    const sy = rect.y + ((i * 61.7 + cam * s * .25) % rect.h);
    ctx.fillRect(sx, sy, 2, 2);
  }
  const Y = y => rect.y + rect.h - (y - cam) * s;
  // Height marks every 100.
  ctx.setLineDash([6, 8]); ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 2;
  for (let m = Math.ceil(cam / 100) * 100; m < cam + view; m += 100) {
    if (!m) continue;
    ctx.beginPath(); ctx.moveTo(rect.x, Y(m)); ctx.lineTo(rect.x + rect.w, Y(m)); ctx.stroke();
    text(ctx, m, rect.x + 8, Y(m) - 12, Math.max(12, s * 4), "rgba(255,249,238,.7)", "left");
  }
  ctx.setLineDash([]);
  const line = Math.max(2, s * .7);
  for (const p of sky.near(cam - 10, cam + view + 10)) {
    if (broken?.has(p.i)) continue;
    const x = rect.x + sky.x(p, t) * s, y = Y(p.y), w = p.w * s, h = 3.6 * s;
    const fill = {n: CREAM, s: CREAM, c: "#b9add6", m: "#7df1f5"}[p.k];
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.arc(x + w * .32, y + h * .1, w * .17, Math.PI, 0);
    ctx.arc(x + w * .62, y + h * .1, w * .22, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke();
    if (p.k === "c") {
      ctx.beginPath(); ctx.moveTo(x + w * .45, y - h * .3); ctx.lineTo(x + w * .52, y + h * .4); ctx.lineTo(x + w * .46, y + h); ctx.stroke();
    }
    if (p.k === "s") {
      const cx = x + w / 2, top = y - w * .38;
      ctx.lineWidth = line * 1.6; ctx.strokeStyle = "#ffcf22";
      ctx.beginPath(); ctx.moveTo(cx - w * .14, y - 2);
      for (let k = 1; k <= 4; k++) ctx.lineTo(cx + (k % 2 ? w * .14 : -w * .14), y - 2 - (y - 2 - top) * k / 4);
      ctx.stroke();
      box(ctx, cx - w * .2, top - s * 1.6, w * .4, s * 1.8, s, "#ff5794", line * .7);
    }
  }
  for (const p of people) {
    const x = rect.x + p.x * s, y = Y(p.y) - 5.4 * s, size = 11 * s;
    ctx.globalAlpha = p.ghost ? .35 : 1;
    if (p.f & 4) {
      const flick = .8 + Math.sin(t * 40) * .2;
      ctx.beginPath(); ctx.moveTo(x - size * .28, y + size * .35); ctx.lineTo(x, y + size * (.35 + .75 * flick)); ctx.lineTo(x + size * .28, y + size * .35);
      ctx.fillStyle = "#ffae32"; ctx.fill(); ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke();
    }
    if (p.f & 8) {
      ctx.beginPath(); ctx.arc(x, y - size * .65, size * .75, Math.PI, 0);
      ctx.fillStyle = "#ff6aaa"; ctx.fill(); ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke();
    }
    const blink = p.f & 1 && Math.floor(t * 10) % 2;
    if (!blink) draw(ctx, face(p.avatar), x, y, size);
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
    drawSky(ctx, {x: 0, y: 0, w: size.w, h: size.h}, sky, cam, t, [...ghosts, {...p, f: flags, avatar: me.avatar}], broken);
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
    this.rows.push({k: "grass", trees});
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
      return {x, w: row.len};
    });
  }
}
function drawRoad(ctx, rect, road, cam, t, people) {
  const cell = rect.w / COLS, rows = Math.ceil(rect.h / cell) + 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
  const Y = r => rect.y + rect.h - (r - cam + 1) * cell;
  const line = Math.max(2, cell * .07);
  for (let i = Math.max(0, Math.floor(cam) - 1); i < cam + rows; i++) {
    const row = road.row(i), y = Y(i);
    ctx.fillStyle = row.k === "grass" ? (i % 2 ? "#47c26f" : "#3fb565") : row.k === "road" ? "#3b2f5c" : "#2f8cf0";
    ctx.fillRect(rect.x, y, rect.w, cell + 1);
    if (row.k === "road" && road.row(i + 1).k === "road") {
      ctx.strokeStyle = "rgba(255,249,238,.55)"; ctx.lineWidth = Math.max(2, cell * .05); ctx.setLineDash([cell * .4, cell * .4]);
      ctx.beginPath(); ctx.moveTo(rect.x, y); ctx.lineTo(rect.x + rect.w, y); ctx.stroke(); ctx.setLineDash([]);
    }
    if (row.k === "water") {
      ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const wx = rect.x + (((k * 2.3 + t * row.dir * .4) % COLS + COLS) % COLS) * cell;
        ctx.beginPath(); ctx.moveTo(wx, y + cell * .5); ctx.quadraticCurveTo(wx + cell * .25, y + cell * .35, wx + cell * .5, y + cell * .5); ctx.stroke();
      }
    }
    for (const c of row.trees || []) {
      const cx = rect.x + (c + .5) * cell, cy = y + cell * .5;
      ctx.beginPath(); ctx.arc(cx, cy, cell * .38, 0, 7); ctx.fillStyle = "#1f8a4c"; ctx.fill(); ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx - cell * .1, cy - cell * .1, cell * .14, 0, 7); ctx.fillStyle = "#3fcf78"; ctx.fill();
    }
    for (const thing of road.things(row, t)) {
      const x = rect.x + thing.x * cell, w = thing.w * cell;
      if (row.k === "road") {
        box(ctx, x + 2, y + cell * .16, w - 4, cell * .68, cell * .2, CARS[(row.color + Math.round(thing.x * 7)) % CARS.length] , line);
        box(ctx, x + w * (row.dir > 0 ? .55 : .12), y + cell * .26, w * .3, cell * .48, cell * .1, "#c8f6ff", line * .7);
        ctx.fillStyle = "#ffef9a";
        const front = row.dir > 0 ? x + w - 5 : x + 2;
        ctx.fillRect(front, y + cell * .22, 3, cell * .14); ctx.fillRect(front, y + cell * .64, 3, cell * .14);
      } else {
        box(ctx, x + 2, y + cell * .14, w - 4, cell * .72, cell * .3, "#a8642f", line);
        ctx.strokeStyle = "#7a4520"; ctx.lineWidth = line * .7;
        ctx.beginPath(); ctx.moveTo(x + w * .25, y + cell * .35); ctx.lineTo(x + w * .7, y + cell * .35); ctx.stroke();
      }
    }
  }
  for (const p of people) {
    const lift = Math.sin(clamp(p.hop || 0, 0, 1) * Math.PI) * cell * .3;
    const blink = p.f & 1 && Math.floor(t * 10) % 2;
    ctx.globalAlpha = p.ghost ? .35 : 1;
    if (!blink) draw(ctx, face(p.avatar), rect.x + p.x * cell, Y(p.y) + cell * .5 - lift, cell * .9);
    if (p.f & 16) { ctx.beginPath(); ctx.arc(rect.x + p.x * cell, Y(p.y) + cell * .5, cell * .55, 0, 7); ctx.strokeStyle = "#45e8ef"; ctx.lineWidth = line; ctx.stroke(); }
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
function fightPhone(el, state, send) {
  const me = state.players.find(p => p.id === state.me);
  const pad = el.querySelector(".pad"), alert = el.querySelector(".alert"), hearts = el.querySelector(".hearts");
  const bar = el.querySelector(".hp i"), picks = el.querySelector(".boosts");
  let hits = 0, lane = me.id % 2, sentLane = -1, pick = null, last = null, shake = 0;
  function place() { pad.querySelectorAll("button").forEach((b, i) => b.classList.toggle("here", i === lane)); }
  place();
  pad.onpointerdown = e => {
    const button = e.target.closest("button");
    if (!button) return;
    e.preventDefault();
    lane = Number(button.dataset.side);
    hits++;
    place();
    button.classList.remove("pow"); void button.offsetWidth; button.classList.add("pow");
  };
  picks.onclick = e => {
    const b = e.target.closest("[data-boost]");
    if (!b || pick) return;
    pick = b.dataset.boost;
    send({h: 0, l: lane, u: pick});
  };
  const onKey = e => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { lane = e.key === "ArrowLeft" ? 0 : 1; hits++; place(); }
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
      hearts.innerHTML = Array.from({length: Math.max(mine.hearts, 0)}, () => itemIcon("heart")).join("");
      if (last && mine.hearts < last.hearts) { navigator.vibrate?.([80, 40, 80]); el.classList.remove("ouch"); void el.offsetWidth; el.classList.add("ouch"); }
      const a = data.attack;
      el.dataset.mode = data.state === "break" ? "break" : mine.ko > 0 ? "ko" : a?.kind === "shush" && a.live ? "shush" : "fight";
      pad.querySelectorAll("button").forEach((b, i) => b.classList.toggle("danger", a?.kind === "slam" && a.side === i));
      let message = "";
      if (data.state === "won") message = "You beat the Big Shush!";
      else if (data.state === "break") message = pick ? "Waiting for the team…" : "Pick an upgrade";
      else if (mine.ko > 0) message = `Knocked out! Back in ${Math.ceil(mine.ko / 1000)}`;
      else if (a?.kind === "slam") message = a.live ? "SLAM!" : `Slam ${a.side ? "right" : "left"}! Move ${a.side ? "left" : "right"}!`;
      else if (a?.kind === "shush") message = a.live ? "SHHH! Don’t tap!" : "It’s about to shush…";
      alert.textContent = message;
      if (data.state === "break" && !pick && picks.hidden) {
        picks.hidden = false;
        picks.innerHTML = Object.entries(boosts).map(([k, b]) =>
          `<button type="button" data-boost="${k}">${itemIcon(k)}<b>${b.name}</b><small>${b.text}</small></button>`).join("");
      }
      if (data.state !== "break") { picks.hidden = true; pick = null; }
      else if (pick) picks.hidden = true;
      last = mine;
    },
    stop() { clearInterval(pump); removeEventListener("keydown", onKey); }
  };
}

function fightScreen(el, state) {
  const {ctx, size, stop: unfit} = canvasOf(el);
  const faces = Object.fromEntries(["grin", "roar", "shush", "hurt", "out"].map(f => [f, picture(bossArt(f))]));
  const fistImg = picture(fist);
  const pops = [];
  let data = null, prev = new Map(), shake = 0, hurtT = 0, seenAttack = 0, t = 0, mark = null, won0 = false;
  const stopLoop = loop(dt => {
    t += dt;
    const {w, h} = size;
    ctx.clearRect(0, 0, w, h);
    if (!data) return;
    const a = data.attack;
    if (a?.live && seenAttack !== a.id) { seenAttack = a.id; if (a.kind === "slam") { shake = .45; beep([110, 82], .14); } else beep([330, 300, 270], .18); }
    if (data.state === "won" && !won0) { won0 = true; beep([392, 523, 659, 784, 1046], .12); }
    shake = Math.max(0, shake - dt);
    hurtT = Math.max(0, hurtT - dt);
    ctx.save();
    if (shake) ctx.translate((Math.random() - .5) * 26 * shake, (Math.random() - .5) * 26 * shake);
    // Floor and danger zones.
    const floor = h * .73;
    box(ctx, w * .04, floor, w * .92, h * .26, 28, "rgba(36,13,65,.55)");
    if (a?.kind === "slam") {
      const pulse = a.live ? .55 : .2 + .15 * Math.sin(t * 18);
      box(ctx, a.side ? w * .5 : w * .04, floor, w * .46, h * .26, 28, `rgba(255,77,94,${pulse})`);
    }
    if (a?.kind === "shush" && a.live) { ctx.fillStyle = "rgba(20,10,60,.45)"; ctx.fillRect(0, 0, w, h); }
    // The boss.
    const won = data.state === "won", bob = Math.sin(t * 2.2) * h * .012;
    const faceName = won ? "out" : hurtT > 0 ? "hurt" : a?.kind === "shush" ? "shush" : a && !a.live ? "roar" : "grin";
    // It winces every time the team knocks off another chunk of health.
    if (mark === null) mark = data.hp;
    if (mark - data.hp >= data.max * .04) { mark = data.hp; hurtT = .3; }
    const bw = Math.min(w * .36, h * .5 * 1.26);
    const bx = w / 2, by = won ? h * .34 + Math.min(1, t * .2) * h * .2 : h * .34 + bob;
    draw(ctx, faces[faceName], bx, by, bw * 1.02, won ? .7 : 1, won ? .2 : 0);
    // A fist winds up over the side it's about to slam.
    if (a?.kind === "slam") {
      const fx = a.side ? w * .73 : w * .27;
      const fy = a.live ? floor - h * .02 : h * .2 - (1 - a.warn / 1700) * h * .05;
      draw(ctx, fistImg, fx, fy, bw * .45);
    }
    if (a?.kind === "shush") text(ctx, a.live ? "SHHHHH!" : "…", w / 2, h * .1, h * .09, a.live ? "#c8f6ff" : CREAM);
    // HP bar.
    const bar = {x: w * .2, y: h * .03, w: w * .6, h: h * .045};
    box(ctx, bar.x, bar.y, bar.w, bar.h, bar.h / 2, "rgba(36,13,65,.8)", 4);
    if (data.hp > 0) box(ctx, bar.x + 4, bar.y + 4, (bar.w - 8) * data.hp / data.max, bar.h - 8, bar.h / 2, data.hp / data.max < .34 ? "#ff5794" : "#b3f238");
    for (const cut of [1 / 3, 2 / 3]) { ctx.fillStyle = INK; ctx.fillRect(bar.x + bar.w * cut - 2, bar.y, 4, bar.h); }
    // Players by side.
    const sides = [[], []];
    for (const p of data.players) {
      const info = state.players.find(q => q.id === p.id);
      if (info) sides[p.lane].push({...p, info});
    }
    sides.forEach((group, side) => group.forEach((p, i) => {
      const n = group.length, span = w * .38;
      const x = (side ? w * .53 : w * .07) + span * (i + .5) / Math.max(n, 1);
      const y = floor + h * .1, sz = Math.min(h * .12, span / Math.max(n, 1) * .7);
      const old = prev.get(p.id);
      // Each burst of hits lands as a little star on the boss.
      if (old && p.dmg > old.dmg && pops.length < 14) pops.push({x: bx + (side ? 1 : -1) * bw * (.1 + Math.random() * .3), y: by + (Math.random() - .3) * bw * .35, t: 0, jump: p.id});
      const flash = p.hit < 400;
      const punch = pops.some(q => q.jump === p.id && q.t < .15) ? -sz * .12 : 0;
      draw(ctx, face(p.info.avatar), x, y + punch + Math.sin(t * 9 + i) * (p.ko > 0 ? 0 : 3), sz, p.ko > 0 ? .4 : 1, p.ko > 0 ? 1.4 : 0);
      if (flash) { ctx.beginPath(); ctx.arc(x, y, sz * .6, 0, 7); ctx.fillStyle = "rgba(255,77,94,.45)"; ctx.fill(); }
      const heart = itemIcon("heart");
      for (let k = 0; k < p.hearts; k++) draw(ctx, picture(heart), x + (k - (p.hearts - 1) / 2) * sz * .26, y + sz * .62, sz * .24);
      if (p.pick && data.state === "break") draw(ctx, picture(itemIcon(p.pick)), x, y - sz * .8, sz * .45);
      ctx.save(); ctx.font = `800 ${Math.max(12, sz * .2)}px Nunito, system-ui, sans-serif`; ctx.fillStyle = CREAM; ctx.textAlign = "center";
      ctx.fillText(p.info.name, x, y + sz * .95); ctx.restore();
    }));
    prev = new Map(data.players.map(p => [p.id, p]));
    for (const pop of pops) {
      pop.t += dt;
      const r = h * .035 * (.6 + pop.t * 2);
      ctx.globalAlpha = clamp(1 - pop.t * 2.6, 0, 1);
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = k * Math.PI / 5, rr = k % 2 ? r * .45 : r;
        ctx.lineTo(pop.x + Math.cos(a) * rr, pop.y + Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fillStyle = "#ffcf22"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t > .4) pops.splice(i, 1);
    if (data.state === "break") {
      box(ctx, w * .3, h * .5, w * .4, h * .13, 24, "rgba(36,13,65,.88)", 4);
      text(ctx, `Upgrade time! ${Math.ceil(data.resume / 1000)}`, w / 2, h * .565, h * .055, "#ffcf22");
    }
    if (won) text(ctx, "Victory!", w / 2, h * .62, h * .11, "#ffcf22");
    ctx.restore();
  });
  return {
    live(next) { data = next; },
    stop() { stopLoop(); unfit(); }
  };
}

// ---------------------------------------------------------------- Mounting
export function arenaMarkup(state) {
  const kind = state.kind, phone = !!state.me;
  if (!phone) return `<section class="arena ${kind}"><canvas></canvas></section>`;
  const me = state.players.find(p => p.id === state.me);
  const has = k => me.items.includes(k);
  if (kind === "boss") return `<section class="arena fight" data-mode="fight">
    <div class="hp"><i></i></div><p class="alert" aria-live="polite"></p>
    <div class="pad"><button type="button" data-side="0" aria-label="Hit from the left">${avatar(me.avatar)}<b>HIT</b></button><button type="button" data-side="1" aria-label="Hit from the right">${avatar(me.avatar)}<b>HIT</b></button></div>
    <div class="hearts"></div><div class="boosts" hidden></div></section>`;
  const extra = kind === "hop" && has("jetpack") ? `<button type="button" class="power" data-jet>${itemIcon("jetpack")}Jetpack</button>` :
    kind === "road" && has("leap") ? `<button type="button" class="power" data-leap>${itemIcon("leap")}Leap ×<b>3</b></button>` : "";
  return `<section class="arena ${kind}"><canvas></canvas>
    <div class="score">${kind === "hop" ? icon("arrow") : ""}<b>0</b></div>${extra}</section>`;
}

export function mountArena(el, state, send, sound) {
  const phone = !!state.me;
  if (sound) beep = sound;
  const make = {hop: [hopPhone, hopScreen], road: [roadPhone, roadScreen], boss: [fightPhone, fightScreen]}[state.kind];
  return phone ? make[0](el, state, send) : make[1](el, state);
}
