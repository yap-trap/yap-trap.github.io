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

// Extra public STUN servers help phones on mobile data find a direct route;
// the PeerJS relay (TURN) servers are the fallback when no direct route exists.
const ice = {iceServers: [
  {urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"]},
  {urls: "stun:stun.cloudflare.com:3478"},
  {urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"], username: "peerjs", credential: "peerjsp"}
]};

function connectCloud(code, host, events) {
  const room = "yap-trap-v1-" + code;
  const peer = new Peer(host ? room : undefined, {secure:true, debug:0, config:ice, pingInterval:4000});
  let stopped = false, retry, online = false;
  function bind(conn) {
    if (!conn) return events.fail("network");
    const link = channel(data => {
      if (conn.open) conn.send(JSON.stringify(data));
    }, () => conn.close());
    conn.on("open", () => {
      if (stopped) return;
      online = true;
      events.link(link);
      // Notice a dead connection in seconds rather than waiting for a timeout.
      const pc = conn.peerConnection;
      let lost;
      if (pc) pc.addEventListener("iceconnectionstatechange", () => {
        clearTimeout(lost);
        if (pc.iceConnectionState === "failed" || pc.iceConnectionState === "closed") link.close();
        if (pc.iceConnectionState === "disconnected") lost = setTimeout(() => link.close(), 3500);
      });
    });
    conn.on("data", payload => {
      // Only the screen limits message size: phones never send big messages.
      if (typeof payload !== "string" || (host && payload.length > 32000)) return link.close();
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
  // Losing the room service doesn't drop phones that are already connected,
  // but new phones can't join until the screen is back, so keep trying.
  peer.on("disconnected", () => {
    if (stopped || !online || peer.destroyed) return;
    if (host) events.interrupted();
    clearInterval(retry);
    retry = setInterval(() => {
      if (stopped || peer.destroyed) return clearInterval(retry);
      if (!peer.disconnected) { clearInterval(retry); if (host) events.ready(); return; }
      try { peer.reconnect(); } catch { /* Try again shortly. */ }
    }, 2000);
  });
  return () => { stopped = true; clearInterval(retry); peer.destroy(); };
}

export function connect(code, host, events) {
  if (!validCode(code)) throw new Error("Invalid code.");
  return (local ? connectLan : connectCloud)(code, host, events);
}
