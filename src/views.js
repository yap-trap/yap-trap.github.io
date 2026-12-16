import {icon, avatar} from "./art.js";
import {decks} from "./prompts.js";
import {LIMIT, MIN, MAX, points, timers} from "./game.js";
import {inviteURL, local} from "./net.js";
import QR from "qrcode-generator";

export const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const logo = '<img class="logo" src="./assets/yap-trap.webp" alt="Yap Trap!" draggable="false">';
export const button = (action, content, style="", extra="") =>
  `<button type="button" data-do="${action}" class="${style}" ${extra}>${content}</button>`;
const roundBtn = (action, image, title) => button(action, icon(image), "round", `title="${title}" aria-label="${title}"`);
export function header(view, sound, code) {
  const home = view === "home", host = view === "screen";
  const help = button("help", icon("help") + "<span>How to play</span>", "round help", 'aria-label="How to play"');
  return `<div class="left">${home ? help : roundBtn("back","back",host ? "Close room" : "Leave") + (host ? logo : "")}</div>
    ${code ? `<div class="code">Room <b>${esc(code)}</b></div>` : ""}
    <div class="right">${home ? "" : roundBtn("help", "help", "How to play")}
    ${roundBtn("sound",sound ? "on" : "off",sound ? "Mute sounds" : "Turn sounds on")}
    ${document.fullscreenEnabled && (home || host) ? roundBtn("fullscreen",document.fullscreenElement ? "small" : "full",document.fullscreenElement ? "Exit fullscreen" : "Fullscreen") : ""}</div>`;
}

export function home() {
  return `<section class="title-screen">
    <h1>${logo}</h1>
    <p class="tagline">How well can you fake your friends?</p>
    <div class="actions">
      ${button("host", icon("tv")+"Host a game","big yellow")}
      ${button("join", icon("phone")+"Join a game","big aqua")}
    </div>
    <div class="specs"><span>${icon("people")}3–8 players</span><i></i><span>${icon("clock")}10–20 min</span><i></i><span>${icon("phone")}A phone each</span></div>
  </section>`;
}

export function join(code, name, face) {
  return `<form class="paper join" id="join">
    <h1>Join a game</h1>
    <label>Room code<input name="code" maxlength="5" minlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE" value="${esc(code)}" required></label>
    <label>Nickname<input name="name" maxlength="14" autocomplete="off" placeholder="Your name" value="${esc(name)}" required></label>
    <fieldset><legend>Pick your face</legend><div class="faces">
    ${Array.from({length:MAX},(_, i)=>`<label><input type="radio" name="face" value="${i}" ${face === i ? "checked" : ""} aria-label="${["Kitty","Cyclops","Tiger","Shark","Goblin","Tomato","Bear","Ghost"][i]}">${avatar(i)}</label>`).join("")}
    </div></fieldset><button class="big yellow">Count me in ${icon("arrow")}</button>
  </form>`;
}

const qrCache = new Map();
function qr(url) {
  if (!qrCache.has(url)) {
    const q = QR(0, "M");
    q.addData(url);
    q.make();
    qrCache.set(url, q.createSvgTag({cellSize:6,margin:24,scalable:true,alt:"Scan with a phone to join"}));
  }
  return qrCache.get(url);
}

export function invite(code) {
  const url = inviteURL(code);
  return `<div class="ticket paper">
    <h2>Scan to join</h2>
    <div class="qr">${qr(url)}</div>
    <p>${local ? "On the same Wi-Fi, open" : "Or open"} <strong>${esc(url.split("#")[0].replace(/^https?:\/\//,"").replace(/\/$/,""))}</strong></p>
    ${button("copy", esc(code)+icon("copy"), "copy", 'title="Copy invite link"')}
  </div>`;
}

const player = (s,id) => s.players.find(p => p.id === id);
const pname = (s,id) => esc(player(s,id)?.name);
const control = s => !s.me || s.captain === s.me;
const playing = s => s.players.filter(p => !p.late).length;
const pending = (text) => `<p class="waiting">${text}<span class="ellipsis"></span></p>`;

