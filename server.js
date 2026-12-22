// Optional LAN server. The screen still runs the game, this only serves files
// and relays messages between each phone and its screen on a trusted network.
import {createServer} from "node:http";
import {networkInterfaces} from "node:os";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {resolve, extname} from "node:path";
import {execFile} from "node:child_process";
import {WebSocketServer} from "ws";
import {validCode} from "./src/game.js";

const addresses = () => Object.entries(networkInterfaces()).flatMap(([name, devices]) =>
  devices.filter(d => d.family === "IPv4" && !d.internal && !d.address.startsWith("169.254."))
    .map(d => ({name, address:d.address})))
  // Prefer the real Wi-Fi/Ethernet adapter over VPNs (Tailscale uses 100.64.0.0/10) and virtual switches.
  .sort((a,b) => rank(a) - rank(b))
  .map(d => d.address);

function rank({name, address}) {
  const [x, y] = address.split(".").map(Number);
  const virtual = /virtual|vethernet|wsl|vpn|docker|hyper-v|tailscale|zerotier|hamachi|vmware|vbox|loopback|bluetooth/i.test(name);
  const cgnat = x === 100 && y >= 64 && y < 128;
  const lan = x === 192 && y === 168 || x === 10 || x === 172 && y >= 16 && y < 32;
  return (virtual ? 4 : 0) + (cgnat ? 2 : 0) + (lan ? 0 : 1);
}

export function createLanServer(folder = "./docs") {
  const rooms = new Map();
  const types = {".mp3":"audio/mpeg", ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".svg":"image/svg+xml",
    ".png":"image/png", ".webp":"image/webp", ".jpg":"image/jpeg", ".webmanifest":"application/manifest+json", ".woff2":"font/woff2", ".txt":"text/plain"};
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, "http://local").pathname;
      const file = path === "/" ? "/index.html" : path;
      const mime = types[extname(file)];
      if (!/^\/((assets|voice)\/)?[\w.-]+$/.test(file) || !mime) throw new Error();
      let data = await readFile(new URL(folder + file, import.meta.url));
      if (file === "/index.html" && !process.env.STATIC_PREVIEW) {
        const addr = addresses()[0] || "127.0.0.1";
        data = data.toString().replace("<head>", '<head><meta name="lan" content="' + addr + '">');
      }
      res.writeHead(200, {"Content-Type": mime, "Cache-Control":"no-store"});
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });

  const relay = new WebSocketServer({server, maxPayload: 65536});
  relay.on("connection", (socket,req) => {
    if (req.headers.origin !== "http://" + req.headers.host) return socket.close();
    const [,role,code] = req.url.split("/");
    if (!validCode(code)) return socket.close();
    const send = (s, packet) => { if (s?.readyState === 1) s.send(JSON.stringify(packet)); };
    const listen = fn => socket.on("message", msg => {
      try { fn(JSON.parse(msg.toString())); } catch { socket.close(); }
    });
    if (role === "screen") {
      if (rooms.has(code)) return socket.close(4001);
      const room = {screen:socket, clients:new Map(), sequence:0};
      rooms.set(code, room);
      listen(({to, data, drop}) => {
        const client = room.clients.get(to);
        if (drop) client?.close();
        else send(client, data);
      });
      socket.on("close", () => {
        rooms.delete(code);
        for (const client of room.clients.values()) client.close();
      });
      send(socket, {type:"ready"});
    } else if (role === "phone" && rooms.has(code)) {
      const room = rooms.get(code);
      if (room.clients.size >= 32) return socket.close(4002);
      const from = ++room.sequence;
      room.clients.set(from, socket);
      send(room.screen, {type:"link",from});
      listen(data => send(room.screen, {type:"message",from,data}));
      socket.on("close", () => {
        room.clients.delete(from);
        send(room.screen, {type:"drop",from});
      });
    } else socket.close(4004);
  });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4310);
  // --next plays the round being built in next/ instead of the live game in docs/.
  const server = createLanServer(process.argv.includes("--next") ? "./next/dist" : undefined);
  server.on("error", err => console.error(err.code === "EADDRINUSE" ? "Port in use. Close the other game window first." : err.message));
  server.listen(port, "0.0.0.0", () => {
    console.log("Yap Trap! Leave this window open while you play.");
    for (const host of ["localhost", ...addresses()]) console.log("  http://" + host + ":" + port + "/");
    if (process.argv.includes("--open")) execFile("rundll32.exe", ["url.dll,FileProtocolHandler", "http://localhost:" + port + "/"]);
  });
}
