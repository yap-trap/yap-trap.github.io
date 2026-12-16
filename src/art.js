const icons = {
  bot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V5.5"/><circle cx="12" cy="4" r="1.3"/><circle cx="9.5" cy="13.2" r=".9"/><circle cx="14.5" cy="13.2" r=".9"/><path d="M2.5 12.5v3M21.5 12.5v3"/>',
  house: '<path d="M3.5 11.5 12 4l8.5 7.5"/><path d="M6 10v9.5h12V10"/><path d="M10 19.5v-5h4v5"/>',
  tv: '<rect x="2" y="6" width="20" height="14" rx="3"/><path d="m8 2 4 4 5-4M6 20v2m12-2v2M6 10h4"/>',
  phone: '<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M11 18h2m-3-13h4"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1m0-15a3.5 3.5 0 0 1 0 6.5M18 14q4 1 4 6"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2l-2 2v.5m0 3v.1"/>',
  on: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14"/>',
  off: '<path d="M3 9h4l5-5v16l-5-5H3zm13 1 5 5m0-5-5 5"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  small: '<path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  back: '<path d="M21 12H4m7 7-7-7 7-7"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5q0-2-2-2H5Q3 3 3 5v8q0 2 2 2"/>',
  crown: '<path d="m2 6 5.5 5L12 4l4.5 7L22 6l-3 11H5zM6 20h12" fill="#ffd72d"/>',
  swap: '<path d="M4 10A8 8 0 0 1 18 7l2 3h-6m6 0V4M4 20v-6h6m-6 0 2 3a8 8 0 0 0 14-3"/>',
  trophy:'<path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10"/>',
  star:'<path d="m12 2 3 6 7 1-5 5 1.2 7-6.2-3.3L5.8 21 7 14 2 9l7-1z" fill="currentColor"/>',
  coin: '<circle cx="12" cy="12" r="9.5" fill="#ffcf22"/><circle cx="12" cy="12" r="5" fill="#ffe680"/><path d="M8.5 6.5q2-1 4-1" stroke="#fff"/>',
  laugh: '<circle cx="12" cy="12" r="10"/><path d="m7 8 2 1-2 1m10-2-2 1 2 1m-9 4h8a4 4 0 0 1-8 0z"/>'
};
export function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" class="icon" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}

const eyes = '<g fill="white"><ellipse cx="24" cy="29" rx="8" ry="10"/><ellipse cx="40" cy="29" rx="8" ry="10"/></g><path d="M26 29v3m16-3v3" stroke-width="5"/>';
const lip = '<path d="M24 44q8 11 16 0z" fill="#ff579f"/>';
const faces = [
  ["#ff6aaa", '<path d="M12 25Q0-4 23 14Q38 9 44 16Q68 4 54 29Q64 59 32 58Q0 58 12 25Z"/>',
   eyes + '<path d="M23 42q4 7 9 0 4 7 9 0" fill="none"/>'],
  ["#b1f326", '<path d="M32 18V8M21 13Q4 17 8 38Q8 58 32 57T56 37Q59 6 21 13Z"/><circle cx="32" cy="8" r="5"/>',
   '<circle cx="32" cy="30" r="14" fill="white"/><circle cx="36" cy="30" r="6"/><circle cx="37" cy="28" r="2" fill="white" stroke="none"/><path d="M26 48q5 6 12 0"/>'],
  ["#ffae32", '<path d="M8 36 4 11l16 7q12-7 24 0l16-7-4 25Q56 56 32 57T8 36Z"/>',
   '<path d="M17 33q6-11 12 0m6 0q6-11 12 0M8 36l-5-2m6 7-6 2m53-7 5-2m-6 7 6 2" fill="none"/><path d="M29 38h6l-3 3Z"/>' + lip],
  ["#50e5ff", '<path d="M7 40Q4 18 26 16L22 6Q39 10 42 20Q57 24 57 41Q59 58 32 58Q6 58 7 40Z"/>',
   '<path d="M11 31h42M14 32q1 18 15 5v-5m21 0q-1 18-15 5v-5"/><path stroke="white" d="m18 37 2-2m19 2 2-2"/><path d="M28 47q9 5 14-2" fill="none"/>'],
  ["#bc92ff", '<path d="M8 30Q6 1 17 8l9 10h13L49 8Q61 4 56 30T32 57Q4 59 8 30Z"/>',
   '<path d="M18 26l9 6-9 4m28-10-9 6 9 4" fill="none"/><path d="M26 43h13v5a6 6 0 1 1-13 0" fill="#ff659d"/>'],
  ["#ff715b", '<path d="M8 34Q7 16 26 14L20 6l13 5 9-7-3 11Q56 17 56 35Q60 57 31 57T8 34Z"/>',
   eyes+'<path d="M15 20l13 6m21-6-13 6" stroke-width="4"/><rect x="23" y="42" width="18" height="8" rx="4" fill="white"/><path d="M32 42v8"/>'],
  ["#ffee67", '<path d="M9 32Q-1 28 9 18Q19 5 24 16Q35 10 42 16Q55 7 59 22Q62 34 55 34Q57 58 31 58T9 32Z"/>',
   '<path d="M20 30v3m23-3v3" stroke-width="6"/><ellipse cx="32" cy="43" rx="13" ry="10" fill="#fff6cc"/><path d="M29 39h6l-3 4zM32 43v5"/>'],
  ["#35efb6", '<path d="M8 51Q0 11 32 11Q63 11 56 52l-9-4-7 9-9-8-9 9-6-9z"/>',
   '<path d="M19 24v7m26-7v7" stroke-width="6"/><ellipse cx="32" cy="37" rx="5" ry="7"/>']
];
export function avatar(index) {
  const [color,head,expr] = faces[index] || faces[0];
  return `<svg class="avatar" aria-hidden="true" viewBox="0 0 64 64" stroke-linejoin="round" stroke-linecap="round" stroke="#240d41" stroke-width="3"><g fill="${color}">${head}</g><g fill="#240d41">${expr}</g></svg>`;
}

