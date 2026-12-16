import {icon, avatar, mascot, vera, itemIcon, stageIcon} from "./art.js";
import {revealSteps, REVEAL} from "./reveal.js";
import {stages, runs, items} from "./stages.js";
import {arenaMarkup} from "./arcade.js";
import {decks} from "./prompts.js";
import {LIMIT, MIN, MAX, points, timers} from "./game.js";
import {LEVELS} from "./bots.js";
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
    return `<div class="player ${p.online ? "" : "offline"} ${ready ? "done" : ""} ${star ? "star" : ""} ${p.late ? "late" : ""} ${p.bot ? "bot" : ""}" style="--i:${i}">
      ${avatar(p.avatar)}<span>${p.bot ? icon("bot") : ""}${esc(p.name)}</span>
      ${lobby && p.bot && control(s) ? botLevel(p) : ""}
      ${!p.online ? '<small>Away</small>' : lobby && s.captain === p.id ? icon("crown") : ready ? icon("check") : ""}
      ${lobby && !s.me ? button("remove",icon("x"),"kick",`data-id="${p.id}" aria-label="Remove ${esc(p.name)}"`) : ""}
    </div>`;
  }).join("")}</div>`;
}

// Tap a bot's level to cycle Easy → Normal → Hard.
const botLevel = p => button("level", LEVELS[p.bot].label, "level "+p.bot, `data-id="${p.id}" aria-label="${esc(p.name)} is ${LEVELS[p.bot].label}. Change level"`);

// The captain's phone has no roster, so it gets its own list of bots to manage.
function botControls(s) {
  const bots = s.players.filter(p => p.bot);
  const full = s.players.length >= MAX;
  return `<div class="bots">
    ${s.me ? bots.map(p => `<div class="bot-chip">${avatar(p.avatar)}<span>${esc(p.name)}</span>${botLevel(p)}${button("kick",icon("x"),"kick",`data-id="${p.id}" aria-label="Remove ${esc(p.name)}"`)}</div>`).join("") : ""}
    ${button("bot",icon("bot")+" Add bot","add-bot",full ? "disabled" : "")}
  </div>`;
}

function settings(s) {
  const online = s.players.filter(p=>p.online).length;
  const missing = online !== s.players.length;
  const note = missing ? "Waiting for away players" : online < MIN ? (online ? "Add a bot or one more player" : `${MIN} players to start`) : "";
  return `<div class="settings">
    <select aria-label="Prompts" data-setting="deck">${decks.map(d => `<option ${d === s.deck ? "selected" : ""}>${d}</option>`).join("")}</select>
    <select aria-label="Run length" data-setting="run">${Object.entries(runs).map(([k,r]) => `<option value="${k}" ${k === s.run ? "selected" : ""}>${r.label}</option>`).join("")}</select>
    <select aria-label="Timer" data-setting="timer">${Object.entries(timers).map(([k,t]) => `<option value="${k}" ${k === s.timer ? "selected" : ""}>${t.label}</option>`).join("")}</select>
  </div>
  ${botControls(s)}
  ${button("start","Start "+icon("arrow"),"big yellow",online < MIN || missing ? "disabled" : "")}
  ${note ? `<p class="sub">${note}</p>` : ""}`;
}

function lobby(s,code) {
  if (s.me) {
    // Your character, and the others you could switch to. Taken ones are locked.
    const mine = player(s,s.me).avatar, owner = i => s.players.find(p => p.avatar === i);
    const faces = Array.from({length: MAX}, (_, i) => {
      const who = owner(i), taken = who && who.id !== s.me && !who.bot;
      return button("face", avatar(i), `face ${i === mine ? "mine" : ""} ${taken ? "taken" : ""}`,
        `data-id="${i}" ${taken ? `disabled aria-label="Taken by ${esc(who.name)}"` : `aria-label="${i === mine ? "Your character" : who ? "Swap with " + esc(who.name) : "Switch character"}"`}`);
    }).join("");
    return `<section class="controller lobby-phone">
    <div class="welcome">${avatar(mine)}<h1>You’re in!</h1></div>
    <div class="face-row" role="group" aria-label="Your character">${faces}</div>
    ${control(s) ? settings(s) : pending("Waiting for "+pname(s,s.captain))}
    ${button("invite",icon("people")+" Invite","text-btn")}
    </section>`;
  }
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

// Milliseconds since a timed part of the show began, as of right now. The
// screen redraws on any update, so animations take their delays from this.
const since = s => (s.shown || 0) + (performance.now() - (s.at || performance.now()));
const delay = ms => `--d:${Math.round(ms)}ms`;

function prompt(s) {
  if (s.kind === "fact") {
    const title = s.phase === "reveal" ? "The real fact…" : s.phase === "write" ? "Fill in the blank" : "Which is the real fact?";
    return `<div class="intro fact">
      <div class="eyebrow"><span>${s.round} / ${s.total}</span>${clock(s)}</div>
      <div class="featured">${stageIcon("fact")}<h1>${title}</h1></div>
      <div class="question">${esc(s.prompt).replace("_____", '<span class="blank">?</span>')}</div></div>`;
  }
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
  const starAway = s.star !== undefined && !player(s,s.star)?.online;
  if (!s.me) return `<section class="play">${prompt(s)}
    ${starAway && !s.ready?.includes(s.star) ? `<p class="instruction"><b>${pname(s,s.star)}</b> is away</p>` :
      s.overtime ? `<p class="instruction">Waiting on <b>${stragglers(s) || "more answers"}</b></p>` : ""}
    ${roster(s)}${closeControls(s)}</section>`;
  const body = s.mine ? `<div class="paper locked"><h2>${icon("check")} Locked in</h2><p>${esc(s.mine)}</p></div>` :
    `<form id="answer" class="paper">
      <textarea name="answer" rows="2" aria-label="${mine ? "Your real answer" : "Your fake answer"}" placeholder="${s.kind === "fact" ? "A believable fake…" : mine ? "Your real answer…" : "Fake it as "+pname(s,s.star)+"…"}" maxlength="${LIMIT}" required></textarea>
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
    const inner = `<b class="letter c${i%4}">${"ABCDEFGHIJKL"[i]}</b><span>${esc(a.text)}</span>`;
    if (!s.me) return `<div class="choice" style="--i:${i}">${inner}</div>`;
    if (a.mine) return "";
    if (s.crossed === i) return `<div class="choice crossed" title="Peek says this one’s a fake">${inner}</div>`;
    return button("pick",inner,"choice",`data-id="${i}"`);
  }).join("");
  // After voting, everyone but the hot seat may give one Bravo to their favourite answer.
  const bravoing = s.me && done && !mine && s.bravo === undefined;
  const fans = bravoing ? s.options.map((a,i) => a.mine || i === s.picked ? "" :
    button("bravo",`<b class="letter c${i%4}">${icon("star")}</b><span>${esc(a.text)}</span>`,"choice fan",`data-id="${i}"`)).join("") : "";
  const body = bravoing ? `<div class="bravo-step"><h2 class="instruction">${icon("star")} Give a Bravo</h2><p class="sub">Your favourite answer. The Critic is watching!</p>
      <div class="choices">${fans}</div>${button("bravo","No Bravo","text-btn",'data-id="-1"')}</div>` :
    done ? `<div class="paper locked"><h2>${icon("check")} ${mine ? "Favourite picked" : "Voted"}</h2><p>${esc(s.options[s.picked].text)}</p>
      ${s.bravo >= 0 ? `<p class="bravoed">${icon("star")} ${esc(s.options[s.bravo].text)}</p>` : ""}</div>` :
    `${mine ? `<p class="instruction">Pick your favourite fake</p>` : ""}<div class="choices">${choices}</div>`;
  return `<section class="${s.me?"controller":"play ballot"} ${s.options.length > 4 ? "many" : ""}">${prompt(s)}
    ${body}
    <p class="progress">${s.ready.length >= playing(s) && !s.me ? "Waiting for Bravos…" : `${s.ready.length} / ${playing(s)} voted`}</p>${closeControls(s)}</section>`;
}

