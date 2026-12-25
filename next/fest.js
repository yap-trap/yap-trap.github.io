// Christmas, cut from the same paper. Everything here disappears when it's switched off.
import { C, pts, blob, rng } from "./kit.js";
export const fest = { on: false };
// On by itself in December. Whatever somebody picks on the menu counts until the month is over.
const month = (d = new Date()) => d.getFullYear() + "-" + (d.getMonth() + 1);
export const season = (kept) => (Array.isArray(kept) && kept[0] === month() ? !!kept[1] : new Date().getMonth() === 11), pick = (on) => [month(), on];
// a folded and snipped snowflake: one arm, mirrored and turned six times
const CUTS = [
  [[[0, 1], [7, 0.84], [12, 0.88], [15, 0.6], [22, 0.66], [30, 0.4]], [[[0, 0.8], [7, 0.66], [0, 0.5], [-7, 0.66]], [[0, 0.4], [14, 0.24], [0, 0.14], [-14, 0.24]]]],
  [[[0, 0.98], [10, 0.98], [9, 0.76], [19, 0.8], [18, 0.56], [30, 0.5]], [[[0, 0.84], [6, 0.7], [-6, 0.7]], [[0, 0.58], [12, 0.44], [0, 0.26], [-12, 0.44]]]],
  [[[0, 1], [13, 0.78], [8, 0.68], [20, 0.62], [30, 0.72]], [[[0, 0.82], [8, 0.7], [0, 0.54], [-8, 0.7]], [[30, 0.6], [36, 0.42], [30, 0.24], [24, 0.42]]]],
];
export function flake(kind, seed = 1) { const [arm, holes] = CUTS[kind % 3], R = rng(seed), p = ([d, r]) => { const a = (d * Math.PI) / 180, q = r * 50 * (0.97 + R() * 0.06); return [Math.sin(a) * q, -Math.cos(a) * q]; }; const out = []; let h = ""; for (let i = 0; i < 6; i++) { const t = i * 60; for (const [d, r] of arm) out.push(p([t + d, r])); for (const [d, r] of [...arm].reverse().slice(1, -1)) out.push(p([t + 60 - d, r])); for (const q of holes) h += pts(q.map(([d, r]) => p([t + d, r]))); } return pts(out) + h; }
const one = (k, s, seed, c, sh) => `<svg width="${s}" height="${s}" viewBox="-56 -56 112 112">${sh ? `<path d="${flake(k, seed)}" fill="#0b0204" opacity=".3" fill-rule="evenodd" transform="translate(4 6)"/>` : ""}<path d="${flake(k, seed)}" fill="${c}" fill-rule="evenodd"/></svg>`;
export const icon = (s = 30, c = C.white) => one(0, s, 3, c, false);
// far flakes are big and faint, near ones small, so nothing on top gets harder to read. gap: how much of the middle to leave empty
export function snow(w = 1280, h = 720, gap = 0, far = 7, near = 11, seed = 8) {
  if (!fest.on) return "";
  const R = rng(seed); let s = ""; for (let i = 0; i < far + near; i++) { const big = i < far, z = big ? 120 + R() * 90 : 26 + R() * 30, k = big ? far : near, c = ((i % k) + 0.15 + R() * 0.7) * ((w - gap) / k), side = (w - gap) / 2, m = z / 2 + 34, x = (!gap ? c : c < side ? Math.min(c, side - m) : Math.max(c, side + m) + gap) - z / 2, t = big ? 34 + R() * 12 : 17 + R() * 10; s += `<div class="fl ${big ? "far" : "near"}" style="left:${x.toFixed(0)}px;--fall:${h + 260}px;--t:${t.toFixed(1)}s;--w:-${(R() * t).toFixed(1)}s;--sway:${(R() * 60 - 30).toFixed(0)}px">${one(i, z, i + 2, C.white, !big)}</div>`; }
  return `<div class="snow">${s}</div>`;
}
const bulbs = () => [C.red, C.yellow, "#1f4bff", C.pink, "#1c9a4b"];
export function lights(w = 1280, n = 21, spans = 5) {
  if (!fest.on) return "";
  const BULB = bulbs(), y = (x) => { const u = ((x / w) * spans) % 1; return 2 + 13 * 4 * u * (1 - u); }; let d = `M-4 ${y(0)}`, s = ""; for (let x = 8; x <= w + 8; x += 8) d += `L${x} ${y(Math.min(x, w - 0.1)).toFixed(1)}`;
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) * w) / n, t = y(x), c = BULB[i % 5], r = ((i * 37) % 17) - 8, body = pts([[-8, 8], [8, 7], [12, 20], [7, 32], [0, 39], [-7, 32], [-12, 19]]); s += `<g transform="translate(${x.toFixed(1)} ${t.toFixed(1)}) rotate(${r}) scale(.74)"><path class="glow" style="--k:${i % 3}" d="${blob(0, 22, 27, 11, i + 2)}" fill="${C.white}"/><path d="${body}" fill="#0b0204" opacity=".34" transform="translate(3 5)"/><path d="${body}" fill="${c}" stroke="${C.white}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-4 14L-6 22L-3 28" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/><path d="M-7 -3L7 -4L8 9L-8 10Z" fill="${C.ink}"/></g>`; }
  return `<svg class="lights" width="${w}" height="80" viewBox="0 0 ${w} 80"><path d="${d}" fill="none" stroke="#0b0204" stroke-width="7" opacity=".3" transform="translate(3 5)"/><path d="${d}" fill="none" stroke="#16110f" stroke-width="5"/>${s}</svg>`;
}
// a little drift along the top edge of a piece of paper
export function drift(w, k, seed = 1) { const R = rng(seed + 40), n = Math.max(3, Math.round(w / (k * 24))), top = [], low = []; for (let i = 0; i <= n; i++) { const x = -5 * k + ((w + 10 * k) * i) / n, e = i === 0 || i === n; top.push([x, e ? 5 * k : -(8 + R() * 7) * k]); low.push([x, e ? 9 * k : (i % 2 ? 2 + R() * 4 : 8 + R() * 6) * k]); } const d = pts([...top, ...low.reverse()]); return `<path d="${d}" fill="#0b0204" opacity=".26" transform="translate(${2 * k} ${5 * k})"/><path d="${d}" fill="#fff"/><path d="${d}" fill="none" stroke="#bcd6ea" stroke-width="${1.8 * k}"/>`; }
