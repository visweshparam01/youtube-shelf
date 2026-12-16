// Each category has its own cloth colour and its own pattern. Covers are drawn from the
// video's id, so a book always looks the same.
export const CATEGORIES = {
  "Podcasts": { cloth: "#f0b33a", ink: "#231a05", art: microphone },
  "AI, Tech & Engineering": { cloth: "#4557cf", ink: "#f2f2ff", art: circuit },
  "Business, Growth & Marketing": { cloth: "#7d4bb0", ink: "#fbf0ff", art: blocks },
  "Mind, Psychology & Habits": { cloth: "#c23a63", ink: "#fff3ea", art: maze },
  "Philosophy, Society & Culture": { cloth: "#20708c", ink: "#f8f1de", art: horizon },
  "Sports & Cricket": { cloth: "#2e7d55", ink: "#f9f7e6", art: ground },
  "Arts, Craft & Media": { cloth: "#e8703f", ink: "#2a0f05", art: arches },
  "Skills & Deep Tutorials": { cloth: "#bfcf57", ink: "#1d2406", art: steps },
  "Life & Wind-Down": { cloth: "#f3e3c3", ink: "#7c1f2c", art: kolam },
};
// Plain grey cloth for a video that hasn't been sorted yet.
const UNSORTED = { cloth: "#868ba4", ink: "#0f1226", art: strata };
// Cloth and ink for categories you add yourself. The category's name decides which it gets.
const EXTRA = [["#8fb8c9", "#0f2630"], ["#dba3b6", "#3a1020"], ["#66783a", "#fbf7e2"], ["#b98552", "#26140a"], ["#4d5b6e", "#f3f1e6"], ["#38a3a0", "#06201f"], ["#8c4a3a", "#fff0e2"], ["#c9b8e0", "#2a1740"]];
const DRAWINGS = [arches, strata, horizon, blocks, kolam, maze, circuit, steps];

export function look(category) {
  if (!category) return UNSORTED;
  if (Object.hasOwn(CATEGORIES, category)) return CATEGORIES[category];
  const h = hash(category);
  const [cloth, ink] = EXTRA[h % EXTRA.length];
  return { cloth, ink, art: DRAWINGS[(h >>> 8) % DRAWINGS.length] };
}

export function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export function dice(seed) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mix = (a, b) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * 0.55 + parseInt(b.slice(i, i + 2), 16) * 0.45).toString(16).padStart(2, "0")).join("");
const r1 = (n) => Math.round(n * 10) / 10;
const line = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const disc = (x, y, r, c) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${c}"/>`;
const ring = (x, y, r, c, w = 3) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const rect = (x, y, w, h, c) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${c}"/>`;

// The drawings fill a 220 x 190 area. a = ink, b = second colour.
export function artwork(item) {
  const [first, second] = item.categories;
  const main = look(first);
  // A book with one category uses a shade between its cloth and its ink.
  const other = second ? look(second).cloth : mix(main.cloth, main.ink);
  return `<svg viewBox="0 0 220 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${main.art(dice(item.id), main.ink, other)}</svg>`;
}

