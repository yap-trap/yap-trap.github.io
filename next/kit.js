import { fest, drift } from "./fest.js";
// Cut paper: the pieces everything on screen is made from.
export const C = { ink: "#16110f", white: "#fffdf6", red: "#ee3420", dark: "#2b0913", pink: "#ff5c9e", yellow: "#ffc61a", blue: "#1f4bff", mint: "#86e0cd", tongue: "#ff7f8e" };

export const rng = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff); };
export const pts = (a) => "M" + a.map((p) => p.map((n) => Math.round(n * 10) / 10).join(" ")).join("L") + "Z";
export const blob = (x, y, r, n = 9, seed = 1, sq = 1) => { const R = rng(seed + x * 3 + y * 7); return pts(Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + R() * 0.35, q = r * (0.88 + R() * 0.24); return [x + Math.cos(a) * q, y + Math.sin(a) * q * sq]; })); };

// a hand-snipped rectangle: long straight cuts that never quite line up
export function snip(w, h, seed = 1, k = 1) {
  const R = rng(seed), j = () => R() * 7 * k + 1, m = (a, b) => a + (b - a) * (0.3 + R() * 0.4);
  const a = [j(), j()], b = [w - j(), j()], c = [w - j(), h - j()], d = [j(), h - j()];
  const out = [a]; if (w > 220) out.push([m(a[0], b[0]), j() * 0.7]); out.push(b); if (h > 150) out.push([w - j() * 0.7, m(b[1], c[1])]);
  out.push(c); if (w > 220) out.push([m(d[0], c[0]), h - j() * 0.7]); out.push(d); return pts(out);
}
// torn edge along one side ("l" or "r")
export function torn(w, h, side, seed = 1) {
  const R = rng(seed), n = Math.max(5, Math.round(h / 13)), e = [];
  for (let i = 0; i <= n; i++) e.push([side === "r" ? w - 4 - R() * 15 : 4 + R() * 15, (h * i) / n]);
  return side === "r" ? pts([[2, 4], ...e, [4, h - 2]]) : pts([[w - 3, 2], [w - 1, h - 3], ...e.reverse()]);
}
let uid = 0;
/* A piece of paper with text on it. opts: x y w h r(otation) c(olour) ink size d(delay ms) in(entrance) cls seed tear data */
export function paper(text, o = {}) {
  const { x = 0, y = 0, w = 300, h = 100, r = 0, c = C.white, ink = C.ink, size = 60, d = 0, cls = "", seed = ++uid * 17, tear, pad = 16, ent = "drop", attr = "", extra = "", sh = 7, align = "center", tag = "div" } = o;
  const path = tear ? torn(w, h, tear, seed) : snip(w, h, seed, o.k ?? 1);
  return `<${tag} class="pp ${ent} ${cls}" ${attr} style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;--r:${r}deg;--d:${d}ms"><span class="pi">${c === "transparent" ? "" : `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><path d="${path}" transform="translate(${sh * 0.7} ${sh})" fill="#0b0204" opacity=".34"/><path class="face" d="${path}" fill="${c}"/><path d="${path}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6"/></svg>`}<span class="tx" data-fit="${size}" style="color:${ink};padding:${pad * 0.7}px ${pad}px;text-align:${align}">${text}</span>${extra}</span></${tag}>`;
}
export const word = (text, o = {}) => `<div class="wd ${o.ent ?? "pop"} ${o.cls || ""}" style="left:${o.x || 0}px;top:${o.y || 0}px;${o.w ? `width:${o.w}px;` : ""}${o.h ? `height:${o.h}px;` : ""}--r:${o.r || 0}deg;--d:${o.d || 0}ms;color:${o.c || C.ink};text-align:${o.align || "left"};font-size:${o.size || 60}px"${o.w && o.h ? ` data-fit="${o.size || 60}"` : ""}>${text}</div>`;

// letters each cut from their own scrap
export function scraps(text, { x = 0, y = 0, size = 150, d = 0, cols = [C.white, C.yellow, C.pink, C.mint], gap = 0, seed = 5, step = 60, cls = "" } = {}) {
  const R = rng(seed); let cx = 0, i = 0;
  const W = { I: 0.36, " ": 0.24, "!": 0.36, M: 0.74, W: 0.8 };
  return `<div class="wd ${cls}" style="left:${x}px;top:${y}px">` + [...text.toUpperCase()].map((ch) => {
    const w = size * (W[ch] ?? 0.55), h = size * 1.1, at = cx; cx += w + gap; if (ch === " ") return "";
    const rot = (R() - 0.5) * 9, dy = (R() - 0.5) * size * 0.1, c = cols[i % cols.length], p = snip(w + 8, h, seed + i * 3, size / 130), k = i++;
    return `<span class="pp slap" style="left:${at}px;top:${dy}px;width:${w + 8}px;height:${h}px;--r:${rot}deg;--d:${d + k * step}ms"><span class="pi"><svg viewBox="0 0 ${w + 8} ${h}" width="${w + 8}" height="${h}"><path d="${p}" transform="translate(5 8)" fill="#0b0204" opacity=".4"/><path d="${p}" fill="${c}"/></svg><b class="lt" style="font-size:${size * 0.94}px;line-height:${h}px">${k % 2 ? ch.toLowerCase() : ch}</b>${fest.on ? `<svg viewBox="0 0 ${w + 8} ${h}" width="${w + 8}" height="${h}">${drift(w + 8, size / 130, seed + i * 3)}</svg>` : ""}</span></span>`;
  }).join("") + `</div>`;
}