function roster(s, lobby = false) {
  const slots = lobby && !s.me ? MAX : s.players.length;
  return `<div class="roster ${lobby ? "" : "writing"}">${Array.from({length:slots}, (_,i) => {
    const p = s.players[i];
    if (!p) return '<div class="empty">+</div>';
    const ready = s.ready?.includes(p.id);
    const star = !lobby && s.star === p.id;
    return `<div class="player ${p.online ? "" : "offline"} ${ready ? "done" : ""} ${star ? "star" : ""}" style="--i:${i}">
      ${avatar(p.avatar)}<span>${esc(p.name)}${s.me === p.id ? " (you)" : ""}</span>
      ${!p.online ? '<small>Away</small>' : p.late ? '<small>Joining</small>' : lobby && s.captain === p.id ? icon("crown") : ready ? icon("check") : ""}
      ${lobby && !s.me ? button("remove",icon("x"),"kick",`data-id="${p.id}" aria-label="Remove ${esc(p.name)}"`) : ""}
    </div>`;
  }).join("")}</div>`;
}

function settings(s) {
  const online = s.players.filter(p=>p.online).length;
  const missing = online !== s.players.length;
  return `<div class="settings"><label>Prompts<select aria-label="Prompts" data-setting="deck">
      ${decks.map(d => `<option ${d === s.deck ? "selected" : ""}>${d}</option>`).join("")}
    </select></label>
    <label>Hot seat<select aria-label="Hot seat turns per player" data-setting="laps">
      <option value="1">Once each</option><option value="2" ${s.laps===2 ? "selected" : ""}>Twice each</option>
    </select></label>
    <label>Timer<select aria-label="Timer" data-setting="timer">
      ${Object.entries(timers).map(([k,t]) => `<option value="${k}" ${k === s.timer ? "selected" : ""}>${t.label}</option>`).join("")}
    </select></label></div>
    ${button("start","Start game "+icon("arrow"),"big yellow",online < MIN || missing ? "disabled" : "")}
    <p class="sub">${missing ? "Wait for away players or remove them on the big screen." : online < MIN ?
      `Need ${MIN-online} more ${MIN-online===1?"player":"players"} to start` : `${online*s.laps} rounds · Everyone gets a turn`}</p>`;
}

function lobby(s,code) {
  const count = `<span class="count">${s.players.length}/${MAX}</span>`;
  if (s.me) return `<section class="controller">
    <div class="welcome">${avatar(player(s,s.me).avatar)}<h1>You’re in!</h1></div>
    <p>${control(s) ? "You’re the captain. Start when everyone’s ready!" : "Waiting for "+pname(s,s.captain)+" to start the game."}</p>
    ${roster(s,true)}${control(s) ? settings(s) : pending("Hang tight")}
    ${button("invite",icon("people")+" Invite friends","text-btn")}
    </section>`;
  return `<section class="lobby">
    ${invite(code)}
    <div class="guests"><h1>Who’s in? ${count}</h1>
      ${roster(s,true)}${settings(s)}
    </div>
  </section>`;
}

const clock = s => s.remaining == null ? "" :
  `<span class="timer ${s.overtime ? "over" : ""}" style="--p:${s.limit ? s.remaining/(s.limit*1000) : 0}">${icon("clock")}<b>${s.overtime ? "Time’s up!" : Math.ceil(s.remaining/1000)}</b></span>`;

// Names of connected players the room is still waiting on.
function stragglers(s) {
  const list = s.players.filter(p => p.online && !p.late && !s.ready.includes(p.id)).map(p => esc(p.name));
  return list.length > 3 ? list.slice(0,3).join(", ")+" and "+(list.length-3)+" more" : list.join(" and ");
}

function waitingRoom(s) {
  return `<section class="controller">${prompt(s)}
    <div class="paper locked"><h2>${icon("people")} You’re in!</h2><p>Hang tight — you’ll jump in next round.</p></div>
    ${pending("Watch the big screen")}</section>`;
}

function prompt(s) {
  const star = player(s,s.star), mine = s.me === s.star;
  return `<div class="intro">
    <p class="eyebrow">Round ${s.round} of ${s.total} <i></i> ${{write:"Write",vote:"Vote",reveal:"The reveal"}[s.phase]}${clock(s)}</p>
    <div class="featured">${avatar(star.avatar)}
      <h1>${s.phase === "reveal" ? esc(star.name)+" said…" : mine ? "You’re in the hot seat!" : s.phase === "write" ? "Be "+esc(star.name)+"!" : "What did "+esc(star.name)+" say?"}</h1></div>
    <div class="question">${esc(s.prompt)}</div></div>`;
}

const closeControls = s => {
  if (!control(s)) return "";
  const write = s.phase === "write";
  const canClose = write ? s.canVote : s.ready.length > 0;
  return `<div class="tools">
    ${write ? button("swap",icon("swap")+"New prompt","text-btn") : ""}
    ${canClose ? button("close", write ? "Start vote now" : "Reveal now","text-btn") : ""}
    ${button("skip","Skip round","text-btn")}
  </div>`;
};

