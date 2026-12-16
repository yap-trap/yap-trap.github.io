const icons = {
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

export function decorate() {
  const shapes = [
    "M7 5H37L28 23H48L10 60L18 34H3Z",
    "M29 3Q32 26 55 30Q32 35 29 57Q23 35 3 30Q25 23 29 3Z",
    "M1 35L12 20L27 38L40 18L58 33",
    "M30 3L37 20L56 23L42 35L45 54L29 45L12 54L15 35L3 22L22 20Z",
    "M12 4L44 8L34 23L7 18Z"
  ];
  const palette = ["#ffcf22","#fff9ee","#ff5794","#45e8ef","#b3f238"];
  const objects = [
    [0,13,27,6,0,-18],[1,24,16,3.4,1,12],[2,6,56,5,3,16],[1,17,69,2.2,1,6],
    [3,10,84,5,2,-15],[4,20,91,3,3,49],[4,5,37,2.6,2,75],[4,27,8,2.1,0,-16],
    [2,75,13,5,2,18],[3,88,30,5.4,0,12],[1,94,42,2.7,1,12],[4,84,48,3.3,4,28],
    [0,89,68,6.8,3,23],[1,79,82,3.4,1,4],[4,95,86,3.8,2,-36],[4,72,93,2.7,0,68],
    [1,65,7,1.8,1,-7],[1,5,73,1.7,0,-10],[4,80,65,2.8,2,-46],[4,20,50,3.1,4,28]
  ];
  document.getElementById("sprinkles").innerHTML = objects.map(([s,x,y,w,c,a], i) =>
    `<svg viewBox="-5 -5 70 70" style="left:${x}%;top:${y}%;width:${w}vmax;--angle:${a}deg;animation-delay:-${i*.7}s"><path d="${shapes[s]}" fill="${s===2 ? "none" : palette[c]}" stroke="${s===2 ? palette[c] : "#2a0c55"}" stroke-width="${s===2 ? 9 : 4}" stroke-linejoin="round"/></svg>`).join("");
}
