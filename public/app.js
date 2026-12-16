import { CATEGORIES, artwork, hash, look } from "./covers.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(hover: none)");
const month = (iso, length) => new Date(iso).toLocaleDateString("en-GB", { month: length, year: "numeric" });

const shortDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const linkTo = (item) => `https://www.youtube.com/watch?v=${item.videoId}`;

// Filters that aren't categories. The server refuses these as category names.
const ALL = "All", URGENT = "Urgent", UNSORTED = "Not sorted";
// active holds the ids of the videos on the shelf. The server works it out; see lib/active.js.
const state = { items: [], active: new Set(), owner: false, saving: false, category: ALL, mark: "all", level: "any", q: "", open: null };
const shelf = $("shelf"), books = $("books"), tip = $("tip"), desk = $("desk");
let shown = [];
// A fresh random place for every book on each visit, so the shelf has no first or last one.
const places = new Map();
const placeOf = (id) => places.get(id) ?? places.set(id, Math.random()).get(id);
let loop = 0; // length of the row when it repeats endlessly, or 0 when it's too short to
let scene = null; // the 3D shelf; without graphics support the flat one is used
const nodes = new Map();

// ---------- server ----------
async function call(path, options = {}) {
  let res;
  try {
    res = await fetch(path, { ...options, headers: options.body ? { "Content-Type": "application/json" } : {}, body: options.body && JSON.stringify(options.body) });
  } catch {
    throw new Error("Can't reach the shelf. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && state.owner) {
    state.owner = false;
    drawOwner();
  }
  if (!res.ok) throw new Error(data.error || "That didn't work. Try again.");
  return data;
}
const take = (data) => Object.assign(state, data, { active: new Set(data.active) });
async function act(action, rest) {
  const result = await call("/api/shelf", { method: "POST", body: { action, ...rest } });
  if (result.active) state.active = new Set(result.active);
  return result;
}

async function load() {
  try {
    take(await call("/api/shelf"));
  } catch (e) {
    $("count").textContent = "The shelf didn't open.";
    showEmpty(e.message, "Try again", () => location.reload());
    return;
  }
  $("notice").hidden = state.saving;
  $("notice").textContent = "Read-only for now: the database isn't connected, so changes can't be saved.";
  await Promise.race([document.fonts.ready.then(() => Promise.all(FACES.map((f) => document.fonts.load(f)))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  await startScene();
  drawAll("drop");
  openFromAddress();
}

async function startScene() {
  const canvas = $("scene");
  try {
    const probe = document.createElement("canvas").getContext("webgl2");
    if (!probe || new URLSearchParams(location.search).has("flat")) return;
    probe.getExtension("WEBGL_lose_context")?.loseContext();
    const { createScene } = await import("./scene.js");
    scene = createScene({ canvas, area: document.querySelector("main"), shelf, still: () => calm.matches });
    document.body.classList.add("solid-books");
    canvas.addEventListener("webglcontextlost", () => {
      scene?.destroy();
      scene = null;
      document.body.classList.remove("solid-books");
      const item = state.items.find((i) => i.id === state.open);
      desk.face = ""; // its stage was left empty for the solid book
      if (item) drawDesk(item);
    });
  } catch (e) {
    console.info("Showing the flat shelf:", e.message);
  }
}

// ---------- filters ----------
const categoryNames = () => {
  const used = new Set(state.items.flatMap((i) => i.categories));
  return [...Object.keys(CATEGORIES), ...[...used].filter((c) => !Object.hasOwn(CATEGORIES, c)).sort()];
};
const onShelf = (i) => state.active.has(i.id);
const isUrgent = (i) => Boolean(i.urgentUntil) && Date.parse(i.urgentUntil) > Date.now();
const inCategory = (i) => {
  if (state.category === ALL) return true;
  if (state.category === URGENT) return isUrgent(i);
  if (state.category === UNSORTED) return !i.categories.length;
  return i.categories.includes(state.category);
};
// The plain shelf shows only active videos. A category, Urgent or a search brings in the Library too.
const wide = () => state.category !== ALL || Boolean(state.q.trim());
const simple = (s) => s.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[‘’]/g, "'").toLowerCase();

let scope = []; // what the other filters allow, before To watch / Watched
function filter() {
  const words = simple(state.q).split(/\s+/).filter(Boolean), library = wide();
  scope = state.items.filter((i) => {
    if (!library && !onShelf(i)) return false;
    if (!inCategory(i)) return false;
    if (state.level !== "any" && i.intensity !== state.level) return false;
    const text = simple(`${i.title} ${i.channel} ${i.categories.join(" ")}`);
    return words.every((w) => text.includes(w));
  });
  shown = scope.filter((i) => state.mark === "all" || Boolean(i.watchedAt) === (state.mark === "watched"))
    .sort((a, b) => placeOf(a.id) - placeOf(b.id));
}

// how: "drop" when the page opens, "change" when the books on show change, or "" for neither.
function drawAll(how = "", reset = false) {
  const names = [ALL, URGENT, ...categoryNames()];
  if (state.items.some((i) => !i.categories.length)) names.push(UNSORTED);
  if (!names.includes(state.category)) state.category = ALL;
  $("categories").replaceChildren(...names.map((name) => {
    const b = el("button", { type: "button" }, name);
    if (name === URGENT) b.prepend(el("i", { className: "flag" }));
    else if (name !== ALL) b.prepend(swatch(name));
    b.setAttribute("aria-pressed", String(state.category === name));
    b.onclick = () => {
      const next = state.category === name ? ALL : name; // a second press clears it
      if (next === state.category) return;
      state.category = next;
      for (const other of $("categories").children) other.setAttribute("aria-pressed", String(other.textContent === next));
      drawShelf(true, "change");
    };
    return b;
  }));
  drawOwner();
  drawShelf(reset, how);
}
function swatch(category) {
  const i = el("i");
  i.style.setProperty("--c", look(category === UNSORTED ? "" : category).cloth);
  return i;
}

// A small group of choices under the shelf. Pressing the chosen one again goes back to the first.
function drawChoices(box, options, key) {
  box.replaceChildren(...options.map(([value, label]) => {
    const b = el("button", { type: "button", textContent: label });
    b.setAttribute("aria-pressed", String(state[key] === value));
    b.onclick = () => {
      const next = state[key] === value ? options[0][0] : value;
      if (next === state[key]) return;
      state[key] = next;
      drawShelf(true, "change");
      [...box.children].find((x) => x.getAttribute("aria-pressed") === "true")?.focus();
    };
    return b;
  }));
}
function drawMarks() {
  const watched = scope.filter((i) => i.watchedAt).length;
  drawChoices($("marks"), [["all", "All"], ["unwatched", `To watch ${scope.length - watched}`], ["watched", `Watched ${watched}`]], "mark");
  drawChoices($("levels"), [["any", "Any"], ["chill", "Chill"], ["deep", "Deep"]], "level");
}

// Surprise me picks only from the shelf, never from the Library.
const pickable = () => shown.filter(onShelf);
function drawSurprise() {
  const none = !pickable().length;
  $("surprise").disabled = none || spinning;
  $("why").hidden = !none || !state.items.length;
  $("why").textContent = shown.length ? "Surprise me picks from the shelf, and all of these are in the library." : "Surprise me has nothing to pick from here.";
}

// ---------- books ----------
const FACES = ['400 15px "Young Serif"', '650 16px "Anek Latin"', '700 16px "Kalam"'];
const pen = document.createElement("canvas").getContext("2d");

// Breaks a title into at most two spine lines that truly fit, adding … if it must be cut.
function spineLines(title, font, room) {
  pen.font = font;
  const fits = (s) => pen.measureText(s).width <= room;
  if (fits(title)) return [title];
  const words = title.split(" ");
  const lines = [""];
  for (let i = 0; i < words.length; i++) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${words[i]}` : words[i];
    if (fits(next)) lines[lines.length - 1] = next;
    else if (lines.length < 2 && lines[0]) {
      lines.push("");
      i--;
    } else {
      let cut = next;
      while (cut && !fits(`${cut}…`)) cut = cut.slice(0, -1);
      // Don't leave one or two stray letters of the last word.
      lines[lines.length - 1] = `${cut.replace(/\s+\S{0,2}$/, "").replace(/[\s.,:;–-]+$/, "")}…`;
      break;
    }
  }
  return lines;
}

function paint(node, item) {
  const cloth = look(item.categories[0]);
  node.style.setProperty("--cloth", cloth.cloth);
  node.style.setProperty("--on", cloth.ink);
  node.style.setProperty("--band", item.categories[1] ? look(item.categories[1]).cloth : cloth.ink);
}

function makeBook(item) {
  const h = hash(item.id);
  const font = FACES[h % FACES.length];
  const height = 202 + ((h >>> 4) % 50);
  const lines = spineLines(item.title, font, height - 45);
  const watched = Boolean(item.watchedAt), urgent = isUrgent(item), library = !onShelf(item);
  const b = el("button", { type: "button", className: library ? "book library" : "book", tabIndex: -1 });
  b.dataset.id = item.id;
  b.setAttribute("aria-label", `${item.title}${item.channel ? ` by ${item.channel}` : ""}${urgent ? ", urgent" : ""}${item.watchedAt ? ", watched" : ""}${library ? ", in the library" : ""}`);
  paint(b, item);
  const width = lines.length === 1 ? 27 + ((h >>> 10) % 15) : 45 + ((h >>> 10) % 10);
  const face = [item.title, item.channel, ...item.categories].join("|");
  b.shape = { id: item.id, el: b, item, lines, font, face, w: width, h: height, d: Math.round(height * 0.69), marks: [watched, urgent, library].join(), watched, urgent, library, flip: Boolean(h & 64) };
  b.style.setProperty("--w", `${width}px`);
  b.style.setProperty("--h", `${height}px`);
  b.style.setProperty("--f", font.replace("px ", "px/1.16 "));
  b.append(el("span", { className: "words" }, el("span", { textContent: lines.join("\n") })), el("span", { className: "band" }));
  if (watched) b.append(el("span", { className: "ribbon" }));
  if (urgent) b.append(el("span", { className: "ribbon urgent" }));
  return b;
}

function drawShelf(fromStart = false, how = "") {
  filter();
  hideTip();
  nodes.clear();
  const out = [], shapes = [];
  for (const item of shown) {
    const b = makeBook(item);
    nodes.set(item.id, b);
    out.push(b);
    shapes.push(b.shape);
  }
  books.replaceChildren(...out);
  nodes.get(state.open)?.classList.add("out");
  const first = nodes.get(state.open) ?? nodes.values().next().value;
  if (first) first.tabIndex = 0;
  const total = state.items.length, active = state.active.size, here = pickable().length;
  $("count").textContent = wide() ? `${here} on the shelf, ${shown.length - here} in the library`
    : `${here === active ? active : `${here} of ${active}`} on the shelf, ${total - active} in the library`;
  drawSurprise();
  $("hint").textContent = touch.matches ? "Tap a book to see its name. Tap again to open it." : "Hover to see a name, click to open, drag to browse.";
  drawMarks();
  $("empty").hidden = true;
  const filtered = wide() || state.mark !== "all" || state.level !== "any";
  if (!total) showEmpty("Your shelf is empty. Add a video to start it.", state.owner ? "Add videos" : "", openAdder);
  else if (!shown.length && !filtered) showEmpty("Nothing is on the shelf now. Choose a category to see its library.", "");
  else if (!shown.length) showEmpty(state.category === URGENT && !scope.length ? "Nothing urgent here." : "No books match these filters.", "Show the whole shelf", clearFilters);
  $("sort").hidden = !state.owner || state.category !== UNSORTED || !scope.length;
  layRow(fromStart || !laid);
  scene?.setBooks(shapes, how, loop);
}

// The row sits in the middle of a very long scroll area: four empty lengths either side.
// The 3D shelf repeats the row across all of it, and tidy() quietly returns to the middle.
const AROUND = 4;
let laid = false;
function layRow(reset) {
  const length = shown.reduce((sum, i) => sum + nodes.get(i.id).shape.w + 2, 0);
  const before = loop ? (shelf.scrollLeft - AROUND * loop) / loop : 0;
  const was = loop;
  loop = scene && length > shelf.clientWidth * 1.3 + 150 ? length : 0;
  books.classList.toggle("looping", loop > 0);
  books.style.paddingInline = loop ? `${AROUND * loop}px` : "";
  if (reset || Boolean(was) !== Boolean(loop)) shelf.scrollLeft = loop ? AROUND * loop : (shelf.scrollWidth - shelf.clientWidth) / 2;
  else if (loop && loop !== was) shelf.scrollLeft = (AROUND + before - Math.floor(before)) * loop;
  at = shelf.scrollLeft;
  laid = shown.length > 0;
}
function tidy() {
  if (!loop) return;
  const lengths = Math.floor(shelf.scrollLeft / loop) - AROUND;
  if (lengths) shelf.scrollLeft = at = shelf.scrollLeft - lengths * loop;
}
let width = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === width || !laid) return;
  width = innerWidth;
  drawShelf();
});

function showEmpty(message, label, onclick) {
  const [p, b] = $("empty").children;
  p.textContent = message;
  Object.assign(b, { textContent: label, onclick, hidden: !label });
  $("empty").hidden = false;
}

function resetFilters(category = ALL) {
  Object.assign(state, { category, mark: "all", level: "any", q: "" });
  $("search").value = "";
}
function clearFilters() {
  resetFilters();
  drawAll("change", true);
}
let typing;
$("search").oninput = (e) => {
  clearTimeout(typing);
  typing = setTimeout(() => {
    if (state.q.trim() === e.target.value.trim()) return;
    state.q = e.target.value;
    drawShelf(true, "change");
  }, 200);
};

// ---------- name above a book ----------
function showTip(node) {
  const item = state.items.find((i) => i.id === node.dataset.id);
  if (!item) return;
  tip.replaceChildren(el("b", { textContent: item.title }), el("span", { textContent: [item.channel, onShelf(item) ? "" : "in the library"].filter(Boolean).join(", ") }));
  const flat = node.getBoundingClientRect(), box = scene?.box(item.id) ?? { left: flat.left, right: flat.right, top: 324 - node.offsetHeight };
  const w = tip.offsetWidth, middle = (box.left + box.right) / 2;
  tip.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, middle - w / 2))}px`;
  tip.style.top = `${Math.max(-34, box.top - (scene ? 20 : 26) - tip.offsetHeight)}px`;
  tip.classList.add("on");
  scene?.hover(item.id);
}
const hideTip = () => {
  tip.classList.remove("on");
  scene?.hover(null);
};

let lifted = null, pointer = "mouse", hovering = false;
function lift(node) {
  lifted?.classList.remove("lifted");
  lifted = node;
  if (!node) return hideTip();
  node.classList.add("lifted");
  showTip(node);
}
// On the solid shelf the buttons are invisible, so ask the scene what is under the pointer.
const bookAt = (e) => e.target.closest(".book") ?? (scene && e.clientX !== undefined ? nodes.get(scene.pick(e.clientX, e.clientY)) : null) ?? null;
let over = null;
shelf.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || drag || spinning) return;
  const b = bookAt(e);
  shelf.classList.toggle("on-book", Boolean(b));
  if (b === over && tip.classList.contains("on")) return;
  over = b;
  b ? showTip(b) : hideTip();
});
addEventListener("pointermove", (e) => e.pointerType === "mouse" && scene?.look((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
shelf.addEventListener("pointerenter", (e) => (hovering = e.pointerType === "mouse"));
shelf.addEventListener("pointerleave", (e) => {
  if (e.pointerType !== "mouse") return;
  hovering = false;
  over = null;
  hideTip();
});
books.addEventListener("focusin", (e) => {
  if (!e.target.matches(".book:focus-visible")) return;
  if (scene && !state.open) shelf.scrollLeft = centreOf(e.target);
  showTip(e.target);
});
books.addEventListener("focusout", hideTip);

// ---------- browsing: drag, wheel, keys, slow drift ----------
let drag = null, dragged = false, spinning = false, at = 0, rest = 0;
let drifting = !calm.matches;
const driftButton = $("drift");
const drawDrift = () => (driftButton.textContent = drifting ? "Pause the shelf" : "Let it drift");
driftButton.onclick = () => {
  drifting = !drifting;
  drawDrift();
};
drawDrift();

shelf.addEventListener("pointerdown", (e) => {
  pointer = e.pointerType;
  dragged = false;
  rest = performance.now() + 4000;
  if (e.pointerType === "mouse" && e.button === 0) drag = { x: e.clientX, from: shelf.scrollLeft };
});
addEventListener("pointermove", (e) => {
  if (!drag) return;
  const d = e.clientX - drag.x;
  if (!dragged && Math.abs(d) < 6) return;
  dragged = true;
  hideTip();
  shelf.classList.add("dragging");
  shelf.scrollLeft = drag.from - d;
});
addEventListener("pointerup", () => {
  drag = null;
  shelf.classList.remove("dragging");
  // The click that ends a drag arrives straight after this and must not open a book.
  setTimeout(() => (dragged = false), 0);
});
// The mouse wheel turns the shelf. While a book is open it scrolls the page as usual.
let wheel = 0;
shelf.addEventListener("wheel", (e) => {
  rest = performance.now() + 1500;
  if (e.ctrlKey || spinning || (state.open && !e.shiftKey)) return;
  hideTip();
  if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return; // a sideways swipe already works
  e.preventDefault();
  wheel += e.deltaY * [1, 34, shelf.clientWidth][e.deltaMode] * 1.3;
}, { passive: false });
let quiet;
shelf.addEventListener("scroll", () => {
  if (Math.abs(shelf.scrollLeft - at) > 2) at = shelf.scrollLeft;
  // Only once it has come to rest, because moving the scroll position would stop a swipe.
  clearTimeout(quiet);
  quiet = setTimeout(() => !drag && !spinning && !wheel && tidy(), 220);
}, { passive: true });

let last = 0, way = 1;
function tick(now) {
  const dt = Math.min(60, now - last);
  last = now;
  const end = shelf.scrollWidth - shelf.clientWidth;
  if (wheel && (drag || spinning)) wheel = 0;
  if (wheel) {
    const step = Math.abs(wheel) < 1 ? wheel : wheel * Math.min(1, dt * 0.011);
    wheel -= step;
    shelf.scrollLeft = at = Math.max(0, Math.min(end, at + step));
  }
  if (drifting && !wheel && !hovering && !spinning && !drag && !state.open && !lifted && now > rest && end > 4 && !tip.classList.contains("on") && !document.querySelector("dialog[open]")) {
    at += (way * dt * 16) / 1000;
    if (loop) at += at >= (AROUND + 1) * loop ? -loop : at < AROUND * loop ? loop : 0;
    else if (at >= end || at <= 0) way = at <= 0 ? 1 : -1;
    at = Math.max(0, Math.min(end, at));
    shelf.scrollLeft = at;
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

const centreOf = (node) => {
  const goal = node.offsetLeft + node.offsetWidth / 2 - shelf.clientWidth / 2;
  if (loop) return goal + loop * Math.round((shelf.scrollLeft - goal) / loop); // the nearest way round
  return Math.max(0, Math.min(shelf.scrollWidth - shelf.clientWidth, goal));
};
const centre = (node) => shelf.scrollTo({ left: centreOf(node), behavior: calm.matches ? "auto" : "smooth" });

books.addEventListener("keydown", (e) => {
  const list = [...nodes.values()], i = list.indexOf(document.activeElement);
  const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
  if (i < 0 || to === undefined) return;
  e.preventDefault();
  const next = loop ? list.at(to % list.length) : list[Math.max(0, Math.min(list.length - 1, to))];
  for (const b of list) b.tabIndex = b === next ? 0 : -1;
  next.focus({ preventScroll: true });
  shelf.scrollLeft = centreOf(next);
  showTip(next);
});
shelf.addEventListener("click", (e) => {
  const b = bookAt(e);
  if (!b || dragged || spinning) return;
  if (pointer === "touch" && e.detail !== 0 && lifted !== b && state.open !== b.dataset.id) return lift(b);
  openBook(b.dataset.id);
});
document.addEventListener("pointerdown", (e) => !e.target.closest(".shelf") && lift(null));

// ---------- surprise me ----------
const recent = [];
$("surprise").onclick = async () => {
  const all = pickable();
  if (spinning || !all.length) return;
  const fresh = all.filter((i) => !recent.includes(i.id));
  const pool = fresh.length ? fresh : all;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  recent.push(pick.id);
  while (recent.length > Math.min(40, all.length / 2)) recent.shift();
  closeBook(false);
  spinning = true;
  $("surprise").disabled = true;
  if (!calm.matches) {
    $("surprise").textContent = "Picking one…";
    scrollTo({ top: 0, behavior: "smooth" });
    tidy();
    const end = shelf.scrollWidth - shelf.clientWidth;
    let goal = centreOf(nodes.get(pick.id));
    const far = goal > end / 2 ? 0 : end;
    if (loop) {
      // One long spin in the same direction, at least this far.
      while (goal - shelf.scrollLeft < Math.min(6500, loop * 3)) goal += loop;
      await glide(goal, 2600, (t) => 1 - (1 - t ** 1.5) ** 4);
    } else if (end > 400) {
      await glide(far, 800, (t) => t * t * (3 - 2 * t));
      await glide(goal, 1700, (t) => 1 - (1 - t) ** 4);
    }
    const node = nodes.get(pick.id);
    if (node) lift(node);
    await new Promise((r) => setTimeout(r, 550));
  }
  spinning = false;
  $("surprise").textContent = "Surprise me";
  drawSurprise();
  if (state.items.some((i) => i.id === pick.id)) openBook(pick.id);
};
function glide(to, ms, ease) {
  const from = shelf.scrollLeft;
  return new Promise((done) => {
    const start = performance.now();
    // A timer also ends the glide, because frames stop while the tab is hidden.
    const stop = setTimeout(finish, ms + 200);
    function finish() {
      clearTimeout(stop);
      shelf.scrollLeft = at = to;
      done();
    }
    (function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      shelf.scrollLeft = at = from + (to - from) * ease(t);
      t < 1 ? requestAnimationFrame(step) : finish();
    })(start);
  });
}

// ---------- the open book ----------
function openBook(id, { scroll = true } = {}) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  nodes.get(state.open)?.classList.remove("out");
  lift(null);
  const entering = state.open !== id;
  clearTimeout(clearing);
  state.open = id;
  const node = nodes.get(id);
  if (node) {
    node.classList.add("out");
    centre(node);
  }
  history.replaceState(null, "", `#${id}`);
  drawDesk(item);
  desk.hidden = false;
  desk.classList.remove("leaving", "entering");
  if (entering) {
    void desk.offsetWidth; // restarts the card's entrance
    desk.classList.add("entering");
    scene?.open(id);
  }
  if (scroll) {
    desk.querySelector("h2").focus({ preventScroll: true });
    desk.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: innerWidth > 820 ? "center" : "start" });
  }
  $("live").textContent = `Opened ${item.title}`;
}

let clearing;
function closeBook(focus = true) {
  const node = nodes.get(state.open);
  const flies = scene && state.open && !calm.matches;
  if (state.open) scene?.close(state.open);
  state.open = null;
  clearTimeout(clearing);
  if (flies) {
    // Keep the desk in place until the book is back on the shelf.
    desk.classList.remove("entering");
    desk.classList.add("leaving");
    clearing = setTimeout(() => (desk.hidden = true), 950);
    if (focus) $("count").scrollIntoView({ behavior: "smooth", block: "start" });
  } else desk.hidden = true;
  node?.classList.remove("out");
  history.replaceState(null, "", location.pathname + location.search);
  if (focus) node?.focus({ preventScroll: true });
  if (focus) hideTip();
  rest = performance.now() + 1300; // drift on once the book is back
}

function drawDesk(item) {
  // After a small change the book and picture stay as they are, so nothing flickers.
  const face = [item.id, item.videoId, item.title, item.channel, ...item.categories].join("|");
  const same = desk.face === face;
  desk.face = face;
  let stage = same && desk.querySelector(".stage");
  if (!stage) {
    const volume = el("div", { className: "volume" });
    paint(volume, item);
    if (hash(item.id) & 64) volume.classList.add("flip");
    const size = item.title.length > 95 ? "s" : item.title.length > 46 ? "m" : "";
    const front = el("div", { className: "face" }, el("div", { className: "label" }, el("strong", { className: size, textContent: item.title }), el("em", { textContent: item.channel })));
    front.insertAdjacentHTML("beforeend", artwork(item));
    volume.append(el("div", { className: "back" }), el("div", { className: "pages" }), el("div", { className: "side" }), front);
    stage = el("div", { className: "stage" }, scene ? "" : volume);
    stage.setAttribute("aria-hidden", "true");
  }
  const picture = same ? desk.querySelector(".thumb") ?? "" : thumbnail(item);

  const urgent = isUrgent(item);
  const tags = el("div", { className: "tags" }, ...(item.categories.length ? item.categories : [UNSORTED]).map((c) => el("span", {}, swatch(c), c)));
  if (!state.owner) {
    tags.append(el("span", { textContent: item.intensity === "deep" ? "Deep" : "Chill" }));
    if (urgent) tags.append(el("span", { className: "until" }, el("i", { className: "flag" }), `Urgent until ${shortDate(item.urgentUntil)}`));
  }
  const open = el("a", { className: "solid", href: linkTo(item), target: "_blank", rel: "noopener noreferrer", textContent: "Watch on YouTube" });
  open.append(el("span", { className: "sr", textContent: " (opens in a new tab)" }));

  const main = el("div", { className: "row" }, open);
  if (state.owner) {
    const button = (id, text, pressed, work, className = "") => {
      const b = el("button", { type: "button", id, className, textContent: text, onclick: () => work(b) });
      b.setAttribute("aria-pressed", String(pressed));
      return b;
    };
    const mark = button("mark", item.watchedAt ? "Marked as watched" : "Mark as watched", Boolean(item.watchedAt), (b) => update(item, b, "watched", { on: !item.watchedAt }), "pill");
    mark.setAttribute("aria-label", "Mark as watched");
    const flag = button("flag", urgent ? `Urgent until ${shortDate(item.urgentUntil)}` : "Mark as urgent", urgent, (b) => update(item, b, "urgent", { on: !isUrgent(item) }), "pill urgent");
    const level = el("div", { className: "level" }, ...[["chill", "Chill"], ["deep", "Deep"]].map(([value, text]) =>
      button(value, text, item.intensity === value, (b) => item.intensity !== value && update(item, b, "intensity", { intensity: value }))));
    level.setAttribute("role", "group");
    level.setAttribute("aria-label", "Intensity");
    main.append(mark, flag, level);
  }
  const i = shown.findIndex((x) => x.id === item.id);
  const go = (label, to) => el("button", { type: "button", className: "quiet", textContent: label, disabled: i < 0 || shown.length < 2, onclick: () => openBook(shown.at(to % shown.length).id) });
  const restRow = el("div", { className: "row rest" }, go("Previous", i - 1), go("Next", i + 1),
    el("button", { type: "button", className: "quiet", textContent: "Copy link", onclick: () => copyLink(item) }),
    el("button", { type: "button", className: "quiet", textContent: "Put it back", onclick: () => closeBook() }));
  if (state.owner) restRow.append(
    el("button", { type: "button", className: "quiet", textContent: "Edit", onclick: () => openEditor(item) }),
    el("button", { type: "button", className: "quiet danger", textContent: "Delete", onclick: (e) => removeBook(item, e.target) }));

  desk.replaceChildren(stage, el("div", { className: "card" },
    el("div", { className: "source" }, el("span", { textContent: onShelf(item) ? "On the shelf" : "In the library" }), el("span", { textContent: `Added ${month(item.addedAt, "long")}` })),
    el("h2", { textContent: item.title, tabIndex: -1 }),
    item.channel ? el("p", { className: "by", textContent: `by ${item.channel}` }) : "",
    picture,
    item.note ? el("p", { className: "about", textContent: item.note }) : "",
    tags, main, restRow));
}
// YouTube's own picture. If it can't be shown, the card simply goes without one.
function thumbnail(item) {
  const img = el("img", { className: "thumb", alt: "", width: 480, height: 270, decoding: "async" });
  img.onerror = () => img.remove();
  // For a video that's gone, YouTube sends a tiny grey stand-in.
  img.onload = () => img.naturalWidth < 200 && img.remove();
  img.src = `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
  return img;
}

function copyLink(item) {
  navigator.clipboard.writeText(linkTo(item)).then(() => toast("Link copied"), () => toast("Your browser blocked copying"));
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.open && !document.querySelector("dialog[open]")) closeBook();
});
function openFromAddress() {
  let id = "";
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {}
  const item = state.items.find((i) => i.id === id);
  if (item && id !== state.open) reveal(item);
}
// Opens a book that the filters may be hiding, or that is in the Library.
function reveal(item) {
  if (!shown.includes(item)) {
    resetFilters(onShelf(item) ? ALL : item.categories[0] ?? UNSORTED);
    drawAll("change", true);
  }
  openBook(item.id);
}
addEventListener("hashchange", openFromAddress);

// ---------- owner: watched, urgent, intensity, delete ----------
async function update(item, button, action, rest) {
  button.disabled = true;
  try {
    const { item: fresh } = await act(action, { id: item.id, ...rest });
    for (const key of ["watchedAt", "urgentUntil", "intensity"]) {
      if (fresh[key]) item[key] = fresh[key];
      else delete item[key];
    }
    settle();
    const now = $(button.id);
    if (state.open === item.id && !document.querySelector("dialog[open]")) now?.focus({ preventScroll: true });
  } catch (e) {
    toast(e.message);
    button.disabled = false;
  }
}
// Redraws after a change. The books only move if it changed which of them are showing.
function settle() {
  const ids = () => shown.map((i) => i.id).join();
  const before = ids();
  if (state.category === UNSORTED && state.items.every((i) => i.categories.length)) state.category = ALL;
  filter();
  drawAll(ids() === before ? "" : "change");
}

async function removeBook(item, button) {
  button.disabled = true;
  try {
    await act("remove", { id: item.id });
  } catch (e) {
    button.disabled = false;
    return toast(e.message);
  }
  const place = state.items.indexOf(item);
  state.items = state.items.filter((i) => i !== item);
  scene?.forget(item.id);
  if (state.open === item.id) closeBook(false);
  drawAll("change");
  toast("Deleted from your shelf", "Undo", async () => {
    try {
      await act("restore", { id: item.id });
      state.items.splice(place, 0, item);
      filter();
      if (shown.includes(item)) drawAll();
      reveal(item);
    } catch (e) {
      toast(e.message);
    }
  });
}

let toastTimer;
function toast(message, label = "", onclick = null) {
  const [text, b] = $("toast").children;
  text.textContent = message;
  b.textContent = label;
  b.onclick = () => {
    $("toast").hidden = true;
    onclick?.();
  };
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), label ? 9000 : 4000);
}

// ---------- owner: passcode ----------
function drawOwner() {
  $("unlock").hidden = state.owner || !state.saving;
  $("add").hidden = $("lock").hidden = !state.owner;
  const item = state.items.find((i) => i.id === state.open);
  if (item) drawDesk(item);
}
$("unlock").onclick = () => {
  $("pass-form").reset();
  $("pass-form").querySelector(".problem").textContent = "";
  $("pass").showModal();
  $("pass-form").passcode.focus();
};
$("pass-form").onsubmit = (e) => {
  e.preventDefault();
  busy(e.target, async () => {
    await call("/api/session", { method: "POST", body: { passcode: e.target.passcode.value } });
    e.target.reset();
    state.owner = true;
    $("pass").close();
    drawOwner();
    toast("Editing unlocked");
  });
};
$("lock").onclick = async () => {
  try {
    await call("/api/session", { method: "DELETE" });
    state.owner = false;
    drawOwner();
  } catch (e) {
    toast(e.message);
  }
};
async function busy(form, work) {
  const button = form.querySelector("[type=submit]"), problem = form.querySelector(".problem");
  problem.textContent = "";
  button.disabled = true;
  try {
    await work();
  } catch (e) {
    problem.textContent = e.message;
  }
  button.disabled = false;
}
for (const b of document.querySelectorAll("[data-close]")) b.onclick = () => b.closest("dialog").close();

// ---------- owner: adding ----------
const one = $("one"), many = $("many");
let checked = null;

let editing = null; // the book being changed, or null when adding
let picked = []; // categories in the order they were chosen: the first sets the book's colour
let suggested = ""; // the category the page chose itself, which a new link may replace

function openForm(item) {
  editing = item;
  picked = item ? [...item.categories] : [];
  suggested = "";
  one.reset();
  $("adder-title").textContent = item ? "Edit this book" : "Add videos";
  document.querySelector("#adder .tabs").hidden = Boolean(item);
  $("urgent-field").hidden = Boolean(item); // on the card instead
  one.querySelector("[type=submit]").textContent = item ? "Save changes" : "Add to shelf";
  one.querySelector("[data-close]").textContent = item ? "Cancel" : "Close";
  if (item) pickTab(tabs[0]);
  one.querySelector(".problem").textContent = $("lookup-status").textContent = "";
  drawPicked([...new Set([...categoryNames(), ...picked])]);
  if (item) {
    for (const k of ["title", "channel", "note", "intensity"]) one[k].value = item[k] ?? "";
    one.link.value = linkTo(item);
  }
  if (!busyWithList) resetCheck();
  if (!$("adder").open) $("adder").showModal();
  if (!one.hidden) (item ? one.title : one.link).focus();
}
const openAdder = () => openForm(null);
const openEditor = (item) => openForm(item);
$("add").onclick = openAdder;
const drawPicked = (names) => $("choices").replaceChildren(...names.map((c) => categoryChoice(c, picked.includes(c))));
$("choices").onchange = (e) => {
  picked = picked.filter((c) => c !== e.target.value);
  if (e.target.checked) picked.push(e.target.value);
  suggested = "";
};

const categoryChoice = (name, checked = false) => el("label", {}, el("input", { type: "checkbox", name: "categories", value: name, checked }), name);
// Ticks the category if it exists already, whatever its capitals; otherwise adds it to the choices.
function addCategory() {
  const box = $("new-category"), name = box.value.replace(/[;\s]+/g, " ").trim();
  if (!name) return box.focus();
  if ([ALL, URGENT, UNSORTED].some((r) => simple(r) === simple(name))) {
    one.querySelector(".problem").textContent = `"${name}" is already the name of a filter. Choose another.`;
    return box.focus();
  }
  const match = [...one.querySelectorAll("[name=categories]")].find((c) => simple(c.value) === simple(name));
  if (match) match.checked = true;
  else $("choices").append(categoryChoice(name, true));
  const chosen = match?.value ?? name;
  if (!picked.includes(chosen)) picked.push(chosen);
  suggested = "";
  box.value = "";
  box.focus();
}
$("add-category").onclick = addCategory;
$("new-category").onkeydown = (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  addCategory();
};

const tabs = [$("tab-one"), $("tab-many")];
function pickTab(tab) {
  for (const t of tabs) {
    t.setAttribute("aria-selected", String(t === tab));
    t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute("aria-controls")).hidden = t !== tab;
  }
}
for (const t of tabs) {
  t.onclick = () => pickTab(t);
  t.onkeydown = (e) => {
    if (!/^Arrow(Left|Right)$/.test(e.key)) return;
    const other = tabs.find((x) => x !== t);
    pickTab(other);
    other.focus();
  };
}

$("lookup").onclick = async () => {
  const status = $("lookup-status"), link = one.link.value.trim();
  if (!link) {
    status.textContent = "Paste a link first.";
    return one.link.focus();
  }
  $("lookup").disabled = true;
  status.textContent = "Asking YouTube…";
  try {
    const d = await call(`/api/lookup?url=${encodeURIComponent(link)}`);
    if (one.link.value.trim() !== link) return; // another link was pasted meanwhile
    one.link.value = d.link;
    one.title.value = d.title;
    one.channel.value = d.channel;
    if (editing) status.textContent = "Title and channel filled in.";
    else {
      const category = d.categories[0] ?? "";
      if (!picked.length || (picked.length === 1 && picked[0] === suggested)) {
        picked = category ? [category] : [];
        suggested = category;
        drawPicked([...new Set([...categoryNames(), ...picked])]);
      }
      one.intensity.value = d.intensity;
      one.urgent.checked = d.urgent;
      status.textContent = `Filled in. ${category ? "Check the suggestions, then add it." : "Choose a category, or add it and sort it later."}${d.urgent ? " The title sounds time-sensitive, so Urgent is ticked." : ""}`;
    }
  } catch (e) {
    if (one.link.value.trim() === link) status.textContent = e.message;
  } finally {
    $("lookup").disabled = false;
  }
};
one.link.addEventListener("paste", () => setTimeout(() => one.link.value.trim() && $("lookup").click()));

one.onsubmit = (e) => {
  e.preventDefault();
  busy(one, async () => {
    if ($("new-category").value.trim()) {
      addCategory(); // typed, but "Add category" not pressed
      if ($("new-category").value.trim()) throw new Error(one.querySelector(".problem").textContent);
    }
    if (picked.length > 3) throw new Error("Choose up to 3 categories.");
    const video = { link: one.link.value, title: one.title.value, channel: one.channel.value, note: one.note.value, intensity: one.intensity.value, categories: picked };
    if (editing) {
      await act("edit", { id: editing.id, video });
      $("adder").close();
      await reload();
      return toast("Changes saved");
    }
    const { item } = await act("add", { video: { ...video, urgent: one.urgent.checked } });
    $("adder").close();
    await reload();
    resetFilters();
    drawAll();
    openBook(item.id);
    toast("Added to your shelf");
  });
};
async function reload() {
  take(await call("/api/shelf"));
  drawAll();
}

const submitMany = many.querySelector("[type=submit]");
let job = 0; // goes up when a check is abandoned, so a slow one knows to stop
let busyWithList = false; // saving, which carries on if the box is closed
const progress = (message) => ($("progress").textContent = message);
function resetCheck() {
  job++;
  checked = null;
  submitMany.textContent = "Check the list";
  $("check-result").replaceChildren();
  many.querySelector(".problem").textContent = "";
  progress("");
}
many.list.oninput = resetCheck;
$("adder").addEventListener("close", () => !busyWithList && resetCheck());
many.querySelector("[type=file]").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  many.list.value = await file.text();
  resetCheck();
  e.target.value = "";
  many.requestSubmit();
};
const count = (n) => n.toLocaleString("en-IN");
const videos = (n) => `${count(n)} ${n === 1 ? "video" : "videos"}`;

many.onsubmit = (e) => {
  e.preventDefault();
  busy(many, checked ? saveList : checkList);
};

async function checkList() {
  const text = many.list.value;
  if (!text.trim()) throw new Error("Paste a list or choose a file first.");
  if (new Blob([text]).size > 4e6) throw new Error("That's too long to read in one go. Split it and add it in parts.");
  resetCheck();
  const mine = job;
  try {
    progress("Reading the list…");
    const r = await act("check", { text });
    if (mine !== job) return;
    const stubs = new Map(r.untitled.map((v) => [v.videoId, v]));
    if (!(await lookUpAll(stubs, r, mine))) return;
    progress("");
    r.ready.sort((a, b) => a.n - b.n);
    showCheck(r);
    if (!r.ready.length) return;
    checked = r.ready;
    submitMany.textContent = `Add ${videos(checked.length)}`;
  } catch (e) {
    if (mine !== job) return;
    progress("");
    throw e;
  }
}

// Gets the missing titles from YouTube, 25 at a time. Those that didn't answer get one more try.
async function lookUpAll(stubs, result, mine) {
  let waiting = [...stubs.keys()];
  const total = waiting.length;
  for (const lastTry of [false, true]) {
    const later = [];
    for (let i = 0; i < waiting.length; i += 25) {
      progress(lastTry ? `Trying ${videos(waiting.length)} again…` : `Reading ${count(i)} of ${count(total)}…`);
      const ids = waiting.slice(i, i + 25);
      let answer;
      try {
        answer = await call("/api/lookup", { method: "POST", body: { ids } });
      } catch (e) {
        if (!state.owner) throw e; // the passcode ran out, so nothing more will work
        answer = { found: [], failed: ids.map((videoId) => ({ videoId, why: "YouTube didn't answer", again: true })) };
      }
      if (mine !== job) return false;
      for (const f of answer.found) {
        const v = stubs.get(f.videoId);
        result.ready.push({ ...v, title: f.title, channel: v.channel || f.channel, categories: v.categories.length ? v.categories : f.categories, intensity: v.intensity || f.intensity });
      }
      for (const f of answer.failed) {
        if (f.again && !lastTry) later.push(f.videoId);
        else result.unreadable.push({ what: linkTo(f), why: f.why });
      }
    }
    waiting = later;
  }
  if (total) progress(`Reading ${count(total)} of ${count(total)}…`);
  return true;
}

function showCheck({ ready, repeats, removedBefore, unreadable }) {
  const each = new Map();
  for (const v of ready) each.set(v.categories[0] ?? UNSORTED, (each.get(v.categories[0] ?? UNSORTED) ?? 0) + 1);
  const order = [...categoryNames(), ...each.keys()];
  const rows = [...each].sort((a, b) => (a[0] === UNSORTED) - (b[0] === UNSORTED) || order.indexOf(a[0]) - order.indexOf(b[0]));
  const more = (label, list) => (list.length ? el("details", {}, el("summary", { textContent: label }), el("ul", {}, ...list.map((kids) => el("li", {}, ...kids)))) : "");
  const line = (title, small) => [el("span", {}, title, " ", el("small", { textContent: small }))];
  $("check-result").replaceChildren(
    el("p", { textContent: `${count(ready.length)} new, ${count(repeats.length)} already on your shelf or repeated, ${count(removedBefore.length)} deleted before, ${count(unreadable.length)} couldn't be read.` }),
    rows.length ? el("ul", {}, ...rows.map(([name, n]) => el("li", {}, swatch(name), `${name}: ${count(n)}`))) : "",
    more("New videos", ready.map((v) => line(v.title, v.categories.join("; ") || UNSORTED))),
    more("Deleted before, so left out", removedBefore.map((t) => [t])),
    more("Couldn't read", unreadable.map((u) => line(u.what, u.why))),
  );
}

