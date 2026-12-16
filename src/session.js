import {Game} from "./game.js";
import {connect, local, newCode, secret} from "./net.js";
import {allPrompts} from "./prompts.js";

export function get(key) {
  try { return JSON.parse(localStorage.getItem("yt:" + key)); } catch { return null; }
}
export function save(key, value) {
  try {
    if (value == null) localStorage.removeItem("yt:" + key);
    else localStorage.setItem("yt:" + key, JSON.stringify(value));
  } catch { /* Private tabs can still play without saved preferences. */ }
}

export function screen(events) {
  const history = get("recent");
  const game = new Game(Array.isArray(history) ? history.filter(q => allPrompts.includes(q)) : []);
  const ids = new Map(), active = new Map(), links = new Set();
  const code = newCode();
  let ready = false, stopped = false, stop, retry;
  function update() {
    if (stopped) return;
    save("recent", game.recent);
    events.state(game.view(), code);
    for (const [id, link] of active) link.send({type:"state", state:game.view(id)});
  }

  function remove(id) {
    game.remove(id);
    for (const [key, value] of ids) if (value === id) ids.delete(key);
    const link = active.get(id);
    active.delete(id);
    link?.send({type:"rejected", reason:"You left the room."});
    if (link) setTimeout(() => link.close(), 400);
    update();
  }

  function attach(link) {
    if (links.size >= 32) return link.close();
    links.add(link);
    link.last = Date.now();
    let id;
    link.onclose = () => {
      links.delete(link);
      if (!id || active.get(id) !== link || stopped) return;
      active.delete(id);
      game.player(id).online = false;
      try { game.settle(); } catch { /* A stuck round can still be skipped. */ }
      update();
    };
    link.ondata = msg => {
      if (!msg || typeof msg !== "object") return;
      link.last = Date.now();
      if (msg.type === "ping") return link.send({type:"pong"});
      if (!id && msg.type === "hello") {
        if (typeof msg.key !== "string" || !/^[a-f0-9]{32}$/.test(msg.key)) return link.close();
        id = ids.get(msg.key);
        if (!id) {
          if (!msg.name) return link.send({type:"rejected",reason:"Choose a name to join."});
          try { id = game.add(msg.name, msg.avatar); }
          catch (err) { return link.send({type:"rejected", reason:err.message}); }
          ids.set(msg.key, id);
        }
        const previous = active.get(id);
        active.set(id, link);
        previous?.send({type:"moved"});
        if (previous) setTimeout(() => previous.close(), 350);
        game.player(id).online = true;
        return update();
      }
      if (!id || active.get(id) !== link) return;
      // Action-game input streams in several times a second; it never triggers a full update.
      if (msg.type === "live") return game.input(id, msg.d);
      try {
        if (msg.type === "leave") {
          if (game.phase === "lobby") return remove(id);
          return link.close();
        }
        if (msg.type !== "act") return;
        game.act(id, msg);
        update();
      } catch (err) { link.send({type:"error",reason:err.message}); }
    };
  }
  function open() {
    stop = connect(code, true, {
      ready() { ready = true; events.status(""); update(); },
      link:attach,
      interrupted() { events.status("Room service interrupted. Reconnecting…"); },
      fail(reason) {
        if (stopped) return;
        if (!ready || reason === "unavailable-id") return events.failed("Couldn’t open a room. Check your connection and try again.");
        if (local) {
          events.status("Reconnecting to Wi-Fi…");
          retry = setTimeout(open, 2200);
        }
      }
    });
  }
  open();
  // Phones ping every two seconds; a quiet phone has lost its connection.
  const timer = setInterval(() => {
    for (const link of links) if (Date.now() - link.last > 12000) link.close();
  }, 2000);
  // The game clock, plus a 10-per-second live feed while an action game runs.
  const clock = setInterval(() => {
    if (game.tick()) update();
    const live = game.liveView();
    if (!live || stopped) return;
    events.live?.(live);
    for (const link of active.values()) link.send({type:"live", d:live});
  }, 100);
  const limit = setTimeout(() => { if (!ready) events.failed("Room service isn’t responding. Check your internet connection or try Wi-Fi play."); }, 18000);
  return {
    act(msg) { game.act(0, msg); update(); },
    remove,
    stop() { stopped = true; clearInterval(timer); clearInterval(clock); clearTimeout(limit); clearTimeout(retry); stop(); }
  };
}

export function phone(events, code, name, avatar) {
  const cached = get("player");
  const key = (cached?.code === code && cached.key) || secret();
  let closed = false, joined = false, link, stop, limit, heartbeat, retry, last, tries = 0;
  // Coming back to the tab or the network reconnects straight away.
  const rush = () => {
    if (closed || document.hidden) return;
    if (retry) { clearTimeout(retry); retry = null; tries = Math.max(0, tries - 1); dial(); }
    else if (link && Date.now() - last > 4000) disconnect();
  };
  document.addEventListener("visibilitychange", rush);
  addEventListener("online", rush);
  function teardown() {
    clearTimeout(limit);
    clearInterval(heartbeat);
    clearTimeout(retry);
    if (link) link.onclose = null;
    stop?.();
    link = stop = null;
  }
  function disconnect(reason) {
    if (closed || retry) return;
    teardown();
    // Before joining, give up after a few tries so a wrong code fails quickly.
    // After joining, keep trying for as long as the player stays on the page.
    if (!joined && tries >= 2) {
      events.failed(reason === "missing" ? "No room with that code. Check the big screen." :
        "Can’t reach the screen. Check the code and try the same Wi-Fi.");
      return;
    }
    if (joined) events.status("Reconnecting to the screen…");
    retry = setTimeout(dial, [300, 1000, 2000, 3000][Math.min(tries++, 3)]);
  }
  function dial() {
    retry = null;
    limit = setTimeout(disconnect, joined ? 9000 : 15000);
    stop = connect(code, false, {
      fail:disconnect,
      link(connection) {
        if (closed) return connection.close();
        link = connection;
        link.onclose = disconnect;
        last = Date.now();
        link.ondata = msg => {
          if (closed) return;
          last = Date.now();
          if (msg.type === "state") {
            clearTimeout(limit);
            if (!joined) {
              const p = msg.state.players.find(p => p.id === msg.state.me);
              save("player", {code, name:p.name, avatar:p.avatar, key});
            }
            joined = true;
            tries = 0;
            events.status("");
            events.state(msg.state, code);
          }
          if (msg.type === "live") events.live?.(msg.d);
          if (msg.type === "error") events.error(msg.reason);
          if (msg.type === "rejected" || msg.type === "moved") {
            if (msg.type === "rejected") save("player", null);
            events.failed(msg.type === "moved" ? "You joined on another tab." : msg.reason);
          }
        };
        heartbeat = setInterval(() => {
          if (Date.now() - last > 7000) disconnect();
          else link?.send({type:"ping"});
        }, 2000);
        link.send({type:"hello", key, name, avatar});
      }
    });
  }
  dial();
  return {
    act(msg) {
      if (!link) throw new Error("Still reconnecting. Try again shortly.");
      link.send({type:"act", ...msg});
    },
    live(d) { link?.send({type:"live", d}); },
    leave() { link?.send({type:"leave"}); },
    stop() {
      closed = true; teardown();
      document.removeEventListener("visibilitychange", rush);
      removeEventListener("online", rush);
    }
  };
}
