// Phone screens for the rest of the night, including the drawing pad.
import { C } from "./kit.js"; import { Phone, btn } from "./phone.js"; import { esc } from "./tv.js"; import { PENS, NIBS, MAXPOINTS, MAXSTROKES, path, inkSVG } from "./ink.js"; import { get, save } from "./session.js";
const lab = (t, c) => `<span class="lab"${c ? ` style="background:${c};color:${C.ink}"` : ""}>${t}</span>`, top = (l) => `<div class="top">${l}<b class="sec" data-sec></b></div>`, who = `<div class="who"></div>`, q = (t, c = "plain") => `<p class="q ${c} ${t.length > 44 ? "long" : ""}">${esc(t)}</p>`;
const say = "speechSynthesis" in window, pts = (n) => `${n} ${n === 1 ? "point" : "points"}`, place = (n) => ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth"][n] || `Number ${n}`;
const opts = (l) => `<div class="opts4">${l.map((o) => `<button type="button" class="o" data-do="${o.act || "vote"}" data-id="${o.id}" ${o.off ? "disabled" : ""}${o.c ? ` style="--c:${o.c}"` : ""}><span>${esc(o.text)}${o.small ? `<small>${o.small}</small>` : ""}</span></button>`).join("")}</div>`;

// the paper scale. knob: whoever is sliding. mark: a story already on it. here: the artist's secret spot.
const rail = ({ ends, knob, at = 50, mark, here, narrow }) => `<div class="scale">${mark ? `<span class="flag" style="left:${mark.at}%;background:${mark.c}">${esc(mark.name)}</span>` : ""}<div class="rail"${knob ? ` role="slider" tabindex="0" aria-label="Where it goes, from ${esc(ends[0])} to ${esc(ends[1])}" aria-valuemin="${narrow ? 25 : 0}" aria-valuemax="${narrow ? 75 : 100}" aria-valuenow="${at}"` : ""}>${narrow ? `<i class="end" style="left:-28px"></i><i class="end" style="right:-28px"></i>` : ""}${mark ? `<i class="pin" style="left:${mark.at}%;background:${mark.c}"></i>` : ""}${here === undefined ? "" : `<i class="here" style="left:${here}%"></i>`}${knob ? `<b class="knob" style="left:${at}%">${knob}</b>` : ""}</div><div class="ends"><span>${esc(ends[0])}</span><span>${esc(ends[1])}</span></div></div>`;
// where the secret spot is, compared with the story everybody knows
const compare = (s, name) => { const d = s.spot - s.pin, near = Math.abs(d) < 30; return d > 0 ? `${near ? "A little" : "A lot"} ${s.how[1]} than ${name}'s` : `${near ? "Not quite" : "Nowhere near"} as ${s.how[0]} as ${name}'s`; };

