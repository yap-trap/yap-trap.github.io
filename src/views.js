import {icon, avatar, mascot, itemIcon, stageIcon} from "./art.js";
import {stages, runs, items} from "./stages.js";
import {arenaMarkup} from "./arcade.js";
import {decks} from "./prompts.js";
import {LIMIT, MIN, MAX, points, timers} from "./game.js";
import {inviteURL, local} from "./net.js";
import QR from "qrcode-generator";

export const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const wordmark = (size = "") => `<span class="wordmark ${size}" role="img" aria-label="Yap Trap!"><span>Yap</span><span>Trap!</span></span>`;
export const button = (action, content, style="", extra="") =>
  `<button type="button" data-do="${action}" class="${style}" ${extra}>${content}</button>`;
const roundBtn = (action, image, title) => button(action, icon(image), "round", `title="${title}" aria-label="${title}"`);
export function header(view, sound, code) {
  const home = view === "home", host = view === "screen";
  return `<div class="left">${home ? roundBtn("help","help","How to play") : roundBtn("back","back",host ? "Close room" : "Leave") + (host ? wordmark("mini") : "")}</div>
    ${code ? `<div class="code">${esc(code)}</div>` : ""}
    <div class="right">${home ? "" : roundBtn("help", "help", "How to play")}
    ${roundBtn("sound",sound ? "on" : "off",sound ? "Mute sounds" : "Turn sounds on")}
    ${document.fullscreenEnabled && (home || host) ? roundBtn("fullscreen",document.fullscreenElement ? "small" : "full",document.fullscreenElement ? "Exit fullscreen" : "Fullscreen") : ""}</div>`;
}

export function home() {
  return `<section class="title-screen"><div class="stage">
    <div class="marquee" aria-hidden="true"></div>
    <h1>${wordmark("hero")}</h1>
    <div class="actions">
      ${button("host", icon("tv")+"Host","big yellow")}
      ${button("join", icon("phone")+"Join","big aqua")}
    </div>
  </div></section>`;
}

export function join(code, name, face) {
  return `<form class="paper join" id="join">
    <input name="code" maxlength="5" minlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ROOM CODE" aria-label="Room code" value="${esc(code)}" required>
    <input name="name" maxlength="14" autocomplete="off" placeholder="Your name" aria-label="Your name" value="${esc(name)}" required>
    <fieldset><legend class="sr">Pick your face</legend><div class="faces">
    ${Array.from({length:MAX},(_, i)=>`<label><input type="radio" name="face" value="${i}" ${face === i ? "checked" : ""} aria-label="${["Kitty","Cyclops","Tiger","Shark","Goblin","Tomato","Bear","Ghost"][i]}">${avatar(i)}</label>`).join("")}
    </div></fieldset><button class="big yellow">Join ${icon("arrow")}</button>
  </form>`;
}

const qrCache = new Map();
function qr(url) {
  if (!qrCache.has(url)) {
    const q = QR(0, "M");
    q.addData(url);
    q.make();
    qrCache.set(url, q.createSvgTag({cellSize:6,margin:16,scalable:true,alt:"Scan with a phone to join"}));
  }
  return qrCache.get(url);
}

export function invite(code) {
  const url = inviteURL(code);
  return `<div class="ticket">
    <div class="qr">${qr(url)}</div>
    <p>${esc(url.split("#")[0].replace(/^https?:\/\//,"").replace(/\/$/,""))}${local ? " · same Wi-Fi" : ""}</p>
    ${button("copy", esc(code), "copy", 'title="Copy invite link" aria-label="Room code '+esc(code)+', copy invite link"')}
  </div>`;
}

const player = (s,id) => s.players.find(p => p.id === id);
const pname = (s,id) => esc(player(s,id)?.name);
const control = s => !s.me || s.captain === s.me;
const playing = s => s.players.filter(p => !p.late).length;
const pending = (text) => `<p class="waiting">${text}<span class="ellipsis"></span></p>`;

