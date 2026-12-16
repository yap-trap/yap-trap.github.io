// End-to-end playtest: one big screen and three phones play a full run over
// the Wi-Fi relay. Uses an installed Chrome or Edge.
// Usage: node test/browser.js [screenshot-folder]   (PLAYERS=8, BASE=<deployed url> optional)
import {chromium} from "playwright-core";
import {mkdirSync} from "node:fs";
import {createLanServer} from "../server.js";
import assert from "node:assert/strict";

const shots = process.argv[2];
if (shots) mkdirSync(shots, {recursive: true});
// Set BASE to test a deployed copy, e.g. BASE=https://example.com/yap-trap/
const server = process.env.BASE ? null : createLanServer();
if (server) await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = process.env.BASE || `http://127.0.0.1:${server.address().port}/`;

let browser;
for (const channel of ["msedge", "chrome"]) {
  try { browser = await chromium.launch({channel}); break; } catch {}
}
if (!browser) throw new Error("Install Chrome or Edge to run the browser test.");

const errors = [];
let quizShot = false, revealShot = false;
const attackShots = new Set();
async function open(viewport, mobile) {
  const context = await browser.newContext({viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1});
  const page = await context.newPage();
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  return page;
}
// Every screen we stop on must fit its window: a page wider than a phone makes the phone zoom out.
const snap = async (page, name) => {
  const [wide, room] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  if (wide > room + 1) errors.push(`${name} is ${wide}px wide in a ${room}px window`);
  if (shots) await page.screenshot({path: `${shots}/${name}.png`});
};

