import {home, join, room, header, instructions, practice, button, invite, esc} from "./views.js";
import {icon, confetti} from "./art.js";
import {phone, screen, save, get} from "./session.js";
import {validCode, clean, MAX, LIMIT} from "./game.js";
import {inviteURL} from "./net.js";
import {mountArena} from "./arcade.js";

// TV sticks and smart-TV browsers get a lighter look: no moving backdrop and
// sharper-but-cheaper canvases. Add ?lite or ?lite=0 to the address to force it.
{
  const ask = new URLSearchParams(location.search).get("lite");
  const tv = /AFT|Silk|SMART-TV|SmartTV|Tizen|Web0S|webOS|CrKey|BRAVIA|AndroidTV|Android TV/i.test(navigator.userAgent);
  document.documentElement.classList.toggle("lite", ask === null ? tv : ask !== "0");
}
const main = document.querySelector("main"), bar = document.querySelector("header");
const dialog = document.querySelector("dialog"), notice = document.querySelector("#notice");
let view, game, code = "", connection, loading, actionConfirm, messageTimeout, banner = "";
let audio, sound = get("sound") !== false, wake;
let details = get("player") || {name:"", avatar: Math.floor(Math.random()*MAX)};
let draft = "", lastFrame = "", deadline = null, lastSecond = null, arena = null;

function unlock() {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(()=>{});
  } catch { /* Audio is optional. */ }
}
function chime(notes = [530], length = .09) {
  if (!sound || !audio || audio.state !== "running") return;
  notes.forEach((pitch,i) => {
    const osc = audio.createOscillator(), gain = audio.createGain();
    const t = audio.currentTime + i*length;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(pitch,t);
    osc.frequency.exponentialRampToValueAtTime(pitch*1.06,t+length);
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(.17,t+.012);
    gain.gain.exponentialRampToValueAtTime(.001,t+length*1.6);
    osc.connect(gain).connect(audio.destination);
    osc.start(t); osc.stop(t+length*1.7);
  });
}
async function keepAwake() {
  if (!game || document.hidden || wake && !wake.released) return;
  try { wake = await navigator.wakeLock?.request("screen"); } catch {}
}
// The screen sends time remaining with each update; count down locally between them.
function tickClock() {
  const el = main.querySelector(".timer");
  if (!el || deadline == null || game?.overtime) return;
  const left = Math.max(0, deadline - performance.now());
  const sec = Math.ceil(left / 1000);
  el.querySelector("b").textContent = sec;
  el.style.setProperty("--p", game.limit ? left / (game.limit * 1000) : 0);
  el.classList.toggle("low", sec <= 10);
  if (sec !== lastSecond && sec <= 5 && sec > 0 && view === "screen") chime([sec === 1 ? 880 : 660], .05);
  lastSecond = sec;
}
setInterval(tickClock, 200);
function buzz(pattern) { if (view === "phone") try { navigator.vibrate?.(pattern); } catch {} }
function toast(text) {
  clearTimeout(messageTimeout);
  notice.textContent = text || banner;
  if (text) messageTimeout = setTimeout(()=>{notice.textContent=banner;},4200);
}
function popup(content, confirm) {
  actionConfirm = confirm;
  dialog.innerHTML = button("dismiss", icon("x"), "round exit", 'aria-label="Close"') + content;
  if (!dialog.open) dialog.showModal();
}
function ask(title, explanation, yes, fn) {
  popup(`<h2 id="dialog-title">${title}</h2><p>${explanation}</p>
    ${button("confirm",yes,"big yellow")}${button("dismiss","Cancel","text-btn")}`, fn);
}
function top() {
  bar.innerHTML = header(view,sound,game ? code : "");
}
function page(name, html) {
  document.body.dataset.view = view = name;
  top();
  main.innerHTML = html;
  window.scrollTo(0,0);
}
function leaveArena() { arena?.stop(); arena = null; }
function reset() {
  dialog.close();
  leaveArena();
  connection?.stop();
  connection = game = loading = null;
  wake?.release().catch(()=>{});
  wake = null;
  lastFrame = draft = banner = "";
  toast("");
}
function setHash(value) {
  history.replaceState(null, "", location.pathname+location.search+(value ? "#" + value : ""));
}
function menu() {
  reset(); code = ""; setHash(""); page("home",home());
}
function showJoin(value = "") {
  reset();
  code = value;
  setHash(validCode(code) ? code : "");
  page("join", join(code,details.name,details.avatar));
}
function start(host) {
  reset();
  loading = host ? "screen" : "phone";
  page("loading", `<section class="loading"><div class="spinner"></div><h1>${host ? "Opening a room…" : "Joining "+esc(code)+"…"}</h1>${button("back","Cancel","text-btn")}</section>`);
  try { connection = host ? screen(events) : phone(events,code,details.name,details.avatar); }
  catch { events.failed("This browser couldn’t connect. Try a recent version of Chrome, Safari or Edge."); }
}