function roster(s, lobby = false) {
  return `<div class="roster ${lobby ? "" : "writing"}">${s.players.map((p,i) => {
    const ready = s.ready?.includes(p.id);
    const star = !lobby && s.star === p.id;
    return `<div class="player ${p.online ? "" : "offline"} ${ready ? "done" : ""} ${star ? "star" : ""} ${p.late ? "late" : ""}" style="--i:${i}">
      ${avatar(p.avatar)}<span>${esc(p.name)}</span>
      ${!p.online ? '<small>Away</small>' : lobby && s.captain === p.id ? icon("crown") : ready ? icon("check") : ""}
      ${lobby && !s.me ? button("remove",icon("x"),"kick",`data-id="${p.id}" aria-label="Remove ${esc(p.name)}"`) : ""}
    </div>`;
  }).join("")}</div>`;
}

function settings(s) {
  const online = s.players.filter(p=>p.online).length;
  const missing = online !== s.players.length;
  const note = missing ? "Waiting for away players" : online < MIN ? `${MIN-online} more to start` : "";
  return `<div class="settings">
    <select aria-label="Prompts" data-setting="deck">${decks.map(d => `<option ${d === s.deck ? "selected" : ""}>${d}</option>`).join("")}</select>
    <select aria-label="Run length" data-setting="run">${Object.entries(runs).map(([k,r]) => `<option value="${k}" ${k === s.run ? "selected" : ""}>${r.label}</option>`).join("")}</select>
    <select aria-label="Timer" data-setting="timer">${Object.entries(timers).map(([k,t]) => `<option value="${k}" ${k === s.timer ? "selected" : ""}>${t.label}</option>`).join("")}</select>
  </div>
  ${button("start","Start "+icon("arrow"),"big yellow",online < MIN || missing ? "disabled" : "")}
  ${note ? `<p class="sub">${note}</p>` : ""}`;
}

function lobby(s,code) {
  if (s.me) return `<section class="controller lobby-phone">
    <div class="welcome">${avatar(player(s,s.me).avatar)}<h1>You’re in!</h1></div>
    ${control(s) ? settings(s) : pending("Waiting for "+pname(s,s.captain))}
    ${button("invite",icon("people")+" Invite","text-btn")}
    </section>`;
  return `<section class="lobby">
    ${invite(code)}
    <div class="guests">
      ${s.players.length ? roster(s,true) : '<p class="empty-room">Scan to join</p>'}
      ${settings(s)}
    </div>
  </section>`;
}

const clock = s => s.remaining == null ? "" :
  `<span class="timer ${s.overtime ? "over" : ""}" style="--p:${s.limit ? s.remaining/(s.limit*1000) : 0}"><b>${s.overtime ? "Time’s up" : Math.ceil(s.remaining/1000)}</b></span>`;

// Names of connected players the room is still waiting on.
function stragglers(s) {
  const list = s.players.filter(p => p.online && !p.late && !s.ready.includes(p.id)).map(p => esc(p.name));
  return list.length > 3 ? list.slice(0,3).join(", ")+" +"+(list.length-3) : list.join(" & ");
}

function waitingRoom(s) {
  return `<section class="controller">${prompt(s)}${pending("You’re in next round")}</section>`;
}

function prompt(s) {
  const star = player(s,s.star), mine = s.me === s.star;
  const title = s.phase === "reveal" ? esc(star.name)+" said…" : mine ? "Your turn!" :
    s.phase === "write" ? "Be "+esc(star.name) : "Which is "+esc(star.name)+"’s?";
  return `<div class="intro">
    <div class="eyebrow"><span>${s.round} / ${s.total}</span>${clock(s)}</div>
    <div class="featured">${avatar(star.avatar)}<h1>${title}</h1></div>
    <div class="question">${esc(s.prompt)}</div></div>`;
}

