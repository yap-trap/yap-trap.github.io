// A paper face built from pieces. Every piece fits every other piece; nothing is tied to age or gender.
import { C, pts, blob, torn } from "./kit.js";

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const lum = (c) => { const [r, g, b] = hex(c); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };

export const SKIN = ["#472b21", "#5a3627", "#6c402b", "#7d482c", "#985b38", "#b07147", "#c68b5f", "#d6a078", "#e4b48e", "#efc7a6", "#f6d6be", "#f9e4d7", "#c9a877", "#7cc4ee", "#8ccf68", "#ff9ac0"];
export const HAIRC = ["#17110f", "#35201a", "#5b3422", "#7c2a1a", "#c05a24", "#b0854a", "#e9c86f", "#8d929b", "#d3d8df", "#f7f3ea", "#1f5bff", "#ff5c9e", "#1c9a4b"];
export const CLOTH = ["#ee3420", "#ff7a1a", "#ffc61a", "#1c9a4b", "#12a5a0", "#1f4bff", "#7a4a2a", "#ff5c9e", "#f4efe4", "#8d929b", "#17110f"];
export const EYEC = ["#16110f", "#5b3216", "#8a6a2c", "#3f7a45", "#2f74c4", "#7b8794"];
export const LIPC = ["", "#c51f3a", "#8e1f45", "#e8568a", "#d9643a", "#5a1c2c", "#17110f"];

