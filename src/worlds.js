// The worlds of the action games and the rules for moving through them, with no
// drawing. Phones run them for their own player; the big screen runs them for
// bots. Every device builds the same level from the stage's shared seed.
import {rng} from "./stages.js";

export const HW = 100, GRAVITY = 150, JUMP = 88;
export const COLS = 9, CAR_COLORS = 6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

// ---------------------------------------------------------------- Sky Hop
export class Sky {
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

// One player's climb. Set dir (-1, 0 or 1) to steer; fx hooks play sounds and buzzes.
export class HopRun {
  constructor(sky, items = [], fx = {}) {
    const has = k => items.includes(k);
    this.sky = sky;
    this.fx = fx;
    this.jump = JUMP * (has("springs") ? 1.12 : 1);
    this.p = {x: 50, y: 0, vx: 0, vy: this.jump, best: 0, frozen: 0, jetT: 0, chuteT: 0, chute: has("parachute")};
    this.jet = has("jetpack");
    this.cam = 0;
    this.dir = 0;
    this.broken = new Set();
  }
  fire() {
    const p = this.p;
    if (!this.jet || p.frozen > 0) return false;
    this.jet = false;
    p.jetT = 1.6;
    return true;
  }
  fall(t) {
    const p = this.p, sky = this.sky;
    if (p.chute) { p.chute = false; p.chuteT = 1.2; p.vy = this.jump * 1.75; this.fx.chute?.(); return; }
    p.frozen = 1.1;
    this.fx.fall?.();
    const spot = sky.near(this.cam + 6, this.cam + 200).find(q => q.k === "n" && !this.broken.has(q.i)) || sky.near(this.cam, this.cam + 400)[0];
    p.x = sky.x(spot, t) + spot.w / 2; p.y = spot.y; p.vy = this.jump;
  }
  // view: how much of the sky the player's screen shows, in world units.
  step(dt, t, view) {
    const p = this.p, sky = this.sky;
    if (p.frozen > 0) { p.frozen -= dt; return; }
    p.vx = ease(p.vx, this.dir * 78, 14, dt);
    p.x = (p.x + p.vx * dt + HW) % HW;
    if (p.jetT > 0) { p.jetT -= dt; p.vy = 125; } else p.vy -= GRAVITY * dt;
    if (p.chuteT > 0) p.chuteT -= dt;
    const before = p.y;
    p.y += p.vy * dt;
    if (p.vy < 0) for (const q of sky.near(p.y - 4, before + 1)) {
      const dx = ((p.x - (sky.x(q, t) + q.w / 2)) % HW + HW * 1.5) % HW - HW / 2;
      if (this.broken.has(q.i) || before < q.y || p.y > q.y || Math.abs(dx) > q.w / 2 + 3) continue;
      p.y = q.y;
      p.vy = this.jump * (q.k === "s" ? 1.65 : 1);
      this.fx.bounce?.(q.k);
      if (q.k === "c") this.broken.add(q.i);
      break;
    }
    this.cam = Math.max(this.cam, p.y - view * .38);
    if (p.y < this.cam - 6) this.fall(t);
    if (Math.floor(p.y) > p.best) { p.best = Math.floor(p.y); this.fx.best?.(p.best); }
  }
  get flags() { const p = this.p; return (p.frozen > 0 ? 1 : 0) | (p.jetT > 0 ? 4 : 0) | (p.chuteT > 0 ? 8 : 0); }
}

// ---------------------------------------------------------------- Road Rush
export class Road {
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
      this.rows.push({k, dir, len, sp: 1.3 + r() * 1.5 + d * 2.4, gap: 2.4 + r() * 3 - d * .9, off: r() * 10, color: Math.floor(r() * CAR_COLORS)});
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
// One player's crossing. t is seconds since the stage started; Slow-Mo slows
// that player's own traffic, so the run keeps its own pace.
export class RoadRun {
  constructor(road, items = [], fx = {}) {
    const has = k => items.includes(k);
    this.road = road;
    this.fx = fx;
    this.pace = has("slowmo") ? .7 : 1;
    this.p = {row: 0, x: 4.5, best: 0, frozen: 0, safe: 0, hop: 1, from: null, helmet: has("helmet")};
    this.leaps = has("leap") ? 3 : 0;
  }
  free(row, x) { return !(this.road.row(row).trees?.has(Math.floor(x))); }
  get ready() { return this.p.frozen <= 0 && this.p.hop >= 1; }
  move(dr, dc) {
    const p = this.p;
    if (!this.ready) return false;
    const row = Math.max(0, p.row + dr);
    let x = p.x + dc;
    if (this.road.row(row).k !== "water") x = Math.floor(clamp(x, 0, COLS - .01)) + .5;
    if (x < 0 || x > COLS || !this.free(row, x) || (row === p.row && !dc)) return false;
    p.from = {row: p.row, x: p.x};
    this.fx.hop?.();
    p.row = row; p.x = x; p.hop = 0;
    if (row > p.best) { p.best = row; this.fx.best?.(row); }
    return true;
  }
  leap() {
    const p = this.p;
    if (!this.leaps || !this.ready || !this.free(p.row + 2, p.x)) return false;
    this.leaps--;
    this.move(2, 0);
    p.safe = Math.max(p.safe, .25);
    return true;
  }
  crash() {
    const p = this.p;
    if (p.safe > 0) return;
    if (p.helmet) { p.helmet = false; p.safe = 1.3; this.fx.helmet?.(); return; }
    p.frozen = 1.2;
    this.fx.crash?.();
  }
  respawn() {
    const p = this.p;
    let row = p.row;
    while (row > 0 && this.road.row(row).k !== "grass") row--;
    const cols = [...Array(COLS).keys()].filter(c => this.free(row, c)).sort((a, b) => Math.abs(a + .5 - p.x) - Math.abs(b + .5 - p.x));
    p.row = row; p.x = (cols[0] ?? 4) + .5; p.safe = 1;
  }
  step(dt, t) {
    const p = this.p;
    t *= this.pace;
    if (p.hop < 1) p.hop = Math.min(1, p.hop + dt / .13);
    if (p.safe > 0) p.safe -= dt;
    if (p.frozen > 0) { p.frozen -= dt; if (p.frozen <= 0) this.respawn(); }
    else if (p.hop >= 1) {
      const row = this.road.row(p.row);
      const under = this.road.things(row, t).find(o => p.x > o.x + .15 && p.x < o.x + o.w - .15);
      if (row.k === "road" && under) this.crash();
      if (row.k === "water") {
        if (under) p.x += row.dir * row.sp * this.pace * dt;
        if (!under || p.x < 0 || p.x > COLS) this.crash();
      }
    }
  }
  // Where to draw the player, partway through a hop.
  get shown() {
    const p = this.p, mid = p.hop < 1 && p.from;
    return {row: mid ? p.from.row + (p.row - p.from.row) * p.hop : p.row, x: mid ? p.from.x + (p.x - p.from.x) * p.hop : p.x};
  }
  get flags() { const p = this.p; return (p.frozen > 0 ? 1 : 0) | (this.pace < 1 ? 2 : 0) | (p.safe > 0 && !p.frozen ? 16 : 0); }
}