function writing(s) {
  const mine = s.me === s.star;
  if (s.me && player(s,s.me).late) return waitingRoom(s);
  const starAway = !player(s,s.star).online;
  if (!s.me) return `<section class="play">${prompt(s)}
    <p class="instruction">${s.overtime ? `Time’s up! Waiting on <b>${stragglers(s) || "more answers"}</b>…` :
      starAway ? `<b>${pname(s,s.star)}</b> is away. Wait for them to reconnect or skip this round.` :
      `<b>${pname(s,s.star)}</b> answers for real. Everyone else, write a convincing fake!`}</p>
    ${roster(s)}<p class="progress">${s.ready.length} / ${playing(s)} locked in</p>${closeControls(s)}</section>`;
  const body = s.mine ? `<div class="paper locked"><h2>${icon("check")} Locked in!</h2><p>${esc(s.mine)}</p></div>${pending("Waiting for the others")}` :
    `<form id="answer" class="paper">
      <label>${mine ? "Answer as yourself. Keep it secret!" : "Write a fake answer as "+pname(s,s.star)+"."}
      <textarea name="answer" rows="2" placeholder="${mine ? "My answer…" : "My best bluff…"}" maxlength="${LIMIT}" required></textarea></label>
      <div id="length">0 / ${LIMIT}</div>
      <button class="big yellow">Lock it in ${icon("check")}</button>
    </form>`;
  const hurry = s.overtime && !s.mine ? `<p class="hurry">${icon("clock")} Time’s up! Everyone’s waiting on you.</p>` : "";
  return `<section class="controller">${prompt(s)}${hurry}${body}<p class="sub">${s.ready.length} of ${playing(s)} locked in</p>${closeControls(s)}</section>`;
}

function voting(s) {
  if (s.me && player(s,s.me).late) return waitingRoom(s);
  const mine = s.me === s.star;
  const done = s.picked !== undefined;
  const choices = s.options.map((a,i) => {
    const inner = `<b class="letter c${i%4}">${"ABCDEFGH"[i]}</b><span>${esc(a.text)}</span>`;
    if (!s.me) return `<div class="choice" style="--i:${i}">${inner}</div>`;
    if (a.mine) return "";
    return button("pick",inner,"choice",`data-id="${i}"`);
  }).join("");
  return `<section class="${s.me?"controller":"play ballot"} ${s.options.length > 4 ? "many" : ""}">${prompt(s)}
    ${done ? `<div class="paper locked"><h2>${icon("check")} ${mine ? "Laugh awarded!" : "Vote locked!"}</h2><p>${esc(s.options[s.picked].text)}</p></div>${pending("Waiting for votes")}` :
    `<p class="instruction">${!s.me ? "Find the real answer on your phone. "+pname(s,s.star)+" picks the funniest bluff!" :
      mine ? "Give the funniest bluff a +200 laugh bonus!" : "Tap the answer you think is real."}</p>
      <div class="choices">${choices}</div>`}
    <p class="progress">${s.ready.length} / ${playing(s)} voted</p>${closeControls(s)}</section>`;
}

function results(s) {
  // The big screen saves the truth for last: fooled bluffs first, then the real answer.
  const list = s.me ? [...s.results].sort((a,b) => b.real-a.real) :
    [...s.results].sort((a,b) => a.real-b.real || a.voters.length-b.voters.length);
  const cards = list.map((a,i) =>
    `<div class="result ${a.real ? "real" : ""} ${a.laugh ? "laugh" : ""}" style="--i:${i}">
      <div>${avatar(player(s,a.by).avatar)}<b>${pname(s,a.by)}</b>
      ${a.real ? '<em>'+icon("check")+' Real answer</em>' : a.laugh ? '<em>'+icon("laugh")+' +200</em>' : ""}</div>
      <strong>${esc(a.text)}</strong>
      <small>${a.voters.length ? (a.real ? "Got it" : "Fooled")+" · "+a.voters.map(id => pname(s,id)).join(", ") : a.real ? "Nobody guessed it!" : "No bites"}</small>
      ${a.real ? '<i class="stamp">Real!</i>' : a.voters.length ? `<i class="stamp fooled">+${a.voters.length*points.trick}</i>` : ""}
    </div>`).join("");
  return `<section class="${s.me?"controller":"play"} recap ${list.length > 4 ? "many" : ""}" style="--n:${list.length}">${prompt(s)}
    ${s.me ? `<p class="instruction">You earned <b>+${player(s,s.me).gain}</b> this round!</p>` : ""}
    <div class="choices">${cards}</div>
    <div class="scores">${ranked(s).map(p=>`<span>${avatar(p.avatar)}${esc(p.name)} <b>${p.score}</b> <small>+${p.gain}</small></span>`).join("")}</div>
    ${control(s) ? button("next",(s.round === s.total ? "Final scores" : "Next round")+icon("arrow"),"big yellow") : pending("Waiting for the captain")}
    </section>`;
}