export function confetti() {
  const layer = document.createElement("div");
  layer.className = "party";
  layer.innerHTML = Array.from({length:55}, (_, i) =>
    `<i style="left:${Math.random()*100}%;--delay:${Math.random()}s;--spin:${i%2 ? 640 : -600}deg;background:${faces[i%8][0]}"></i>`).join("");
  document.body.append(layer);
  setTimeout(() => layer.remove(), 3800);
}

// ---------- Run artwork: host, boss, shop items and stage badges ----------
const INK = "#240d41";
const art = (body, box = 64) =>
  `<svg class="art" aria-hidden="true" viewBox="0 0 ${box} ${box}" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

// Mic, the show's host: a friendly microphone. The mouth moves while he talks.
export function mascot(mood = "happy") {
  const mouth = `<g class="mouth">${mood === "wow" ? '<ellipse cx="60" cy="66" rx="9" ry="11" fill="#240d41"/><ellipse cx="60" cy="71" rx="5" ry="4" fill="#ff5794" stroke="none"/>'
    : '<path d="M44 60q16 20 32 0z" fill="#240d41"/><path d="M52 70q8 5 16 0" fill="#ff5794" stroke="none"/>'}</g>`;
  return `<svg class="mascot host-mic" aria-hidden="true" viewBox="0 0 120 160" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M24 96q-14-8-12-26M96 96q14-8 12-26" fill="none" stroke-width="6"/>
    <circle cx="12" cy="66" r="8" fill="#ffcf22"/><circle cx="108" cy="66" r="8" fill="#ffcf22"/>
    <path d="M44 104h32l-5 46q-11 6-22 0z" fill="#ff5794"/><path d="M50 124h20" fill="none"/>
    <rect x="34" y="88" width="52" height="18" rx="9" fill="#45e8ef"/>
    <circle cx="60" cy="50" r="42" fill="#d9cfff"/>
    <path d="M24 38q36-14 72 0M20 54q40-10 80 0" fill="none" stroke="#a796ec" stroke-width="3"/>
    <ellipse cx="45" cy="44" rx="9" ry="11" fill="#fff"/><ellipse cx="75" cy="44" rx="9" ry="11" fill="#fff"/>
    <circle cx="47" cy="46" r="5" fill="${INK}" stroke="none"/><circle cx="73" cy="46" r="5" fill="${INK}" stroke="none"/>
    <path d="M36 30q8-7 17-3m14-0q9-4 17 3" fill="none"/>${mouth}</svg>`;
}

// Vera Verdict, the Critic: cat-eye glasses, a sharp bob and one raised eyebrow.
export function vera() {
  return `<svg class="mascot host-vera" aria-hidden="true" viewBox="0 0 120 160" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M18 160q2-40 42-44 40 4 42 44z" fill="#2f1460"/><path d="M48 117l12 22 12-22" fill="#ff5794"/>
    <path d="M60 118l-8 42M60 118l8 42" fill="none" stroke="#fff9ee" stroke-width="3"/>
    <path d="M20 66Q14 14 60 12t40 54q2 30-10 34-6-26-30-26T30 100Q16 96 20 66z" fill="${INK}"/>
    <ellipse cx="60" cy="66" rx="32" ry="38" fill="#ffd2b8"/>
    <path d="M28 52Q34 20 62 22q24 2 32 30-20-16-40-10-14 4-26 10z" fill="${INK}"/>
    <path d="M30 60q12-8 24-2M66 54q12-8 26 0" fill="none" stroke-width="4"/>
    <path d="M28 64q-6-8 2-8h22q4 10-6 14H34q-4 0-6-6zm40-8h22q8 0 2 8-2 6-6 6H74q-10-4-6-14z" fill="#fff9ee" stroke="#ff5794" stroke-width="4"/>
    <circle cx="42" cy="64" r="3.5" fill="${INK}" stroke="none"/><circle cx="80" cy="63" r="3.5" fill="${INK}" stroke="none"/>
    <path d="M52 62h16" fill="none" stroke="#ff5794" stroke-width="4"/>
    <g class="mouth"><path d="M50 86q10 6 20-2" fill="none" stroke="#d81e63" stroke-width="5"/></g>
    <path d="M100 98l14-40 4 2-12 40z" fill="#ffcf22"/><path d="M114 58l4-8 2 10" fill="#fff9ee"/></svg>`;
}

// The Big Shush, a grumpy storm cloud who can't stand noise.
const puffs = [[120,96,66],[62,108,44],[178,108,44],[82,62,40],[158,62,40],[120,46,42],[38,132,28],[202,132,28],[120,132,46]];
// Each phase of the fight darkens the cloud and changes its eyes.
const bossTones = [
  {body: "#5a4c8a", light: "#6d5fa0", eye: "#ffcf22"},
  {body: "#36396f", light: "#4b5096", eye: "#45e8ef"},
  {body: "#6e2457", light: "#8f3570", eye: "#ff5d5d"}
];
export function boss(face = "grin", level = 1) {
  const tone = bossTones[Math.max(0, Math.min(2, level - 1))];
  const body = puffs.map(([x,y,r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");
  const eyes = {
    grin: `<circle cx="96" cy="98" r="15" fill="${tone.eye}"/><circle cx="144" cy="98" r="15" fill="${tone.eye}"/><circle cx="99" cy="101" r="7" fill="#240d41"/><circle cx="141" cy="101" r="7" fill="#240d41"/>`,
    roar: `<circle cx="96" cy="94" r="18" fill="${tone.eye}"/><circle cx="144" cy="94" r="18" fill="${tone.eye}"/><circle cx="96" cy="96" r="5" fill="#240d41"/><circle cx="144" cy="96" r="5" fill="#240d41"/>`,
    daze: '<path d="M96 98m-3 0a3 3 0 1 1 6 0 7 7 0 1 1-14 0 11 11 0 1 1 22 0 14 14 0 1 1-28 0M144 98m-3 0a3 3 0 1 1 6 0 7 7 0 1 1-14 0 11 11 0 1 1 22 0 14 14 0 1 1-28 0" fill="none" stroke-width="5"/>',
    shush: '<path d="M84 98q12-10 24 0M132 98q12-10 24 0" fill="none" stroke-width="7"/>',
    hurt: '<path d="M84 90l22 10-22 10M156 90l-22 10 22 10" fill="none" stroke-width="7"/>',
    out: '<path d="M86 88l20 20m0-20-20 20M134 88l20 20m0-20-20 20" fill="none" stroke-width="7"/>'
  }[face];
  const brows = face === "out" || face === "shush" || face === "daze" ? "" : '<path d="M76 72l34 14M164 72l-34 14" fill="none" stroke-width="9"/>';
  const mouth = {
    grin: '<path d="M90 128q30 22 60 0z" fill="#240d41"/><path d="M98 131l6 7 6-6 6 7 6-7 6 6 6-7 6 6" fill="#fff" stroke-width="2"/>',
    roar: '<ellipse cx="120" cy="138" rx="24" ry="18" fill="#240d41"/><ellipse cx="120" cy="147" rx="13" ry="7" fill="#ff5794" stroke="none"/>',
    shush: '<circle cx="120" cy="136" r="8" fill="#240d41"/><rect x="113" y="112" width="14" height="44" rx="7" fill="#6d5fa0"/>',
    hurt: '<path d="M96 140q8-10 16 0t16 0 16 0" fill="none" stroke-width="6"/>',
    daze: '<path d="M92 138q7-8 14 0t14 0 14 0 14 0" fill="none" stroke-width="6"/><path d="M140 142q4 14 10 4" fill="#7df1f5" stroke-width="3"/>',
    out: '<path d="M98 134q22 10 44 0" fill="none" stroke-width="6"/><path d="M114 137q6 16 12 0" fill="#ff5794"/>'
  }[face];
  return `<svg class="boss" aria-hidden="true" viewBox="0 0 240 190" stroke-linejoin="round" stroke-linecap="round">
    <g fill="${INK}" stroke="${INK}" stroke-width="12">${body}</g><g fill="${tone.body}">${body}</g>
    <g fill="${tone.light}"><circle cx="100" cy="52" r="26"/><circle cx="66" cy="96" r="22"/></g>
    <g stroke="${INK}" stroke-width="4">${eyes}${brows}${mouth}</g></svg>`;
}
export const fist = `<svg aria-hidden="true" viewBox="0 0 100 90" stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
  <path d="M14 40q0-26 30-26h22q24 0 24 24v18q0 26-30 26H40Q14 82 14 56z" fill="#5a4c8a"/>
  <path d="M40 14v24m22-24v24m-48 6h20" fill="none" stroke-width="4"/></svg>`;

const itemArt = {
  double: '<circle cx="32" cy="32" r="26" fill="#b3f238"/><text x="32" y="42" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="27" fill="#240d41" stroke="none">2×</text>',
  peek: '<path d="M38 40l16 16" stroke-width="8"/><circle cx="27" cy="27" r="19" fill="#45e8ef"/><path d="M14 27q13-12 26 0-13 12-26 0z" fill="#fff"/><circle cx="27" cy="27" r="4" fill="#240d41"/>',
  ham: '<path d="M8 14q24-10 48 0 2 30-24 42Q6 44 8 14z" fill="#ffcf22"/><path d="M17 24q5-5 10 0m10 0q5-5 10 0" fill="none"/><path d="M20 34q12 12 24 0z" fill="#240d41"/>',
  springs: '<path d="M14 54h36" stroke-width="6"/><path d="M18 46l28-6-28-6 28-6-28-6 28-6" fill="none" stroke="#ffcf22" stroke-width="7"/><path d="M18 46l28-6-28-6 28-6-28-6 28-6" fill="none" stroke-width="2"/><rect x="12" y="6" width="40" height="8" rx="4" fill="#ff5794"/>',
  jetpack: '<path d="M18 44l5 14 5-14m8 0 5 14 5-14" fill="#ffae32"/><rect x="14" y="10" width="16" height="36" rx="8" fill="#ff715b"/><rect x="34" y="10" width="16" height="36" rx="8" fill="#ff715b"/><path d="M14 22h36" fill="none"/>',
  parachute: '<path d="M6 30Q8 6 32 6t26 24q-6-6-13 0-6-6-13 0-6-6-13 0-6-6-13 0z" fill="#ff6aaa"/><path d="M19 30q5-14 13-24 8 10 13 24" fill="#fff9ee"/><path d="M8 30l20 22m28-22L36 52m-4-22v22" fill="none" stroke-width="2"/><rect x="26" y="50" width="12" height="10" rx="3" fill="#ffcf22"/>',
  helmet: '<path d="M8 44q0-34 26-34 22 0 24 34z" fill="#45e8ef"/><path d="M8 44h50v8H8z" fill="#fff9ee"/><path d="M30 12q-6 14-4 32" fill="none" stroke="#fff9ee" stroke-width="6"/>',
  slowmo: '<path d="M6 52q0-8 10-8h26q14 0 16 8z" fill="#b3f238"/><circle cx="32" cy="30" r="18" fill="#ff6aaa"/><path d="M32 30a6 6 0 1 1 6-6 12 12 0 0 1-12 16" fill="none"/><path d="M52 44V28m-4 0h8" fill="none"/><circle cx="52" cy="26" r="3" fill="#240d41"/>',
  leap: '<path d="M8 50Q24 0 54 34" fill="none" stroke-dasharray="1 9" stroke-width="5"/><path d="M42 34l12 0 0-12" fill="none" stroke="#b3f238" stroke-width="8"/><path d="M42 34l12 0 0-12" fill="none" stroke-width="2"/><rect x="4" y="50" width="16" height="8" rx="4" fill="#ffcf22"/>',
  glove: '<path d="M14 30q0-22 22-22t20 22q0 20-14 24H24Q14 52 14 38z" fill="#ff4d6d"/><path d="M14 36q12 4 14-8" fill="none"/><rect x="20" y="52" width="24" height="8" rx="3" fill="#fff9ee"/>',
  heart: '<path d="M32 56Q4 36 8 20q4-14 16-12 6 1 8 8 2-7 8-8 12-2 16 12 4 16-24 36z" fill="#ff5794"/><path d="M16 20q2-6 7-6" fill="none" stroke="#fff" stroke-width="4"/>',
  bounce: '<path d="M10 56h44" stroke-width="5"/><circle cx="32" cy="26" r="18" fill="#ffae32"/><path d="M18 18q14 6 28 0M18 34q14-6 28 0" fill="none" stroke-width="2"/><path d="M14 50l4-6m14 6v-6m14 6-4-6" fill="none"/>',
  power: '<path d="M14 40q0-26 22-26h10q12 0 12 14v14q0 16-18 16H28q-14 0-14-14z" fill="#ffcf22"/><path d="M30 14v18m14-18v18M14 34h14" fill="none"/>',
  rally: '<path d="M8 26h12l26-14v40L20 38H8z" fill="#45e8ef"/><path d="M14 38l4 16h8l-4-16" fill="#fff9ee"/><path d="M52 22q6 10 0 20" fill="none"/>'
};
export const itemIcon = name => art(itemArt[name] || itemArt.double);

const stageArt = {
  yap: '<path d="M6 12q0-6 6-6h40q6 0 6 6v28q0 6-6 6H28L14 58V46h-2q-6 0-6-6z" fill="#ffcf22"/><path d="M26 20q0-6 6-6t6 6q0 5-6 7v4m0 6v1" fill="none" stroke-width="4"/>',
  hop: '<path d="M8 50q0-8 9-8 3-8 12-8 9 0 12 8 9 0 9 8z" fill="#fff9ee"/><path d="M32 8v20m-9-11 9-9 9 9" fill="none" stroke="#b3f238" stroke-width="7"/><path d="M32 8v20m-9-11 9-9 9 9" fill="none" stroke-width="2"/>',
  road: '<rect x="6" y="22" width="52" height="22" rx="8" fill="#ff5794"/><path d="M16 22l6-12h20l6 12" fill="#45e8ef"/><circle cx="18" cy="46" r="7" fill="#240d41"/><circle cx="46" cy="46" r="7" fill="#240d41"/><path d="M54 30h4" fill="none" stroke="#ffcf22" stroke-width="4"/>',
  fact: '<rect x="10" y="6" width="44" height="52" rx="6" fill="#fff9ee"/><path d="M18 18h28M18 27h18m6 0h4M18 36h28" fill="none"/><rect x="34" y="22" width="12" height="10" rx="2" fill="#45e8ef"/><circle cx="46" cy="46" r="10" fill="#b3f238"/><path d="M42 46l3 3 6-6" fill="none"/>',
  boss: '<g fill="#240d41" stroke-width="7"><circle cx="32" cy="34" r="20"/><circle cx="16" cy="40" r="12"/><circle cx="48" cy="40" r="12"/><circle cx="24" cy="22" r="11"/><circle cx="40" cy="22" r="11"/></g><g fill="#5a4c8a" stroke="none"><circle cx="32" cy="34" r="20"/><circle cx="16" cy="40" r="12"/><circle cx="48" cy="40" r="12"/><circle cx="24" cy="22" r="11"/><circle cx="40" cy="22" r="11"/></g><circle cx="25" cy="34" r="5" fill="#ffcf22"/><circle cx="39" cy="34" r="5" fill="#ffcf22"/><path d="M19 27l9 4m17-4-9 4M26 44q6 4 12 0" fill="none"/>'
};
export const stageIcon = kind => art(stageArt[kind] || stageArt.yap);

// SVG markup as an image the canvas games can draw.
const images = new Map();
export function picture(svg) {
  if (!images.has(svg)) {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" '));
    images.set(svg, img);
  }
  return images.get(svg);
}