function results(s) {
  const nextBtn = control(s) && s.done ? button("next",(s.round === s.total && s.stage === s.plan.length - 1 ? "Final scores" : "Next")+icon("arrow"),"big yellow") : "";
  if (s.me) {
    // Phones don't spoil the big screen: look up until the reveal is over.
    if (!s.done) return `<section class="controller look-up">${icon("tv")}<h1>Look up!</h1></section>`;
    const me = player(s,s.me), mine = s.results.find(a => a.by === s.me);
    const fooled = mine && !mine.real ? mine.voters.length : 0;
    const picked = s.results.find(a => a.voters.includes(s.me));
    const line = fooled ? `You fooled ${fooled}!` : !picked ? "" : picked.real ? "You found the truth!" :
      picked.house ? "The house fooled you!" : `You fell for ${pname(s,picked.by)}’s fake`;
    return `<section class="controller recap">${prompt(s)}
      <p class="instruction gain ${me.gain ? "" : "zero"}">+${me.gain.toLocaleString()}</p>
      ${line ? `<p class="sub">${line}</p>` : ""}
      ${s.critic?.by === s.me ? `<p class="critic-note">${stars(s.critic.stars)} Critic’s Pick!</p>` : ""}
      ${nextBtn}</section>`;
  }
  const {steps} = revealSteps(s.results, s.critic);
  const now = since(s), when = {};
  for (const st of steps) if (st.index !== undefined && st.type !== "pick") when[st.index] = st.at;
  const truthAt = steps.find(st => st.type === "truth").at;
  const pick = steps.find(st => st.type === "pick"), scoresAt = steps.find(st => st.type === "scores").at;
  const who = a => a.house ? `<span class="house">${icon("house")}</span><b>House fake</b>` : a.by === -1 ? `${stageIcon("fact")}<b>Fact</b>` : `${avatar(player(s,a.by).avatar)}<b>${pname(s,a.by)}</b>`;
  // Each beat takes centre stage at hero size, then settles into the recap grid.
  const heroes = steps.filter(st => st.type === "fake" || st.type === "truth").map(st => {
    const a = s.results[st.index], real = st.type === "truth";
    const stay = (real ? REVEAL.truth : REVEAL.fake) - 400;
    return `<div class="hero-card ${real ? "real" : ""}" style="${delay(st.at - now)};--stay:${stay}ms">
      <small class="label">${real ? (s.kind === "fact" ? "The real fact" : "The truth") : "Fooled " + a.voters.length}</small>
      <strong>${esc(a.text)}</strong>
      <div class="hero-voters">${a.voters.map((id,k) => `<span style="--k:${k}">${avatar(player(s,id).avatar)}<b>${pname(s,id)}</b></span>`).join("") || `<span class="nobody">Nobody found it!</span>`}</div>
      <div class="hero-stamp"><i>${real ? "Real!" : "Fake"}</i>${real && a.by === -1 ? "" : `<span class="hero-by">${who(a)}</span>`}
      ${a.voters.length ? `<b class="points">+${(a.points ?? 0).toLocaleString()}${real ? "<small> each</small>" : ""}</b>` : ""}</div>
    </div>`;
  }).join("");
  // Real answer last; fakes in the order they flip.
  const order = s.results.map((a,i) => i).sort((x,y) => (s.results[x].real - s.results[y].real) || ((when[x] ?? 1e9) - (when[y] ?? 1e9)));
  const n = s.results.length, cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4;
  const cards = order.map((i, k) => {
    const a = s.results[i], hero = when[i] !== undefined;
    const settle = (when[i] ?? truthAt) + (hero ? (a.real ? REVEAL.truth : REVEAL.fake) - 400 : 0);
    return `<div class="result ${a.real ? "real" : ""} ${a.voters.length ? "picked" : "unpicked"} ${s.critic?.index === i ? "critics" : ""}" style="--i:${k};${delay(settle - now)}">
      <strong>${esc(a.text)}</strong>
      <div class="by">${who(a)}${a.laugh ? '<em>'+icon("laugh")+'</em>' : ""}${a.bravos ? `<span class="bravos" title="Bravos">${icon("star")}${a.bravos > 1 ? a.bravos : ""}</span>` : ""}
        ${a.voters.length ? `<span class="voters" aria-label="${a.voters.map(id => pname(s,id)).join(", ")}">${a.voters.map((id,k) => `<span style="--k:${k}">${avatar(player(s,id).avatar)}</span>`).join("")}</span>` : ""}</div>
      ${a.real ? '<i class="stamp">Real</i>' : a.voters.length && !a.house ? `<i class="stamp fooled">+${(a.points ?? 0).toLocaleString()}</i>` : a.voters.length ? '<i class="stamp fooled">Fooled!</i>' : ""}
    </div>`;
  }).join("");
  const critic = s.critic && pick ? (() => {
    const a = s.results[s.critic.index], who = player(s, s.critic.by);
    return `<div class="critic-card" style="${delay(pick.at - now)}">${vera()}
      <div class="verdict"><small>Critic’s Pick</small><strong>${esc(a.text)}</strong>
      <span class="author">${avatar(who.avatar)}${esc(who.name)}</span>
      <span class="stars">${[0,1,2,3,4].map(k => `<i class="${k < s.critic.stars ? "on" : ""}" style="--k:${k}">${icon("star")}</i>`).join("")}</span>
      <b class="bonus">+${(s.critic.bonus ?? s.critic.stars * points.star).toLocaleString()}</b></div></div>`;
  })() : "";
  const list = ranked(s);
  return `<section class="play reveal-show ${n > 4 ? "many" : ""}" style="--n:${n};--cols:${cols}">${prompt(s)}
    <div class="choices">${cards}</div>
    ${heroes}${critic}
    <div class="scores" style="${delay(scoresAt - now)}">${list.map((p,i)=>`<span style="--i:${i}">${avatar(p.avatar)}<b>${p.score.toLocaleString()}</b>${p.gain ? `<small>+${p.gain.toLocaleString()}</small>` : ""}</span>`).join("")}</div>
    ${nextBtn}
    </section>`;
}

