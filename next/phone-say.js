// The phone's catchphrase screens: record it, hear it, keep it or try again.
import { Phone, btn } from "./phone.js"; import { Mic, canRecord, pack } from "./voice.js";
Object.assign(Phone.prototype, {
  sayBtn() { return canRecord() ? btn(this.me().said ? "New catchphrase" : "Record a catchphrase", "say-open", "link") : ""; },
  // offered once, right after you make your puppet
  sayOffer() { if (!this.offer) return false; this.offer = false; if (!canRecord() || this.me().said) return false; this.sayOpen(); return true; },
  sayOpen() { this.asking = true; this.key = "say"; this.clip = null; this.sayPage(); },
  sayPage() { const me = this.me(); this.root.style.setProperty("--me", me.color); this.page("dark saying", `<h1>What's your catchphrase?</h1><div class="self">${this.mine(230)}</div><p class="small">Your puppet yells it on the TV when you win, or when you tap it. Words, a laugh, a weird noise, anything.</p>${btn("Record it", "say-go", "big")}${btn(me.said ? "Keep the old one" : "Skip", "say-skip", "white")}${me.said ? btn("Delete it", "say-drop", "link") : `<p class="small">It goes to the TV and isn't saved.</p>`}`); },
  async sayGo() {
    if (this.busy) return; this.busy = true; this.clip = null; const mic = (this.mic ??= new Mic());
    try { await mic.open(); } catch (e) { this.busy = false; this.sayShut(); if (this.key !== "say") return; this.o.note(e.name === "NotAllowedError" ? "Your phone blocked the microphone." : "The microphone didn't start."); return this.sayPage(); }
    if (this.mic !== mic || this.key !== "say") return; this.o.mic(true); // the TV goes quiet first
    this.page("dark saying", `<h1>Say it!</h1><div class="self">${this.mine(230)}</div><div class="timer"><i></i></div>${btn("Done", "say-stop", "big")}`); const mouth = this.root.querySelector(".pup");
    await new Promise((r) => setTimeout(r, 180)); if (this.mic !== mic || this.key !== "say") return; this.root.querySelector(".timer i").classList.add("go");
    try { mic.start((x) => { this.busy = false; this.o.mic(false); if (this.key !== "say") return; if (!x) { this.o.note("Didn't hear anything. Get a little closer."); return this.sayPage(); } this.clip = x; this.sayCheck(); }, (l) => mouth?.style.setProperty("--o", l * 34 + "px")); } catch { this.busy = false; this.o.mic(false); this.sayShut(); this.o.note("The microphone didn't start."); this.sayPage(); }
  },
  sayCheck() { this.page("dark saying", `<h1>How's that?</h1><button type="button" class="self" data-do="say-hear" aria-label="Hear it again">${this.mine(230)}</button>${btn("Use it", "say-keep", "big")}<div class="two">${btn("Hear it again", "say-hear", "white")}${btn("Try again", "say-go", "white")}</div>${btn(this.me().said ? "Keep the old one" : "Skip", "say-skip", "link")}`); this.sayHear(); },
  sayHear() { if (!this.clip || !this.mic) return; const s = this.mic.play(this.clip), p = this.root.querySelector(".pup"); p?.classList.add("yap"); clearTimeout(this.mouth); this.mouth = setTimeout(() => p?.classList.remove("yap"), s * 1000); },
  sayShut() { clearTimeout(this.mouth); if (this.busy) this.o.mic(false); this.busy = false; this.mic?.close(); this.mic = null; },
  sayTap(k) {
    if (!k.startsWith("say-")) return false; if (k === "say-open") this.sayOpen(); if (k === "say-go") this.sayGo(); if (k === "say-stop") this.mic?.stop(); if (k === "say-hear") this.sayHear();
    if (k === "say-keep" && this.clip && this.o.say(pack(this.clip))) { this.o.note("Got it. Listen to the TV."); this.sayShut(); this.unask(); } if (k === "say-drop" && this.o.say(null)) { this.sayShut(); this.unask(); } if (k === "say-skip") { this.sayShut(); this.unask(); } return true;
  },
});
export { Phone };