const mir = (a) => a.map(([x, y]) => [242 - x, y]).reverse();
const HEAD = {
  oval:   { top: [[66, 98], [84, 74], [121, 66], [158, 74], [176, 98], [181, 150], [171, 197], [71, 197], [61, 150]], jaw: [[71, 194], [171, 194], [165, 222], [145, 243], [121, 250], [97, 243], [77, 222]] },
  round:  { top: [[60, 106], [81, 79], [121, 69], [161, 79], [182, 106], [189, 154], [179, 197], [63, 197], [53, 154]], jaw: [[63, 194], [179, 194], [169, 222], [147, 238], [121, 243], [95, 238], [73, 222]] },
  long:   { top: [[74, 88], [91, 65], [121, 57], [151, 65], [168, 88], [171, 148], [163, 197], [79, 197], [71, 148]], jaw: [[79, 194], [163, 194], [153, 238], [137, 258], [121, 263], [105, 258], [89, 238]] },
  square: { top: [[60, 92], [79, 72], [121, 66], [163, 72], [182, 92], [185, 146], [179, 197], [63, 197], [57, 146]], jaw: [[63, 194], [179, 194], [177, 229], [157, 253], [121, 258], [85, 253], [65, 229]] },
  heart:  { top: [[59, 98], [82, 74], [121, 66], [160, 74], [183, 98], [180, 146], [163, 197], [79, 197], [62, 146]], jaw: [[79, 194], [163, 194], [147, 226], [133, 245], [121, 251], [109, 245], [95, 226]] },
  full:   { top: [[52, 106], [75, 80], [121, 69], [167, 80], [190, 106], [200, 158], [193, 197], [49, 197], [42, 158]], jaw: [[49, 194], [193, 194], [188, 228], [160, 253], [121, 260], [82, 253], [54, 228]], chin: true },
};
const poly = (a, f, x = "") => `<path d="${typeof a === "string" ? a : pts(a)}" fill="${f}" ${x}/>`;
const line = (d, w = 5, c = C.ink) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const both = (a) => [pts(a), pts(mir(a))];
const arc = (cx, cy, r, a0, a1, n, b, s = 1) => Array.from({ length: n }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / (n - 1)) * Math.PI) / 180; return blob(cx + Math.cos(a) * r, cy + Math.sin(a) * r, b, 9, i * 5 + s); });
const strand = (x, y0, y1, w, k = 0) => pts([[x - w / 2, y0], [x + w / 2, y0 + 2], [x + w / 2 + k, (y0 + y1) / 2], [x + w / 2 - 1, y1 - 5], [x, y1], [x - w / 2 + 1, y1 - 4], [x - w / 2 + k, (y0 + y1) / 2]]);
const lock = (x0, y0, xm, ym, x1, y1, w) => pts([[x0 - w / 2, y0], [x0 + w / 2, y0], [xm + w / 2, ym], [x1 + w / 2, y1 - 6], [x1, y1], [x1 - w / 2, y1 - 4], [xm - w / 2, ym]]);
const fall = (n, y1, w, wob = 10) => { const out = []; for (let i = 0; i < n; i++) { const f = i / (n - 1), x = 92 - f * 24, m = 74 - f * 32, e = 72 - f * 36, y = y1 + ((i * 7) % 3) * wob - f * 8; out.push(lock(x, 48 + f * 10, m, 96 + f * 10, e, y, w), lock(242 - x, 48 + f * 10, 242 - m, 96 + f * 10, 242 - e, y + 5, w)); } return out; };
const plait = (x, y0, n, w = 15) => Array.from({ length: n }, (_, i) => pts([[x - w * 0.9, y0 + i * 17 + 4], [x, y0 + i * 17 - 4], [x + w * 0.9, y0 + i * 17 + 4], [x + w * 0.6, y0 + i * 17 + 17], [x, y0 + i * 17 + 23], [x - w * 0.6, y0 + i * 17 + 17]]));
const CAP = [[56, 122], [56, 84], [80, 58], [121, 50], [162, 58], [186, 84], [186, 122], [175, 98], [150, 86], [121, 82], [92, 86], [67, 98]];
const PART = [[56, 130], [55, 86], [78, 56], [121, 47], [122, 72], [98, 88], [76, 112], [66, 132]];
// back = behind the face, front = over the forehead, ears = are they showing, lines = ink or skin details
export const HAIR = {
  none: { n: "None", back: [], front: [], ears: 1 },
  thin: { n: "Thinning", back: [[56, 122, 14], [54, 142, 16], [58, 160, 11], [186, 122, 14], [188, 142, 16], [184, 160, 11]].map((b, i) => blob(...b, 8, i)), front: [], wisps: 1, ears: 1 },
  receding: { n: "Receding", back: [], front: [pts([[56, 124], [57, 84], [82, 60], [121, 52], [160, 60], [185, 84], [186, 124], [176, 94], [152, 74], [137, 90], [121, 95], [105, 90], [90, 74], [66, 94]])], ears: 1 },
  buzz: { n: "Buzzed", back: [], front: [pts([[59, 114], [61, 84], [84, 63], [121, 55], [158, 63], [181, 84], [183, 114], [172, 97], [121, 88], [70, 97]])], ears: 1, dots: 1 },
  short: { n: "Side part", back: [], front: [pts([[55, 122], [52, 80], [76, 48], [128, 39], [172, 50], [190, 82], [187, 122], [177, 98], [140, 90], [95, 72], [80, 92], [67, 102]])], ears: 1 },
  spiky: { n: "Spiky", back: [], front: [pts([[54, 124], [46, 84], [62, 80], [58, 50], [82, 58], [92, 30], [112, 50], [132, 26], [142, 52], [168, 36], [170, 64], [194, 68], [184, 92], [188, 124], [174, 100], [152, 96], [138, 84], [120, 98], [104, 84], [88, 98], [68, 102]])], ears: 1 },
  pixie: { n: "Pixie", back: [], front: [pts([[56, 158], [50, 96], [68, 56], [116, 40], [168, 52], [192, 92], [186, 156], [176, 112], [156, 88], [120, 112], [98, 118], [78, 114], [66, 134]])], ears: 0 },
  flat: { n: "Flat top", back: [], front: [pts([[56, 114], [48, 58], [66, 34], [124, 27], [178, 33], [194, 56], [186, 114], [173, 94], [121, 89], [69, 94]])], ears: 1 },
  crop: { n: "Short coils", back: arc(121, 118, 58, 186, 354, 13, 14), front: arc(121, 122, 44, 200, 340, 9, 13, 3), ears: 1 },
  afro: { n: "Afro", back: [blob(121, 100, 80, 14, 4), ...arc(121, 104, 72, 150, 390, 15, 27)], front: arc(121, 128, 54, 194, 346, 10, 15, 7), ears: 0 },
  curls: { n: "Curly", back: arc(121, 106, 58, 160, 380, 12, 28), front: [...arc(121, 118, 44, 200, 340, 7, 22, 9)], ears: 0 },
  curlsLong: { n: "Long curls", back: [...arc(121, 106, 60, 150, 390, 13, 28), ...[[44, 180, 27], [42, 214, 27], [56, 244, 25], [198, 180, 27], [200, 214, 27], [186, 244, 25]].map((b, i) => blob(...b, 10, i))], front: arc(121, 120, 46, 198, 342, 8, 19, 9), ears: 0 },
  puffs: { n: "Two puffs", back: [blob(44, 70, 42, 12, 71), blob(198, 70, 42, 12, 72)], front: both(PART), ears: 1, ties: [[66, 88], [176, 88]] },
  cornrows: { n: "Cornrows", back: [...plait(58, 170, 3, 9), ...plait(184, 170, 3, 9)], front: [pts(CAP)], ears: 1, rows: 1 },
  braidsLong: { n: "Long braids", back: [pts([[60, 190], [50, 100], [72, 56], [121, 40], [170, 56], [192, 100], [182, 190]]), ...fall(5, 250, 13)], front: both(PART), ears: 0, part: 1, beads: 1 },
  locs: { n: "Locs", back: [pts([[62, 170], [50, 100], [72, 54], [121, 38], [170, 54], [192, 100], [180, 170]]), ...fall(4, 206, 19, 7)], front: both(PART), ears: 0, part: 1 },
  braids2: { n: "Two braids", back: [...plait(44, 158, 6), ...plait(198, 158, 6)], front: both(PART), ears: 1, tie2: [[44, 262], [198, 262]] },
  bun: { n: "Bun", back: [blob(121, 34, 30, 11, 5)], front: [pts(CAP)], ears: 1 },
  pony: { n: "Ponytail", back: [pts([[158, 40], [198, 46], [222, 88], [224, 150], [208, 216], [200, 150], [186, 96]])], front: [pts(CAP)], ears: 1, ties: [[178, 58]] },
  bob: { n: "Bob", back: [pts([[52, 220], [40, 130], [54, 68], [92, 38], [146, 34], [188, 64], [202, 130], [190, 220], [158, 214], [84, 214]])], front: [pts([[54, 136], [57, 74], [92, 46], [146, 44], [185, 72], [188, 136], [173, 108], [150, 116], [134, 106], [114, 117], [98, 107], [78, 118], [68, 110]])], ears: 0 },
  long: { n: "Long", back: [pts([[50, 268], [38, 200], [42, 112], [62, 60], [121, 34], [180, 60], [200, 112], [204, 200], [192, 268], [160, 262], [82, 262]])], front: both([[54, 176], [50, 96], [74, 56], [121, 44], [122, 70], [96, 92], [76, 122], [68, 172]]), ears: 0 },
  longBangs: { n: "Long, bangs", back: [pts([[50, 268], [38, 200], [42, 112], [62, 60], [121, 34], [180, 60], [200, 112], [204, 200], [192, 268], [160, 262], [82, 262]])], front: [pts([[54, 170], [50, 92], [76, 52], [121, 42], [166, 52], [192, 92], [188, 170], [176, 116], [148, 114], [121, 117], [94, 114], [66, 116]])], ears: 0 },
  wavy: { n: "Wavy", back: [pts([[46, 256], [30, 214], [44, 176], [34, 132], [52, 72], [92, 38], [150, 36], [190, 72], [208, 132], [198, 176], [212, 214], [196, 256], [164, 246], [78, 246]])], front: [pts([[56, 160], [48, 112], [58, 68], [100, 42], [156, 46], [190, 84], [196, 122], [186, 162], [178, 118], [154, 92], [112, 70], [88, 98], [70, 116]])], ears: 0 },
  mohawk: { n: "Mohawk", back: [pts([[94, 84], [84, 34], [104, 42], [110, 8], [126, 32], [144, 10], [144, 42], [162, 36], [148, 84]])], front: [pts([[98, 92], [96, 56], [121, 46], [146, 56], [144, 92], [121, 98]])], ears: 1, sides: 1 },
  sweep: { n: "Over one eye", back: [pts([[54, 172], [44, 100], [70, 50], [124, 34], [180, 56], [198, 108], [188, 172]])], front: [pts([[56, 128], [54, 84], [84, 50], [136, 42], [180, 68], [192, 120], [186, 176], [170, 162], [140, 150], [128, 122], [104, 98], [78, 102]])], ears: 0 },
};
const DOME = [[54, 108], [57, 62], [84, 34], [121, 26], [158, 34], [185, 62], [188, 108]];
export const WEAR = {
  none: { n: "None" },
  hijab: { n: "Hijab", all: 1, back: [pts([[34, 282], [42, 196], [44, 116], [64, 58], [121, 33], [178, 58], [198, 116], [200, 196], [208, 282], [121, 308]])], front: [pts([[43, 204], [44, 116], [64, 58], [121, 33], [178, 58], [198, 116], [199, 204], [174, 204], [177, 150], [167, 110], [148, 91], [121, 85], [94, 91], [75, 110], [65, 150], [68, 204]])], folds: "M60 120C66 88 92 66 121 63M190 150C196 110 176 80 150 68M56 214C80 262 150 280 194 232M44 250C80 292 150 300 196 268" },
  turban: { n: "Turban", hide: 1, front: [pts([[47, 118], [40, 74], [66, 34], [110, 14], [160, 24], [198, 64], [195, 118], [164, 92], [121, 74], [78, 92]])], folds: "M50 100C74 60 112 40 156 28M46 78C70 44 100 28 130 20M192 100C176 70 150 52 118 42M196 80C184 58 168 44 150 34M121 74L117 46" },
  wrap: { n: "Head wrap", hide: 1, front: [blob(98, 26, 25, 9, 4), blob(146, 22, 28, 9, 5), blob(121, 38, 18, 8, 3), pts([[48, 116], [46, 72], [76, 42], [121, 34], [166, 42], [196, 72], [194, 116], [160, 92], [121, 86], [82, 92]])], folds: "M52 96C84 62 150 56 190 92M50 78C84 48 150 44 192 74" },
  bonnet: { n: "Bonnet", hide: 1, front: [blob(121, 50, 72, 15, 6, 0.62)], band: [[56, 92], [86, 78], [121, 74], [156, 78], [186, 92], [188, 108], [156, 95], [121, 90], [86, 95], [54, 108]], folds: "M82 74C74 54 78 36 92 26M104 70C100 48 102 30 108 20M138 70C142 48 140 30 134 20M160 74C168 54 164 36 150 26" },
  durag: { n: "Durag", hide: 1, back: [pts([[180, 104], [214, 128], [226, 188], [206, 196], [196, 144], [178, 124]])], front: [pts([[54, 116], [56, 78], [82, 54], [121, 46], [160, 54], [186, 78], [188, 116], [160, 98], [121, 92], [82, 98]])], folds: "M121 48L121 90M58 102C90 84 150 84 184 102" },
  beanie: { n: "Beanie", hide: 1, front: [pts(DOME), blob(121, 22, 15, 9, 3)], band: [[49, 82], [193, 80], [195, 110], [47, 112]] },
  cap: { n: "Cap", hide: 1, front: [pts(DOME)], band: [[66, 98], [90, 90], [121, 87], [152, 90], [176, 98], [196, 113], [160, 119], [121, 113], [82, 119], [46, 113]], folds: "M121 28L121 90" },
  sunhat: { n: "Sun hat", hide: 1, front: [pts(DOME)], band: [[4, 108], [60, 88], [121, 82], [182, 88], [238, 108], [180, 116], [121, 112], [62, 116]], folds: "M58 76C90 66 152 66 184 76" },
  kippah: { n: "Kippah", up: 1, front: [pts([[80, 60], [96, 44], [121, 38], [146, 44], [162, 60], [121, 53]])] },
  band: { n: "Headband", up: 1, front: [pts([[56, 96], [64, 74], [121, 62], [178, 74], [186, 96], [176, 98], [121, 82], [66, 98]])] },
  crown: { n: "Crown", up: 1, front: [pts([[70, 66], [62, 14], [90, 40], [121, 6], [152, 40], [180, 14], [172, 66], [121, 58]])] },
};
export const EYES = { round: "Round", almond: "Almond", narrow: "Narrow", hooded: "Heavy lids", lashes: "Lashes", tired: "Bags", happy: "Squinty", big: "Big" };
export const BROWS = { soft: "Soft", thick: "Thick", thin: "Thin", arch: "Arched", bushy: "Bushy", mono: "Joined", none: "None" };
export const NOSES = { small: "Small", wide: "Wide", long: "Long", round: "Round", hook: "Hooked", button: "Button", flat: "Broad" };
export const LIPS = { medium: "Medium", thin: "Thin", full: "Full", grin: "Big smile", wry: "Lopsided" };
export const TEETH = { all: "Teeth", gap: "Gap", missing: "Missing one", braces: "Braces", gold: "Gold one", none: "No teeth" };
export const BEARDS = { none: "None", stubble: "Stubble", mustache: "Mustache", handlebar: "Handlebar", goatee: "Goatee", short: "Short beard", big: "Big beard", long: "Long beard" };
export const GLASSES = { none: "None", round: "Round", square: "Square", cat: "Cat eye", half: "Half moon", thick: "Thick", shades: "Sunglasses" };
export const EXTRAS = { freckles: "Freckles", wrinkles: "Laugh lines", deep: "More lines", cheeks: "Rosy cheeks", mole: "Beauty mark", patches: "Skin patches", scar: "Scar", birthmark: "Birthmark", hearing: "Hearing aids", implant: "Cochlear implant", tube: "Oxygen tube", patch: "Eye patch", studs: "Studs", hoops: "Hoops", nosering: "Nose ring", bindi: "Bindi", bow: "Bow", headphones: "Headphones", clown: "Clown nose", third: "Third eye", antennae: "Antennae", horns: "Horns", fish: "Fish on top" };
export const HEADS = { oval: "Oval", round: "Round", long: "Long", square: "Square", heart: "Pointed", full: "Full" };