const stars = n => `<span class="stars">${[0,1,2,3,4].map(k => `<i class="${k < n ? "on" : ""}">${icon("star")}</i>`).join("")}</span>`;

// The Critic hands out her awards, one card at a time.
function awards(s) {
  const now = since(s);
  const names = a => a.ids.map(id => esc(player(s,id)?.name)).join(" & ");
  const why = {"Master Faker": "Fooled the most", "Mind Reader": "Found the truth the most", "Class Clown": "Most Bravos", Comeback: "Climbed the most"};
  if (s.me) {
    const mine = s.awards.filter(a => a.ids.includes(s.me));
    return `<section class="controller look-up">${mine.length ? `${icon("trophy")}<h1>${mine.map(a => a.title).join(" + ")}!</h1><p class="instruction gain">+${mine.length * points.prize}</p>` : `${icon("tv")}<h1>Look up!</h1>`}
      ${control(s) ? button("go","Skip "+icon("arrow"),"text-btn") : ""}</section>`;
  }
  return `<section class="play awards-show">
    <div class="critic-podium">${vera()}<h1>The Critic’s awards</h1></div>
    <div class="award-cards">${s.awards.map((a,i) => 2500 + i * 4800 - now > 0 ? "" : `<div class="award-card ${2500 + (i + 1) * 4800 - now > 0 ? "latest" : ""}" style="${delay(2500 + i * 4800 - now)}">
      <div class="faces">${a.ids.map(id => avatar(player(s,id)?.avatar)).join("")}</div>
      <small>${why[a.title]}</small><h2>${a.title}</h2><p>${names(a)}</p><b>+${points.prize}</b></div>`).join("")}</div>
    ${control(s) ? button("go","Skip "+icon("arrow"),"text-btn") : ""}
  </section>`;
}