const events = {
  live(data) { arena?.live(data); },
  status(message) { if (message !== banner) {banner = message; toast("");} },
  error(reason) { main.querySelectorAll("button:disabled:not([data-do=start])").forEach(el => el.disabled = false); toast(reason); },
  failed(reason) {
    const host = (loading || view) === "screen";
    if (host) menu(); else showJoin(code);
    toast(reason);
  },
  state(next, roomCode) {
    const stage = next.me ? "phone" : "screen";
    const frame = next.phase + "-" + next.revision;
    const changed = lastFrame !== frame;
    const prior = game;
    if (changed) {
      draft = "";
      lastFrame = frame;
      if (dialog.open && actionConfirm) dialog.close();
      if (stage === "phone" && prior) buzz(next.phase === "final" ? [80,60,80,60,200] : 60);
      if (next.phase === "final") { confetti(); chime([392,523,659,784,659,1046],.14); }
      else chime(({write:[392,587,784],vote:[550,440,660],reveal:[440,659,880,1046],intro:[523,659,784,1046],shop:[784,988,1175],play:[880,1175]})[next.phase] || [523,784]);
    } else if (prior && next.players.length > prior.players.length) chime([620,830]);
    code = roomCode;
    game = next;
    deadline = next.remaining == null ? null : performance.now() + next.remaining;
    loading = null;
    if (stage === "phone" && location.hash !== "#"+code) setHash(code);
    if (stage === "phone" && !prior) details = game.players.find(p=>p.id===game.me);
    // A new submission from another player must not dismiss a mobile keyboard.
    if (!changed && next.phase === "write" && next.me && !next.mine &&
        prior?.captain === next.captain && prior?.overtime === next.overtime && main.querySelector("textarea")) {
      // Refresh everything around the answer box without touching the box itself.
      const temp = document.createElement("div");
      temp.innerHTML = room(next, code);
      for (const part of [".eyebrow", ".tools"]) {
        const old = main.querySelector(part), fresh = temp.querySelector(part);
        if (old && fresh) old.replaceWith(fresh); else if (fresh) main.querySelector("section").append(fresh); else old?.remove();
      }
      return;
    }
    // A running action game keeps its canvas; only the clock and roster change.
    if (!changed && next.phase === "play" && arena) { tickClock(); return; }
    if (changed) {
      leaveArena();
      document.body.dataset.phase = next.phase;
      page(stage,room(game,code));
      keepAwake();
      const box = main.querySelector(".arena");
      if (next.phase === "play" && box) {
        try { arena = mountArena(box, game, d => connection?.live?.(d), {beep: chime, audio: () => sound && audio?.state === "running" ? audio : null}); }
        catch (err) { console.error(err); }
      }
    } else main.innerHTML = room(game,code);
    // Entrance animations play once per phase, not on every roster update.
    main.classList.toggle("fresh", changed);
    tickClock();
    const area = main.querySelector("textarea");
    if (area) { area.value = draft; count(area); }
  }
};