const EYE = {
  round: { w: [[-15, 0], [-10, -11], [1, -14], [11, -10], [15, 1], [9, 11], [-2, 13], [-11, 9]], r: 7 }, big: { w: [[-18, 0], [-12, -14], [1, -18], [14, -13], [18, 1], [11, 14], [-2, 17], [-13, 12]], r: 10 },
  almond: { w: [[-18, 3], [-7, -8], [7, -9], [18, -3], [8, 7], [-7, 8]], r: 6.6, lid: "M-18 2L-7 -9L7 -10L19 -4" }, narrow: { w: [[-18, 2], [-8, -4], [8, -6], [18, -2], [8, 4], [-8, 5]], r: 5.2, lid: "M-19 1L-8 -6L8 -8L19 -3" },
  hooded: { w: [[-15, 1], [-10, -3], [1, -4], [11, -4], [15, 1], [9, 10], [-2, 12], [-11, 9]], r: 6.6, top: [[-20, 0], [-14, -14], [1, -18], [15, -14], [20, 0], [11, -4], [-10, -3]] },
  lashes: { w: [[-17, 2], [-8, -9], [6, -11], [17, -4], [9, 8], [-7, 9]], r: 7, lid: "M-17 1L-8 -10L6 -12L17 -5M-15 -3L-22 -9M-9 -9L-14 -17M0 -12L-1 -20" },
  tired: { w: [[-15, 0], [-9, -8], [2, -10], [12, -6], [15, 3], [8, 9], [-4, 9]], r: 6.2, bag: "M-13 14C-5 20 6 20 13 13" }, happy: { arc: "M-16 4C-9 -10 9 -10 16 4" },
};
const BROW = { soft: [[-19, 5], [-3, -7], [19, -3], [18, 3], [-2, -1], [-17, 9]], thick: [[-21, 7], [-2, -9], [21, -4], [20, 7], [0, 3], [-19, 15]], thin: [[-18, 5], [-2, -6], [18, -2], [18, 1], [-1, -2], [-17, 8]], arch: [[-20, 8], [-6, -11], [18, -3], [17, 2], [-5, -4], [-17, 11]], bushy: [[-23, 6], [-19, -4], [-12, -2], [-7, -10], [1, -5], [9, -10], [13, -2], [21, -2], [22, 8], [8, 6], [-8, 7], [-18, 13]] };
const NOSE = { small: [[115, 158], [127, 158], [132, 174], [121, 178], [110, 174]], wide: [[113, 146], [129, 146], [143, 171], [121, 179], [99, 171]], long: [[114, 132], [128, 132], [136, 175], [121, 183], [106, 175]], hook: [[113, 136], [127, 133], [141, 158], [137, 176], [118, 181], [108, 174]], flat: [[112, 156], [130, 156], [149, 171], [138, 180], [104, 180], [93, 171]] };
const LIP = { medium: [[[90, 190], [106, 187], [121, 191], [136, 187], [152, 190], [147, 198], [95, 198]], [[95, 194], [147, 194], [138, 205], [121, 209], [104, 205]]], thin: [[[91, 192], [121, 194], [151, 192], [147, 198], [95, 198]], [[97, 194], [145, 194], [121, 201]]], full: [[[88, 188], [105, 183], [121, 188], [137, 183], [154, 188], [148, 198], [94, 198]], [[93, 194], [149, 194], [140, 208], [121, 213], [102, 208]]], grin: [[[78, 181], [100, 188], [121, 191], [142, 188], [164, 181], [155, 198], [87, 198]], [[87, 194], [155, 194], [141, 207], [121, 211], [101, 207]]], wry: [[[89, 193], [109, 191], [128, 191], [158, 181], [151, 198], [95, 198]], [[96, 194], [151, 194], [139, 205], [118, 207]]] };