function ranked(s) { return [...s.players].sort((a,b)=>b.score-a.score); }
function final(s) {
  const list = ranked(s);
  const winners = list.filter(p=>p.score===list[0].score);
  const place = p => list.findIndex(o => o.score === p.score);
  const now = since(s);
  if (s.me) {
    const me = player(s,s.me), at = place(me);
    return `<section class="controller final-phone ${at === 0 ? "won" : ""}">
      ${avatar(me.avatar)}
      <div class="place">${at === 0 ? icon("crown") : ""}<b>${at === 0 ? (winners.length > 1 ? "Tied for the win!" : "You win!") : "You placed "+(["1st","2nd","3rd"][at] || (at+1)+"th")}</b></div>
      <p class="instruction gain ${at === 0 ? "" : "mine"}">${me.score.toLocaleString()}</p>
      ${at === 0 ? "" : `<p class="winner-chip">${icon("crown")}${avatar(list[0].avatar)}<b>${esc(list[0].name)}</b><span>${list[0].score.toLocaleString()}</span></p>`}
      ${(s.awards || []).filter(a => a.ids.includes(s.me)).map(a => `<span class="award-chip">${icon("trophy")}${a.title}</span>`).join("")}
      ${control(s) ? button("lobby",icon("swap")+"Play again","big yellow") : ""}</section>`;
  }
  // The podium fills from third place up, then the winner gets the spotlight.
  const top = list.slice(0, 3);
  const at = [4800, 2600, 600];
  const podium = [1, 0, 2].filter(i => top[i]).map(i => `<div class="step p${place(top[i])+1}" style="${delay(at[i] - now)}">
      ${place(top[i]) === 0 ? `<span class="crown">${icon("crown")}</span>` : ""}${avatar(top[i].avatar)}
      <strong>${esc(top[i].name)}</strong><b>${top[i].score.toLocaleString()}</b><div class="block">${place(top[i])+1}</div></div>`).join("");
  const rest = list.slice(3);
  return `<section class="final play podium-show ${rest.length > 2 ? "crowd" : ""}" style="${delay(7600 - now)}">
    <h1 class="winner-line">${winners.length>1 ? "It’s a tie!" : esc(list[0].name)+" wins!"}</h1>
    <div class="podium">${podium}</div><div class="podium-floor"></div>
    ${rest.length ? `<div class="board paper rest">${rest.map((p,i)=>`<div style="--i:${i}"><b>${place(p)+1}</b>${avatar(p.avatar)}<strong>${esc(p.name)}</strong><b>${p.score.toLocaleString()}</b></div>`).join("")}</div>` : ""}
    <div class="host-pair">${mascot()}${vera()}</div>
    ${control(s) ? button("lobby",icon("swap")+"Play again","big yellow") : ""}
  </section>`;
}

