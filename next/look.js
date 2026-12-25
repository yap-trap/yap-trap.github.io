// Checks a puppet that arrived from a phone, so nothing but a face can get in.
import * as F from "./faces.js";
const MENU = { head: F.HEADS, hair: F.HAIR, eyes: F.EYES, brows: F.BROWS, nose: F.NOSES, lips: F.LIPS, teeth: F.TEETH, beard: F.BEARDS, wear: F.WEAR, glasses: F.GLASSES }, INK = { skin: F.SKIN, hairC: F.HAIRC, eyeC: F.EYEC, lipC: F.LIPC, wearC: F.CLOTH, glassC: F.CLOTH };
export const MAXPIC = 600000;
export function checkLook(l) {
  if (!l || typeof l !== "object") return null;
  if (l.k === "build") { const s = {}, q = l.spec || {}; for (const k in MENU) s[k] = Object.hasOwn(MENU[k], q[k]) ? q[k] : F.BLANK[k]; for (const k in INK) s[k] = Number.isInteger(q[k]) && q[k] >= 0 && q[k] < INK[k].length ? q[k] : F.BLANK[k]; s.extras = Array.isArray(q.extras) ? [...new Set(q.extras)].filter((e) => Object.hasOwn(F.EXTRAS, e)) : []; return { k: "build", spec: F.undress(s) }; }
  if (!["photo", "draw"].includes(l.k) || typeof l.img !== "string" || l.img.length > MAXPIC || !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(l.img)) return null;
  const num = (n) => Number.isFinite(n) && n >= -50 && n <= 1000, c = l.cut || {}; if (![c.y, c.x1, c.x2].every(num)) return null;
  if (l.k === "photo" && !(Array.isArray(l.pts) && l.pts.length > 5 && l.pts.length <= 200 && l.pts.every((p) => Array.isArray(p) && p.length === 2 && p.every(num)))) return null;
  return { k: l.k, img: l.img, pts: l.k === "photo" ? l.pts : null, cut: { y: c.y, x1: c.x1, x2: c.x2 } };
}