export const BLANK = { skin: 6, head: "oval", hair: "short", hairC: 1, eyes: "round", eyeC: 1, brows: "soft", nose: "small", lips: "medium", lipC: 0, teeth: "all", beard: "none", wear: "none", wearC: 5, glasses: "none", glassC: 10, extras: [] };
let uid = 0;
export function face(spec, o = {}) {
  const s = { ...BLANK, ...spec }, id = "fz" + ++uid, X = new Set(s.extras), H = HEAD[s.head], skin = SKIN[s.skin], dark = lum(skin) < 0.3;
  const sh = mix(skin, "#2a0a08", dark ? 0.38 : 0.26), hi = mix(skin, "#fff1dc", 0.13), nz = dark ? mix(skin, "#ffbf94", 0.2) : sh, W = WEAR[s.wear], hr = HAIR[s.hair], hc = HAIRC[s.hairC], hs = mix(hc, lum(hc) < 0.16 ? "#8a6a60" : "#120806", lum(hc) < 0.16 ? 0.2 : 0.3), wc = CLOTH[s.wearC], ws = mix(wc, "#12060a", 0.3), gc = CLOTH[s.glassC];
  const { yap, w = 200, look = [0, 0], mood = "", color = "#ffc928", cls = "" } = o, L = H.top[8][0], Rr = H.top[5][0], k = (Rr - L) / 120, shock = mood === "shock", sly = mood === "sly";
  const E = 'stroke="#fffdf6" stroke-width="15" stroke-linejoin="round"', D = 'stroke="#0b0204" stroke-width="15" stroke-linejoin="round"', K = `transform="translate(121 0) scale(${k.toFixed(3)} 1) translate(-121 0)"`;
  const covered = W.all, back = covered ? [] : hr.back, front = covered || W.hide ? [] : hr.front, showEars = covered ? 0 : hr.ears || (W.hide && !hr.back.length);
  const clipB = W.hide ? `clip-path="url(#${id}b)"` : "", wb = W.back || [], wf = [...(W.front || []), ...(W.band ? [pts(W.band)] : [])];
  const body = pts([[18, 304], [28, 268], [80, 246], [162, 246], [212, 268], [224, 304]]);
  const ears = showEars ? [blob(L - 4, 152, 15, 9, 3, 1.25), blob(Rr + 4, 152, 15, 9, 4, 1.25)] : [];
  const bd = s.beard, bj = { short: H.jaw, big: H.jaw.map(([x, y], i) => (i < 2 ? [x + (i ? 6 : -6), y] : [121 + (x - 121) * 1.12, y + 16])), long: [[H.jaw[0][0] - 5, 194], [H.jaw[1][0] + 5, 194], [H.jaw[1][0] + 4, 236], [158, 276], [136, 302], [121, 310], [106, 302], [84, 276], [H.jaw[0][0] - 4, 236]] }[bd];
  const jaw = H.jaw, outline = (f, x) => [...ears, pts(H.top)].map((d) => poly(d, f, x)).join("") + `<g ${K}>${[...wb, ...front, ...wf].map((d) => poly(d, f, x)).join("")}<g ${clipB}>${back.map((d) => poly(d, f, x)).join("")}</g></g>`;
  const lipC = s.lipC ? LIPC[s.lipC] : mix(skin, dark ? "#c96a5c" : "#b03a3a", dark ? 0.3 : 0.38), [lt, lb] = LIP[s.lips], jx = H.jaw[0][0] + 9, jw = H.jaw[1][0] - 9;
  const row = (y0, y1, n, up) => { let t = ""; if (s.teeth === "none") return t; const tw = (jw - jx) / n; for (let i = 0; i < n; i++) { if (up && ((s.teeth === "missing" && i === 3))) continue; const g = up && s.teeth === "gap" && (i === 2 || i === 3) ? (i === 2 ? [-1, -5] : [5, 1]) : [0, 0]; t += poly([[jx + i * tw + 1 + (g[0] > 0 ? g[0] : 0), y0], [jx + (i + 1) * tw - 1 + (g[1] < 0 ? g[1] : 0), y0], [jx + (i + 1) * tw - 2 + (g[1] < 0 ? g[1] : 0), y1 + (i % 2)], [jx + i * tw + 2 + (g[0] > 0 ? g[0] : 0), y1]], up && s.teeth === "gold" && i === 4 ? "#f2b01e" : C.white); } return t; };
  const eyeAt = (cx, m) => { const e = EYE[s.eyes], y = 142, mm = (a) => a.map(([x, yy]) => [cx + (m ? -x : x), y + yy * (shock ? 1.3 : 1)]), tf = `transform="translate(${cx} ${y})${m ? " scale(-1 1)" : ""}"`;
    if (X.has("patch") && m) return poly([[cx - 22, y - 16], [cx + 20, y - 18], [cx + 18, y + 10], [cx, y + 22], [cx - 18, y + 10]], C.ink);
    if (e.arc) return `<g ${tf}>${line(e.arc, 6)}</g>`;
    // however far the game asks someone to look, the pupil stays inside this shape of eye
    const ys = e.w.map((q) => q[1]), g = e.r * 0.8, hold = (v, lo, hi) => Math.max(Math.min(lo, 0), Math.min(Math.max(hi, 0), v)), look = [hold(o.look?.[0] || 0, e.r * 0.9 - e.w[4][0], e.w[4][0] - e.r * 0.9), hold(o.look?.[1] || 0, Math.min(...ys) + g - 1, Math.max(...ys) - g - 1)];
    return poly(mm(e.w), C.white) + `<clipPath id="${id}e${m}"><path d="${pts(mm(e.w))}"/></clipPath><g clip-path="url(#${id}e${m})"><circle cx="${cx + look[0]}" cy="${y + 1 + look[1]}" r="${e.r}" fill="${EYEC[s.eyeC]}"/><circle cx="${cx + look[0]}" cy="${y + 1 + look[1]}" r="${e.r * 0.55}" fill="${C.ink}"/><circle cx="${cx + look[0] + 2.4}" cy="${y - 2 + look[1]}" r="${e.r * 0.28}" fill="#fff"/></g>` + (e.top ? poly(mm(e.top), sh) : "") + (sly && !e.top ? poly(mm([[-20, -3], [-14, -17], [1, -20], [15, -17], [20, -3]]), sh) : "") + `<g ${tf}>${e.lid ? line(e.lid, 4) : ""}${e.bag ? line(e.bag, 3.5, sh) : ""}</g>`; };
  const bc = lum(hc) < 0.3 && dark ? "#120806" : mix(hc, "#120806", lum(hc) > 0.7 ? 0.25 : 0.12), by = 113 + (shock ? -10 : sly ? 4 : 0);
  const brow = (cx, m) => s.brows === "none" ? "" : `<path d="${pts(BROW[s.brows === "mono" ? "thick" : s.brows].map(([x, y]) => [m ? -x : x, y]))}" fill="${bc}" transform="translate(${cx} ${by}) rotate(${(sly ? 9 : shock ? -6 : 0) * (m ? -1 : 1)})"/>`;
  const G = { round: [28, 26], square: null, cat: null, half: null, thick: [29, 27], shades: null }, rim = s.glasses === "thick" ? 13 : 7, gfill = s.glasses === "shades" ? "#1a1416" : "#ffffff", gop = s.glasses === "shades" ? 0.94 : 0.14;
  const lens = (cx, m) => { const f = (a) => pts(a.map(([x, y]) => [cx + (m ? -x : x), 142 + y])); const d = { round: blob(cx, 142, 28, 16, 3), thick: blob(cx, 142, 28, 14, 5), square: f([[-27, -19], [25, -20], [26, 18], [-24, 20]]), cat: f([[-33, -26], [-8, -20], [24, -16], [23, 10], [6, 19], [-16, 17], [-26, 2]]), half: f([[-23, 4], [24, 4], [20, 20], [0, 28], [-19, 21]]), shades: f([[-29, -20], [26, -20], [24, 10], [6, 20], [-17, 18], [-27, 2]]) }[s.glasses]; return `<path d="${d}" fill="${gfill}" fill-opacity="${gop}" stroke="${gc}" stroke-width="${rim}" stroke-linejoin="round"/>`; };
  const gy = s.glasses === "half" ? 150 : 136;
  const glasses = s.glasses === "none" ? "" : lens(95, 0) + lens(147, 1) + line(`M119 ${gy}L123 ${gy}`, rim, gc) + line(`M${s.glasses === "cat" ? 62 : 67} ${gy - 4}L${L - 2} ${gy - 8}M${s.glasses === "cat" ? 180 : 175} ${gy - 4}L${Rr + 2} ${gy - 8}`, rim * 0.9, gc);
  const shade = pts([[122, 52], [Rr + 10, 52], [Rr + 12, 200], [157, 200], [151, 130], [146, 90]]), shJ = pts([[151, 190], [Rr + 20, 190], [Rr + 20, 320], [136, 320], [140, 236]]);
  const ear2 = (fn) => fn(L - 5, 0) + fn(Rr + 5, 1), Lx = L + 6, Rx = Rr - 6;
  const patches = X.has("patches") ? [blob(80, 118, 19, 9, 5), blob(152, 172, 17, 9, 6, 0.8), blob(120, 92, 12, 8, 7)].map((d) => poly(d, dark || lum(skin) < 0.62 ? "#efcdb2" : "#fff3ea", 'opacity=".95"')).join("") : "";
  const top = `<clipPath id="${id}t"><path d="${pts(H.top)}"/></clipPath>${poly(H.top, skin)}<g clip-path="url(#${id}t)">${poly([[L, 90], [84, 60], [92, 60], [L + 14, 200], [L - 9, 200]], hi)}${poly(shade, sh, 'opacity=".5"')}<path d="${shade}" fill="url(#ht)" opacity=".3"/>${patches}${X.has("birthmark") ? poly(blob(160, 108, 17, 9, 12, 0.8), mix(skin, "#8a1230", 0.45)) : ""}${X.has("cheeks") ? poly(blob(77, 174, 14, 8, 3), "#ec5a4c", 'opacity=".5"') + poly(blob(165, 174, 14, 8, 4), "#ec5a4c", 'opacity=".5"') : ""}${["short", "big", "long"].includes(bd) ? poly([[L - 8, 138], [L + 13, 150], [L + 19, 176], [96, 184], [121, 177], [146, 184], [Rr - 19, 176], [Rr - 13, 150], [Rr + 8, 138], [Rr + 8, 200], [L - 8, 200]], hc) : ""}${bd === "stubble" ? `<path d="${pts([[L - 8, 160], [L + 20, 178], [121, 172], [Rr - 20, 178], [Rr + 8, 160], [Rr + 8, 200], [L - 8, 200]])}" fill="url(#ht)" opacity=".62"/>` : ""}</g>`;
  const brk = s.teeth === "braces" ? line(`M${jx + 2} 200L${jw - 2} 200`, 3, "#8fa0b5") + [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${jx + 4 + i * ((jw - jx) / 6)}" y="197" width="6" height="6" fill="#8fa0b5"/>`).join("") : "";
  const wrinkles = (X.has("wrinkles") || X.has("deep") ? line("M86 180L80 190M156 180L162 190M66 150L60 146M67 157L60 158M176 150L182 146M175 157L182 158", 3.4, sh) : "") + (X.has("deep") ? line("M92 100C108 95 134 95 150 100M98 91C112 87 130 87 144 91M82 164C88 168 98 169 106 166M160 164C154 168 144 169 136 166", 3.4, sh) : "");
  const mus = { mustache: poly([[84, 189], [102, 178], [121, 182], [140, 178], [158, 189], [140, 192], [121, 188], [102, 192]], hc), handlebar: poly([[64, 172], [76, 182], [102, 176], [121, 182], [140, 176], [166, 182], [178, 172], [174, 190], [142, 192], [121, 187], [100, 192], [68, 190]], hc), goatee: poly([[92, 189], [104, 180], [121, 183], [138, 180], [150, 189], [121, 187]], hc) }[bd] || "";
  const noseD = s.nose === "round" ? blob(121, 167, 15, 9, 4) : s.nose === "button" ? blob(121, 170, 9, 8, 4) : pts(NOSE[s.nose]);
  const tone = (list, a, b) => list.map((d, i) => poly(d, i % 3 === 2 ? b : a)).join("");
  return `<svg class="pup ${yap ? "yap" : ""} ${cls}" width="${w}" height="${(w * 310) / 240}" viewBox="0 0 240 310" style="--o:${(o.open || 0) * 34}px;${o.flip ? "scale:-1 1;" : ""}${o.style || ""}">
  <clipPath id="${id}b"><rect x="-40" y="98" width="330" height="260"/></clipPath>
  <g transform="translate(7 9)" opacity=".32">${poly(body, "#0b0204", D)}${outline("#0b0204", D)}</g>
  ${poly(body, C.white, E)}${outline(C.white, E)}
  <g ${K}>${tone(wb, wc, ws)}<g ${clipB}>${tone(back, hc, hs)}</g></g>
  ${poly(body, color)}<path d="${pts([[162, 246], [212, 268], [224, 304], [150, 304]])}" fill="url(#ht)" opacity=".35"/>
  ${covered ? `<g ${K}>${poly([[44, 190], [198, 190], [212, 280], [121, 306], [30, 280]], wc)}${line("M56 214C80 262 150 280 194 232M40 252C80 292 150 300 204 266", 4, ws)}</g>` : ""}
  ${!covered && hr.beads ? [0, 1, 2, 3, 4].flatMap((i) => { const f = i / 4, e = 72 - f * 36, y = 250 + ((i * 7) % 3) * 10 - f * 8; return [[e, y - 14, i], [242 - e, y - 9, i + 1]]; }).map(([x, y, i]) => `<g ${K}><rect x="${x - 7.5}" y="${y}" width="15" height="10" fill="${[C.yellow, C.red, C.white][i % 3]}"/></g>`).join("") : ""}${!covered && hr.tie2 ? hr.tie2.map(([x, y]) => `<g ${K}>${poly(blob(x, y, 11, 8, x), wc)}</g>`).join("") : ""}
  ${covered ? "" : poly([[96, 226], [146, 226], [148, 258], [121, 270], [94, 258]], sh)}${ears.map((d) => poly(d, sh)).join("")}
  <g class="jaw"><g class="jm">${poly([[jx - 5, 150], [jw + 5, 150], [jw + 5, 200], [jx - 5, 200]], "#3a0a12")}${poly(blob(121, 193, 24, 8, 2, 0.5), C.tongue)}</g></g>${row(194, 205, 6, 1)}${brk}
  <g class="jaw"><g class="jm">${poly(bj || jaw, C.white, E)}<clipPath id="${id}j"><path d="${pts(jaw)}"/></clipPath>${poly(jaw, skin)}<g clip-path="url(#${id}j)">${poly(shJ, sh, 'opacity=".5"')}<path d="${shJ}" fill="url(#ht)" opacity=".34"/>${H.chin ? line("M84 236C104 248 138 248 158 236", 3.6, sh) : ""}${X.has("patches") ? poly(blob(98, 224, 15, 9, 8), lum(skin) < 0.62 ? "#efcdb2" : "#fff3ea") : ""}${bd === "stubble" ? `<path d="${pts(jaw)}" fill="url(#ht)" opacity=".62"/>` : ""}</g>${bj ? poly(bj, hc) + (bd === "long" ? line("M100 226L104 286M121 228L121 298M142 226L138 286", 4, hs) : "") : ""}${bd === "goatee" ? poly([[98, 206], [144, 206], [140, 240], [121, 262], [102, 240]], hc) : ""}${poly(lb, lipC)}</g></g>
  ${front.length && !hr.sides ? `<clipPath id="${id}h"><rect x="0" y="0" width="240" height="122"/></clipPath><g clip-path="url(#${id}h)">${poly(H.top, hc, `stroke="${hc}" stroke-width="13" stroke-linejoin="round"`)}</g>` : ""}${top}${poly(lt, lipC)}${eyeAt(95, 0)}${eyeAt(147, 1)}${brow(95, 0)}${brow(147, 1)}${s.brows === "mono" ? poly([[108, by - 1], [134, by - 1], [134, by + 8], [108, by + 8]], bc) : ""}
  ${poly(noseD, nz)}${mus}${wrinkles}
  ${X.has("freckles") ? [[76, 168], [86, 174], [72, 178], [95, 170], [166, 168], [156, 174], [170, 178], [147, 170], [114, 160], [128, 159]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.1" fill="${mix(skin, "#5a2008", 0.5)}"/>`).join("") : ""}${X.has("mole") ? `<circle cx="160" cy="182" r="3.6" fill="${mix(skin, "#1a0806", 0.8)}"/>` : ""}${X.has("scar") ? line("M160 104L172 128M160 116L170 112M164 124L174 120", 3.4, mix(skin, dark ? "#e8b9a0" : "#a3303a", 0.5)) : ""}${X.has("bindi") ? `<circle cx="121" cy="110" r="5.5" fill="#c51f2a"/>` : ""}
  <g ${K}>${hr.sides && !covered && !W.hide ? `<path d="${pts([[59, 118], [61, 84], [84, 63], [100, 60], [100, 88], [70, 98]])}" fill="url(#ht)" opacity=".7"/><path d="${pts([[183, 118], [181, 84], [158, 63], [142, 60], [142, 88], [172, 98]])}" fill="url(#ht)" opacity=".7"/>` : ""}${front.length && hr.dots ? poly(front[0], mix(hc, skin, 0.35)) + `<path d="${front[0]}" fill="url(#ht)" opacity=".55"/>` : tone(front, hc, front.length > 2 ? hs : hc) + (hr.part ? line("M76 74C70 84 66 96 64 110M92 62C84 72 78 84 74 96M108 56C100 66 92 74 86 82M166 74C172 84 176 96 178 110M150 62C158 72 164 84 168 96M134 56C142 66 150 74 156 82", 4, hs) : "")}
  ${!covered && !W.hide && hr.rows ? line("M121 50L121 83M98 54L95 86M144 54L147 86M78 62L76 93M164 62L166 93", 4, mix(skin, "#1a0806", 0.15)) : ""}${!covered && !W.hide && hr.wisps ? line("M96 72C108 58 126 58 138 66M104 66C116 54 134 58 146 70", 3.5, hc) : ""}${!covered && !W.hide && hr.ties ? hr.ties.map(([x, y]) => poly(blob(x, y, 12, 8, x), wc)).join("") : ""}</g>
  ${X.has("patch") ? line(`M${L + 2} 104L130 128M166 126L${Rr - 1} 118`, 5) : ""}${X.has("tube") ? line(`M${L - 2} 146C${L + 8} 170 92 182 114 180M${Rr + 2} 146C${Rr - 8} 170 150 182 128 180M114 180L128 180`, 5, "#fffdf6") + line(`M${L - 2} 146C${L + 8} 170 92 182 114 180M${Rr + 2} 146C${Rr - 8} 170 150 182 128 180M114 180L128 180`, 2.6, "#7fc6e6") + line("M117 179L117 174M125 179L125 174", 4, "#7fc6e6") : ""}
  ${glasses}
  <g ${K}>${W.front ? W.front.map((d) => poly(d, wc)).join("") : ""}${W.folds ? line(W.folds.split("M56 214")[0], 4, ws) : ""}${W.band ? poly(W.band, ws) : ""}${s.wear === "beanie" ? line("M68 84L67 109M92 83L91 110M121 82L121 111M150 82L151 110M174 82L175 109", 4, wc) : ""}${s.wear === "crown" ? [[90, 52], [121, 46], [152, 52]].map(([x, y], i) => poly(blob(x, y, 6, 6, i), [C.red, C.blue, C.red][i])).join("") : ""}</g>
  ${X.has("hearing") ? ear2((x, m) => `<path d="M${x + (m ? 5 : -5)} 132C${x + (m ? 16 : -16)} 138 ${x + (m ? 14 : -14)} 160 ${x + (m ? 2 : -2)} 160" fill="none" stroke="${C.ink}" stroke-width="9" stroke-linecap="round"/><path d="M${x + (m ? 5 : -5)} 132C${x + (m ? 16 : -16)} 138 ${x + (m ? 14 : -14)} 160 ${x + (m ? 2 : -2)} 160" fill="none" stroke="#cfd6df" stroke-width="5" stroke-linecap="round"/>`) : ""}${X.has("implant") ? line(`M${Rr + 4} 150C${Rr + 22} 142 ${Rr + 16} 116 ${Rr - 2} 106`, 5) + `<circle cx="${Rr - 4}" cy="102" r="12" fill="${C.ink}"/><circle cx="${Rr - 4}" cy="102" r="7" fill="#cfd6df"/>` : ""}
  ${X.has("headphones") ? line(`M${L - 4} 140C${L - 14} 40 80 14 121 14C162 14 ${Rr + 14} 40 ${Rr + 4} 140`, 12, C.red) + poly([[L - 20, 128], [L + 6, 124], [L + 8, 176], [L - 18, 180]], C.red) + poly([[Rr - 6, 124], [Rr + 20, 128], [Rr + 18, 180], [Rr - 8, 176]], C.red) : ""}
  ${X.has("studs") ? poly(blob(L + (covered ? 9 : -4), 172, 6, 7, 2), C.yellow) + poly(blob(Rr + (covered ? -9 : 4), 172, 6, 7, 3), C.yellow) : ""}${X.has("hoops") ? [L - 5, Rr + 5].map((x) => `<circle cx="${x}" cy="184" r="12" fill="none" stroke="#f2b01e" stroke-width="5.5"/>`).join("") : ""}${X.has("nosering") ? `<circle cx="134" cy="177" r="5.5" fill="none" stroke="#f2b01e" stroke-width="3.6"/>` : ""}${X.has("bow") ? poly([[158, 48], [128, 32], [130, 70]], C.pink) + poly([[158, 48], [190, 34], [186, 72]], C.pink) + poly(blob(158, 50, 9, 8, 3), C.red) : ""}
  ${X.has("clown") ? poly(blob(121, 168, 20, 11, 4), C.red) + poly(blob(114, 161, 5, 7, 2), "#ff9d8f") : ""}${X.has("third") ? poly(blob(121, 106, 15, 11, 3, 0.86), C.white, `stroke="${C.ink}" stroke-width="4"`) + `<circle cx="${121 + look[0]}" cy="${107 + look[1]}" r="6.5" fill="#1c9a4b"/><circle cx="${121 + look[0]}" cy="${107 + look[1]}" r="3.4" fill="${C.ink}"/>` : ""}
  ${X.has("antennae") ? line("M98 62C92 36 84 32 70 24M144 62C150 36 158 32 172 24", 12, "#fffdf6") + line("M98 62C92 36 84 32 70 24M144 62C150 36 158 32 172 24", 6, "#1c9a4b") + [70, 172].map((x) => poly(blob(x, 22, 13, 9, x), "#8ccf68", E.replace("15", "6"))).join("") : ""}${X.has("horns") ? [0, 1].map((m) => poly((m ? mir : (a) => a)([[72, 84], [50, 60], [46, 26], [62, 48], [94, 66]]), "#c51f3a", E.replace("15", "6"))).join("") : ""}${X.has("fish") ? poly([[62, 40], [44, 20], [48, 58], [66, 48], [92, 64], [134, 66], [172, 50], [186, 38], [168, 22], [130, 12], [90, 20]], "#5ecbff", E.replace("15", "8")) + poly([[104, 34], [122, 26], [120, 50]], "#1f4bff") + line("M148 24C142 34 142 46 148 56", 4) + `<circle cx="164" cy="34" r="6" fill="#fff"/><circle cx="165" cy="35" r="3" fill="${C.ink}"/>` : ""}
  ${o.sweat ? `<g class="sweat">${poly([[196, 96], [206, 116], [199, 126], [189, 121]], "#5ecbff", 'stroke="#fffdf6" stroke-width="4"')}${poly([[212, 130], [220, 146], [214, 154], [206, 149]], "#5ecbff", 'stroke="#fffdf6" stroke-width="4"')}</g>` : ""}</svg>`;
}
export function shuffle(R = Math.random) {
  const pick = (o) => { const k = Array.isArray(o) ? o.map((_, i) => i) : Object.keys(o); return k[Math.floor(R() * k.length)]; }, some = (p, o) => (R() < p ? pick(o) : "none");
  const ex = Object.keys(EXTRAS).filter((e) => !["patch", "tube", "implant", "scar", "birthmark", "deep", "clown", "third", "antennae", "horns", "fish"].includes(e) && R() < 0.1);
  return { skin: Math.floor(R() * 12), head: pick(HEADS), hair: pick(HAIR), hairC: Math.floor(R() * HAIRC.length), eyes: pick(EYES), eyeC: pick(EYEC), brows: pick(BROWS), nose: pick(NOSES), lips: pick(LIPS), lipC: R() < 0.25 ? pick(LIPC) : 0, teeth: R() < 0.4 ? pick(TEETH) : "all", beard: some(0.25, BEARDS), wear: some(0.25, WEAR), wearC: pick(CLOTH), glasses: some(0.35, GLASSES), glassC: pick(CLOTH), extras: ex };
}
// A test crowd: the maker should be able to make all of these people.
export const CROWD = [
  { skin: 1, head: "round", hair: "crop", hairC: 8, eyes: "tired", brows: "bushy", nose: "wide", lips: "full", beard: "short", glasses: "square", extras: ["wrinkles", "deep"] },
  { skin: 8, head: "oval", wear: "hijab", wearC: 4, eyes: "lashes", brows: "arch", nose: "long", lips: "medium" },
  { skin: 11, head: "long", hair: "receding", hairC: 4, eyes: "narrow", eyeC: 4, brows: "thin", nose: "hook", lips: "thin", beard: "mustache", extras: ["freckles"] },
  { skin: 6, head: "square", wear: "turban", wearC: 1, hairC: 0, eyes: "almond", brows: "thick", nose: "long", beard: "long" },
  { skin: 9, head: "round", hair: "longBangs", hairC: 0, eyes: "narrow", brows: "thin", nose: "button", lips: "medium", extras: ["cheeks"] },
  { skin: 3, head: "heart", hair: "braidsLong", hairC: 0, eyes: "lashes", brows: "arch", nose: "wide", lips: "full", lipC: 2, extras: ["hoops"] },
  { skin: 10, head: "oval", hair: "none", eyes: "round", eyeC: 3, brows: "none", nose: "small", extras: ["studs"] },
  { skin: 4, head: "full", hair: "afro", hairC: 1, eyes: "big", brows: "soft", nose: "flat", lips: "grin", teeth: "gap" },
  { skin: 11, head: "full", hair: "curls", hairC: 9, eyes: "happy", brows: "thin", nose: "round", lipC: 3, glasses: "cat", glassC: 0, extras: ["wrinkles", "deep", "studs"] },
  { skin: 5, head: "round", hair: "puffs", hairC: 0, wearC: 7, eyes: "big", nose: "button", lips: "grin", teeth: "missing", extras: ["hearing"] },
  { skin: 9, head: "square", hair: "none", eyes: "hooded", eyeC: 4, brows: "bushy", hairC: 7, nose: "wide", beard: "big", extras: ["scar"] },
  { skin: 2, head: "oval", hair: "locs", hairC: 1, eyes: "almond", nose: "wide", lips: "full", beard: "goatee" },
  { skin: 7, head: "heart", hair: "wavy", hairC: 2, eyes: "almond", eyeC: 2, brows: "thick", nose: "long", lips: "full", extras: ["bindi", "nosering"] },
  { skin: 10, head: "round", hair: "sweep", hairC: 11, eyes: "hooded", eyeC: 5, nose: "small", lips: "wry", teeth: "braces", extras: ["headphones"] },
  { skin: 4, head: "oval", hair: "curls", hairC: 0, eyes: "round", nose: "wide", lips: "medium", extras: ["patches"] },
  { skin: 8, head: "long", hair: "thin", hairC: 8, eyes: "tired", eyeC: 4, brows: "bushy", nose: "hook", lips: "thin", teeth: "none", extras: ["wrinkles", "deep", "tube"] },
  { skin: 0, head: "long", hair: "buzz", hairC: 0, eyes: "almond", brows: "soft", nose: "flat", lips: "full", teeth: "gap" },
  { skin: 7, head: "full", hair: "bun", hairC: 1, eyes: "round", brows: "thick", nose: "round", lips: "grin", beard: "stubble", glasses: "round", glassC: 10 },
  { skin: 10, head: "oval", hair: "braids2", hairC: 4, wearC: 3, eyes: "round", eyeC: 3, nose: "button", lips: "grin", teeth: "gap", extras: ["freckles"], glasses: "thick", glassC: 5 },
  { skin: 3, head: "round", wear: "bonnet", wearC: 7, hair: "none", eyes: "happy", nose: "flat", lips: "full", extras: ["wrinkles"] },
  { skin: 9, head: "square", hair: "short", hairC: 0, wear: "kippah", wearC: 5, eyes: "narrow", brows: "thick", nose: "long", beard: "short", glasses: "square" },
  { skin: 6, head: "heart", hair: "mohawk", hairC: 12, eyes: "lashes", brows: "arch", nose: "small", lips: "medium", lipC: 1, extras: ["nosering", "implant"] },
];