// The cold open: a title card while Mic and Vera say hello.
function opening(s) {
  if (s.me) return `<section class="controller look-up">${wordmark("hero")}<p class="sub">The show is starting!</p>
    ${control(s) ? button("go","Skip intro "+icon("arrow"),"text-btn") : ""}</section>`;
  return `<section class="play open-show">
    <div class="spot left">${mascot()}<span class="name-tag">Mic</span></div>
    <div class="title">${wordmark("hero")}<p>Tonight’s players</p>
      <div class="cast">${s.players.filter(p=>!p.late).map((p,i) => `<span style="--i:${i}">${avatar(p.avatar)}<b>${esc(p.name)}</b></span>`).join("")}</div></div>
    <div class="spot right">${vera()}<span class="name-tag">Vera Verdict<small>The Critic</small></span></div>
    ${control(s) ? button("go","Skip "+icon("arrow"),"text-btn skip") : ""}
  </section>`;
}

// The run at a glance: one badge per stage, the current one lit.
function track(s) {
  const at = s.phase === "shop" ? s.stage + 1 : s.stage;
  return `<ol class="track" aria-label="Stage ${at + 1} of ${s.plan.length}">${s.plan.map((k, i) =>
    `<li class="${i < at ? "done" : i === at ? "now" : ""}" title="${stages[k].name}">${stageIcon(k)}</li>`).join("")}</ol>`;
}

