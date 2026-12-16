// The director watches the big screen's state and cues the hosts: Mic calls
// the show, Vera judges it, and bots read out their own trash talk. Every line
// lives in the show script; this file only decides when each one plays.
import {revealSteps} from "./reveal.js";

const INTROS = {yap: "INTRO_ABOUT_YOU", fact: "INTRO_FACT", hop: "INTRO_HOP", road: "INTRO_ROAD", boss: "FINALE_INTRO"};
const BREAKS = {yap: "BREAK_YAP", fact: "BREAK_YAP", hop: "BREAK_HOP", road: "BREAK_ROAD", boss: "BREAK_BOSS"};
const AWARDS = {"Master Faker": "AWARD_FAKER", "Mind Reader": "AWARD_READER", "Class Clown": "AWARD_CLOWN", Comeback: "AWARD_COMEBACK"};
// Which SPONSOR line advertises which shop item.
const SPONSORS = ["jetpack", "parachute", "helmet", "slowmo", "double", "leap", "peek", "ham", "glove", "heart", "bounce"];

export function director(voice) {
  let knockedOut = false, last = null, frame = "", timers = [], turns = 0, breaks = 0, leaders = [], spoken = new Set(), warned = {};
  const later = (ms, fn) => timers.push(setTimeout(fn, Math.max(0, ms)));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const leader = s => {
    const top = [...s.players].filter(p => !p.late).sort((a, b) => b.score - a.score);
    return top[0]?.score > 0 && top[0].score !== top[1]?.score ? top[0].id : null;
  };

  function phaseStart(s) {
    const cue = voice.cue;
    switch (s.phase) {
      case "lobby":
        if (last && last.phase !== "lobby") { turns = 0; breaks = 0; leaders = []; cue("PLAY_AGAIN", {now: true}); }
        break;
      case "open":
        cue("OPEN_HOST", {now: true, wait: 30000});
        cue("OPEN_CRITIC", {wait: 30000});
        if (s.premiere) cue("OPEN_HOW", {wait: 30000});
        break;
      case "intro":
        if (s.kind === "boss") { cue("FINALE_INTRO", {now: true}); cue("FINALE_CRITIC"); cue("BOSS_HOW", {wait: 9000}); break; }
        if (s.double) { cue("INTRO_DOUBLE", {now: true}); cue("DOUBLE_CRITIC"); break; }
        cue(INTROS[s.kind], {now: true, teach: s.teach});
        if (s.count) {
          // The 3-2-1 lands on the last seconds of the card.
          const end = s.remaining ?? s.limit * 1000;
          for (let i = 0; i < 4; i++) later(end - (3 - i) * 1000, () => cue(`COUNT_${i + 1}`, {now: true}));
        }
        break;
      case "write":
        if (s.kind === "fact") cue("WRITE_FACT", {now: true});
        else cue(turns++ ? "HOT_SEAT_NEXT" : "HOT_SEAT_FIRST", {now: true});
        break;
      case "vote":
        cue("VOTE", {now: !(last?.phase === "write"), teach: !spoken.has("VOTE")});
        spoken.add("VOTE");
        if (s.kind === "fact") cue("VOTE_FACT");
        break;
      case "reveal": revealShow(s); break;
      case "shop":
        if (s.result?.ranking?.length || last?.phase === "play") cue("ACTION_RESULT", {now: true});
        cue(breaks++ ? BREAKS[s.upcoming] : "BREAK_TEACH", {now: !last || last.phase !== "play", wait: 6000});
        {
          const ads = (s.shelf || []).map(k => SPONSORS.indexOf(k)).filter(i => i >= 0);
          if (ads.length) later(4500, () => voice.cue("SPONSOR", {wait: 8000, variant: ads[Math.floor(Math.random() * ads.length)]}));
        }
        break;
      case "awards": awardShow(s); break;
      case "final": podium(s); break;
    }
  }

  // Calls the reveal beat by beat on the same schedule the screen animates.
  function revealShow(s) {
    const {steps} = revealSteps(s.results, s.critic);
    const since = s.shown || 0;
    const voters = s.players.filter(p => !p.late && p.id !== s.star).length;
    const at = (ms, fn) => later(ms - since, fn);
    for (const step of steps) {
      if (step.at < since - 500) continue;
      const a = s.results[step.index];
      if (step.type === "start") at(step.at, () => voice.cue("REVEAL_START", {now: true}));
      if (step.type === "fake") at(step.at, () => {
        if (a.voters.length >= Math.max(2, voters / 2)) voice.cue("REVEAL_FAKE_BIG", {now: true});
        else if (step.first) voice.cue("REVEAL_FAKE", {now: true});
      });
      if (step.type === "truth") {
        at(step.at - 1200, () => voice.cue("REVEAL_TRUTH", {now: true}));
        at(step.at + 600, () => {
          const found = a.voters.length, all = voters && found >= voters;
          if (s.kind === "fact") voice.cue(!found ? "FACT_NOBODY" : all ? "FACT_EVERYONE" : "FACT_TRUE", {now: true});
          else voice.cue(!found ? "TRUTH_NOBODY" : all ? "TRUTH_EVERYONE" : "TRUTH_FOUND", {now: true});
        });
        if (!s.critic) at(step.at + 2600, () => voice.cue("PICK_NONE", {wait: 4000}));
      }
      if (step.type === "pick") {
        at(step.at - 400, () => voice.cue("PICK_HANDOFF", {now: true}));
        at(step.at + 900, () => voice.cue(`PICK_${s.critic.stars}`, {wait: 5000}));
      }
      if (step.type === "scores") at(step.at, () => scores(s));
    }
  }

  function scores(s) {
    const id = leader(s);
    const top = [...s.players].filter(p => !p.late).sort((a, b) => b.score - a.score);
    const before = leaders.at(-1);
    leaders.push(id);
    if (id && before && id !== before) return voice.cue("LEAD_CHANGE", {wait: 3000});
    if (id && leaders.length >= 3 && leaders.slice(-3).every(x => x === id) && !warned[`hold${leaders.length}`]) {
      warned[`hold${leaders.length}`] = true;
      return voice.cue("LEAD_HOLD", {wait: 3000});
    }
    if (top.length > 1 && top[0].score - top[1].score <= 300 && top[0].score > 0) return voice.cue("CLOSE_RACE", {wait: 3000});
    voice.cue("SCORES", {wait: 3000});
  }

  function awardShow(s) {
    voice.cue("AWARDS_INTRO", {now: true});
    voice.cue("AWARDS_CRITIC");
    s.awards.forEach((a, i) => later(2500 + i * 4800 - (s.shown || 0), () => {
      voice.cue(AWARDS[a.title], {now: true});
      if (a.ids.length > 1) voice.cue("AWARD_TIE");
    }));
  }

  function podium(s) {
    const top = [...s.players].filter(p => !p.late).sort((a, b) => b.score - a.score);
    const tie = top.length > 1 && top[0].score === top[1].score;
    const since = s.shown || 0;
    if (top.length > 2) later(600 - since, () => voice.cue("PODIUM_3", {now: true}));
    later(2600 - since, () => voice.cue("PODIUM_2", {now: true}));
    later(4800 - since, () => voice.cue(tie ? "PODIUM_TIE" : "PODIUM_1", {now: true}));
    later(7600 - since, () => { voice.cue("PODIUM_CHEER"); voice.cue("SIGN_OFF", {wait: 9000}); voice.cue("SIGN_OFF_CRITIC", {wait: 14000}); });
  }

  // Things that happen inside a phase: clock warnings, overtime.
  function during(s) {
    const left = s.remaining;
    const key = s.phase + s.revision;
    if (left != null && left <= 10500 && left > 8000 && !warned[key]) {
      warned[key] = true;
      if (s.phase === "write") voice.cue("WRITE_10", {now: true});
      if (s.phase === "vote") voice.cue("VOTE_10", {now: true});
      if (s.phase === "play" && s.kind !== "boss") voice.cue("ACTION_10", {now: true});
    }
    if (s.phase === "shop" && left != null && left <= 15500 && left > 13000 && !warned[key + "h"]) {
      warned[key + "h"] = true;
      voice.cue("BREAK_HURRY");
    }
    if (s.phase === "write" && s.overtime && !last?.overtime) voice.cue("WRITE_OVERTIME", {now: true});
  }

  return {
    // Called with every state the big screen gets.
    state(s) {
      const next = s.phase + "-" + s.revision;
      if (next !== frame) {
        // Leaving writing: was it everyone, or the clock?
        if (last?.phase === "write" && s.phase === "vote") voice.cue(last.remaining > 1500 ? "WRITE_DONE" : "WRITE_TIMEUP", {now: true});
        if (last?.phase === "play" && last.kind !== "boss" && s.phase === "shop") voice.cue("ACTION_TIME", {now: true});
        if (last?.phase === "play" && last.kind === "boss" && !knockedOut) voice.cue("BOSS_WINS", {now: true});
        if (s.phase === "play") knockedOut = false;
        clear();
        frame = next;
        phaseStart(s);
      }
      during(s);
      last = s;
    },
    // Bot chat bubbles get read out in a goofy voice.
    chat(text, id, line) { voice.bot(text, id, line); },
    // Live callouts from the boss fight on the big screen.
    boss(event, detail) {
      const cue = {
        slam: detail ? "CALL_LEFT" : "CALL_RIGHT", traffic: detail ? "CALL_LEFT" : "CALL_RIGHT",
        quake: "CALL_JUMP", shush: "CALL_FREEZE", bomb: "CALL_BOMB", dazed: "CALL_DAZED",
        combo: detail >= 60 ? "CALL_COMBO_2" : "CALL_COMBO_1", level: detail === 2 ? "PHASE_2" : "PHASE_3",
        quiz: "MEMORY_BLAST", right: "MEMORY_RIGHT", wrong: "MEMORY_WRONG", clash: "LAST_WORD", back: "CLASH_LOST",
        won: "KNOCKOUT", lost: "BOSS_WINS"
      }[event];
      if (!cue) return;
      voice.cue(cue, {now: true, wait: 1500, teach: event === "quiz" && !spoken.has("quiz")});
      if (event === "quiz") spoken.add("quiz");
      if (event === "won") {
        knockedOut = true;
        voice.cue("KNOCKOUT_CRITIC", {wait: 5000}); later(4500, () => voice.cue("BOSS_AWARDS", {wait: 6000})); }
    },
    stop() { clear(); voice.stop(); last = null; frame = ""; }
  };
}
