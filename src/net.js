import { Peer } from "peerjs";
import { alphabet, validCode } from "./game.js";

const lan = document.querySelector('meta[name="lan"]')?.content;
export const local = !!lan;
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), n => alphabet[n % alphabet.length]).join("");
export const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,"0")).join("");
export function inviteURL(code) {
  const url = new URL("./", location.href);
  if (lan && ["localhost","127.0.0.1"].includes(url.hostname)) url.hostname = lan;
  url.hash = code;
  return url.href;
}

// Both transports provide the same channel interface to game code.
// A phone can talk only to the screen, never directly to another phone.
function channel(send, close) {
  let closed = false;
  return {
    send(data) { if (!closed) send(data); },
    close() { if (closed) return; closed = true; close(); this.onclose?.(); },
    receive(data) { if (!closed) this.ondata?.(data); }
  };
}

function connectLan(code, host, events) {
  const socket = new WebSocket("ws://" + location.host + "/" + (host ? "screen/" : "phone/") + code);
  const send = packet => { if (socket.readyState === 1) socket.send(JSON.stringify(packet)); };
  const links = new Map();
  const phone = channel(send, () => socket.close());
  let stopped = false;
  socket.onopen = () => { if (!host) events.link(phone); };
  socket.onmessage = ({data}) => {
    const packet = JSON.parse(data);
    if (!host) return phone.receive(packet);
    const {type, from} = packet;
    if (type === "ready") events.ready();
    if (type === "link") {
      const link = channel(data => send({to:from, data}), () => {
        send({to:from, drop:true});
        links.delete(from);
      });
      links.set(from, link);
      events.link(link);
    }
    if (type === "drop") links.get(from)?.close();
    if (type === "message") links.get(from)?.receive(packet.data);
  };
  socket.onclose = e => {
    if (!stopped) events.fail(e.code === 4004 ? "missing" : "network");
    for (const link of links.values()) link.close();
  };
  return () => { stopped = true; socket.close(); };
}

function connectCloud(code, host, events) {
  const room = "yap-trap-v1-" + code;
  const peer = new Peer(host ? room : undefined, {secure:true, debug:0});
  let stopped = false, retry, online = false;
  function bind(conn) {
    if (!conn) return events.fail("network");
    const link = channel(data => {
      if (conn.open) conn.send(JSON.stringify(data));
    }, () => conn.close());
    conn.on("open", () => { if (!stopped) { online = true; events.link(link); } });
    conn.on("data", payload => {
      if (typeof payload !== "string" || payload.length > 32000) return link.close();
      try { link.receive(JSON.parse(payload)); } catch { link.close(); }
    });
    conn.on("close", () => link.close());
    conn.on("error", () => link.close());
  }
  peer.on("open", () => {
    if (stopped) return;
    if (host) { online = true; events.ready(); }
    else if (!online) bind(peer.connect(room, {reliable:true, serialization:"json"}));
  });
  peer.on("connection", conn => host ? bind(conn) : conn.close());
  peer.on("error", err => {
    if (stopped || (online && err.type !== "unavailable-id")) return;
    events.fail(err.type === "peer-unavailable" ? "missing" : err.type);
  });
  peer.on("disconnected", () => {
    if (stopped || !online || peer.destroyed) return;
    if (host) events.interrupted();
    clearTimeout(retry);
    retry = setTimeout(() => {
      if (!stopped && !peer.destroyed && peer.disconnected) peer.reconnect();
    }, 2500);
  });
  return () => { stopped = true; clearTimeout(retry); peer.destroy(); };
}

export function connect(code, host, events) {
  if (!validCode(code)) throw new Error("Invalid code.");
  return (local ? connectLan : connectCloud)(code, host, events);
}