function awards(s) {
  const best = (stat, title, blurb) => {
    const top = Math.max(...s.players.map(p => p[stat]));
    if (!top) return "";
    const who = s.players.filter(p => p[stat] === top);
    // An award everyone shares isn't much of an award.
    if (who.length > 2 || who.length === s.players.length) return "";
    return `<div class="award">${avatar(who[0].avatar)}<span><b>${title}</b>${who.map(p=>esc(p.name)).join(" & ")} · ${blurb(top)}</span></div>`;
  };
  const list = [
    best("fooled", "Master Faker", n => `fooled ${n} ${n===1?"person":"people"}`),
    best("caught", "Mind Reader", n => `spotted ${n} real ${n===1?"answer":"answers"}`),
    best("laughs", "Class Clown", n => `${n} laugh ${n===1?"bonus":"bonuses"}`)
  ].join("");
  return list ? `<div class="awards">${list}</div>` : "";
}

function ranked(s) { return [...s.players].sort((a,b)=>b.score-a.score); }
function final(s) {
  const list = ranked(s);
  const winners = list.filter(p=>p.score===list[0].score);
  return `<section class="final ${s.me?"controller":"play"} ${list.length > 5 ? "many" : ""}">
    <p class="eyebrow">${icon("trophy")} Final scores</p>
    <div class="winners">${winners.map(p=>avatar(p.avatar)).join("")}</div>
    <h1>${winners.length>1 ? "It’s a tie!" : esc(list[0].name)+" wins!"}</h1>
    ${awards(s)}
    <div class="board paper">${list.map((p,i)=>`<div style="--i:${i}"><b>#${list.findIndex(other=>other.score===p.score)+1}</b>
      ${avatar(p.avatar)}<strong>${esc(p.name)}</strong>
      <small>${p.fooled} fooled · ${p.laughs} ${icon("laugh")}</small><b>${p.score}</b></div>`).join("")}</div>
    ${control(s) ? button("lobby",icon("swap")+"Play again","big yellow") : pending("Waiting for a rematch")}
  </section>`;
}

export function room(state, code) {
  return ({lobby, write:writing, vote:voting, reveal:results, final})[state.phase](state,code);
}

export const instructions = `<h2 id="dialog-title">How to play</h2>
  <p>Host on a big screen. Each player scans the QR code with their phone. The first to join gets the captain’s controls.</p>
  <ol><li><b>Take the hot seat.</b> One player answers a silly question in secret. Everyone else writes a believable fake in their voice.</li>
    <li><b>Spot the real answer.</b> Score ${points.guess} for getting it right and ${points.trick} per person you fool.</li>
    <li><b>Pick the funniest bluff.</b> The hot seat gives out ${points.laugh} bonus points and earns ${points.recognized} for each player who guessed right.</li></ol>
  <p>Everyone takes a turn. Highest score wins!</p>
  ${button("practice","Try a sample vote "+icon("arrow"),"big yellow")}`;

export function practice(index) {
  const answers = ["Delicate. Hand wash only.","Do not feed after midnight.","Will argue with the GPS."];
  return `<h2 id="dialog-title">What did Jo say?</h2>
    <p>If I came with a warning label, what would it say?</p>
    <div class="choices">${answers.map((a,i)=>button("sample", `<b class="letter">${"ABC"[i]}</b>${a}`, "choice "+(index !== undefined && i===2 ? "real" : index===i?"wrong":""), `data-id="${i}" ${index===undefined?"":"disabled"}`)).join("")}</div>
    ${index === undefined ? "<p>Tap the answer you think is real.</p>" : `<p>${index === 2 ? "You got it! +500 points." : "Fooled! The bluffer gets +300."} Jo really does argue with the GPS.</p>${button("dismiss","Got it!","big yellow")}`}`;
}
