// Runs a room on the TV and keeps each phone connected to it. Built on the live game's connection code.
import { connect, local, newCode, secret } from "../src/net.js";
import { Night } from "./night.js"; import { checkLook, MAXPIC } from "./look.js"; import { checkSay, MAXSAY } from "./voice.js"; import { shuffle } from "./faces.js"; import { QUESTIONS } from "./questions.js"; import { fest } from "./fest.js";
export const get = (k) => { try { return JSON.parse(localStorage.getItem("ytn:" + k)); } catch { return null; } };
export const save = (k, v) => { try { v == null ? localStorage.removeItem("ytn:" + k) : localStorage.setItem("ytn:" + k, JSON.stringify(v)); } catch { /* private tabs can still play */ } };
const PART = 12000, slices = (l, link, type = "look") => { const s = JSON.stringify(l), n = Math.ceil(s.length / PART); for (let i = 0; i < n; i++) link.send({ type, i, n, part: s.slice(i * PART, (i + 1) * PART) }); };

// the slip left over from last time, if that was at least a few hours ago
const keepsake = () => { const s = get("sealed"); return s && [s.q, s.text, s.name].every((x) => typeof x === "string") && Date.now() - s.at > 3 * 3600e3 ? s : null; };
// what the family made up on other nights: their own questions, and the rumor that stuck to each person. Only ever kept on this TV.
const family = () => { const l = get("family"); return Array.isArray(l) ? l.filter((f) => f && typeof f.text === "string" && typeof f.by === "string" && Number.isInteger(f.n)).slice(-60) : []; }, rumors = () => { const l = get("rumors"); return l && typeof l === "object" && !Array.isArray(l) ? Object.fromEntries(Object.entries(l).filter(([, v]) => v && typeof v.ask === "string" && typeof v.text === "string").slice(-30)) : {}; };
const ASKS = QUESTIONS.map((q) => q[0]); // what has been asked is saved in words, so adding questions later never mixes it up
export function screen(events) {
  const code = newCode(), seen = get("asked"), game = new Night({ recent: Array.isArray(seen) ? seen.map((t) => ASKS.indexOf(t)).filter((i) => i >= 0) : [], old: keepsake(), family: family(), rumors: rumors(), xmas: fest.on }), keys = new Map(), active = new Map(), links = new Set(); let ready = false, stopped = false, stop, retry, kept = null, opened = game.old;
  const dress = () => { for (const p of game.players) if (!p.puppet && (p.bot || game.phase !== "lobby")) game.setPuppet(p.id, { k: "build", spec: shuffle() }); };
  const update = () => { if (stopped) return; dress(); save("asked", game.recent.map((i) => ASKS[i])); save("family", game.family.length ? game.family : null); save("rumors", Object.keys(game.rumors).length ? game.rumors : null); if (game.phase === "end" && game.sealed !== kept) { kept = game.sealed; save("sealed", kept && { q: kept.q, text: kept.text, name: kept.name, at: kept.at }); } if (opened && !game.old) { opened = null; save("sealed", null); } events.state(game.view(0), code); for (const [id, l] of active) { const p = game.player(id); if (p?.puppet && l.rev !== p.rev) { l.rev = p.rev; slices(p.puppet, l); } l.send({ type: "state", state: game.view(id) }); } };
  const hush = () => events.listening([...links].some((l) => l.mic));
  const attach = (link) => {
    if (links.size >= 24) return link.close(); links.add(link); link.last = Date.now(); let id, parts = null, talk = null;
    link.onclose = () => { links.delete(link); if (link.mic) hush(); if (!id || active.get(id) !== link || stopped) return; active.delete(id); const p = game.player(id); if (p) p.online = false; game.settle(); update(); };
    link.ondata = (m) => {
      if (!m || typeof m !== "object") return; link.last = Date.now(); if (m.type === "ping") return link.send({ type: "pong" });
      if (!id) {
        if (m.type !== "hello" || typeof m.key !== "string" || !/^[a-f0-9]{32}$/.test(m.key)) return link.close(); id = keys.get(m.key); if (id && !game.player(id)) id = undefined;
        if (!id) { if (!m.name) return link.send({ type: "rejected", reason: "Type your name to join." }); try { id = game.add(m.name); } catch (e) { return link.send({ type: "rejected", reason: e.message }); } keys.set(m.key, id); }
        const old = active.get(id); active.set(id, link); if (old && old !== link) { old.send({ type: "moved" }); setTimeout(() => old.close(), 350); } game.player(id).online = true; return update();
      }
      if (active.get(id) !== link || !game.player(id)) return;
      try {
        if (m.type === "look") { // a puppet arrives in small pieces
          if (m.i === 0) parts = []; if (!parts || m.i !== parts.length || typeof m.part !== "string" || m.part.length > PART || parts.length * PART > MAXPIC + 20000) return void (parts = null); parts.push(m.part);
          if (parts.length === m.n) { let l = null; try { l = checkLook(JSON.parse(parts.join(""))); } catch { /* not a face */ } parts = null; if (!l) throw new Error("That puppet didn't come through. Try again."); game.setPuppet(id, l); link.rev = game.player(id).rev; update(); } return;
        }
        if (m.type === "say") { // so does a catchphrase
          if (m.i === 0) talk = []; if (!talk || m.i !== talk.length || typeof m.part !== "string" || m.part.length > PART || talk.length * PART > MAXSAY) return void (talk = null); talk.push(m.part);
          if (talk.length === m.n) { let s = null; try { s = checkSay(JSON.parse(talk.join(""))); } catch { /* not a recording */ } talk = null; if (!s) throw new Error("That didn't come through. Try again."); game.player(id).said = true; update(); events.voice(id, s); } return;
        }
        if (m.type === "unsay") { game.player(id).said = false; events.voice(id, null); return update(); }
        if (m.type === "mic") { link.mic = !!m.on; return hush(); } // the music waits while somebody records
        if (m.type === "yell") return link.send({ type: "yelled", ...([...links].some((l) => l.mic) ? { wait: 2500 } : events.yell(id)) }); // a tap on your puppet
        if (m.type === "act") { game.act(id, m); update(); }
      } catch (e) { link.send({ type: "error", reason: e.message }); }
    };
  };
  const open = () => { stop = connect(code, true, { ready() { ready = true; events.status(""); update(); }, link: attach, interrupted() { events.status("Reconnecting…"); }, fail(why) { if (stopped) return; if (!ready || why === "unavailable-id") return events.failed("The room didn't open. Reload the page to try again."); if (local) { events.status("Reconnecting…"); retry = setTimeout(open, 2200); } } }); };
  open();
  const quiet = setInterval(() => { for (const l of links) if (Date.now() - l.last > 12000) l.close(); }, 2000), clock = setInterval(() => { if (game.tick()) update(); }, 150);
  return { quiet: () => [...links].some((l) => l.mic), act(m) { game.act(0, m); update(); }, stop() { stopped = true; clearInterval(quiet); clearInterval(clock); clearTimeout(retry); stop(); }, game };
}