const closeControls = s => {
  if (!control(s)) return "";
  const write = s.phase === "write";
  const canClose = write ? s.canVote : s.ready.length > 0;
  return `<div class="tools">
    ${write ? button("swap",icon("swap")+"New prompt","text-btn") : ""}
    ${canClose ? button("close", write ? "Vote now" : "Reveal now","text-btn") : ""}
    ${button("skip","Skip","text-btn")}
  </div>`;
};

function writing(s) {
  const mine = s.me === s.star;
  if (s.me && player(s,s.me).late) return waitingRoom(s);
  const starAway = !player(s,s.star).online;
  if (!s.me) return `<section class="play">${prompt(s)}
    ${s.overtime ? `<p class="instruction">Waiting on <b>${stragglers(s) || "more answers"}</b></p>` :
      starAway ? `<p class="instruction"><b>${pname(s,s.star)}</b> is away</p>` : ""}
    ${roster(s)}${closeControls(s)}</section>`;
  const body = s.mine ? `<div class="paper locked"><h2>${icon("check")} Locked in</h2><p>${esc(s.mine)}</p></div>` :
    `<form id="answer" class="paper">
      <textarea name="answer" rows="2" aria-label="${mine ? "Your real answer" : "Your fake answer"}" placeholder="${mine ? "Your real answer…" : "Fake it as "+pname(s,s.star)+"…"}" maxlength="${LIMIT}" required></textarea>
      <div id="length">0 / ${LIMIT}</div>
      <button class="big yellow">Lock in ${icon("check")}</button>
    </form>`;
  const hurry = s.overtime && !s.mine ? `<p class="hurry">Time’s up!</p>` : "";
  return `<section class="controller">${prompt(s)}${hurry}${body}${closeControls(s)}</section>`;
}

function voting(s) {
  if (s.me && player(s,s.me).late) return waitingRoom(s);
  const mine = s.me === s.star;
  const done = s.picked !== undefined;
  const choices = s.options.map((a,i) => {
    const inner = `<b class="letter c${i%4}">${"ABCDEFGH"[i]}</b><span>${esc(a.text)}</span>`;
    if (!s.me) return `<div class="choice" style="--i:${i}">${inner}</div>`;
    if (a.mine) return "";
    if (s.crossed === i) return `<div class="choice crossed" title="Peek says this one’s a fake">${inner}</div>`;
    return button("pick",inner,"choice",`data-id="${i}"`);
  }).join("");
  return `<section class="${s.me?"controller":"play ballot"} ${s.options.length > 4 ? "many" : ""}">${prompt(s)}
    ${done ? `<div class="paper locked"><h2>${icon("check")} ${mine ? "Laugh given" : "Voted"}</h2><p>${esc(s.options[s.picked].text)}</p></div>` :
    `${mine ? `<p class="instruction">Pick the funniest fake</p>` : ""}<div class="choices">${choices}</div>`}
    <p class="progress">${s.ready.length} / ${playing(s)} voted</p>${closeControls(s)}</section>`;
}

function results(s) {
  // The big screen saves the truth for last: fooled bluffs first, then the real answer.
  const list = s.me ? [...s.results].sort((a,b) => b.real-a.real) :
    [...s.results].sort((a,b) => a.real-b.real || a.voters.length-b.voters.length);
  const cards = list.map((a,i) =>
    `<div class="result ${a.real ? "real" : ""} ${a.laugh ? "laugh" : ""}" style="--i:${i}">
      <div>${avatar(player(s,a.by).avatar)}<b>${pname(s,a.by)}</b>${a.laugh ? '<em>'+icon("laugh")+'</em>' : ""}</div>
      <strong>${esc(a.text)}</strong>
      ${a.voters.length ? `<div class="voters" aria-label="${a.voters.map(id => pname(s,id)).join(", ")}">${a.voters.map(id => avatar(player(s,id).avatar)).join("")}</div>` : ""}
      ${a.real ? '<i class="stamp">Real</i>' : a.voters.length ? `<i class="stamp fooled">+${a.voters.length*points.trick}</i>` : ""}
    </div>`).join("");
  return `<section class="${s.me?"controller":"play"} recap ${list.length > 4 ? "many" : ""}" style="--n:${list.length}">${prompt(s)}
    ${s.me ? `<p class="instruction gain">+${player(s,s.me).gain}</p>` : ""}
    <div class="choices">${cards}</div>
    ${s.me ? "" : `<div class="scores">${ranked(s).map(p=>`<span>${avatar(p.avatar)}<b>${p.score}</b>${p.gain ? `<small>+${p.gain}</small>` : ""}</span>`).join("")}</div>`}
    ${control(s) ? button("next",(s.round === s.total && s.stage === s.plan.length - 1 ? "Final scores" : "Next")+icon("arrow"),"big yellow") : ""}
    </section>`;
}

