// The voices of the show: Mic the host, Vera the Critic, and the bots. Lines
// come from the show script (see cues.js). A recorded clip in /voice is played
// when there is one; otherwise the browser speaks the line live, in a voice set
// up for each character. Only the big screen talks.
import {cues} from "./cues.js";
import {recorded} from "./recorded.js";

const spoken = line => line.replace(/\[[^\]]*\]\s*/g, "").trim();
// Live voices, best first. Every browser and TV ships different ones.
const CAST = {
  mic: {names: ["Google US English", "Microsoft Andrew", "Microsoft Guy", "Microsoft Christopher", "Microsoft David", "Alex", "Daniel", "Aaron"], lang: "en-US", pitch: 1.05, rate: 1.07},
  vera: {names: ["Google UK English Female", "Microsoft Sonia", "Microsoft Libby", "Microsoft Hazel", "Serena", "Kate", "Moira", "Martha"], lang: "en-GB", pitch: .88, rate: .94},
  bot: {names: ["Microsoft Zira", "Google US English", "Samantha", "Microsoft Aria", "Microsoft Jenny"], lang: "en-US", pitch: 1.9, rate: 1.22}
};

export function createVoice({enabled, onTalk = () => {}, duck = () => {}}) {
  const synth = typeof speechSynthesis !== "undefined" ? speechSynthesis : null;
  const bags = new Map();
  let queue = [], current = null, voices = [];
  const loadVoices = () => { voices = synth?.getVoices() || []; };
  loadVoices();
  synth?.addEventListener?.("voiceschanged", loadVoices);

  function pickVoice(who) {
    const cast = CAST[who];
    for (const name of cast.names) {
      const v = voices.find(v => v.name.startsWith(name));
      if (v) return v;
    }
    return voices.find(v => v.lang?.replace("_", "-").startsWith(cast.lang)) || voices.find(v => v.lang?.startsWith("en")) || null;
  }

  // Rotates through a cue's variants without repeats until all have played.
  function choose(id, teach, variant) {
    const cue = cues[id];
    if (!cue) return null;
    if (teach && cue.first) return {text: cue.first[0], clip: `${id}_first`};
    if (variant != null && cue.lines?.[variant]) return {text: cue.lines[variant], clip: `${id}_${variant + 1}`};
    const list = cue.short ? cue.short.map((t, i) => ({text: t, clip: `${id}_short${i + 1}`})) :
      (cue.lines || cue.first || []).map((t, i) => ({text: t, clip: cue.lines ? `${id}_${i + 1}` : `${id}_first`}));
    if (!list.length) return null;
    let bag = bags.get(id);
    if (!bag?.length) {
      bag = list.map((_, i) => i).sort(() => Math.random() - .5);
      // Don't start a fresh round of variants with the one that just played.
      const last = bags.get(id + ":last");
      if (bag.length > 1 && bag[0] === last) bag.push(bag.shift());
      bags.set(id, bag);
    }
    const i = bag.shift();
    bags.set(id + ":last", i);
    return list[i];
  }

  function finish(item) {
    if (current !== item) return;
    current = null;
    onTalk(null);
    duck(false);
    setTimeout(next, item.gap ?? 120);
  }

  function play(item) {
    current = item;
    item.started = performance.now();
    onTalk(item.who, item);
    duck(true);
    const done = () => finish(item);
    if (item.clip && recorded.has(item.clip)) {
      const a = new Audio(`voice/${item.clip}.mp3`);
      let failed = false;
      // A clip that won't load is spoken live instead of being skipped.
      const fallback = () => { if (failed || current !== item) return; failed = true; a.onended = null; speak(item, done); };
      item.stop = () => { a.pause(); done(); };
      a.onended = done;
      a.onerror = fallback;
      a.play().catch(e => e?.name === "NotAllowedError" ? done() : fallback());
      return;
    }
    speak(item, done);
  }

  function speak(item, done) {
    if (!synth) return setTimeout(done, 400);
    const u = new SpeechSynthesisUtterance(spoken(item.text));
    const cast = CAST[item.who];
    u.voice = pickVoice(item.who);
    if (u.voice) u.lang = u.voice.lang;
    u.pitch = item.pitch ?? cast.pitch;
    u.rate = cast.rate;
    u.onend = u.onerror = done;
    item.stop = () => { synth.cancel(); done(); };
    synth.speak(u);
    // Some browsers never fire onend; don't let the queue stall.
    setTimeout(() => { if (current === item) done(); }, 1500 + spoken(item.text).length * 110);
  }

  function next() {
    if (current) return;
    const now = performance.now();
    queue = queue.filter(q => now - q.at < q.wait);
    const item = queue.shift();
    if (item) play(item);
  }

  function say(item) {
    if (!enabled()) return;
    item.at = performance.now();
    item.wait ??= 2500;
    if (item.now) {
      // Urgent lines (game callouts) cut in and clear what's waiting.
      queue = [];
      current?.stop?.();
    }
    queue.push(item);
    next();
  }

  return {
    // Speak a cue from the script. opts: teach (full version), now (interrupt), wait (ms it may queue).
    cue(id, opts = {}) {
      const line = choose(id, opts.teach, opts.variant);
      if (line) say({who: cues[id].who, ...line, ...opts});
    },
    // Bots say their trash talk live: high, quick and goofy, each a little different.
    // A recorded clip (the line without the name) wins over live speech.
    bot(text, seed = 0, line) {
      say({who: "bot", text, clip: line && `BOT_${line}`, pitch: Math.min(2, 1.55 + (seed % 5) * .1), wait: 4000});
    },
    stop() { queue = []; current?.stop?.(); synth?.cancel(); },
    get talking() { return current?.who || null; },
    lines: id => cues[id]
  };
}