// ---- the trap: gums and square teeth ----
export function teethRow(n, x0, x1, len, dir, seed) {
  const R = rng(seed), w = (x1 - x0) / n; let s = "";
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w + 3 + R() * 4, b = a + w - 8 - R() * 5, l = len * (0.86 + R() * 0.2), k = () => (R() - 0.5) * 8;
    const q = pts([[a, 0], [b, 0], [b + k(), dir * l + k()], [(a + b) / 2, dir * (l + 5) + k()], [a + k(), dir * l + k()]]);
    s += `<path d="${q}" fill="${C.white}"/><path d="${pts([[b - w * 0.24, 0], [b, 0], [b + 1, dir * l * 0.96], [b - w * 0.17, dir * l * 0.96]])}" fill="url(#ht)" opacity=".55"/>`;
  }
  return s;
}
export function jaw(which, { w = 1280, gum = 330, tooth = 92, n = 10, seed = 3, col = C.red, cls = "" } = {}) {
  const top = which === "top", R = rng(seed), H = gum + tooth + 14, e = [];
  for (let i = 0; i <= n * 2; i++) e.push([(w * i) / (n * 2), (i % 2 ? 1 : 0) * 14 + R() * 7]);
  const y0 = top ? gum - 16 : tooth + 14 + 16;
  const edge = e.map(([x, y]) => [x, top ? y0 + y : y0 - y]);
  const body = pts(top ? [[-5, -5], [w + 5, -5], ...edge.reverse()] : [...edge, [w + 5, H + 5], [-5, H + 5]]);
  const lip = pts(top ? [[-5, y0 - 74], [w * 0.3, y0 - 66], [w * 0.7, y0 - 78], [w + 5, y0 - 70], ...edge] : [...edge, [w + 5, y0 + 70], [w * 0.6, y0 + 78], [w * 0.3, y0 + 64], [-5, y0 + 72]]);
  return `<svg class="jaw-${which} ${cls}" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}"><g transform="translate(0 ${top ? 12 : -12})" opacity=".34"><path d="${body}" fill="#0b0204"/><g transform="translate(0 ${top ? y0 - 6 : y0 + 6})">${teethRow(n, 0, w, tooth, top ? 1 : -1, seed).replace(/fill="[^"]+"/g, 'fill="#0b0204"').replace(/opacity="[^"]+"/g, "")}</g></g><g transform="translate(0 ${top ? y0 - 6 : y0 + 6})">${teethRow(n, 0, w, tooth, top ? 1 : -1, seed)}</g><path d="${body}" fill="${col}"/><path d="${lip}" fill="#0b0204" opacity=".13"/></svg>`;
}
export const DEFS = `<svg width="0" height="0" style="position:absolute"><defs><pattern id="ht" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><circle cx="3.5" cy="3.5" r="1.9" fill="#16110f"/></pattern><pattern id="htb" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="8" cy="8" r="4.6" fill="#16110f"/></pattern><clipPath id="mft"><path d="${"M46 120L54 70L84 36L121 26L158 36L188 70L196 120L188 197L54 197Z"}"/></clipPath><clipPath id="mfj"><path d="M54 194L188 194L172 236L142 258L121 262L100 258L70 236Z"/></clipPath></defs></svg>`;
// ink stamp
export const stamp = (text, o = {}) => `<div class="stamp ${o.cls || ""}" style="left:${o.x}px;top:${o.y}px;--r:${o.r ?? -9}deg;--d:${o.d || 0}ms;color:${o.c || C.red};font-size:${o.size || 90}px">${text}</div>`;

export function fit(root) {
  root.querySelectorAll("[data-fit]").forEach((el) => {
    let s = +el.dataset.fit; el.style.fontSize = s + "px";
    const inner = el.firstChild && el.childNodes.length === 1 && el.firstChild.nodeType === 1 ? el : el;
    let g = 0; while (g++ < 60 && s > 10 && (inner.scrollHeight > inner.clientHeight + 1 || inner.scrollWidth > inner.clientWidth + 1)) { s *= 0.95; el.style.fontSize = s + "px"; }
  });
}