function steps(r, a, b) {
  const n = 5 + Math.floor(r() * 3), w = 220 / n;
  let s = disc(40 + r() * 50, 38 + r() * 18, 14 + r() * 9, b);
  for (let i = 0; i < n; i++) s += rect(i * w, 178 - (i + 1) * (140 / n), w + 0.5, 190, i % 2 ? b : a);
  return s;
}
function horizon(r, a, b) {
  const y = 95 + r() * 25, x = 60 + r() * 100;
  let s = disc(x, y, 44 + r() * 14, b) + rect(0, y, 220, 100, a);
  for (let i = 0; i < 6; i++) {
    const w = 78 - i * 10 + r() * 14;
    s += line(`M${r1(x - w / 2)} ${r1(y + 12 + i * 12)}h${r1(w)}`, b, 4);
  }
  return s;
}
function maze(r, a, b) {
  let s = "";
  const x = 110, y = 95;
  for (let i = 0; i < 6; i++) {
    const R = 16 + i * 14, start = r() * Math.PI * 2, gap = 0.5 + r() * 0.7, end = start + Math.PI * 2 - gap;
    s += line(`M${r1(x + R * Math.cos(start))} ${r1(y + R * Math.sin(start))}A${R} ${R} 0 1 1 ${r1(x + R * Math.cos(end))} ${r1(y + R * Math.sin(end))}`, i % 3 === 1 ? b : a, 6);
  }
  return s + disc(x, y, 6, b);
}
function arches(r, a, b) {
  let s = "";
  const n = 3 + Math.floor(r() * 2), w = 220 / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const m = 5 + k * (w / 8), W = w - m * 2, top = 34 + r() * 8 + k * 18 + (i % 2) * 22;
    s += `<path d="M${r1(i * w + m)} 192V${r1(top + W / 2)}a${r1(W / 2)} ${r1(W / 2)} 0 0 1 ${r1(W)} 0V192z" fill="${[a, b, a][k]}"/>`;
  }
  return s;
}
function strata(r, a, b) {
  let s = "";
  for (let i = 0; i < 6; i++) {
    const y = 34 + i * 26, d = () => r1((r() - 0.5) * 34);
    s += `<path d="M0 ${y}C55 ${r1(y + d())} 75 ${r1(y + d())} 110 ${y}S180 ${r1(y + d())} 220 ${r1(y + d() / 2)}V190H0z" fill="${i % 2 ? b : a}" opacity="${i % 2 ? 1 : 0.92}"/>`;
  }
  const x = 40 + r() * 140;
  return s + ring(x, 138, 13, b, 4) + ring(x, 138, 6, b, 3);
}
function circuit(r, a, b) {
  let s = "";
  for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) {
    const X = 14 + x * 24, Y = 17 + y * 26, p = r();
    if (p < 0.42 && x < 8) s += line(`M${X} ${Y}h24`, a, 3);
    else if (p < 0.72 && y < 6) s += line(`M${X} ${Y}v26`, a, 3);
    s += disc(X, Y, p > 0.8 ? 8 : 4, p > 0.8 ? b : a);
  }
  return s;
}
function blocks(r, a, b) {
  let s = "", x = 12;
  while (x < 200) {
    const w = 20 + r() * 26, h = 40 + r() * 125;
    s += rect(x, 190 - h, Math.min(w, 208 - x), h, r() < 0.4 ? b : a);
    x += w + 6;
  }
  return s;
}
// A microphone with sound waves spreading out on both sides.
function microphone(r, a, b) {
  const x = 110, top = 34 + r() * 8, n = 3 + Math.floor(r() * 2), tilt = r1((r() - 0.5) * 16);
  let s = "";
  for (let i = 0; i < n; i++) {
    const R = 46 + i * 19, spread = 0.52 + r() * 0.3, dx = r1(R * Math.cos(spread)), dy = r1(R * Math.sin(spread));
    for (const side of [-1, 1]) s += line(`M${r1(x + side * dx)} ${r1(top + 30 - dy)}A${R} ${R} 0 0 ${side > 0 ? 1 : 0} ${r1(x + side * dx)} ${r1(top + 30 + dy)}`, i % 2 ? b : a, 6);
  }
  let mic = `<rect x="${x - 21}" y="${r1(top)}" width="42" height="76" rx="21" fill="${a}"/>`;
  for (let i = 0; i < 4; i++) mic += line(`M${x - 11} ${r1(top + 18 + i * 12)}h22`, b, 3.5);
  mic += line(`M${x - 33} ${r1(top + 46)}v8a33 33 0 0 0 66 0v-8`, a, 6) + line(`M${x} ${r1(top + 88)}V168M${x - 26} 168h52`, a, 6);
  return `${s}<g transform="rotate(${tilt} ${x} 168)">${mic}</g>`;
}
// A cricket ground from above: mown stripes, the inner circle, the pitch and the fielders.
function ground(r, a, b) {
  const x = 110, y = 95, t = Math.round(r() * 180);
  let s = `<ellipse cx="${x}" cy="${y}" rx="98" ry="84" fill="${b}"/>`;
  for (let i = -2; i <= 2; i++) {
    const w = 84 * Math.sqrt(1 - ((i * 34) / 98) ** 2);
    s += `<rect x="${r1(x + i * 34 - 8.5)}" y="${r1(y - w)}" width="17" height="${r1(w * 2)}" fill="${a}" opacity=".16"/>`;
  }
  s += `<ellipse cx="${x}" cy="${y}" rx="98" ry="84" fill="none" stroke="${a}" stroke-width="4"/>`;
  s += `<ellipse cx="${x}" cy="${y}" rx="52" ry="47" fill="none" stroke="${a}" stroke-width="2.5" stroke-dasharray="6 6"/>`;
  let field = rect(x - 8, y - 27, 16, 54, a) + line(`M${x - 13} ${y - 19}h26M${x - 13} ${y + 19}h26`, b, 2.5);
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + r() * 0.5, far = i % 2 ? 0.83 : 0.45 + r() * 0.14;
    field += disc(x + 82 * far * Math.cos(angle), y + 82 * far * Math.sin(angle), 4.6, a);
  }
  return `${s}<g transform="rotate(${t} ${x} ${y})">${field}</g>`;
}
// A looping line drawn around a grid of dots, as on a doorstep in the morning.
function kolam(r, a, b) {
  let s = "";
  const n = r() < 0.5 ? 2 : 3, g = n === 2 ? 52 : 40, R = g / Math.SQRT2;
  for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) {
    const X = 110 + (x - n / 2) * g, Y = 95 + (y - n / 2) * g;
    s += `<rect x="${r1(X - R / 1.42)}" y="${r1(Y - R / 1.42)}" width="${r1(R * 1.41)}" height="${r1(R * 1.41)}" rx="${r1(R * 0.62)}" transform="rotate(45 ${r1(X)} ${r1(Y)})" fill="none" stroke="${(x + y) % 2 && b !== a ? b : a}" stroke-width="3.5"/>` + disc(X, Y, 4.5, a);
  }
  return s;
}
