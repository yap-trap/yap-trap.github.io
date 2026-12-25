// What the big screen shows. It redraws only when the scene changes, so animations are never cut off by someone else's tap.
import { C, DEFS, paper, word, scraps, stamp, jaw, fit, snip, pts, blob, rng } from "./kit.js";
import { face } from "./faces.js"; import { fest, snow, lights } from "./fest.js"; import { cutout, rebuild } from "./snip.js"; import { play, scene, say, knows } from "./sound.js"; import QR from "qrcode-generator";
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const at = (x, y, html, cls = "", style = "") => `<div class="pub ${cls}" style="left:${x}px;top:${y}px;${style}">${html}</div>`;
export const shape = (a, c) => `<svg class="pub" style="left:0;top:0" width="1280" height="720" viewBox="0 0 1280 720"><path d="${pts(a)}" fill="${c}"/></svg>`;
export const plus = (n, x, y, o = {}) => at(x, y, `<svg width="${o.s || 120}" height="${o.s || 120}" viewBox="0 0 120 120"><path d="${blob(64, 67, 50, 11, n + 3)}" fill="#0b0204" opacity=".34"/><path d="${blob(60, 60, 50, 11, n + 3)}" fill="${o.c || C.yellow}"/></svg><b class="lt" style="font-size:${(o.s || 120) * 0.5}px;line-height:${o.s || 120}px">+${n}</b>`, `slap ${o.cls || ""}`, `--d:${o.d || 0}ms;z-index:${o.z || 9}`);
const JAG = "0% 0,53% 0,49% 14%,54% 27%,48% 41%,53% 55%,47% 70%,52% 84%,48% 100%,0 100%", JAG2 = "53% 0,100% 0,100% 100%,48% 100%,52% 84%,47% 70%,53% 55%,48% 41%,54% 27%,49% 14%";
export const rip = (id, text, o) => { const inner = paper(text, { ...o, x: 0, y: 0, ent: "none" }); return `<div class="pub ${o.ent || "drop"} ripper" data-id="${id}" style="left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px;--d:${o.d || 0}ms;z-index:2"><div class="halfL" style="clip-path:polygon(${JAG})">${inner}</div><div class="halfR" style="clip-path:polygon(${JAG2})">${inner}</div></div>`; };
let grain; const grainURL = () => { if (grain) return grain; const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), R = rng(5); for (let i = 0; i < 5200; i++) { g.fillStyle = R() > 0.5 ? `rgba(255,255,255,${R() * 0.09})` : `rgba(30,8,0,${R() * 0.1})`; g.fillRect(R() * 256, R() * 256, 1 + R() * 1.6, 1 + R() * 1.2); } return (grain = c.toDataURL()); };
// each phase: background, scene group (the jaws only chomp between groups), title on the chomp, how open the jaws stay, and where the clock sits
const P = (bg, g, t, jaw = "peek", clock = null) => ({ bg, g, t, jaw, clock });
export const PHASE = {
  lobby: P(C.dark, "lobby", "", "top"), opened: P(C.dark, "opened", "last time", "peek"), confess: P(C.yellow, "confess", "confess", "feed", [1112, 66]), write: P(C.blue, "write", "rumors", "peek", [1112, 66]), vote: P(C.blue, "fake", "the truth?", "top", [1112, 66]), reveal: P(C.blue, "fake", "", "top"), score: P(C.dark, "score", "so far", "none"),
  rate: P(C.mint, "scale", "off the scale", "peek", [1112, 66]), sketch: P(C.mint, "scale", "", "peek", [1112, 66]), place: P(C.mint, "scale", "", "top", [1130, 34]), land: P(C.mint, "scale", "", "top"),
  deal: P(C.pink, "ooc", "out of context", "top", [1112, 66]), funny: P(C.pink, "ooc", "", "top", [1130, 46]), laugh: P(C.pink, "ooc", "", "top"),
  board: P(C.dark, "trap", "the trap", "none"), tell: P(C.dark, "trap", "", "none", [908, 40]), tap: P(C.dark, "trap", "", "none", [908, 40]), caught: P(C.dark, "trap", "", "none"), snap: P(C.dark, "trap", "", "none"), end: P(C.yellow, "trap", "", "none"),
};
const REST = 20000; // between yells from the same phone
const X = [452, 868, 440, 862], Y = [226, 240, 446, 454];