function intro(s) {
  const info = stages[s.kind];
  if (s.me && player(s,s.me).late) return `<section class="controller">${pending("You’re in next stage")}</section>`;
  return `<section class="${s.me ? "controller" : "play"} stage-card">
    ${track(s)}
    <div class="badge">${stageIcon(s.kind)}${s.double ? '<b class="double">×2</b>' : ""}</div>
    <h1 class="stage-name">${s.double ? "About You: Double Points" : info.name}</h1>
    <p class="how">${info.how}</p>
    ${clock(s)}${s.count ? countdown(s) : ""}
    ${control(s) ? button("go","Go "+icon("arrow"),"big yellow") : ""}
  </section>`;
}

// The last three seconds of an action game's intro: 3, 2, 1, GO!
function countdown(s) {
  const left = (s.remaining ?? 0) - (performance.now() - (s.at || performance.now()));
  return `<div class="countdown" aria-hidden="true">${["3","2","1","GO!"].map((n,i) => `<b style="${delay(left - (3 - i) * 1000)}">${n}</b>`).join("")}</div>`;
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
    ${clock(s)}${control(s) ? button("go","Start "+next.name+" "+icon("arrow"),"big yellow") : ""}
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
  return ({lobby, open:opening, intro, play:arena, write:writing, vote:voting, reveal:results, awards, shop, final})[state.phase](state,code);
}

export const instructions = `<h2 id="dialog-title">How to play</h2>
  <p>A show mixes bluffing rounds with action games. Points carry through the whole show.</p>
  <ol><li><b>About You:</b> one player answers a question about themselves for real, everyone else fakes it. Find the real one: <b>+${points.guess}</b>. Fool someone: <b>+${points.trick}</b>.</li>
    <li><b>Bravo:</b> after voting, give a star to your favourite answer. The Critic picks the best fake and rates it up to five stars: <b>+${points.star}</b> a star.</li>
    <li><b>Fact or Fib:</b> a real fact with a word missing. Fake the word, then find the real one.</li>
    <li><b>Action games:</b> Sky Hop, Road Rush and the Big Shush boss fight, played on your phone.</li>
    <li><b>Shop:</b> spend coins between stages on power-ups for the next one.</li>
    <li><b>Awards:</b> the Critic hands out <b>+${points.prize}</b> prizes before the final scores.</li></ol>
  <p>Just two of you? Add a bot in the lobby, and tap its level to make it easier or harder.</p>
  ${button("practice","Try it "+icon("arrow"),"big yellow")}`;

export function practice(index) {
  const answers = ["Delicate. Hand wash only.","Do not feed after midnight.","Will argue with the GPS."];
  return `<h2 id="dialog-title">Which is Jo’s?</h2>
    <p>If I came with a warning label, what would it say?</p>
    <div class="choices">${answers.map((a,i)=>button("sample", `<b class="letter c${i}">${"ABC"[i]}</b>${a}`, "choice "+(index !== undefined && i===2 ? "real" : index===i?"wrong":""), `data-id="${i}" ${index===undefined?"":"disabled"}`)).join("")}</div>
    ${index === undefined ? "" : `<p>${index === 2 ? "Got it! +500" : "Fooled! The faker gets +300"}</p>${button("dismiss","Got it","big yellow")}`}`;
}