function awards(s) {
  const best = (stat, title) => {
    const top = Math.max(...s.players.map(p => p[stat]));
    if (!top) return "";
    const who = s.players.filter(p => p[stat] === top);
    // An award everyone shares isn't much of an award.
    if (who.length > 2 || who.length === s.players.length) return "";
    return `<div class="award">${avatar(who[0].avatar)}<span><b>${title}</b>${who.map(p=>esc(p.name)).join(" & ")}</span></div>`;
  };
  const list = [best("fooled", "Master Faker"), best("caught", "Mind Reader"), best("laughs", "Class Clown")].join("");
  return list ? `<div class="awards">${list}</div>` : "";
}

function ranked(s) { return [...s.players].sort((a,b)=>b.score-a.score); }
function final(s) {
  const list = ranked(s);
  const winners = list.filter(p=>p.score===list[0].score);
  return `<section class="final ${s.me?"controller":"play"} ${list.length > 5 ? "many" : ""}">
    <div class="winners">${winners.map(p=>avatar(p.avatar)).join("")}</div>
    <h1>${winners.length>1 ? "It’s a tie!" : esc(list[0].name)+" wins!"}</h1>
    ${awards(s)}
    <div class="board paper">${list.map((p,i)=>`<div style="--i:${i}"><b>${list.findIndex(other=>other.score===p.score)+1}</b>
      ${avatar(p.avatar)}<strong>${esc(p.name)}</strong><b>${p.score}</b></div>`).join("")}</div>
    ${control(s) ? button("lobby",icon("swap")+"Play again","big yellow") : ""}
  </section>`;
}

// The run at a glance: one badge per stage, the current one lit.
function track(s) {
  return `<ol class="track" aria-label="Stage ${s.stage + 1} of ${s.plan.length}">${s.plan.map((k, i) =>
    `<li class="${i < s.stage ? "done" : i === s.stage ? "now" : ""}" title="${stages[k].name}">${stageIcon(k)}</li>`).join("")}</ol>`;
}

function intro(s) {
  const info = stages[s.kind];
  if (s.me && player(s,s.me).late) return `<section class="controller">${pending("You’re in next stage")}</section>`;
  return `<section class="${s.me ? "controller" : "play"} stage-card">
    ${track(s)}
    <div class="badge">${stageIcon(s.kind)}</div>
    <h1 class="stage-name">${info.name}</h1>
    <p class="how">${info.how}</p>
    ${clock(s)}
    ${control(s) ? button("go","Go "+icon("arrow"),"big yellow") : ""}
  </section>`;
}

function arena(s) {
  if (s.me && player(s,s.me).late) return `<section class="controller">${track(s)}${pending("You’re in next stage")}</section>`;
  const top = s.me ? "" : `<div class="arena-top"><span class="stage-tag">${stageIcon(s.kind)}${stages[s.kind].name}</span>${clock(s)}
    ${control(s) ? button("stop","End early","text-btn") : ""}</div>`;
  return top + arenaMarkup(s) + (s.me ? `<div class="arena-clock">${clock(s)}</div>` : "");
}