async function saveList() {
  const all = checked, total = all.length;
  let saved = 0, i = 0;
  busyWithList = true;
  try {
    for (; i < total; i += 500) {
      progress(`Saving ${count(i)} of ${count(total)}…`);
      const { added } = await act("import", { videos: all.slice(i, i + 500) });
      saved += added.length;
    }
  } catch (e) {
    checked = all.slice(i);
    submitMany.textContent = `Add the other ${videos(checked.length)}`;
    progress("");
    if (saved) await reload().catch(() => {});
    throw new Error(`${saved ? `${videos(saved)} saved, then it stopped. ` : ""}${e.message}`);
  } finally {
    busyWithList = false;
  }
  $("adder").close();
  many.list.value = "";
  resetCheck();
  await reload();
  toast(`Added ${videos(saved)}`);
}

// ---------- owner: sorting many ----------
const sorter = $("sorter"), ticked = new Set();
const sayTicked = (before = "") => ($("ticked").textContent = `${before}${ticked.size ? `${videos(ticked.size)} ticked.` : "None ticked."}`);
$("sort").onclick = () => {
  ticked.clear();
  $("find").value = "";
  sorter.querySelector(".problem").textContent = "";
  drawSorter();
  sayTicked();
  sorter.showModal();
};
// The same channel's videos sit together, because they often belong together.
const unsorted = () => {
  const words = simple($("find").value).split(/\s+/).filter(Boolean);
  return state.items.filter((i) => !i.categories.length && words.every((w) => simple(`${i.title} ${i.channel}`).includes(w)))
    .sort((a, b) => a.channel.localeCompare(b.channel) || a.title.localeCompare(b.title));
};
function drawSorter() {
  const list = unsorted();
  $("unsorted").replaceChildren(...list.map((i) => {
    const box = el("input", { type: "checkbox", value: i.id, checked: ticked.has(i.id) });
    return el("label", {}, box, el("span", {}, i.title, el("small", { textContent: i.channel })));
  }));
  $("tick-all").disabled = !list.length;
  $("tick-all").textContent = list.length && list.every((i) => ticked.has(i.id)) ? "Untick all" : "Tick all";
  $("sort-into").replaceChildren(...categoryNames().map((name) => el("button", { type: "button", onclick: () => sortInto(name) }, swatch(name), name)));
}
$("unsorted").onchange = (e) => {
  e.target.checked ? ticked.add(e.target.value) : ticked.delete(e.target.value);
  $("tick-all").textContent = unsorted().every((i) => ticked.has(i.id)) ? "Untick all" : "Tick all";
  sayTicked();
};
// Only what is on show can be ticked, so nothing out of sight gets moved.
$("find").oninput = () => {
  const here = new Set(unsorted().map((i) => i.id));
  for (const id of ticked) if (!here.has(id)) ticked.delete(id);
  drawSorter();
  sayTicked();
};
$("tick-all").onclick = () => {
  const list = unsorted(), all = list.every((i) => ticked.has(i.id));
  for (const i of list) all ? ticked.delete(i.id) : ticked.add(i.id);
  drawSorter();
  sayTicked();
};
$("sort-new").onsubmit = (e) => {
  e.preventDefault();
  const box = e.target.querySelector("input"), name = box.value.replace(/[;\s]+/g, " ").trim();
  if (!name) return box.focus();
  sortInto(name).then((done) => done && (box.value = ""));
};
async function sortInto(name) {
  const problem = sorter.querySelector(".problem"), ids = [...ticked];
  problem.textContent = ids.length ? "" : "Tick some videos first.";
  if (!ids.length) return false;
  const buttons = [...sorter.querySelectorAll("#sort-into button, #sort-new button")];
  for (const b of buttons) b.disabled = true;
  let moved = 0, done = true;
  try {
    for (let i = 0; i < ids.length; i += 500) {
      const { category, sorted } = await act("sort", { ids: ids.slice(i, i + 500), category: name });
      const set = new Set(sorted);
      for (const item of state.items) if (set.has(item.id)) item.categories = [category];
      for (const id of ids.slice(i, i + 500)) ticked.delete(id);
      moved += sorted.length;
      name = category;
    }
  } catch (e) {
    problem.textContent = e.message;
    done = false;
  }
  for (const b of buttons) b.disabled = false;
  if (moved) settle();
  drawSorter();
  sayTicked(moved ? `${videos(moved)} put in ${name}. ` : "");
  if (!state.items.some((i) => !i.categories.length)) {
    sorter.close();
    toast("Everything is sorted");
  }
  return done;
}

$("backup").onclick = () => {
  const list = state.items.map(({ n, categories, ...rest }) => ({ ...rest, categories: categories.join("; "), link: linkTo(rest) }));
  const url = URL.createObjectURL(new Blob([JSON.stringify(list, null, 2)], { type: "application/json" }));
  el("a", { href: url, download: `my-youtube-shelf-${new Date().toISOString().slice(0, 10)}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

load();