export class TV {
  constructor(root) { this.spoke = {}; this.yells = {}; this.busy = 0;
    this.root = root; this.T = []; this.cuts = new Map(); this.calm = matchMedia("(prefers-reduced-motion:reduce)").matches; this.key = "";
    root.innerHTML = `<div class="pk">${DEFS}<div class="scene" style="position:absolute;inset:0"></div>${snow()}${lights()}<div class="jaws">${jaw("top")}${jaw("bot", { seed: 5 })}<div class="title"></div></div><div class="clock" hidden></div><div class="grain" style="background:url(${grainURL()})"></div></div>`; this.pk = root.firstChild; [this.scene, this.jaws, this.title, this.clk] = [".scene", ".jaws", ".title", ".clock"].map((q) => root.querySelector(q));
  }
  at(ms, f) { this.T.push(setTimeout(f, this.calm ? Math.min(ms, 30) : ms)); } clear() { this.T.forEach(clearTimeout); this.T = []; }
  setJaws(o) { const v = { shut: 34, feed: 388, peek: 388, top: 388, none: 450 }[o]; this.jaws.style.setProperty("--open", -v); this.jaws.style.setProperty("--openb", o === "feed" ? 262 : o === "top" ? 450 : v); }
  P(id) { return this.v.players.find((p) => p.id === id) || { id, name: "?", color: "#888" }; }
  // ---- anyone's puppet, however they made it
  art(id, o = {}) {
    const p = this.P(id), l = this.v.puppets[id]; o = { color: p.color, ...o };
    if (l?.k === "build") return face(l.spec, o); const c = l && this.cuts.get(l); if (c) return cutout(c, o);
    if (l && c === undefined) { this.cuts.set(l, null); rebuild(l).then((g) => { this.cuts.set(l, g); this.scene.querySelectorAll(`.pp-${id}`).forEach((e) => { e.innerHTML = this.art(id, JSON.parse(e.dataset.o)); }); }).catch(() => this.cuts.delete(l)); }
    const w = o.w || 200; return `<svg class="pup" width="${w}" height="${(w * 310) / 240}" viewBox="0 0 240 310"><path d="M18 304L28 268L80 246L162 246L212 268L224 304Z" fill="${p.color}" stroke="${C.white}" stroke-width="15" stroke-linejoin="round" paint-order="stroke"/><path d="M66 98L84 74L121 66L158 74L176 98L181 150L165 222L121 250L77 222L61 150Z" fill="#5a3a44" stroke="${C.white}" stroke-width="15" stroke-linejoin="round" paint-order="stroke"/><text x="121" y="192" text-anchor="middle" font-size="110" font-family="Yap Cut" fill="${C.white}">?</text></svg>`;
  }
  pup(id, x, y, w, o = {}) { const q = { w, yap: o.yap, mood: o.mood || "", look: o.look || [0, 0], sweat: o.sweat, open: o.open }; return at(x, y, `<div class="pp-${id}" data-o='${JSON.stringify(q)}'>${this.art(id, q)}</div>`, `${o.ent ?? "rise"} ${o.cls || ""}`, `--d:${o.d || 0}ms;z-index:${o.z ?? 1}`); }
  tag(id, x, y, o = {}) { return paper(esc(o.text || this.P(id).name), { x, y, w: o.w || 150, h: o.h || 50, r: o.r ?? -3, size: o.size || 38, pad: 3, c: o.c || C.white, d: o.d || 0, ent: o.ent || "slap", sh: 4, seed: x + y + 3, cls: "zt " + (o.cls || "") }); }
  row(n, max = 230) { const w = 1280 / n, s = Math.min(max, w * 1.02); return { w, s, x: (i) => w * i + (w - s) / 2 }; }
  add(h) { this.scene.insertAdjacentHTML("beforeend", h); fit(this.scene); } bump() { this.pk.classList.remove("shake"); void this.pk.offsetWidth; this.pk.classList.add("shake"); }
  // Somebody who just did well says their catchphrase: whoever has been quiet longest, and nobody over and over.
  speak(ids, o = {}) {
    const now = Date.now(), id = ids.filter((i) => knows(i) && (o.always || (now > this.busy && now - (this.spoke[i] || 0) > 25000 && now - (this.yells[i] || 0) > 8000))).sort((a, b) => (this.spoke[a] || 0) - (this.spoke[b] || 0))[0], ms = id && say(id); if (!ms) return 0; if (!o.tapped) this.spoke[id] = now; this.busy = now + ms;
    const box = this.pk.getBoundingClientRect(), seen = (e) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return +e.getAttribute("width") >= 110 && x > box.left && x < box.right && y > box.top && y < box.bottom; };
    if (![...this.scene.querySelectorAll(`.pp-${id} .pup`)].some(seen)) this.popUp(id, ms); // not on this screen, so they lean in from the side
    const l = [...this.pk.querySelectorAll(`.pp-${id} .pup`)], was = l.map((e) => e.classList.contains("yap")); l.forEach((e) => e.classList.add("yap")); setTimeout(() => l.forEach((e, i) => was[i] || e.classList.remove("yap")), ms); return ms;
  }
  popUp(id, ms) { const ph = this.v.phase, x = ["rate", "place", "land"].includes(ph) ? 545 : ["board", "tell", "tap", "caught", "snap"].includes(ph) ? 1080 : 6; // wherever that screen has room
    this.pk.querySelector(".popup")?.remove(); this.pk.insertAdjacentHTML("beforeend", `<div class="popup">${this.pup(id, x, 484, 190, { ent: "rise" })}${this.tag(id, x + 20, 662, { d: 120 })}</div>`); const e = this.pk.lastChild; fit(e); setTimeout(() => e.remove(), ms + 500); }
  // They tapped their puppet. One person at a time, and then a rest. Tells the phone how long until the next one.
  yell(id) { const now = Date.now(), rest = (this.yells[id] || 0) + REST - now; if (rest > 0) return { wait: rest }; if (now < this.busy) return { wait: this.busy - now + 300 }; const ms = this.speak([id], { always: true, tapped: true }); if (!ms) return { wait: 1500, off: true }; this.yells[id] = now; return { wait: REST, ms }; }
  // ---- new state from the game
  update(v, code, url) {
    const was = this.v; this.v = v; this.code = code; this.url = url; const key = v.phase + "/" + v.stage; this.due = v.left ? Date.now() + v.left : 0;
    if (key === this.key) return this.patch(was); const from = this.key.split("/")[0]; this.key = key; this.clear();
    const S = PHASE[v.phase], chomp = from && PHASE[from].g !== S.g && S.t && !this.calm; this.clk.hidden = true; scene(v.phase, chomp ? 2000 : 0);
    const go = () => { this.title.innerHTML = ""; this.pk.style.background = S.bg; this.pk.classList.toggle("xmas", fest.on); this.pk.dataset.ph = v.phase; this.pk.classList.toggle("party", ["score", "end", "reveal", "land", "laugh"].includes(v.phase)); this.scene.className = "scene"; this.scene.innerHTML = this[v.phase](); fit(this.scene); this.setJaws(S.jaw); this.clk.hidden = !S.clock; if (S.clock) Object.assign(this.clk.style, { left: S.clock[0] + "px", top: S.clock[1] + "px" }); this.sec = -1; this.time(); this.act?.[v.phase]?.call(this); };
    if (!chomp) return go(); this.setJaws("shut"); this.at(260, () => { play("chomp"); this.bump(); }); this.at(420, () => { const t = S.t, s = Math.min(210, 1120 / (t.length * 0.53)); this.title.innerHTML = scraps(t, { x: (1280 - t.length * 0.53 * s) / 2, y: 360 - s * 0.6, size: s, step: 38 }); [...t].forEach((_, i) => i % 2 || play("slap", i * 38)); }); this.at(2000, go);
  }
  time() { const s = Math.max(0, Math.ceil((this.due - Date.now()) / 1000)); if (this.clk.hidden || s === this.sec) return; this.sec = s; if (s <= 5 && s > 0) play("tick"); this.clk.innerHTML = `<svg width="116" height="116" viewBox="0 0 120 120"><path d="${blob(65, 68, 54, 13, 4)}" fill="#0b0204" opacity=".34"/><path d="${blob(60, 60, 54, 13, 4)}" fill="${s <= 10 ? C.red : ["confess", "rate", "sketch", "place"].includes(this.v.phase) ? C.white : C.yellow}"/></svg><b class="lt" style="line-height:116px;font-size:${s > 99 ? 50 : 64}px;color:${s <= 10 ? "#fff" : C.ink}">${s}</b>`; }
  // small changes inside a scene
  patch(was) {
    const v = this.v, ph = v.phase; if (ph === "lobby") return this.crowd(was); if (!this.scene.firstChild) return; this.also?.(was);
    v.players.forEach((p, i) => { const o = was.players.find((q) => q.id === p.id); if (!o) return;
      if (p.online !== o.online) this.scene.querySelectorAll(`[data-who="${p.id}"]`).forEach((e) => e.classList.toggle("off", !p.online));
      if (["confess", "write"].includes(ph) && p.n > o.n) for (let k = o.n; k < p.n; k++) this.drop(i, k, p);
      if (p.ok && !o.ok) { const e = this.scene.querySelector(`[data-ok="${p.id}"]`); if (e && !e.innerHTML) { e.innerHTML = stamp("done", { x: 0, y: 0, size: Math.min(52, 330 / v.players.length), r: -8 }); play("slap"); } }
      if (p.ok && !o.ok) { const e = this.scene.querySelector(`[data-in="${p.id}"]`); if (e && !e.classList.contains("in")) { e.classList.add("in"); play("pop"); } } });
  }
  drop(i, k, p) { const r = this.row(this.v.players.length), x = r.x(i) + r.s / 2 - 40, c = this.v.phase === "confess"; play("swish"); if (!c) { const e = this.scene.querySelector(`[data-n="${p.id}"]`); if (e) e.insertAdjacentHTML("beforeend", `<path d="M20 ${28 + k * 17}L${96 + ((k * 31) % 34)} ${25 + k * 17}" stroke="#16110f" stroke-width="6" opacity=".55"/>`); return; }
    this.scene.insertAdjacentHTML("beforeend", `<div class="pub feed" style="left:${x}px;top:470px;--d:0ms;z-index:5"><svg width="80" height="58"><path d="${snip(80, 58, i * 9 + k)}" fill="#0b0204" opacity=".3" transform="translate(4 6)"/><path d="${snip(80, 58, i * 9 + k)}" fill="${k > 1 ? C.pink : C.white}"/><path d="M12 30L66 27" stroke="#16110f" stroke-width="3" opacity=".35"/></svg></div>`); play("pop", 700); }
  // ---- lobby
  lobby() {
    this.known = new Map(); this.news = []; this.telling = false; const q = QR(0, "M"); q.addData(this.url); q.make(); const n = q.getModuleCount(); let d = ""; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; const short = this.url.replace(/^https?:\/\//, "").replace(/\/?#.*$/, "");
    this.at(60, () => this.crowd()); return shape([[180, 0], [1100, 0], [1010, 330], [640, 420], [270, 330]], "#16040a") + shape([[-10, 730], [-10, 590], [160, 500], [430, 455], [640, 480], [850, 452], [1120, 505], [1290, 590], [1290, 730]], C.tongue) + shape([[632, 480], [648, 480], [654, 730], [624, 730]], "#e0566a") + scraps("yap trap!", { x: 70, y: 76, size: 178, d: 200, step: 70 }) +
      paper(`<svg width="212" height="212" viewBox="-1 -1 ${n + 2} ${n + 2}" shape-rendering="crispEdges"><path d="${d}" fill="${C.ink}"/></svg>`, { x: 958, y: 62, w: 252, h: 252, r: 2, d: 700, pad: 12 }) + paper(this.code, { x: 944, y: 300, w: 280, h: 100, r: -3, c: C.yellow, size: 94, d: 900, pad: 6, cls: "zt" }) + paper(esc(short), { x: 76, y: 292, w: 560, h: 72, r: -1.2, size: 50, d: 800, pad: 10 }) + `<div class="crowd"></div>`;
  }
  // somebody's back: the lie they liked best last time is still going around
  gossip() { if (this.telling || !this.news.length) return; const p = this.news.shift(); this.telling = true; play("slap"); this.add(`<div class="news">${paper(`<span style="font-size:.56em;margin-bottom:.1em">${esc(p.rumor.ask)}</span><span>${esc(p.rumor.text)}</span>`, { x: 70, y: 246, w: 800, h: 164, r: -1.6, c: p.color, size: 84, pad: 18, ent: "slap", sh: 11 })}${paper("best lie from last time", { x: 92, y: 214, w: 330, h: 54, r: -3, size: 42, pad: 6, d: 500, ent: "slap", cls: "zt" })}</div>`); this.at(6500, () => { this.scene.querySelector(".news")?.remove(); this.telling = false; this.gossip(); }); }
  crowd() {
    const box = this.scene.querySelector(".crowd"); if (!box) return; const ps = this.v.players, r = this.row(Math.max(ps.length, 4), 172), off = (1280 - r.w * ps.length) / 2, sig = (p) => [p.rev, p.name, p.online].join();
    if (!ps.length) { box.innerHTML = `<div class="hint">${word("Scan it with your phone", { x: 0, y: 500, w: 1280, h: 90, size: 80, c: C.white, align: "center", d: 900 })}</div>`; fit(box); return; } box.querySelector(".hint")?.remove();
    box.querySelectorAll("[data-who]").forEach((e) => { if (!ps.some((p) => p.id === +e.dataset.who)) e.remove(); });
    ps.forEach((p, i) => { let e = box.querySelector(`[data-who="${p.id}"]`); const x = off + r.w * i + (r.w - r.s) / 2; if (!e) { e = document.createElement("div"); e.dataset.who = p.id; e.className = "slot"; box.append(e); play("pop"); } e.style.transform = `translate(${x}px,0)`; e.classList.toggle("off", !p.online);
      const s = sig(p) + r.s; if (this.known.get(p.id) !== s) { const fresh = p.has && !(this.known.get(p.id + "h")); this.known.set(p.id, s); this.known.set(p.id + "h", p.has); if (fresh) play("yap"); if (fresh && p.rumor && !p.bot) { this.news.push(p); this.at(1400, () => this.gossip()); } e.innerHTML = this.pup(p.id, 0, 596 - r.s * 1.2, r.s, { yap: fresh, ent: fresh ? "slap" : "none" }) + this.tag(p.id, r.s / 2 - Math.min(84, r.w / 2 - 3), 594, { w: Math.min(168, r.w - 6), r: [-4, 2, -2, 3][i % 4], ent: "none", c: p.has ? C.white : "#d8c9c4" }); if (fresh) this.at(2200, () => { const u = e.querySelector(".pup"); u?.classList.remove("yap"); }); fit(e); } });
  }
  // ---- writing
  crew(o = {}) { const ps = this.v.players, r = this.row(ps.length); return ps.map((p, i) => `<div data-who="${p.id}" class="${p.online ? "" : "off"}">${this.pup(p.id, r.x(i), o.y - r.s * 1.29 + (o.jog ? [0, 14][i % 2] : 0), r.s, { d: 200 + i * 80, look: o.look || [[3, 1], [-4, 1], [0, 0], [5, 0], [-2, 2]][i % 5], mood: o.mood, z: 2 })}</div>`).join("") + ps.map((p, i) => `<div class="pub zt" data-ok="${p.id}" style="left:${r.x(i) + r.s * 0.2}px;top:${o.y - r.s * 0.5}px">${p.ok ? stamp("done", { x: 0, y: 0, size: Math.min(52, 330 / ps.length), r: -8 }) : ""}</div>`).join(""); }
  confess() { return shape([[0, 0], [1280, 0], [1280, 250], [0, 330]], "#ffd95c") + word("Tell the truth", { x: 60, y: 74, size: 112, r: -1.5, d: 150 }) + this.crew({ y: 556 }); }
  write() { const ps = this.v.players, r = this.row(ps.length); return shape([[0, 420], [1280, 330], [1280, 720], [0, 720]], "#1636c9") + word(this.v.duo ? "Lie about yourself" : "Lie about each other", { x: 60, y: 74, size: 122, c: C.white, r: -1.2, d: 150 }) + this.crew({ y: 636, mood: "sly", look: [7, 1], jog: 1 }) + ps.map((p, i) => paper("", { x: r.x(i) + r.s / 2 - 76, y: 578 + (i % 2) * 14, w: 152, h: 96, r: [-6, 4, -3, 6][i % 4], ent: "rise", d: 600 + i * 80, cls: "zz", extra: `<svg data-n="${p.id}" style="position:absolute;inset:0" width="152" height="96">${Array.from({ length: p.n }, (_, k) => `<path d="M20 ${28 + k * 17}L${96 + ((k * 31) % 34)} ${25 + k * 17}" stroke="#16110f" stroke-width="6" opacity=".55"/>`).join("")}</svg>` })).join(""); }
  // ---- one person's question
  stage(show) { const t = this.v.turn; return shape([[0, 720], [0, 400], [420, 470], [470, 720]], "#1636c9") + word(esc(t.ask), { x: 50, y: 58, w: 1060, h: 150, size: 104, c: C.white, r: -0.8, ent: show ? "none" : "pop" }) + `<div class="hero">${this.pup(t.who, 4, 214, 430, { ent: show ? "none" : "rise", sweat: !show, mood: "shock", look: [7, 0] })}</div>` + t.options.map((o, i) => rip(o.id, esc(o.text), { x: X[i], y: Y[i], w: 392, h: 184, r: [-2.2, 1.8, 1.6, -2][i], d: 300 + i * 260, size: 70, seed: i + 11 + this.v.at * 4, ent: show ? "none" : "drop", pad: 20 })).join(""); }
  vote() { const t = this.v.turn; t.options.forEach((_, i) => play("slap", 520 + i * 260)); return this.stage(false) + this.ballots(452, 622, 790, 74, t.who); }
  // little heads that pop up once their owner has answered
  ballots(x, y, w, s, skip) { const ps = this.v.players.filter((p) => p.id !== skip && p.online); return ps.map((p, i) => at(x + i * Math.min(s * 1.35, w / ps.length), y, `<div data-in="${p.id}" class="ballot ${p.ok ? "in" : ""}">${this.pup(p.id, 0, 0, s, { ent: "none" })}</div>`, "", "z-index:3")).join(""); }
  reveal() { return this.stage(true); }
  lead(ps) { const top = ps.filter((p) => p.score === ps[0].score); return top.length === 1 ? ps[0].name + " leads" : top.length === 2 ? top.map((p) => p.name).join(" + ") + " lead" : "all tied up"; }
  score() {
    const ps = [...this.v.players].sort((a, b) => b.score - a.score), top = Math.max(1, ps[0]?.score || 1), n = ps.length, w = Math.min(190, 1200 / n), x0 = (1280 - w * n) / 2; const size = Math.min(w * 1.02, 178);
    return shape([[0, 500], [1280, 430], [1280, 720], [0, 720]], "#3d1220") + scraps(this.lead(ps), { x: 50, y: 52, size: Math.min(140, 1130 / (this.lead(ps).length * 0.55)), step: 40, d: 500 + n * 220 }) + ps.map((p, i) => { const h = 66 + (p.score / top) * 140, x = x0 + i * w; return paper("", { x: x + 6, y: 650 - h, w: w - 12, h: h + 30, c: p.color, ent: "rise", d: 300 + (n - i) * 260, seed: i + 60 }) + this.pup(p.id, x + (w - size) / 2, 650 - h - size * 1.24, size, { d: 380 + (n - i) * 260, yap: p.score === ps[0].score, z: 3, mood: i === n - 1 && n > 2 && p.score < ps[0].score ? "shock" : "" }) + word(String(p.score), { x, y: 650 - h + 20, w, h: 54, size: 58, align: "center", d: 500 + (n - i) * 260, cls: "zt" }) + this.tag(p.id, x + w / 2 - Math.min(75, w / 2 - 2), 600, { w: Math.min(150, w - 4), h: 48, size: 34, d: 500 + (n - i) * 260, r: [-2, 2][i % 2] }); }).join("");
  }
}
Object.assign(TV.prototype, {
  slipOf(id) { return this.scene.querySelector(`.ripper[data-id="${id}"]`); },
  // rips up the lies one by one, showing who fell for each. Returns when the truth is due.
  expose(t, box) {
    const sl = (id) => this.slipOf(id), tear = (id) => { sl(id).classList.add("ripped"); play("rip"); this.bump(); }; let ms = 500;
    for (const id of t.order) { const o = t.options[id], { x, y, w, low = 148 } = box[id];
      if (!o.votes.length) { this.at(ms, () => tear(id)); ms += 420; continue; }
      this.at(ms, () => { const e = sl(id); e.style.zIndex = 20; e.style.scale = "1.08"; const k = Math.min(92, (w - 62) / o.votes.length); this.add(o.votes.map((p, i) => this.pup(p, x + w - 102 - i * k, Math.max(12, y - 98), 104, { ent: "slap", d: i * 130, z: 24, mood: "shock", cls: "mk" })).join("")); o.votes.forEach((_, i) => play("slap", i * 130)); });
      this.at(ms + 900, () => { const by = o.by.map((b) => this.P(b)), help = (o.help || []).map((b) => this.P(b).name), text = o.house ? "the game made it up" : by.map((b) => b.name).join(" + ") + "'s lie" + (help.length ? `, with ${help[0]}` : ""); play("thud"); this.add(paper(esc(text), { x: x + 6, y: y + low, w: 262, h: 66, r: -5, c: by[0]?.color || C.white, size: 44, pad: 8, ent: "slap", cls: "mk zt" }) + (o.house ? "" : plus(o.votes.length, x + 266, y + low - 26, { s: 112, cls: "mk", z: 31 }))); });
      this.at(ms + 2150, () => { this.scene.querySelectorAll(".mk").forEach((m) => m.remove()); tear(id); }); ms += 2700; }
    return t.truthAt;
  },
  finders(ids, x, y) { if (ids.length) { play("yes"); const k = Math.min(150, 330 / ids.length); this.add(ids.map((id, i) => this.pup(id, x + i * k, y, 140, { z: 22, yap: true, d: i * 120 })).join("") + plus(2, x + ids.length * k, y + 20, { s: 112, d: 300, z: 23 })); } else { play("no"); this.add(paper("nobody got it", { x: x + 2, y: y + 36, w: 390, h: 90, r: -2, size: 66, ent: "slap" })); } },
});
TV.prototype.act = {
  score() { const top = Math.max(...this.v.players.map((p) => p.score)), l = this.v.players.filter((p) => p.score === top); if (top) this.at(1300 + this.v.players.length * 240, () => this.speak(l.map((p) => p.id))); },
  reveal() {
    const t = this.v.turn, T = this.expose(t, t.options.map((o, i) => ({ x: X[i], y: Y[i], w: 392 }))), truth = t.options.find((o) => o.truth);
    this.at(T - 150, () => { this.slipOf(truth.id).remove(); play("thud"); this.add(paper(esc(truth.text), { x: 440, y: 214, w: 800, h: 300, r: -2, c: C.yellow, size: 136, pad: 30, ent: "slap", sh: 13 }) + stamp("true", { x: 900, y: 500, size: 128, d: 450, r: -7 })); this.scene.querySelector(".hero").innerHTML = this.pup(t.who, 4, 214, 430, { ent: "none", yap: true, look: [5, 2] }); play("thud", 480); play("yap", 700); });
    this.at(T + 330, () => this.bump()); this.at(T + 1100, () => this.finders([...new Set([...truth.votes, ...t.lucky])], 450, 520));
    const found = [...new Set([...truth.votes, ...t.lucky])]; this.at(T + (t.wish === null ? 1900 : 3700), () => this.speak(t.wish === null ? found : [...t.options[t.wish].by, ...found]));
    if (t.wish !== null) this.at(T + 3000, () => { const o = t.options[t.wish]; play("swish"); this.add(paper(`<span style="font-size:.62em">${esc(this.P(t.who).name)} liked this lie best</span><span>${esc(o.text)}</span>`, { x: 480, y: 66, w: 640, h: 132, r: 1.4, c: C.pink, size: 56, ent: "right", cls: "zt" }) + this.pup(o.by[0], 1096, 44, 130, { ent: "slap", d: 350, z: 32, yap: true }) + plus(1, 1040, 150, { s: 96, d: 600, z: 33 })); });
  },
};