// draws with a finger and keeps the strokes as short lists of numbers
class Pad {
  constructor(el, { base = [], keep, one, change }) { Object.assign(this, { base, one, keep, change, pen: 0, nib: 0, list: (keep && get("ink")?.key === keep && get("ink").list) || [] }); this.c = el; this.g = el.getContext("2d"); this.paint(); const at = (e) => { const r = el.getBoundingClientRect(); return [Math.round(Math.max(0, Math.min(400, ((e.clientX - r.left) / r.width) * 400))), Math.round(Math.max(0, Math.min(300, ((e.clientY - r.top) / r.height) * 300)))]; }; let s = null;
    el.onpointerdown = (e) => { e.preventDefault(); if (s || this.list.length >= (one ? 99 : MAXSTROKES) || this.size() > MAXPOINTS - 60) return; try { el.setPointerCapture(e.pointerId); } catch { /* fine without */ } if (one) this.list = []; s = [this.pen, this.nib, ...at(e)]; this.list.push(s); this.paint(); };
    el.onpointermove = (e) => { if (!s) return; for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = at(ev); if (Math.hypot(p[0] - s.at(-2), p[1] - s.at(-1)) >= 3 && s.length < 700) s.push(...p); } this.paint(); };
    el.onpointerup = el.onpointercancel = () => { if (!s) return; s = null; this.store(); }; }
  size() { return this.list.reduce((a, s) => a + s.length / 2 - 1, 0); }
  store() { if (this.keep) save("ink", { key: this.keep, list: this.list }); this.change?.(this.list.length); }
  undo() { this.list.pop(); this.store(); this.paint(); }
  paint() { const g = this.g, k = this.c.width / 400; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = C.white; g.fillRect(0, 0, 400, 300); g.lineCap = g.lineJoin = "round"; for (const s of [...this.base, ...this.list]) { g.strokeStyle = PENS[s[0]]; g.lineWidth = NIBS[s[1]]; g.stroke(new Path2D(path(s))); } }
}
const padHTML = (nibs = true) => `<canvas class="pad" width="1000" height="750" aria-label="Drawing paper"></canvas><div class="crayons">${PENS.map((c, i) => `<button type="button" class="crayon" data-do="pen" data-id="${i}" style="--c:${c}" aria-label="Color ${i + 1}" aria-pressed="${!i}"></button>`).join("")}</div>${nibs ? `<div class="two">${NIBS.map((w, i) => `<button type="button" class="nib" data-do="nib" data-id="${i}" aria-label="${["Thin", "Medium", "Thick"][i]} line" aria-pressed="${!i}"><i style="width:${w + 5}px;height:${w + 5}px"></i></button>`).join("")}${btn("Undo", "undo", "white")}</div>` : ""}`;