export function phone(events, code, name) {
  const old = get("seat"), key = (old?.code === code && old.key) || secret(); let closed = false, joined = false, link, stop, limit, beat, retry, last = 0, tries = 0, got = [];
  const down = () => { clearTimeout(limit); clearInterval(beat); clearTimeout(retry); if (link) link.onclose = null; stop?.(); link = stop = null; };
  const lost = (why) => { if (closed || retry) return; down(); if (!joined && tries >= 2) return events.failed(why === "missing" ? "No room with that code. Check the TV." : "Can't reach the TV. Try again, or get on the same Wi-Fi."); if (joined) events.status("Reconnecting…"); retry = setTimeout(dial, [300, 1000, 2000, 3000][Math.min(tries++, 3)]); };
  const dial = () => {
    retry = null; limit = setTimeout(lost, joined ? 9000 : 15000);
    stop = connect(code, false, { fail: lost, link(c) {
      if (closed) return c.close(); link = c; c.onclose = lost; last = Date.now();
      c.ondata = (m) => { if (closed) return; last = Date.now();
        if (m.type === "state") { clearTimeout(limit); if (!joined) save("seat", { code, name, key }); joined = true; tries = 0; events.status(""); events.state(m.state, code); }
        if (m.type === "look") { if (m.i === 0) got = []; got.push(m.part); if (got.length === m.n) events.look(JSON.parse(got.join(""))); }
        if (m.type === "yelled") events.yelled(m); if (m.type === "error") events.error(m.reason); if (m.type === "rejected" || m.type === "moved") { if (m.type === "rejected") save("seat", null); events.failed(m.type === "moved" ? "You're playing in another tab." : m.reason); } };
      beat = setInterval(() => (Date.now() - last > 7000 ? lost() : link?.send({ type: "ping" })), 2000); c.send({ type: "hello", key, name });
    } });
  };
  const rush = () => { if (closed || document.hidden) return; if (retry) { clearTimeout(retry); retry = null; dial(); } else if (link && Date.now() - last > 4000) lost(); };
  document.addEventListener("visibilitychange", rush); addEventListener("online", rush); dial();
  return {
    act(m) { if (!link) return events.error("Reconnecting. Try again in a second."), false; link.send({ type: "act", ...m }); return true; },
    say(s) { if (!link) return events.error("Reconnecting. Try again in a second."), false; s ? slices(s, link, "say") : link.send({ type: "unsay" }); return true; }, mic(on) { link?.send({ type: "mic", on }); }, yell() { if (!link) return events.error("Reconnecting. Try again in a second."), false; link.send({ type: "yell" }); return true; },
    look(l) { if (!link) return events.error("Reconnecting. Try again in a second."), false; slices(l, link); return true; },
    stop() { closed = true; down(); document.removeEventListener("visibilitychange", rush); removeEventListener("online", rush); },
  };
}
