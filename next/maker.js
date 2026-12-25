// Make your puppet: from a selfie, from paper pieces, or from a drawing.
import { C, paper, word, stamp, fit } from "./kit.js";
import * as F from "./faces.js";
import * as X from "./snip.js";
const pick = (o) => Object.entries(o), PENS = ["#16110f", "#fffdf6", "#4c2c1f", "#985b38", "#d6a078", "#f6d6be", "#ee3420", "#ff7a1a", "#ffc61a", "#8ccf68", "#1c9a4b", "#5ecbff", "#1f4bff", "#7a3fd0", "#ff5c9e", "#8d929b"], HEX = PENS.map((_, i) => ["black", "white", "dark brown", "brown", "tan", "pale", "red", "orange", "yellow", "light green", "green", "light blue", "blue", "purple", "pink", "gray"][i]);
const named = (o) => Object.fromEntries(pick(o).map(([k, v]) => [k, v.n]));
// tab: [label, swatch list and the setting it changes, choices and the setting they change, crop of the little pictures]
const FULL = "-6 -14 254 322", TABS = {
  face: ["Face", F.SKIN, "skin", [["head", F.HEADS]], "34 50 174 220"], hair: ["Hair", F.HAIRC, "hairC", [["hair", named(F.HAIR)]], "-6 -8 254 300"], eyes: ["Eyes", F.EYEC, "eyeC", [["eyes", F.EYES]], "62 88 118 96"], brows: ["Brows", F.HAIRC, "hairC", [["brows", F.BROWS]], "62 78 118 96"], nose: ["Nose", null, "", [["nose", F.NOSES]], "70 118 102 84"],
  mouth: ["Mouth", F.LIPC, "lipC", [["lips", F.LIPS], ["teeth", F.TEETH]], "60 150 122 100"], beard: ["Beard", F.HAIRC, "hairC", [["beard", F.BEARDS]], "26 84 190 226"], wear: ["Hats", F.CLOTH, "wearC", [["wear", named(F.WEAR)]], FULL], glasses: ["Glasses", F.CLOTH, "glassC", [["glasses", F.GLASSES]], "34 74 174 140"], extras: ["Extras", null, "", [["extras", F.EXTRAS]], FULL],
};
const EAR = "128 92 104 122", EARS = "20 128 202 110", MID = "52 92 138 112", EX = { wrinkles: MID, deep: MID, freckles: MID, cheeks: MID, mole: MID, patches: "44 76 158 182", scar: "112 84 84 78", birthmark: "112 74 84 78", hearing: EAR, implant: EAR, tube: MID, patch: MID, studs: EARS, hoops: EARS, nosering: "84 126 84 78", bindi: "84 74 78 84", bow: "80 4 130 122", headphones: FULL, antlers: FULL, glownose: MID, tinsel: "20 190 202 124", clown: MID, third: MID, antennae: FULL, horns: FULL, fish: FULL };
const crop = (svg, vb, w) => { const [, , a, b] = vb.split(" ").map(Number); return svg.replace(/width="[\d.]+" height="[\d.]+" viewBox="[^"]+"/, `width="${w}" height="${((w * b) / a).toFixed(1)}" viewBox="${vb}"`).replace('class="pup', 'aria-hidden="true" class="pup'); };
const DOODLE = `<svg width="118" height="140" viewBox="0 0 118 140" aria-hidden="true"><path d="M20 50C8 90 24 132 60 132S112 92 98 48C86 14 34 12 20 50Z" fill="${C.white}" stroke="${C.white}" stroke-width="16" stroke-linejoin="round"/><path d="M20 50C8 90 24 132 60 132S112 92 98 48C86 14 34 12 20 50Z" fill="#8ccf68" stroke="${C.ink}" stroke-width="6"/><path d="M26 34L18 6M46 24L44 2M70 24L76 2M90 34L102 10" stroke="#7a3fd0" stroke-width="7" stroke-linecap="round"/><circle cx="43" cy="60" r="12" fill="#fff" stroke="${C.ink}" stroke-width="5"/><circle cx="78" cy="56" r="16" fill="#fff" stroke="${C.ink}" stroke-width="5"/><circle cx="45" cy="62" r="4"/><circle cx="75" cy="58" r="5"/><path d="M28 94C44 108 76 108 92 90" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/></svg>`;
const SELFIE = `<svg width="118" height="140" viewBox="0 0 118 140" aria-hidden="true"><rect x="14" y="4" width="90" height="132" rx="12" fill="${C.ink}"/><rect x="21" y="16" width="76" height="104" fill="#86e0cd"/><path d="M34 62L44 34L74 34L86 62L80 98L60 110L40 98Z" fill="#c68b5f" stroke="#fffdf6" stroke-width="5" stroke-dasharray="9 6"/><path d="M44 84H76" stroke="${C.red}" stroke-width="5"/><circle cx="50" cy="62" r="4"/><circle cx="70" cy="62" r="4"/></svg>`;

export class Maker {
  // o: color, spec (last built face), photo() opens the picture chooser, done(look) gets something small enough to send
  constructor(phone, o) {
    this.o = o; this.spec = { ...F.BLANK, ...F.undress(o.spec || F.shuffle()) }; this.tab = "face"; this.T = [];
    phone.innerHTML = `<div class="pk mk" style="background:${C.dark}"><div class="ph"></div></div>`; this.ph = phone.querySelector(".ph"); this.pk = phone.firstChild; this.start();
  }
  destroy() { this.T.forEach(clearTimeout); }
  color() { return this.o.color; }
  btn(t, x, y, w, k, o = {}) { return paper(t, { x, y, w, h: o.h || 52, r: o.r ?? -1, c: o.c || C.red, ink: o.ink || "#fff", size: o.size || 32, pad: 8, sh: 4, ent: "none", tag: "button", cls: "tap " + (o.cls || ""), attr: `type="button" data-k="${k}" ${o.attr || ""}` }); }
  set(html, on) { this.ph.innerHTML = html; fit(this.ph); this.ph.onclick = (e) => { const b = e.target.closest("[data-k]"); if (b) { e.stopPropagation(); on[b.dataset.k]?.(b.dataset.v, b); } }; }
  start() {
    this.mode = "start"; this.pk.style.background = C.dark;
    const row = (k, y, t, art, c, r) => `<button type="button" class="pub tap way" data-k="${k}" style="left:20px;top:${y}px;width:350px;height:166px;background:${c};rotate:${r}deg"><span class="art">${art}</span><b>${t}</b></button>`;
    this.set(word("make your puppet", { x: 20, y: 34, w: 350, h: 66, size: 56, c: C.white, ent: "none", align: "center" }) + row("photo", 122, "Use a selfie", SELFIE, C.yellow, -1) + row("build", 304, "Build a face", crop(F.face(F.CROWD[7]), FULL, 118), "#86e0cd", 0.8) + row("draw", 486, "Draw a face", DOODLE, C.pink, -0.6), { build: () => this.build(), draw: () => this.draw(), photo: () => this.o.photo() });
  }
  finish(fn, kind, look) { this.current = fn; this.kind = kind; this.look = look; this.done(); }
  done() {
    this.mode = "done"; this.pk.style.background = this.color();
    this.set(`<button type="button" class="pub tap plain" data-k="yap" aria-label="Make it talk" style="left:35px;top:70px">${this.current({ w: 320, color: this.color(), yap: true })}</button>` + stamp("snip!", { x: 215, y: 60, size: 64, d: 200 }) + this.btn("Change it", 24, 540, 160, "again", { c: C.white, ink: C.ink }) + this.btn("Start over", 206, 540, 160, "start", { c: C.white, ink: C.ink, r: 1 }) + this.btn("That's me!", 24, 612, 342, "play", { h: 64, size: 44 }), { again: () => (this.kind === "build" ? this.build() : this.line()), start: () => this.start(), play: () => this.o.done(this.look), yap: (v, b) => b.firstElementChild.classList.toggle("yap") });
  }
  // ---- 1. paper pieces
  use(spec) { this.spec = { ...F.BLANK, ...spec, extras: [...(spec.extras || [])] }; this.build(); }
  build() {
    this.mode = "build"; this.current = (q) => F.face(this.spec, q); this.o.save?.(this.spec); this.pk.style.background = this.color();
    this.set(`<button type="button" class="pub tap plain" id="mini" data-k="talk" aria-label="Make it talk" style="left:103px;top:6px"></button>` + this.btn("Back", 10, 16, 84, "start", { c: C.white, ink: C.ink }) + this.btn("Mix it up", 10, 82, 92, "mix", { c: C.white, ink: C.ink, r: 1.5, size: 26 }) + this.btn("Done", 296, 16, 84, "done", { r: 1.5 }) + `<div class="tabs" role="group" aria-label="Part of the face">${pick(TABS).map(([k, v]) => `<button type="button" data-k="tab" data-v="${k}">${v[0]}</button>`).join("")}</div><div class="opts"></div>`,
      { start: () => this.start(), done: () => { const s = { ...this.spec }; this.finish((q) => F.face(s, q), "build", { k: "build", spec: s }); }, mix: () => { this.spec = { ...F.BLANK, ...F.shuffle() }; this.paint(); }, talk: (v, b) => { const s = b.firstElementChild; s.classList.add("yap"); this.T.push(setTimeout(() => s.classList.remove("yap"), 1700)); }, tab: (v) => { this.tab = v; this.paint(true); }, col: (v) => { this.spec[TABS[this.tab][2]] = +v; this.paint(); }, opt: (v, b) => { const f = b.dataset.f, s = this.spec; if (f === "extras") s.extras = s.extras.includes(v) ? s.extras.filter((x) => x !== v) : [...s.extras, v]; else { s[f] = v; if (f === "wear" && v in F.usual) s.wearC = F.usual[v]; if (f === "hair" && (F.WEAR[s.wear].hide || F.WEAR[s.wear].all)) s.wear = "none"; } this.paint(); } });
    this.paint(true);
  }
  paint(top) {
    const s = this.spec, [, sw, sk, groups, vb] = TABS[this.tab], box = this.ph.querySelector(".opts"), was = top ? 0 : box.scrollTop, foc = document.activeElement?.dataset?.v, inBox = box.contains(document.activeElement);
    this.ph.querySelector("#mini").innerHTML = F.face(s, { w: 184, color: this.color() }); this.o.save?.(s);
    this.ph.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === this.tab));
    const test = (f, v) => { const t = { ...s, extras: [...s.extras] }; if (f === "extras") t.extras = [...new Set([...t.extras, v])]; else t[f] = v; if (f === "wear" && v in F.usual && s.wear !== v) t.wearC = F.usual[v]; if (f === "hair" && (F.WEAR[t.wear].hide || F.WEAR[t.wear].all)) t.wear = "none"; if (["eyes", "brows", "nose"].includes(f)) t.glasses = "none", (t.extras = t.extras.filter((e) => e !== "patch")); if (f === "extras") { t.glasses = "none"; if (!["bow", "headphones"].includes(v)) t.beard = "none"; if (["hearing", "implant", "studs", "hoops"].includes(v) && !F.WEAR[t.wear].all) t.hair = "buzz"; if (["scar", "birthmark", "patches"].includes(v)) t.hair = "none"; if (t.hair === "sweep") t.hair = "short"; t.extras = [v]; } if (["lips", "teeth"].includes(f) && ["short", "big", "long"].includes(t.beard)) t.beard = "none"; if (["eyes", "brows"].includes(f) && t.hair === "sweep") t.hair = "short"; return t; };
    box.innerHTML = (sw ? `<div class="sw">${sw.map((c, i) => `<button type="button" data-k="col" data-v="${i}" ${["wear", "glasses", "beard"].includes(this.tab) && s[this.tab] === "none" ? "disabled" : ""} aria-label="${this.tab} color ${i + 1}" aria-pressed="${s[sk] === i}" style="--c:${c || F.mix(F.SKIN[s.skin], "#b03a3a", 0.36)}"></button>`).join("")}</div>` : "") + groups.map(([f, o]) => `<div class="gr">${F.offered(o).map(([v, n]) => `<button type="button" data-k="opt" data-f="${f}" data-v="${v}" aria-label="${n}" title="${n}" aria-pressed="${f === "extras" ? s.extras.includes(v) : s[f] === v}">${crop(F.face(test(f, v), { open: f === "teeth" ? 0.8 : 0, color: this.color() }), f === "extras" ? EX[v] : vb, 80)}</button>`).join("")}</div>`).join("");
    box.scrollTop = was; if (inBox && foc) box.querySelector(`[data-v="${foc}"]`)?.focus({ preventScroll: true });
  }
  // ---- shared drawing surface
  pad(extra) { return `<canvas id="pad" width="${X.SW}" height="${X.SH}" style="position:absolute;left:15px;top:72px;width:360px;height:440px;touch-action:none;background:${C.white}"></canvas><canvas id="over" width="${X.SW}" height="${X.SH}" style="position:absolute;left:15px;top:72px;width:360px;height:440px;pointer-events:none"></canvas>` + extra; }
  xy(e) { const r = this.ph.querySelector("#pad").getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * X.SW, ((e.clientY - r.top) / r.height) * X.SH]; }
  tell(t) { let e = this.ph.querySelector(".tell"); if (!e) { this.ph.insertAdjacentHTML("beforeend", `<p class="tell" role="status"></p>`); e = this.ph.querySelector(".tell"); } e.textContent = t; clearTimeout(this.tt); this.T.push((this.tt = setTimeout(() => e.remove(), 2600))); }
  head(t) { return word(t, { x: 104, y: 10, w: 276, h: 54, size: 36, c: C.white, ent: "none", align: "right" }) + this.btn("Back", 10, 10, 84, "back", { c: C.white, ink: C.ink, h: 50 }); }
  oval() { return Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 6.283 - 1.57; return [360 + Math.cos(a) * 218, 440 + Math.sin(a) * 300]; }); }
  dash(g, p, close) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); close && g.closePath(); g.setLineDash([]); g.lineWidth = 12; g.strokeStyle = C.ink; g.stroke(); g.setLineDash([22, 16]); g.lineWidth = 7; g.strokeStyle = C.yellow; g.stroke(); g.setLineDash([]); }
  // ---- 2. a drawing
  draw() {
    this.mode = "draw"; this.kind = "draw"; this.pk.style.background = C.dark; let col = 0, size = 13, fill = false; const undo = [];
    this.set(this.head("draw a face") + this.pad(`<div class="sw pens">${PENS.map((c, i) => `<button type="button" data-k="pen" data-v="${i}" aria-label="${HEX[i]}" aria-pressed="${!i}" style="--c:${c}"></button>`).join("")}</div>`) + `<div class="tools"><button type="button" data-k="size" data-v="13" aria-pressed="true">Thin</button><button type="button" data-k="size" data-v="34" aria-pressed="false">Fat</button><button type="button" data-k="fill" aria-pressed="false">Fill</button><button type="button" data-k="undo">Undo</button></div>` + this.btn("Next", 268, 636, 112, "next", { h: 54, size: 38 }), {
      back: () => this.start(), pen: (v) => { col = +v; press("pen", v); }, size: (v) => { size = +v; fill = false; press("size", v); press("fill", null); }, fill: () => { fill = true; press("size", null); this.ph.querySelector('[data-k="fill"]').setAttribute("aria-pressed", true); },
      undo: () => { const u = undo.pop(); if (!u) return; g.clearRect(0, 0, X.SW, X.SH); g.drawImage(u, 0, 0); },
      next: () => { const m = X.around(c), b = X.box(m); if (!b || b.x1 - b.x0 < 120 || b.y1 - b.y0 < 120) return this.tell("Draw something bigger first"); this.src = c; this.mask = m; this.cut = null; this.line(); } });
    const press = (k, v) => this.ph.querySelectorAll(`[data-k="${k}"]`).forEach((b) => b.setAttribute("aria-pressed", v !== null && b.dataset.v === String(v)));
    const c = this.ph.querySelector("#pad"), g = c.getContext("2d", { willReadFrequently: true }), o = this.ph.querySelector("#over").getContext("2d"); g.lineCap = g.lineJoin = "round"; if (this.kept) g.drawImage(this.kept, 0, 0); this.kept = c;
    o.setLineDash([10, 20]); o.lineWidth = 5; o.strokeStyle = "#cdb9b4"; o.beginPath(); o.ellipse(360, 430, 220, 300, 0, 0, 7); if (!X.box(X.around(c))) o.stroke();
    const save = () => { const s = document.createElement("canvas"); s.width = X.SW; s.height = X.SH; s.getContext("2d").drawImage(c, 0, 0); undo.push(s); if (undo.length > 20) undo.shift(); };
    let p = null; c.onpointerdown = (e) => { e.preventDefault(); o.clearRect(0, 0, X.SW, X.SH); const q = this.xy(e); save(); if (fill) { if (!this.flood(c, g, q, PENS[col])) { undo.pop(); this.tell("Close the shape, then fill it"); } return; } c.setPointerCapture(e.pointerId); p = q; g.strokeStyle = PENS[col]; g.lineWidth = size; g.beginPath(); g.moveTo(...q); g.lineTo(q[0] + 0.1, q[1]); g.stroke(); };
    c.onpointermove = (e) => { if (!p) return; for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const q = this.xy(ev); g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); p = q; } }; c.onpointerup = c.onpointercancel = () => (p = null);
  }
  flood(c, g, [x, y], col) {
    const W = X.SW, H = X.SH, d = g.getImageData(0, 0, W, H).data, s = Math.floor(y) * W + Math.floor(x), at = [0, 1, 2, 3].map((i) => d[s * 4 + i]), seen = new Uint8Array(W * H), st = [s]; seen[s] = 1; let edge = false;
    const ok = (i) => { const a = d[i * 4 + 3]; return at[3] < 40 ? a < 120 : a > 120 && Math.abs(d[i * 4] - at[0]) + Math.abs(d[i * 4 + 1] - at[1]) + Math.abs(d[i * 4 + 2] - at[2]) < 90; };
    while (st.length) { const i = st.pop(), u = i % W, v = (i / W) | 0; if (!u || !v || u === W - 1 || v === H - 1) { edge = true; break; } for (const n of [i - 1, i + 1, i - W, i + W]) if (!seen[n] && ok(n)) { seen[n] = 1; st.push(n); } }
    if (edge) return false;
    const r = document.createElement("canvas"); r.width = W; r.height = H; const q = r.getContext("2d"), im = q.createImageData(W, H), rgb = [1, 3, 5].map((k) => parseInt(col.slice(k, k + 2), 16)); for (let i = 0; i < seen.length; i++) if (seen[i]) { im.data[i * 4] = rgb[0]; im.data[i * 4 + 1] = rgb[1]; im.data[i * 4 + 2] = rgb[2]; im.data[i * 4 + 3] = 255; } q.putImageData(im, 0, 0);
    g.globalCompositeOperation = "destination-over"; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1], [1, -1], [-1, -1]]) g.drawImage(r, a, b); g.globalCompositeOperation = "source-over"; g.drawImage(r, 0, 0); return true;
  }
  // ---- 3. a selfie: line it up, trace around your head
  photo(img) { this.img = img; this.kind = "photo"; this.pic = { z: Math.max(X.SW / img.width, X.SH / img.height), x: X.SW / 2, y: X.SH / 2 }; this.base = this.pic.z; this.trace = null; this.frame(); }
  paintPhoto(g) { const { z, x, y } = this.pic, i = this.img; g.fillStyle = C.white; g.fillRect(0, 0, X.SW, X.SH); g.drawImage(i, x - (i.width * z) / 2, y - (i.height * z) / 2, i.width * z, i.height * z); }
  frame() {
    this.mode = "frame"; this.pk.style.background = C.dark;
    this.set(this.head("fit your whole head in") + this.pad(`<input id="zoom" type="range" min="-1.4" max="2" step=".01" value="${Math.log2(this.pic.z / this.base)}" aria-label="Zoom">`) + this.btn("Next", 268, 636, 112, "next", { h: 54, size: 38 }), { back: () => this.start(), next: () => this.outline() });
    const c = this.ph.querySelector("#pad"), g = c.getContext("2d"), up = () => this.paintPhoto(g), on = new Map(), zoom = this.ph.querySelector("#zoom"); up(); let d0 = 0, z0 = 1;
    const gap = () => { const [a, b] = [...on.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }; c.style.cursor = "move";
    c.onpointerdown = (e) => { on.set(e.pointerId, this.xy(e)); c.setPointerCapture(e.pointerId); if (on.size === 2) { d0 = gap(); z0 = this.pic.z; } };
    c.onpointermove = (e) => { if (!on.has(e.pointerId)) return; const a = on.get(e.pointerId), b = this.xy(e); on.set(e.pointerId, b); if (on.size === 1) { this.pic.x += b[0] - a[0]; this.pic.y += b[1] - a[1]; } else if (on.size === 2) { this.pic.z = Math.min(this.base * 4, Math.max(this.base * 0.38, (z0 * gap()) / d0)); zoom.value = Math.log2(this.pic.z / this.base); } up(); };
    c.onpointerup = c.onpointercancel = (e) => on.delete(e.pointerId); zoom.oninput = () => { this.pic.z = this.base * 2 ** +zoom.value; up(); };
  }
  outline() {
    this.mode = "outline"; let pts = this.trace;
    this.set(this.head("trace your head") + this.pad(this.btn("Use the oval", 24, 540, 160, "oval", { c: C.white, ink: C.ink, size: 28 })) + this.btn("Next", 268, 636, 112, "next", { h: 54, size: 38 }), { back: () => this.frame(), oval: () => { pts = this.trace = this.oval(); show(true); }, next: () => { if (!pts || pts.length < 6 || X.area(pts) < 40000) return this.tell("Go all the way around your head"); const s = document.createElement("canvas"); s.width = X.SW; s.height = X.SH; const q = s.getContext("2d"); q.filter = "contrast(1.14) saturate(1.1)"; this.paintPhoto(q); this.src = s; this.mask = X.traced(pts); this.cut = null; this.line(); } });
    const c = this.ph.querySelector("#pad"), o = this.ph.querySelector("#over").getContext("2d"); this.paintPhoto(c.getContext("2d")); let on = false;
    const show = (closed) => { o.clearRect(0, 0, X.SW, X.SH); if (!pts?.length) return; if (closed) { o.fillStyle = "#2b0913c8"; o.beginPath(); o.rect(0, 0, X.SW, X.SH); pts.forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y))); o.closePath(); o.fill("evenodd"); } this.dash(o, pts, closed); }; show(true);
    c.style.cursor = "crosshair"; c.onpointerdown = (e) => { e.preventDefault(); on = true; pts = [this.xy(e)]; c.setPointerCapture(e.pointerId); show(); }; c.onpointermove = (e) => { if (!on) return; pts.push(this.xy(e)); show(); }; c.onpointerup = c.onpointercancel = () => { if (!on) return; on = false; pts = this.trace = X.scissor(pts); if (pts.length > 150) pts = this.trace = pts.filter((_, i) => i % Math.ceil(pts.length / 150) === 0); show(true); };
  }
  // ---- both: put the cut on the mouth
  line() {
    this.mode = "line"; this.pk.style.background = C.dark; const b = X.box(this.mask); if (!this.cut) { const y = b.y0 + (b.y1 - b.y0) * 0.7, [l, r] = X.span(this.mask, y) || [b.x0, b.x1]; this.cut = { y, x1: l, x2: r }; } const k = this.cut;
    this.set(this.head("cut at the mouth") + this.pad("") + `<div class="pub" id="mini" style="left:26px;top:522px"></div>` + this.btn("Snip!", 210, 606, 168, "snip", { h: 76, size: 58 }) + (this.kind === "draw" ? "" : word("Pull the dots in to\nkeep long hair still", { x: 176, y: 528, size: 22, c: C.white, ent: "none" })), { back: () => (this.kind === "draw" ? this.draw() : this.outline()), snip: () => { const n = make(); this.finish((q) => X.cutout(n, q), this.kind, { k: this.kind, img: X.shrink(this.src, this.kind), pts: this.kind === "photo" ? this.trace.map((p) => p.map(Math.round)) : null, cut: { y: Math.round(k.y), x1: Math.round(k.x1), x2: Math.round(k.x2) } }); } });
    const c = this.ph.querySelector("#pad"), g = c.getContext("2d"), o = this.ph.querySelector("#over").getContext("2d"), mini = this.ph.querySelector("#mini"), make = () => X.snip(this.src, this.mask, k, this.kind === "draw");
    g.fillStyle = "#6d4148"; g.fillRect(0, 0, X.SW, X.SH); { const t = document.createElement("canvas"); t.width = X.SW; t.height = X.SH; const q = t.getContext("2d"); q.drawImage(this.mask, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = C.white; q.fillRect(0, 0, X.SW, X.SH); q.globalCompositeOperation = "source-atop"; q.drawImage(this.src, 0, 0); g.drawImage(t, 0, 0); }
    const show = () => { o.clearRect(0, 0, X.SW, X.SH); this.dash(o, [[k.x1, k.y], [k.x2, k.y]]); for (const x of [k.x1, k.x2]) { o.beginPath(); o.arc(x, k.y, 26, 0, 7); o.fillStyle = C.red; o.fill(); o.lineWidth = 8; o.strokeStyle = C.white; o.stroke(); } };
    const prev = () => { mini.innerHTML = X.cutout(make(), { w: 132, open: 0.7, color: this.color() }); }; show(); prev();
    let h = null; c.style.cursor = "grab"; c.onpointerdown = (e) => { const [x, y] = this.xy(e), near = Math.abs(y - k.y) < 70; h = near && Math.abs(x - k.x1) < 60 ? "x1" : near && Math.abs(x - k.x2) < 60 ? "x2" : "y"; c.setPointerCapture(e.pointerId); };
    c.onpointermove = (e) => { if (!h) return; const [x, y] = this.xy(e); if (h !== "y") { k[h] = h === "x1" ? Math.max(b.x0, Math.min(k.x2 - 90, x)) : Math.min(b.x1, Math.max(k.x1 + 90, x)); } else { const [l, r] = X.span(this.mask, k.y) || [k.x1, k.x2], w1 = k.x1 <= l + 6, w2 = k.x2 >= r - 6; k.y = Math.max(b.y0 + 60, Math.min(b.y1 - 40, y)); const [l2, r2] = X.span(this.mask, k.y) || [l, r]; if (w1) k.x1 = l2; if (w2) k.x2 = r2; } show(); };
    c.onpointerup = c.onpointercancel = () => { if (h) { h = null; prev(); } };
  }
}
