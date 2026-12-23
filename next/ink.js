// Finger drawings: a list of strokes in a 400 by 300 box, so the TV can play them back line by line.
export const PENS = ["#17130f", "#e8321f", "#1f5bff", "#f7b500", "#1c9a4b", "#ff6fae", "#8a4a22"], NIBS = [5, 11, 24], MAXSTROKES = 90, MAXPOINTS = 2400;
const n = (v, m) => Number.isFinite(v) && v >= -20 && v <= m + 20;
// stroke = [pen, nib, x, y, x, y, ...] in whole numbers, which keeps a drawing small enough to send in one go
export function cleanInk(list) {
  if (!Array.isArray(list) || !list.length || list.length > MAXSTROKES) return null; let total = 0; const out = [];
  for (const s of list) { if (!Array.isArray(s) || s.length < 4 || s.length % 2 || !PENS[s[0]] || !NIBS[s[1]]) return null; total += (s.length - 2) / 2; if (total > MAXPOINTS) return null; for (let i = 2; i < s.length; i += 2) if (!n(s[i], 400) || !n(s[i + 1], 300)) return null; out.push(s.map(Math.round)); }
  return out;
}
export function path(s) { const p = []; for (let i = 2; i < s.length; i += 2) p.push([s[i], s[i + 1]]); if (p.length === 1) return `M${p[0].join(" ")}l.1 .1`; let d = `M${p[0].join(" ")}`; for (let i = 1; i < p.length - 1; i++) d += `Q${p[i].join(" ")} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`; return d + `L${p.at(-1).join(" ")}`; }
const long = (s) => { let l = 14; for (let i = 4; i < s.length; i += 2) l += Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]); return l; };
export const line = (s, dur = 0, wait = 0) => `<path d="${path(s)}" fill="none" stroke="${PENS[s[0]]}" stroke-width="${NIBS[s[1]]}" stroke-linecap="round" stroke-linejoin="round"${dur ? ` pathLength="1" class="inkline" style="--t:${Math.round(dur)}ms;--w:${Math.round(wait)}ms"` : ""}/>`;
// play = how many milliseconds the whole drawing takes to draw itself
export function inkSVG(strokes, { play = 0, delay = 0 } = {}) { const all = strokes.reduce((a, s) => a + long(s), 0) || 1; let w = delay; return `<svg class="ink" viewBox="0 0 400 300" width="100%" style="display:block">${strokes.map((s) => { const t = play ? Math.max(60, (long(s) / all) * play) : 0, h = line(s, t, w); w += t; return h; }).join("")}</svg>`; }

// ---- what a pretend player draws: a wobbly person, plus whatever they can spot in the words
const el = (c, w, x, y, rx, ry = rx, from = -1.4, turn = 6.6) => { const p = [c, w]; for (let i = 0; i <= 16; i++) { const a = from + (i / 16) * turn; p.push(x + Math.cos(a) * rx, y + Math.sin(a) * ry); } return p; }, zig = (c, w, x, y, W, H, k) => { const p = [c, w]; for (let i = 0; i <= k; i++) p.push(x + (W * i) / k, y + (i % 2 ? H : 0)); return p; };
const PROPS = [
  [/cake|cupcake|pizza|pancake|cookie|toast|cereal|bread|burger/, [zig(5, 1, 262, 150, 90, 14, 9), [0, 0, 258, 160, 262, 214, 350, 212, 356, 158], [3, 1, 306, 146, 306, 116], [1, 1, 306, 108]]],
  [/dog|cat|walrus|deer|cow|frog|goose|geese|bird|duck|crab|fish/, [el(6, 0, 300, 190, 44, 24), el(6, 0, 350, 158, 18, 16), [0, 1, 354, 154], [6, 0, 272, 210, 270, 240], [6, 0, 322, 212, 324, 240], [6, 0, 258, 182, 238, 158, 246, 142], [3, 0, 367, 160, 388, 166, 366, 170]]],
  [/car|bus|truck|van|train|coaster|kayak|boat|bike|cart/, [[1, 1, 236, 206, 240, 168, 274, 164, 290, 136, 344, 136, 356, 166, 386, 172, 384, 208, 236, 206], el(0, 0, 268, 212, 16), el(0, 0, 352, 212, 16)]],
  [/house|door|garage|closet|room|home|wedding|school|hotel/, [[0, 0, 250, 236, 250, 140, 374, 138, 376, 236], [1, 1, 238, 142, 310, 78, 388, 140], [6, 0, 296, 236, 296, 178, 330, 178, 330, 236]]],
  [/sing|song|jingle|piano|drum|holiday|alphabet|commercial/, [[0, 0, 270, 200, 272, 120, 330, 108, 330, 186], el(0, 1, 260, 204, 10, 8), el(0, 1, 320, 190, 10, 8), [2, 0, 356, 90, 370, 70, 378, 96]]],
  [/bed|asleep|couch|chair|pillow|blanket|mattress|sheet|swing/, [[6, 1, 236, 236, 236, 160], [6, 1, 236, 204, 386, 204, 386, 236], [2, 1, 250, 194, 372, 192], [2, 0, 330, 120, 352, 120, 330, 144, 352, 144]]],
  [/water|pool|bath|sink|soup|paint|toilet|hose|fish tank|shower/, [zig(2, 1, 232, 196, 150, 18, 9), zig(2, 1, 236, 224, 146, 16, 9), [2, 0, 300, 110, 290, 134, 300, 146, 312, 134, 300, 110]]],
  [/fire|boom|microwave|stove|oven|cook|smell|smoke/, [[1, 1, 276, 236, 262, 190, 290, 160, 292, 120, 322, 158, 350, 146, 352, 206, 330, 236], [3, 1, 296, 232, 296, 198, 316, 176, 326, 214]]],
];
export function doodle(text, rand = Math.random) {
  const j = () => (rand() - 0.5) * 9, x = 128 + j(), shirt = Math.floor(rand() * 6) + 1, up = rand() > 0.5, out = [el(0, 0, x, 92, 31, 34), [0, 0, x - 11, 86], [0, 0, x + 12, 86], up ? [1, 0, x - 14, 106, x, 100, x + 15, 107] : [1, 0, x - 14, 102, x, 112, x + 15, 101], zig(shirt === 1 ? 6 : 1, 0, x - 26, 56, 52, -16, 7), [shirt, 1, x, 128, x + j(), 200], [0, 0, x, 146, x - 46, 122 + j() * 3], [0, 0, x, 146, x + 48, 118 + j() * 3], [0, 0, x, 200, x - 26, 250], [0, 0, x, 200, x + 28, 250], [4, 1, 14, 262, 120, 258 + j(), 250, 264, 388, 258]];
  const hit = PROPS.find(([r]) => r.test(text.toLowerCase())); out.push(...(hit ? hit[1] : [[1, 2, 300, 96, 326, 92, 330, 122, 304, 146, 304, 166], [1, 2, 304, 206]]).map((s) => [...s])); if (rand() > 0.5) out.push([1, 0, 196, 80, 222, 96], [1, 0, 200, 104, 226, 108], [1, 0, 204, 56, 222, 74]);
  return cleanInk(out);
}
