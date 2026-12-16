// End-to-end playtest: one big screen and three phones play a full game over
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
async function open(viewport, mobile) {
  const context = await browser.newContext({viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1});
  const page = await context.newPage();
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  return page;
}
const snap = async (page, name) => { if (shots) await page.screenshot({path: `${shots}/${name}.png`}); };

try {
  const tv = await open({width: 1600, height: 900}, false);
  await tv.goto(base);
  await snap(tv, "01-title");
  await tv.click("[data-do=host]");
  await tv.waitForSelector(".lobby");
  const code = (await tv.textContent(".code b")).trim();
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

  // The captain is the first to join; they start a game with the timer off.
  await phones[0].selectOption("[data-setting=timer]", "off");
  await tv.waitForFunction(() => document.querySelector("[data-setting=timer]").value === "off");
  await phones[0].click("[data-do=start]");
  await tv.waitForSelector(".play .question");

  for (let round = 1; round <= n; round++) {
    await tv.waitForFunction(([r, n]) => document.querySelector(".eyebrow")?.textContent.includes(`Round ${r} of ${n}`), [round, n]);
    await tv.waitForSelector("body[data-phase=write]");
    if (round === 1) { await tv.waitForTimeout(1200); await snap(tv, "05-tv-write"); }
    for (const [i, phone] of phones.entries()) {
      await phone.waitForSelector("textarea");
      await phone.fill("textarea", `Round ${round} answer from ${names[i]}`);
      if (round === 1 && i === 0) { await phone.waitForTimeout(800); await snap(phone, "06-phone-write"); }
      await phone.click("#answer .big");
    }
    await tv.waitForSelector("body[data-phase=vote]");
    if (round === 1) { await tv.waitForTimeout(1500); await snap(tv, "07-tv-vote"); }
    for (const [i, phone] of phones.entries()) {
      await phone.waitForSelector("button.choice");
      if (round === 1 && i === 0) { await phone.waitForTimeout(1200); await snap(phone, "08-phone-vote"); }
      await phone.click("button.choice");
    }
    await tv.waitForSelector("body[data-phase=reveal]");
    if (round === 1) {
      await tv.waitForTimeout(1500 * n + 2500);
      await snap(tv, "09-tv-reveal");
      await snap(phones[1], "10-phone-reveal");
    }
    await phones[0].click("[data-do=next]");
  }
  await tv.waitForSelector(".final");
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
  console.log(`Browser playtest passed: room ${code}, ${n} players, ${n} rounds, rejoin OK.`);
} finally {
  await browser.close();
  server?.close();
}
