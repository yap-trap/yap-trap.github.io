// Cuts a photo or a drawing into a puppet: a top half and a jaw with a white paper edge. All of it happens in this browser tab.
import { C, pts, blob } from "./kit.js";
export const SW = 720, SH = 880; // size of the source picture the person traced or drew on
const K = 3, OW = 240 * K, OH = 310 * K;
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: true })]; };
const ring = (g, img, r, n = 28) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.drawImage(img, Math.cos(a) * r, Math.sin(a) * r); } };
const tint = (img, col) => { const [c, g] = canvas(img.width, img.height); g.drawImage(img, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); return c; };

// a loose finger line becomes straight scissor cuts
export function scissor(points, step = 34) { const out = []; for (const p of points) { const q = out.at(-1); if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= step) out.push(p); } return out; }
export const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2);
export function traced(points) { const [m, g] = canvas(SW, SH); g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill("nonzero"); return m; }
// everything a drawing encloses, plus a little paper around it
export function around(src) {
  const [m, g] = canvas(SW, SH); ring(g, src, 9, 20); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, SW, SH), a = d.data, seen = new Uint8Array(SW * SH), st = [];
  const push = (i) => { if (!seen[i] && a[i * 4 + 3] < 60) { seen[i] = 1; st.push(i); } };
  for (let x = 0; x < SW; x++) push(x), push((SH - 1) * SW + x); for (let y = 0; y < SH; y++) push(y * SW), push(y * SW + SW - 1);
  while (st.length) { const i = st.pop(), x = i % SW; if (x) push(i - 1); if (x < SW - 1) push(i + 1); if (i >= SW) push(i - SW); if (i < SW * (SH - 1)) push(i + SW); }
  for (let i = 0; i < seen.length; i++) { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 0; a[i * 4 + 3] = seen[i] ? 0 : 255; }
  g.putImageData(d, 0, 0); return m;
}
export function box(mask) {
  const a = mask.getContext("2d").getImageData(0, 0, SW, SH).data; let x0 = SW, y0 = SH, x1 = -1, y1 = -1;
  for (let y = 0; y < SH; y += 2) for (let x = 0; x < SW; x += 2) if (a[(y * SW + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}
export function span(mask, y) { const a = mask.getContext("2d").getImageData(0, Math.max(0, Math.min(SH - 1, Math.round(y))), SW, 1).data; let l = SW, r = 0; for (let x = 0; x < SW; x++) if (a[x * 4 + 3] > 40) { l = Math.min(l, x); r = x; } return r ? [l, r] : null; }

export function snip(src, mask, { y, x1, x2 }, paper) {
  const b = box(mask), s = Math.min((208 * K) / (b.x1 - b.x0), (240 * K) / (b.y1 - b.y0)), cx = (b.x0 + b.x1) / 2;
  const X = (x) => (x - cx) * s + 121 * K, Y = (v) => (v - b.y1) * s + 262 * K, my = Y(y), [l, r] = span(mask, y) || [x1, x2], jl = X(Math.max(x1, l)), jr = X(Math.min(x2, r));
  const lay = (img) => { const [c, g] = canvas(OW, OH); g.drawImage(img, X(0), Y(0), SW * s, SH * s); return c; }, M = lay(mask), pic = lay(src);
  // when the handles reach both edges, the whole lower face swings; otherwise only the part between them
  const wide = x1 <= l + 6 && x2 >= r - 6, L = wide ? -9 : jl, R = wide ? OW + 9 : jr;
  const part = (jaw) => {
    const [p, g] = canvas(OW, OH); g.drawImage(M, 0, 0); g.globalCompositeOperation = "destination-in"; g.beginPath();
    if (jaw) g.rect(L, my, R - L, OH); else { g.rect(0, 0, OW, my); if (!wide) { g.rect(0, my - 1, L, OH); g.rect(R, my - 1, OW - R, OH); } } g.fill();
    const [o, q] = canvas(OW, OH); ring(q, tint(p, C.white), (jaw && !wide ? 2.6 : 7.5) * K); if (!jaw && !wide) q.clearRect(L, my + 6 * K, R - L, OH); if (jaw && !wide) { const [c, z] = canvas(OW, OH); ring(z, tint(p, C.white), 7.5 * K); z.clearRect(0, 0, OW, Y(b.y1) - 6 * K); q.drawImage(c, 0, 0); } if (paper) q.drawImage(tint(p, C.white), 0, 0);
    const [f, h] = canvas(OW, OH); h.drawImage(pic, 0, 0); h.globalCompositeOperation = "destination-in"; h.drawImage(p, 0, 0); q.drawImage(f, 0, 0); return o;
  };
  const top = part(0), jaw = part(1), [sh, g] = canvas(OW, OH); ring(g, tint(M, "#0b0204"), 7.5 * K); g.drawImage(tint(M, "#0b0204"), 0, 0);
  const url = (c) => c.toDataURL("image/webp", 0.9); return { wide, top: url(top), jaw: url(jaw), shadow: url(sh), my: my / K, x1: jl / K, x2: jr / K };
}
const im = (href) => `<image href="${href}" width="240" height="310" preserveAspectRatio="none"/>`;
export function cutout(g, o = {}) {
  const { w = 200, open = 0, yap, cls = "", color = "#ffc928", flip } = o, body = pts([[18, 304], [28, 268], [80, 246], [162, 246], [212, 268], [224, 304]]), a = g.x1 + 5, b = g.x2 - 5, n = Math.max(3, Math.round((b - a) / 16)), tw = (b - a) / n, m = g.my;
  const teeth = Array.from({ length: n }, (_, i) => `<path d="${pts([[a + i * tw + 1, m - 2], [a + (i + 1) * tw - 1, m - 2], [a + (i + 1) * tw - 2, m + 10 + (i % 2)], [a + i * tw + 2, m + 10]])}" fill="${C.white}"/>`).join("");
  return `<svg class="pup ${yap ? "yap" : ""} ${cls}" width="${w}" height="${(w * 310) / 240}" viewBox="0 0 240 310" style="--o:${open * 34}px;${flip ? "scale:-1 1;" : ""}${o.style || ""}">
  <g transform="translate(7 9)" opacity=".32"><path d="${body}" fill="#0b0204" stroke="#0b0204" stroke-width="15"/>${im(g.shadow)}</g><path d="${body}" fill="${C.white}" stroke="${C.white}" stroke-width="15" stroke-linejoin="round"/><path d="${body}" fill="${color}"/><path d="${pts([[162, 246], [212, 268], [224, 304], [150, 304]])}" fill="url(#ht)" opacity=".35"/>
  <g class="jaw"><g class="jm"><path d="${pts([[a, m - 42], [b, m - 42], [b, m + 6], [a, m + 6]])}" fill="#3a0a12"/><path d="${blob((a + b) / 2, m - 1, Math.min(24, (b - a) / 3), 8, 2, 0.5)}" fill="${C.tongue}"/></g></g>${teeth}${g.wide ? "" : im(g.top)}<g class="jaw"><g class="jm">${im(g.jaw)}</g></g>${g.wide ? im(g.top) : ""}</svg>`;
}

// ---- sending a puppet from the phone to the TV, and only there
export function shrink(src, kind) { const w = 540, [c, g] = canvas(w, (w * SH) / SW); g.drawImage(src, 0, 0, c.width, c.height); return kind === "photo" ? c.toDataURL("image/jpeg", 0.74) : c.toDataURL("image/png"); }
export async function rebuild(look) { const i = new Image(); i.src = look.img; await i.decode(); const [c, g] = canvas(SW, SH); g.drawImage(i, 0, 0, SW, SH); return snip(c, look.k === "photo" ? traced(look.pts) : around(c), look.cut, look.k === "draw"); }