try {
  const tv = await open({width: 1600, height: 900}, false);
  await tv.goto(base);
  await snap(tv, "01-title");
  // The home page on a small phone.
  const small = await open({width: 360, height: 740}, true);
  await small.goto(base);
  await snap(small, "00-phone-home");
  await small.context().close();
  await tv.click("[data-do=host]");
  await tv.waitForSelector(".lobby");
  const code = (await tv.textContent(".code")).trim();
  assert.match(code, /^[A-Z]{5}$/);

  const names = ["Mom", "Dad", "Zoe", "Grandpa", "Leo", "Auntie Bea", "Max", "Priya"].slice(0, Number(process.env.PLAYERS || 3));
  const n = names.length;
  const phones = [];
  for (const [i, name] of names.entries()) {
    const phone = await open({width: 390, height: 844}, true);
    await phone.goto(base + "#" + code);
    if (i === 0) await snap(phone, "02-phone-join");
    await phone.fill("input[name=name]", name);
    await phone.click(`.faces label:nth-child(${i + 1})`);
    await phone.click("#join .big");
    await phone.waitForSelector(".welcome");
    phones.push(phone);
  }
  await tv.waitForFunction(n => document.querySelectorAll(".lobby .player").length === n, n);
  await tv.waitForTimeout(800);
  await snap(tv, "03-tv-lobby");
  await snap(phones[0], "04-phone-lobby-captain");

  // The captain is the first to join; they start a full run with the timer off.
  await phones[0].selectOption("[data-setting=timer]", "off");
  await phones[0].selectOption("[data-setting=run]", "full");
  await tv.waitForFunction(() => document.querySelector("[data-setting=run]").value === "full");
  await phones[0].click("[data-do=start]");

  const seen = new Set(), kinds = new Set();
  const phase = () => tv.evaluate(() => document.body.dataset.phase);
  const once = async (name, fn) => { if (!seen.has(name)) { seen.add(name); await fn(); } };
  let round = 0, guard = 0;
  while (!(await tv.$(".final"))) {
    if (++guard > 400) throw new Error("The run never finished.");
    const now = await phase();
    if (now === "intro") {
      const kind = await tv.evaluate(() => document.querySelector(".stage-name")?.textContent);
      await once("intro-" + kind, async () => { await tv.waitForTimeout(900); await snap(tv, `20-tv-intro-${kind.replace(/\W/g, "")}`); await snap(phones[1], `21-phone-intro-${kind.replace(/\W/g, "")}`); });
      await phones[0].click("[data-do=go]").catch(() => {});
      await tv.waitForFunction(() => document.body.dataset.phase !== "intro");
    } else if (now === "write") {
      round++;
      await tv.waitForTimeout(400);
      await once("write", () => snap(tv, "05-tv-write"));
      for (const [i, phone] of phones.entries()) {
        const box = await phone.waitForSelector("textarea", {timeout: 5000}).catch(() => null);
        if (!box) continue;
        await phone.fill("textarea", `Answer ${round} from ${names[i]}`);
        if (i === 0) await once("phone-write", () => snap(phone, "06-phone-write"));
        await phone.click("#answer .big");
      }
      await tv.waitForFunction(() => document.body.dataset.phase !== "write");
    } else if (now === "vote") {
      await once("vote", async () => { await tv.waitForTimeout(1200); await snap(tv, "07-tv-vote"); });
      for (const [i, phone] of phones.entries()) {
        const choice = await phone.waitForSelector("button.choice", {timeout: 5000}).catch(() => null);
        if (!choice) continue;
        if (i === 0) await once("phone-vote", () => snap(phone, "08-phone-vote"));
        await choice.click({timeout: 3000}).catch(() => {});
      }
      await tv.waitForFunction(() => document.body.dataset.phase !== "vote");
    } else if (now === "reveal") {
      await once("reveal", async () => { await tv.waitForTimeout(1500 * n + 2000); await snap(tv, "09-tv-reveal"); await snap(phones[1], "10-phone-reveal"); });
      await phones[0].click("[data-do=next]");
      await tv.waitForFunction(() => document.body.dataset.phase !== "reveal");
    } else if (now === "play") {
      const kind = await tv.evaluate(() => [...document.querySelector(".arena").classList].find(c => c !== "arena"));
      kinds.add(kind);
      await playArcade(kind);
    } else if (now === "shop") {
      await tv.waitForTimeout(500);
      for (const [i, phone] of phones.entries()) {
        await phone.waitForSelector(".shop", {timeout: 5000});
        const buy = await phone.$(`.item:nth-child(${(i % 3) + 1}) .cost:not([disabled])`) || await phone.$(".cost:not([disabled])");
        if (buy) { await buy.click(); await phone.waitForTimeout(300); }
        if (i === 0) await once("phone-shop", () => snap(phone, "30-phone-shop"));
      }
      await once("tv-shop", () => snap(tv, "31-tv-shop"));
      for (const phone of phones) await phone.click("[data-do=ready]");
      await tv.waitForFunction(() => document.body.dataset.phase !== "shop");
    } else await tv.waitForTimeout(200);
  }
  assert.ok(kinds.has("hop") && kinds.has("road") && kinds.has("boss"), "every action game played: " + [...kinds]);

  // Bots for the action games: hold arrows to hop, hop forward on the road,
  // and hammer the boss while respecting its shush.
  async function playArcade(kind) {
    const until = Date.now() + (kind === "boss" ? 100000 : 11000);
    let k = 0;
    while (Date.now() < until && await phase() === "play") {
      k++;
      for (const [i, phone] of phones.entries()) {
        if (kind === "hop") {
          const key = (k + i) % 6 < 3 ? "ArrowLeft" : "ArrowRight";
          await phone.keyboard.down(key); await phone.waitForTimeout(40); await phone.keyboard.up(key);
          if (k === 4) await (await phone.$("[data-jet]"))?.click();
        } else if (kind === "road") {
          await phone.keyboard.press(k % 7 === i ? "ArrowRight" : "ArrowUp");
          if (k === 5) await (await phone.$("[data-leap]"))?.click();
        } else {
          const mode = await phone.evaluate(() => document.querySelector(".fight")?.dataset.mode);
          const boost = await phone.$("[data-boost]:visible");
          if (boost) { await boost.click({timeout: 800}).catch(() => {}); continue; }
          // Memory blast: everyone guesses a different choice, so somebody is right.
          const choices = await phone.$$(".recall:not(.locked):not([hidden]) [data-answer]");
          if (choices.length) {
            if (!quizShot) { quizShot = true; await snap(phone, "43-phone-recall"); await snap(tv, "44-tv-recall"); }
            await choices[i % choices.length].click({timeout: 800}).catch(() => {});
            continue;
          }
          if (mode === "quiz") {
            if (!revealShot && await tv.$(".recall .strike")) { revealShot = true; await snap(tv, "45-tv-recall-reveal"); }
            continue;
          }
          const said = await phone.evaluate(() => document.querySelector(".fight .alert")?.textContent || "");
          for (const [word, name] of [["Car coming", "46-tv-traffic"], ["Ground pound", "47-tv-quake"], ["Echo bomb", "47-tv-bomb"], ["DAZED", "47-tv-dazed"]])
            if (said.includes(word) && !attackShots.has(name)) { attackShots.add(name); await snap(tv, name); }
          if (mode === "shush" || mode === "ko" || mode === "intro" || mode === "won") continue;
          if (mode === "clash") {
            if (!attackShots.has("48")) { attackShots.add("48"); await snap(phone, "48-phone-clash"); await snap(tv, "49-tv-clash"); }
            for (let t = 0; t < 4; t++) await phone.click(".clash", {force: true, timeout: 800}).catch(() => {});
            continue;
          }
          if (mode === "bomb") {
            const soak = await phone.evaluate(() => [...document.querySelectorAll(".pad button")].findIndex(b => b.classList.contains("soak")));
            if (soak >= 0) await phone.click(`.pad button[data-side="${soak}"]`, {force: true, timeout: 800}).catch(() => {});
            continue;
          }
          if (mode === "quake") { await phone.click(`.pad button[data-side="${(k + i) % 2}"]`, {force: true, timeout: 800}).catch(() => {}); continue; }
          const danger = await phone.evaluate(() => [...document.querySelectorAll(".pad button")].findIndex(b => b.classList.contains("danger")));
          const side = danger === 0 ? 1 : danger === 1 ? 0 : (k + i) % 2;
          for (let t = 0; t < 3; t++) await phone.click(`.pad button[data-side="${side}"]`, {force: true, timeout: 800}).catch(() => {});
        }
      }
      if (k === (kind === "boss" ? 25 : 8)) {
        await snap(tv, `40-tv-${kind}`);
        await snap(phones[0], `41-phone-${kind}`);
      }
      await tv.waitForTimeout(kind === "boss" ? 30 : 120);
    }
    if (await phase() === "play") {
      if (kind === "boss") await snap(tv, "42-tv-boss-end");
      await tv.click("[data-do=stop]");
      await tv.click("dialog [data-do=confirm]");
    }
    await tv.waitForFunction(() => document.body.dataset.phase !== "play");
  }

  await tv.waitForTimeout(1500);
  await snap(tv, "11-tv-final");
  await snap(phones[2], "12-phone-final");
  const total = await tv.$$eval(".board > div b:last-child", els => els.reduce((n, el) => n + Number(el.textContent), 0));
  assert.ok(total > 0, "somebody scored");

  // Play again returns everyone to the lobby with scores cleared.
  await phones[0].click("[data-do=lobby]");
  await tv.waitForSelector(".lobby");
  await phones[1].waitForSelector(".welcome");

  // A phone reload rejoins the same seat.
  await phones[2].reload();
  await phones[2].waitForSelector(".welcome");
  await tv.waitForFunction(n => document.querySelectorAll(".lobby .player").length === n &&
    !document.querySelector(".lobby .player.offline"), n);

  assert.deepEqual(errors, []);
  console.log(`Browser playtest passed: room ${code}, ${n} players, ${round} Yap Trap rounds, games: ${[...kinds].join(", ")}, rejoin OK.`);
} finally {
  await browser.close();
  server?.close();
}