const coin = n => `<span class="coins">${icon("coin")}<b>${n}</b></span>`;
function shop(s) {
  const next = stages[s.upcoming];
  const list = ranked(s).filter(p => !p.late || p.items.length);
  if (!s.me) return `<section class="play shop-tv ${list.length > 5 ? "many" : ""}">
    ${track(s)}
    <div class="shop-head">${mascot()}<div><p class="next">Next up</p><h1>${stageIcon(s.upcoming)}${next.name}</h1></div></div>
    <div class="board paper standings">${list.map((p,i)=>`<div style="--i:${i}" class="${s.ready.includes(p.id) ? "set" : ""}">
      <b>${list.findIndex(o=>o.score===p.score)+1}</b>${avatar(p.avatar)}<strong>${esc(p.name)}</strong>
      <span class="bag">${p.items.map(itemIcon).join("")}</span>
      ${p.stageGain ? `<small>+${p.stageGain}</small>` : ""}<b>${p.score}</b>${s.ready.includes(p.id) ? icon("check") : ""}</div>`).join("")}</div>
    ${clock(s)}${control(s) ? button("go","Start "+next.name+" "+icon("arrow"),"text-btn") : ""}
  </section>`;
  const me = player(s,s.me);
  const done = s.ready.includes(s.me);
  return `<section class="controller shop">
    <div class="haul"><span>+${me.stageGain} <small>pts</small></span><span>+${me.earned} ${icon("coin")}</span></div>
    <div class="shop-bar"><h1>Shop</h1>${coin(me.coins)}</div>
    <p class="next">Next: ${stageIcon(s.upcoming)} <b>${next.name}</b></p>
    <div class="items">${s.shelf.map(k => {
      const item = items[k], owned = me.items.includes(k);
      return `<div class="item ${owned ? "owned" : ""}">${itemIcon(k)}<span><b>${item.name}</b><small>${item.text}</small></span>
        ${owned ? `<em>${icon("check")}</em>` : button("buy", `${icon("coin")}${item.cost}`, "cost", `data-item="${k}" ${done || me.coins < item.cost ? "disabled" : ""}`)}</div>`;
    }).join("")}</div>
    ${done ? pending("Waiting for everyone") : button("ready","Ready "+icon("check"),"big yellow")}
    ${clock(s)}
  </section>`;
}

export function room(state, code) {
  return ({lobby, intro, play:arena, write:writing, vote:voting, reveal:results, shop, final})[state.phase](state,code);
}

export const instructions = `<h2 id="dialog-title">How to play</h2>
  <p>A run mixes Yap Trap rounds with action games. Points carry through the whole run.</p>
  <ol><li><b>Yap Trap:</b> one player answers for real, everyone else fakes it. Find the real one: <b>+${points.guess}</b>. Fool someone: <b>+${points.trick}</b>.</li>
    <li><b>Action games:</b> Sky Hop, Road Rush and the Big Shush boss fight, played on your phone.</li>
    <li><b>Shop:</b> spend coins between stages on power-ups for the next one.</li></ol>
  ${button("practice","Try it "+icon("arrow"),"big yellow")}`;

export function practice(index) {
  const answers = ["Delicate. Hand wash only.","Do not feed after midnight.","Will argue with the GPS."];
  return `<h2 id="dialog-title">Which is Jo’s?</h2>
    <p>If I came with a warning label, what would it say?</p>
    <div class="choices">${answers.map((a,i)=>button("sample", `<b class="letter c${i}">${"ABC"[i]}</b>${a}`, "choice "+(index !== undefined && i===2 ? "real" : index===i?"wrong":""), `data-id="${i}" ${index===undefined?"":"disabled"}`)).join("")}</div>
    ${index === undefined ? "" : `<p>${index === 2 ? "Got it! +500" : "Fooled! The faker gets +300"}</p>${button("dismiss","Got it","big yellow")}`}`;
}