function act(action,value) {
  if (!game) return false;
  try { connection.act({action,value,phase:game.phase,revision:game.revision}); return true; }
  catch (err) { toast(err.message); return false; }
}
// Ignore double taps while the screen confirms an answer or vote.
function hold(selector) {
  main.querySelectorAll(selector).forEach(el => el.disabled = true);
  setTimeout(() => main.querySelectorAll(selector).forEach(el => el.disabled = false), 2500);
}
function count(area) { main.querySelector("#length").textContent = area.value.length+" / "+LIMIT; }
function exit() {
  if (view === "loading" && loading === "phone") return showJoin(code);
  if (view === "screen") return ask("Close this room?", "Everyone will disconnect and the scores will be cleared.", "Close room", menu);
  if (view === "phone") return ask("Leave the game?", game.phase === "lobby" ? "You can rejoin with the room code." : "Use the same phone and code to return to your seat.", "Leave", () => {
    connection.leave();
    menu();
  });
  menu();
}

async function copyLink() {
  const url = inviteURL(code);
  try { await navigator.clipboard.writeText(url); toast("Invite link copied!"); }
  catch { popup(`<h2 id="dialog-title">Invite link</h2><input readonly value="${esc(url)}">`); dialog.querySelector("input").select(); }
}

document.addEventListener("click", e => {
  const el = e.target.closest("button");
  if (!el || el.disabled) return;
  unlock();
  const action = el.dataset.do;
  const id = Number(el.dataset.id);
  if (action !== "sound") chime();
  switch (action) {
    case "host": return start(true);
    case "join": return showJoin();
    case "back": return exit();
    case "sound": sound = !sound; save("sound",sound); unlock(); chime([523,784]); return top();
    case "fullscreen":
      return (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(()=>toast("Fullscreen isn’t available here."));
    case "help": return popup(instructions);
    case "practice": return popup(practice());
    case "sample": return popup(practice(id));
    case "dismiss": return dialog.close();
    case "confirm": dialog.close(); return actionConfirm?.();
    case "copy": return copyLink();
    case "invite": return popup('<h2 id="dialog-title" class="sr">Invite friends</h2>'+invite(code));
    case "remove": return ask("Remove player?", "This will remove "+esc(game.players.find(p=>p.id===id).name)+" from the lobby.", "Remove", ()=>connection.remove(id));
    case "close": return ask(game.phase==="vote" ? "Reveal now?" : "Start voting?", "Anyone still thinking will miss this step.", "Continue", ()=>act("close"));
    case "swap": return ask("New prompt?", "Everyone’s answers for this round will be cleared.", "Swap it", ()=>act("swap"));
    case "skip": return ask("Skip this round?", "No points will be awarded for this turn.", "Skip round", ()=>act("skip"));
    case "pick": if (act(action,id)) { el.classList.add("chosen"); hold(".choice"); } return;
    case "buy": if (act(action, el.dataset.item)) el.disabled = true; return;
    case "ready": if (act(action)) el.disabled = true; return;
    case "stop": return ask("End this game now?", "Scores are counted from where everyone is.", "End it", ()=>act("stop"));
    case "start": case "next": case "lobby": case "go": return act(action,id);
  }
});

document.addEventListener("input", ({target}) => {
  if (target.name === "code") target.value = target.value.toUpperCase().replace(/[^A-Z]/g,"");
  if (target.name === "answer") { draft = target.value; count(target); }
});
document.addEventListener("change", ({target}) => {
  const setting = target.dataset.setting;
  if (setting) act(setting,target.value);
});
document.addEventListener("submit", e => {
  e.preventDefault(); unlock();
  const data = new FormData(e.target);
  if (e.target.id === "join") {
    code = String(data.get("code")).toUpperCase();
    if (!validCode(code)) return toast("Check the five letters on the screen.");
    details = {name:clean(data.get("name")), avatar:Number(data.get("face"))};
    if (!details.name) return toast("Give yourself a nickname!");
    start(false);
  } else if (e.target.id === "answer") {
    if (!clean(draft)) return toast("Write an answer first.");
    if (act("answer",draft)) hold("#answer button");
  }
});
document.addEventListener("fullscreenchange",top);
document.addEventListener("visibilitychange",keepAwake);
window.addEventListener("beforeunload", e => {
  if (view === "screen" && game?.players.length) { e.preventDefault(); e.returnValue = ""; }
});
window.addEventListener("pagehide", () => { connection?.stop(); });
window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });

const initial = location.hash.slice(1).toUpperCase();
if (validCode(initial)) {
  code = initial;
  if (details.code === code && details.key) start(false);
  else showJoin(code);
} else menu();