Object.assign(Phone.prototype, {
  nightKey(v) { return v.phase === "sketch" ? !!v.sketch?.done : v.phase === "rate" ? v.rate.filter((r) => r.at === null).length : v.phase === "place" ? v.case.mark !== null : v.phase === "deal" && v.ooc.flip ? v.ooc.wrote !== null : v.phase === "tell" ? v.tap.said ?? "" : ""; },
  pickOf(v) { return { vote: v.turn?.pick, funny: v.ooc?.pick, tap: v.tap?.pick }[v.phase] ?? (v.phase === "deal" && !v.ooc.tape ? v.ooc.mine?.[0] : null) ?? -1; },
  look2(title, note) { return this.wait(title, note || ""); },
  nightDraw() {
    const v = this.v, me = this.me(), f = this["on_" + v.phase]; this.pad = null; this.slid = null; this.ink = null; if (!f) return false; f.call(this, v, me); return true;
  },
  on_opened() { this.page("dark", this.wait("Look up!", "Here's something from last time.")); },
  on_score(v, me) { const r = v.players.filter((p) => p.score > me.score).length + 1; this.page("dark", `<h1>${place(r)} place</h1><button type="button" class="self" data-do="yap" aria-label="Make your puppet talk">${this.mine(250, { yap: r === 1 })}</button>${this.yellBtn()}<p class="score">${pts(me.score)}</p>${this.boss ? btn("Next round", "next", "white") : ""}`); },
  // a finger, a mouse or the arrow keys move the knob
  slide(lo, hi, moved) {
    const r = this.root.querySelector(".rail"), k = r.querySelector(".knob"), set = (n) => { this.slid = Math.max(lo, Math.min(hi, Math.round(n))); k.style.left = this.slid + "%"; k.classList.add("set"); r.setAttribute("aria-valuenow", this.slid); }, from = (e) => { const q = r.getBoundingClientRect(); set(((e.clientX - q.left) / q.width) * 100); }; let on = false; const box = r.parentElement;
    box.onpointerdown = (e) => { e.preventDefault(); on = true; try { box.setPointerCapture(e.pointerId); } catch { /* fine without */ } from(e); }; box.onpointermove = (e) => on && from(e); box.onpointerup = box.onpointercancel = () => { if (on) { on = false; moved?.(); } };
    r.onkeydown = (e) => { const d = { ArrowLeft: -3, ArrowDown: -3, ArrowRight: 3, ArrowUp: 3 }[e.key]; if (d) { e.preventDefault(); set((this.slid ?? 50) + d); moved?.(); } };
  },
  on_rate(v, me) {
    const s = v.rate.find((r) => r.at === null); if (!s) return this.page("mint", this.wait(v.rate.length ? "It's on the scale." : "Watch the TV.", "Next, everybody draws.")); this.now = s;
    this.page("mint", top(lab("Your story. Where does it go?")) + `<div class="card"><div><p class="sm">${esc(s.ask)}</p><p class="q ${s.text.length > 30 ? "long" : ""}">${esc(s.text)}</p></div></div>` + rail({ ends: s.ends, knob: this.mine(66), narrow: true }) + btn("Put it there", "pin") + `<p class="small">Slide your face along the line.</p>` + who); this.slide(25, 75);
  },
  on_sketch(v) {
    const s = v.sketch; if (!s || s.done) return this.page("mint", this.wait(s ? "Your drawing is in." : "Nothing to draw this time.", s ? "Don't tell anyone where it goes." : "Get ready to guess.")); const o = this.P(s.who);
    this.page("mint draw", top(lab(esc(compare(s, o.name)), C.yellow)) + `<p class="q long">Draw ${esc(s.draw)}</p>` + rail({ ends: s.ends, mark: { at: s.pin, c: o.color, name: o.name }, here: s.spot }) + `<p class="small tip">${esc(o.name)}: ${esc(s.text)}</p>` + padHTML() + btn("Done drawing", "drawn", "", "disabled") + btn("Stuck?", "stuck", "link") + who);
    const b = this.root.querySelector("[data-do=drawn]"); this.pad = new Pad(this.root.querySelector(".pad"), { keep: v.stage + s.draw, change: (n) => (b.disabled = !n) }); b.disabled = !this.pad.list.length;
  },
  // after the drawing: a few words for what it is, said out loud on the TV at the end
  title() { this.ink = this.pad.list; this.pad = null; this.page("mint", top(lab("Last thing")) + `<div class="keep">${inkSVG(this.ink)}</div><form class="ask"><div class="card"><div><p class="q">What is it?</p><textarea rows="1" maxlength="44" enterkeyhint="send" autocomplete="off" aria-label="What you drew" placeholder="say what you drew"></textarea></div></div><button class="b" type="submit"><span>Send my drawing</span></button></form>` + btn("Skip this", "hang", "link") + who); this.patch(); this.time(); },
  on_place(v, me) {
    const c = v.case, a = this.P(c.artist), o = this.P(c.who); if (!c.can) return this.page("mint", this.wait(c.artist === me.id ? "Say nothing." : "Watch the TV.", c.artist === me.id ? "They're guessing your spot." : "")); if (c.mark !== null) return this.page("mint", this.wait("Locked in.", ""));
    this.page("mint", top(lab(`${esc(a.name)}'s drawing`, a.color)) + q("Where does this drawing go?") + rail({ ends: c.ends, knob: this.mine(66), mark: { at: c.pin, c: o.color, name: o.name } }) + btn("Lock it in", "lock", "", "disabled") + `<p class="small">${esc(o.name)}'s story: ${esc(c.text)}. The drawing never goes right on the story.</p>` + who); const b = this.root.querySelector("[data-do=lock]"); this.slide(0, 100, () => { b.disabled = false; this.o.act({ do: "place", stage: v.stage, at: this.slid, lock: false }); });
  },
  on_land(v, me) {
    const c = v.case; this.soon(c, () => { const g = c.gain[me.id] || 0, m = c.marks[me.id], d = Math.abs(m - c.spot); if (c.artist === me.id) return [g ? `+${g}` : "No points.", g ? `${g} ${g === 1 ? "person" : "people"} got your drawing.` : "Nobody got your drawing.", g];
      return [g ? `+${g}` : m === undefined ? "Too slow." : "No points.", m === undefined ? "" : g === 3 ? "Right on it." : g === 2 ? "So close." : g ? "Close enough." : m < c.spot ? `It was ${c.how[1]} than that.` : `It wasn't as ${c.how[0]} as that.`, g]; });
  },
  on_deal(v) {
    const x = v.ooc, h = x.hand; if (x.flip) { if (!x.ideas) return this.page("pink", this.wait("Watch the TV.")); if (x.wrote !== null) return this.page("pink", this.wait("Good question.", x.yours ? "Act like you've never heard it before." : ""));
      return this.page("pink", this.ask({ label: x.yours ? "You said this!" : "Somebody said this", text: `“${x.line}”`, hint: "what was the question?", go: "Send it", note: `Stuck? Use one of these.${x.ideas.map((t, i) => btn(esc(t), "idea", "white idea", `data-id="${i}"`)).join("")}` })); }
    if (!h) return this.page("pink", this.wait("Watch the TV.")); this.half = { a: x.mine?.[0], b: x.mine?.[1] };
    if (!x.tape) return this.page("pink", top(lab(v.duo ? "Try to pick the same one" : "Tap the funniest")) + q(x.line) + opts(h.a.map((s) => ({ ...s, act: "lay" }))) + (say ? btn("Read them to me", "say", "link") : "") + who);
    const col = (l, k) => `<div class="col">${l.map((s) => `<button type="button" class="o half ${k}" data-do="half" data-id="${s.id}" data-side="${k}" aria-pressed="false"><span>${esc(s.text)}</span></button>`).join("")}</div>`;
    this.page("pink", top(lab("Tap one from each side")) + q(x.line) + `<div class="cols">${col(h.a, "a")}${col(h.b, "b")}</div>` + btn("Tape it", "tape", "", "disabled") + who); this.halves();
  },
  halves() { const h = this.half; this.root.querySelectorAll(".half").forEach((b) => b.setAttribute("aria-pressed", h[b.dataset.side] === +b.dataset.id)); const b = this.root.querySelector("[data-do=tape]"); if (b) { b.disabled = !h.a || !h.b || h.a === h.b; b.firstChild.textContent = h.a && h.a === h.b ? "Those already go together. Change one." : "Tape it"; } },
  on_funny(v) { const x = v.ooc; this.page("pink", top(lab(x.flip ? "Funniest question?" : "Funniest?")) + q(x.flip ? `“${x.line}”` : x.line) + opts(x.plays.map((p) => ({ id: p.id, text: p.b ? `${p.a} ${p.b}` : p.a, off: p.mine, small: p.mine ? "yours" : "" }))) + (say ? btn("Read them to me", "say", "link") : "") + who); },
  on_laugh(v, me) {
    const x = v.ooc, g = x.gain[me.id] || 0; this.soon({ truthAt: v.duo ? 1600 : x.flip ? 3000 : x.win === null ? 0 : 3600, long: v.left }, () => { if (x.flip) { const m = x.plays.find((p) => p.p === me.id)?.votes.length; return [g ? `+${g}` : x.owner === me.id ? "That was yours." : "No points.", [m ? `${m} ${m === 1 ? "laugh" : "laughs"} for your question.` : "", x.owner === me.id && g ? "They laughed at your answer." : ""].filter(Boolean).join(" "), g]; } if (v.duo) return [g ? `+${g}` : "Nope.", g > 1 ? "You picked the same thing." : g ? "Half of it matched." : "Nothing matched.", g]; const mine = x.plays.find((p) => p.p === me.id), words = x.plays.filter((p) => p.from.includes(me.id) && p.p !== me.id && p.votes.length);
      return [g ? `+${g}` : x.win === null ? "No votes." : "No points.", [mine?.votes.length ? `${mine.votes.length} ${mine.votes.length === 1 ? "laugh" : "laughs"} for yours.` : "", words.length ? "Your words got laughs too." : ""].filter(Boolean).join(" "), g]; });
  },
  on_board(v, me) { const s = v.spots[me.id]; this.page("dark", this.wait(s ? `You start ${s} ${s === 1 ? "space" : "spaces"} up` : "You start in the back.", "Guess right to move up. Whoever's in front at the end gets out.")); },
  on_tell(v, me) {
    const t = v.tap; if (t.who !== me.id) return this.page("dark", this.wait("Watch their face.", `${esc(this.P(t.who).name)} is picking a story.`)); if (t.said !== null) return this.page("dark", this.wait("Now act normal.", `You said: ${esc(t.said)}`));
    this.page("dark", top(lab("It's about you", C.pink)) + q(t.ask) + `<p class="small">Tell the truth, or pick a lie to fool them.</p>` + opts([{ id: "s", act: "straight", text: t.truth, small: "the truth" }, ...t.ideas.map((x, i) => ({ id: i, act: "twist", text: x, small: "a lie" }))]) + `<form class="ask"><div class="card"><div><textarea rows="1" maxlength="70" enterkeyhint="send" autocomplete="off" aria-label="Your own lie" placeholder="or write your own lie"></textarea></div></div><button class="b white" type="submit"><span>Use my lie</span></button></form>` + who);
  },
  on_tap(v, me) {
    const t = v.tap, mine = t.who === me.id; if (v.telling) { if (mine) return this.page("dark", this.wait("Keep a straight face.", "")); return this.page("dark", top(lab(t.last ? "Counts double!" : "True or lie?", t.last ? C.yellow : "")) + q(t.text) + `<div class="two tall">${`<button type="button" class="o" data-do="vote" data-id="1" style="--c:${C.mint}"><span>True</span></button><button type="button" class="o" data-do="vote" data-id="0" style="--c:${C.pink}"><span>Lie</span></button>`}</div>` + who); }
    this.page("dark", top(lab(mine ? "This one's yours. Blame somebody else" : t.last ? "Who said it? Counts double!" : "Who said it?", mine ? C.pink : t.last ? C.yellow : "")) + q(t.text) + `<div class="faces">${v.players.filter((p) => p.id !== me.id).map((p) => `<button type="button" class="o" data-do="vote" data-id="${p.id}" style="--c:${p.color}"><span>${esc(p.name)}</span></button>`).join("")}</div>` + who);
  },
  on_caught(v, me) {
    const t = v.tap; this.soon({ truthAt: 700, long: v.left }, () => { const mine = t.who === me.id, ok = t.right.includes(me.id); if (mine) return [t.free ? "Got away!" : "They got you.", t.free ? `${t.step} spaces` : v.telling && !t.straight ? "They knew you were lying." : "No move for you.", t.free]; const real = v.telling ? (t.straight ? "It was true." : "It was a lie.") : `It was ${esc(this.P(t.who).name)}.`; return [ok ? `${t.step} spaces!` : me.id in t.picks ? "Nope." : "Too slow.", real, ok]; });
  },
  on_snap(v, me) { this.soon({ truthAt: 1700, long: v.left }, () => (v.out.includes(me.id) ? ["You got out!", v.out.length > 1 ? "Other people made it too." : "Only you.", 1] : ["Snap!", "You got eaten.", 0])); },
  on_end(v, me) {
    const e = v.end, out = e.out.includes(me.id), k = e.keep; this.page("yellow", `<h1>${out ? "You got out!" : "Eaten."}</h1><button type="button" class="self" data-do="yap" aria-label="Make your puppet talk">${this.mine(k ? 170 : 240, { yap: out })}</button>${this.yellBtn()}<p class="small">${pts(me.score)} tonight</p>${this.boss ? btn("Play again", "again", "big") : ""}${this.askBtn()}${k ? `<div class="keep">${inkSVG(k.strokes)}<p>${esc(k.text)}</p></div>${btn("Keep your drawing", "keep", "white")}` : ""}${e.sealed ? `<p class="small">One of your answers is saved for next time.</p>${btn("Delete it", "burn", "link")}` : ""}`);
  },
  names(l) { return [...new Set(l)].map((b) => this.P(b).name).join(" and "); },
  // says "look up" first, then the result once the TV has shown it
  soon(t, f) { const color = { land: "mint", laugh: "pink" }[this.v.phase] || "dark"; this.page(color, this.wait("Look up!")); const gone = Math.max(0, t.long - this.v.left), st = this.v.stage; this.later = setTimeout(() => { if (this.v.stage !== st) return; const [h, l, good] = f(), e = this.root.querySelector("h1"); e.textContent = h; e.className = /^\+/.test(h) ? "huge" : ""; this.root.querySelector(".small").innerHTML = l; if (good) this.root.querySelector(".pup")?.classList.add("yap"); if (this.boss) this.root.insertAdjacentHTML("beforeend", btn("Next", "next", "white")); }, Math.max(0, t.truthAt - gone) + 1200); },
  nightTap(k, b) {
    const v = this.v, id = b.dataset.id, press = (s) => this.root.querySelectorAll(s).forEach((x) => x.setAttribute("aria-pressed", x === b)); if (k === "pen" || k === "nib") { if (this.pad) this.pad[k] = +id; press(k === "pen" ? ".crayon" : ".nib"); return true; } if (k === "undo") { this.pad?.undo(); return true; }
    if (k === "lay") { press(".o"); this.o.act({ do: "lay", a: +id }); return true; }
    if (k === "hang") { this.hang(); return true; } if (k === "drawn") { if (this.pad?.list.length) this.title(); return true; } if (k === "stuck") { const e = this.root.querySelector(".tip"); e.innerHTML = `Maybe ${v.sketch.ideas.slice(0, 2).map((t) => `“${esc(t)}”`).join(" or ")}? It has to fit the yellow spot.`; b.remove(); return true; }
    if (k === "pin") { this.o.act({ do: "pin", turn: this.now.turn, at: this.slid ?? 50 }); return true; } if (k === "lock") { if (this.slid !== null) this.o.act({ do: "place", stage: v.stage, at: this.slid }); return true; }
    if (k === "idea") { const t = this.root.querySelector("textarea"); t.value = v.ooc.ideas[+id]; t.dispatchEvent(new Event("input")); t.focus(); return true; }
    if (k === "half") { this.half[b.dataset.side] = +id; this.halves(); return true; } if (k === "tape") { if (this.o.act({ do: "lay", ...this.half })) b.firstChild.textContent = "Taped!"; return true; }
    if (k === "straight") { this.o.act({ do: "tell", straight: true }); return true; } if (k === "twist") { this.o.act({ do: "tell", text: v.tap.ideas[+id] }); return true; }
    if (k === "keep") { this.keepIt(); return true; } if (k === "burn") { this.o.act({ do: "burn" }); b.previousElementSibling.textContent = "Deleted. Nobody will see it."; b.remove(); return true; } return false;
  },
  hang(name = "") { const strokes = this.ink || this.pad?.list; if (!strokes?.length || this.sent) return; if (this.o.act({ do: "sketch", strokes, name })) { this.sent = true; save("ink", null); setTimeout(() => (this.sent = false), 1500); } },
  keepIt() { const k = this.v.end.keep, c = document.createElement("canvas"); c.width = 1200; c.height = 1080; const g = c.getContext("2d"); g.fillStyle = C.white; g.fillRect(0, 0, 1200, 1080); g.save(); g.scale(3, 3); g.lineCap = g.lineJoin = "round"; for (const s of k.strokes) { g.strokeStyle = PENS[s[0]]; g.lineWidth = NIBS[s[1]]; g.stroke(new Path2D(path(s))); } g.restore(); g.fillStyle = C.ink; g.textAlign = "center"; let z = 84; do g.font = `${(z -= 3)}px "Yap Cut", sans-serif`; while (g.measureText(k.text).width > 1100 && z > 24); g.fillText(k.text, 600, 1000); c.toBlob((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "yap-trap-drawing.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); },
});
export { Phone };
