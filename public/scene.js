// The 3D shelf. It draws real, solid books on a curved plank, and flies the chosen one
// down to the desk and back. One unit in the scene is one pixel on the page.
//
// The page keeps an ordinary, invisible row of buttons that does the scrolling and works
// with keyboards and screen readers; this file only draws what that row describes.
import * as T from "./vendor/three.js";
import { artwork, look } from "./covers.js";

const EYE = 1400; // how far the viewer stands from the shelf
const FLY = 1250, RETURN = 900; // milliseconds
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));

export function createScene({ canvas, area, shelf, still }) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera();
  scene.fog = new T.Fog("#171b3a", EYE + 30, EYE + 620);
  scene.add(new T.AmbientLight("#ffffff", 1.75));
  const lamp = new T.DirectionalLight("#fff1d8", 1.75);
  lamp.position.set(-0.35, 0.75, 1);
  scene.add(lamp);

  let W = 1, H = 1, R = 1000, base = 0, ratio = 1, dirty = true;
  const eyeY = 46;
  const row = new Map(); // id -> what to draw, in shelf order
  const meshes = new Map(); // id -> built book
  const cloths = new Map();
  let period = 0, travelled = 0;
  let hover = null, lean = 0, lastScroll = shelf.scrollLeft, lastTime = 0, introAt = -1e9, introHeight = 0;
  let mouse = { x: 0, y: 0 };
  let falling = []; // books tumbling off the shelf
  const rising = new Map(); // id -> when it starts to come up from below
  const FALL = 480, RISE = 640;

  // ---------- materials ----------
  const texture = (c) => {
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const sheet = (w, h) => {
    const c = document.createElement("canvas");
    c.width = Math.max(2, Math.round(w));
    c.height = Math.max(2, Math.round(h));
    return [c, c.getContext("2d")];
  };
  // Books from the Library are a little darker than the ones on the shelf.
  const DIM = "#c2c2d0";
  const tone = (b) => (b.library ? DIM : "#ffffff");
  const cloth = (hex, b) => {
    const key = hex + tone(b);
    if (!cloths.has(key)) cloths.set(key, new T.MeshLambertMaterial({ color: new T.Color(hex).multiply(new T.Color(tone(b))) }));
    return cloths.get(key);
  };
  const pages = new T.MeshLambertMaterial({ map: pageTexture() });
  const dimPages = new T.MeshLambertMaterial({ map: pages.map, color: DIM });
  function pageTexture() {
    const [c, g] = sheet(64, 8);
    for (let x = 0; x < 64; x++) {
      g.fillStyle = ["#f3e9cf", "#e6d9b8", "#efe3c6", "#d9caa5"][(x * 7) % 4];
      g.fillRect(x, 0, 1, 8);
    }
    return texture(c);
  }
  const wood = woodTexture();
  function woodTexture() {
    const [c, g] = sheet(1024, 64);
    g.fillStyle = "#a06a45";
    g.fillRect(0, 0, 1024, 64);
    for (let i = 0; i < 46; i++) {
      // Whole waves, so the grain meets itself when the texture repeats.
      const y = (i * 37) % 64, waves = 1 + (i % 3), size = 1 + (i % 4);
      g.strokeStyle = i % 2 ? "rgb(74 40 20 / .22)" : "rgb(222 170 120 / .16)";
      g.lineWidth = 0.6 + (i % 3) * 0.6;
      g.beginPath();
      for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + Math.sin((x / 1024) * Math.PI * 2 * waves + i) * size);
      g.stroke();
    }
    const t = texture(c);
    t.wrapS = T.RepeatWrapping;
    return t;
  }

  // ---------- a book ----------
  // Spine towards the viewer (+z), front cover on the right (+x), as a book stands on a shelf.
  function bookGeometry(w, h, d) {
    const pos = [], uv = [], normal = [], index = [], groups = [];
    const quad = (a, b, c, e, n, u = [0, 0, 1, 0, 1, 1, 0, 1]) => {
      const i = pos.length / 3;
      pos.push(...a, ...b, ...c, ...e);
      normal.push(...(n.length === 3 ? [...n, ...n, ...n, ...n] : n));
      uv.push(...u);
      index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const group = (material, build) => {
      const start = index.length;
      build();
      groups.push([start, index.length - start, material]);
    };
    const x = w / 2, y = h / 2, board = Math.min(3, w * 0.09), inset = 4, bulge = Math.min(7, w * 0.15), n = 8;
    const arc = (i) => {
      const t = (i / n) * 2 - 1;
      return [t * x, bulge * (1 - t * t), (2 * bulge * t) / x];
    };
    const facing = (slope) => {
      const l = Math.hypot(slope, 1);
      return [slope / l, 0, 1 / l];
    };
    group(0, () => {
      for (let i = 0; i < n; i++) {
        const [x1, z1, s1] = arc(i), [x2, z2, s2] = arc(i + 1), n1 = facing(s1), n2 = facing(s2);
        quad([x1, -y, z1], [x2, -y, z2], [x2, y, z2], [x1, y, z1], [...n1, ...n2, ...n2, ...n1], [i / n, 0, (i + 1) / n, 0, (i + 1) / n, 1, i / n, 1]);
      }
    });
    group(1, () => quad([x, -y, 0], [x, -y, -d], [x, y, -d], [x, y, 0], [1, 0, 0]));
    group(2, () => {
      quad([-x, -y, -d], [-x, -y, 0], [-x, y, 0], [-x, y, -d], [-1, 0, 0]);
      for (const side of [-1, 1]) {
        const a = side < 0 ? -x : x - board, b = side < 0 ? -x + board : x, inner = side < 0 ? b : a;
        for (const top of [-1, 1]) {
          const Y = y * top, p = [[a, Y, 0], [b, Y, 0], [b, Y, -d], [a, Y, -d]];
          quad(...(top > 0 ? p : p.reverse()), [0, top, 0]);
        }
        quad([a, -y, -d], [a, y, -d], [b, y, -d], [b, -y, -d], [0, 0, -1]);
        const q = [[inner, -y, 0], [inner, -y, -d], [inner, y, -d], [inner, y, 0]];
        quad(...(side < 0 ? q : q.reverse()), [-side, 0, 0]);
      }
      for (let i = 0; i < n; i++) {
        const [x1, z1] = arc(i), [x2, z2] = arc(i + 1);
        quad([x1, y, z1], [x2, y, z2], [x2, y, -2], [x1, y, -2], [0, 1, 0]);
      }
    });
    group(3, () => {
      const a = -x + board, b = x - board, t = y - inset, e = -d + inset;
      quad([a, t, 0], [b, t, 0], [b, t, e], [a, t, e], [0, 1, 0]);
      quad([a, -t, e], [b, -t, e], [b, -t, 0], [a, -t, 0], [0, -1, 0]);
      quad([b, -t, e], [a, -t, e], [a, t, e], [b, t, e], [0, 0, -1]);
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    for (const g of groups) geo.addGroup(...g);
    return geo;
  }

  // Cloth weave and worn edges, so the colour doesn't look like plastic.
  function weave(g, w, h) {
    g.save();
    g.globalAlpha = 0.045;
    g.fillStyle = "#000";
    for (let y = 0; y < h; y += 1.6) g.fillRect(0, y, w, 0.8);
    g.globalAlpha = 1;
    const edge = g.createLinearGradient(0, 0, 0, h);
    edge.addColorStop(0, "rgb(255 255 255 / .2)");
    edge.addColorStop(0.02, "rgb(255 255 255 / 0)");
    edge.addColorStop(0.975, "rgb(0 0 0 / 0)");
    edge.addColorStop(1, "rgb(0 0 0 / .28)");
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    g.restore();
  }

  function spineTexture(b) {
    const k = Math.min(3, ratio * 1.25);
    const [c, g] = sheet(b.w * k, b.h * k);
    g.scale(k, k);
    const main = look(b.item.categories[0]);
    const second = b.item.categories[1] ? look(b.item.categories[1]).cloth : main.ink;
    g.fillStyle = main.cloth;
    g.fillRect(0, 0, b.w, b.h);
    g.fillStyle = second;
    g.fillRect(0, b.h - 25, b.w, 11);
    g.fillRect(0, 8, b.w, 2);
    weave(g, b.w, b.h);
    const px = parseFloat(b.font.match(/([\d.]+)px/)[1]), step = px * 1.16;
    g.fillStyle = main.ink;
    g.font = b.font;
    g.textBaseline = "middle";
    g.translate(b.w / 2, 17);
    g.rotate(Math.PI / 2);
    b.lines.forEach((text, i) => g.fillText(text, 0, (i - (b.lines.length - 1) / 2) * step + 1));
    return texture(c);
  }

  // The front cover: title, channel and the category's drawing.
  function coverTexture(b, done) {
    const k = 3.2, w = b.d, h = b.h;
    const [c, g] = sheet(w * k, h * k);
    const main = look(b.item.categories[0]);
    const flip = b.flip, left = 15, room = w - left - 12;
    g.scale(k, k);
    g.fillStyle = main.cloth;
    g.fillRect(0, 0, w, h);
    const wrap = (font, text, most) => {
      g.font = font;
      const lines = [""];
      for (const word of text.split(" ")) {
        const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
        if (!lines.at(-1) || g.measureText(next).width <= room) lines[lines.length - 1] = next;
        else lines.push(word);
      }
      if (lines.length > most) lines[most - 1] = `${lines[most - 1].replace(/[\s.,:;–-]+$/, "")}…`;
      return { lines: lines.slice(0, most), fits: lines.length <= most && lines.every((l) => g.measureText(l).width <= room) };
    };
    let size = 19, title;
    do title = wrap(`${(size -= 0.5)}px "Young Serif"`, b.item.title, Math.floor((h * 0.44) / (size * 1.16)));
    while (!title.fits && size > 8.5);
    const by = wrap('560 9.5px "Anek Latin"', b.item.channel, 2).lines;
    const block = title.lines.length * size * 1.16 + 5 + by.length * 11.5 + 24;
    const top = flip ? h - block : 0;
    g.fillStyle = main.ink;
    g.textBaseline = "top";
    let y = top + 13;
    g.font = `${size}px "Young Serif"`;
    for (const l of title.lines) (g.fillText(l, left, y), (y += size * 1.16));
    y += 5;
    g.font = '560 9.5px "Anek Latin"';
    for (const l of by) (g.fillText(l, left, y), (y += 11.5));
    const finish = () => {
      const groove = g.createLinearGradient(0, 0, 12, 0);
      groove.addColorStop(0, "rgb(0 0 0 / .05)");
      groove.addColorStop(0.55, "rgb(0 0 0 / .28)");
      groove.addColorStop(0.75, "rgb(255 255 255 / .16)");
      groove.addColorStop(1, "rgb(0 0 0 / 0)");
      g.fillStyle = groove;
      g.fillRect(0, 0, 12, h);
      weave(g, w, h);
      done(texture(c));
    };
    const art = new Image();
    const space = h - block;
    art.onload = () => {
      const s = Math.max(w / 220, space / 190), aw = 220 * s, ah = 190 * s, at = flip ? 0 : block;
      g.save();
      g.beginPath();
      g.rect(0, at, w, space);
      g.clip();
      g.drawImage(art, (w - aw) / 2, at + (space - ah) / 2, aw, ah);
      g.restore();
      finish();
    };
    art.onerror = finish;
    art.src = "data:image/svg+xml," + encodeURIComponent(artwork(b.item).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="880" height="760" '));
  }

  const shade = shadowTexture();
  function shadowTexture() {
    const [c, g] = sheet(128, 128);
    // Draws off the sheet and keeps only the soft shadow (Safari has no canvas blur).
    g.shadowColor = "#03040f";
    g.shadowBlur = 22;
    g.shadowOffsetX = 200;
    g.fillRect(-174, 26, 76, 76);
    g.fillRect(-174, 26, 76, 76);
    return texture(c);
  }

  function build(b) {
    const hex = look(b.item.categories[0]).cloth;
    const spine = new T.MeshLambertMaterial({ map: spineTexture(b), color: tone(b) });
    const cover = new T.MeshLambertMaterial({ color: cloth(hex, b).color });
    const mesh = new T.Mesh(bookGeometry(b.w, b.h, b.d), [spine, cover, cloth(hex, b), b.library ? dimPages : pages]);
    // The group's origin is the foot of the spine, which is what stands on the plank.
    mesh.position.y = b.h / 2;
    const group = new T.Group();
    group.add(mesh);
    const m = { group, mesh, spine, cover, lift: 0, fly: null, p: 0, ribbon: null, flag: null, shadow: null, b };
    if (b.watched) {
      m.ribbon = new T.Mesh(new T.PlaneGeometry(10, 28), new T.MeshLambertMaterial({ color: hex === "#f0b33a" ? "#2b3a8c" : "#f0b33a", side: T.DoubleSide }));
      m.ribbon.rotation.x = -0.25;
      group.add(m.ribbon);
    }
    if (b.urgent) {
      // Red, wider and taller than the watched ribbon, on the other side, with a forked end.
      m.flag = new T.Group();
      for (const [grow, color, z] of [[1.6, "#fff3df", -0.6], [0, "#e3202f", 0]]) {
        const x = 6.5 + grow, y = 21 + grow, geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.Float32BufferAttribute([-x, -y, 0, x, -y, 0, x, y, 0, 0, y - 9, 0, -x, y, 0], 3));
        geo.setIndex([0, 1, 3, 1, 2, 3, 0, 3, 4]);
        const part = new T.Mesh(geo, new T.MeshBasicMaterial({ color, side: T.DoubleSide, fog: false }));
        part.position.z = z;
        m.flag.add(part);
      }
      m.flag.rotation.x = -0.12;
      group.add(m.flag);
    }
    hang(m, b.h, 0);
    scene.add(group);
    meshes.set(b.id, m);
    return m;
  }
  // Puts the ribbons at the top of the spine, wherever the book has turned to.
  function hang(m, top, back) {
    m.ribbon?.position.set(m.b.w * 0.2, top + 6, -7 + back);
    m.flag?.position.set(m.b.w * -0.22, top + 8, -5 + back);
  }
  function discard(id) {
    const m = meshes.get(id);
    if (!m) return;
    meshes.delete(id);
    dispose(m);
  }
  function dispose(m) {
    scene.remove(m.group);
    m.mesh.geometry.dispose();
    for (const x of [m.spine, m.cover]) (x.map?.dispose(), x.dispose());
    for (const x of [m.ribbon, ...(m.flag?.children ?? [])]) if (x) (x.geometry.dispose(), x.material.dispose());
    if (m.shadow) (scene.remove(m.shadow), m.shadow.geometry.dispose(), m.shadow.material.dispose());
  }
  function needCover(m) {
    if (m.cover.map || m.asked) return;
    m.asked = true;
    coverTexture(m.b, (t) => {
      const book = meshes.get(m.b.id); // it may have been rebuilt while the drawing loaded
      if (!book || book.b.face !== m.b.face) return t.dispose();
      book.cover.map = t;
      book.cover.color.set(tone(book.b));
      book.cover.needsUpdate = true;
      dirty = true;
    });
  }

  // ---------- plank ----------
  const plank = new T.Mesh(new T.BufferGeometry(), [new T.MeshLambertMaterial({ map: wood }), new T.MeshLambertMaterial({ map: wood, color: "#b79a86" })]);
  scene.add(plank);
  function shapePlank() {
    const n = 72, reach = Math.min(1.2, (W * 0.75) / R + 0.12), front = R + 30, back = R - 178, thick = 19;
    const pos = [], uv = [], normal = [], index = [];
    const strip = (r1, y1, r2, y2, nrm, v1, v2) => {
      const first = pos.length / 3;
      for (let i = 0; i <= n; i++) {
        const a = mix(-reach, reach, i / n), s = Math.sin(a), c = Math.cos(a), u = (a * R) / 900;
        pos.push(r1 * s, y1, r1 * c - R, r2 * s, y2, r2 * c - R);
        const N = nrm(s, c);
        normal.push(...N, ...N);
        uv.push(u, v1, u, v2);
        if (i < n) index.push(first + i * 2, first + i * 2 + 2, first + i * 2 + 1, first + i * 2 + 1, first + i * 2 + 2, first + i * 2 + 3);
      }
    };
    strip(front, 0, back, 0, () => [0, 1, 0], 0, 1);
    const half = index.length;
    strip(front, -thick, front, 0, (s, c) => [s, 0, c], 0.1, 0.42);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.addGroup(0, half, 0);
    geo.addGroup(half, index.length - half, 1);
    plank.geometry.dispose();
    plank.geometry = geo;
    plank.position.set(W / 2, base, 0);
  }

  // ---------- size ----------
  function resize() {
    const w = area.clientWidth, h = area.offsetHeight;
    const r = Math.min(2, devicePixelRatio || 1);
    if (w === W && h === H && r === ratio) return;
    const reshape = w !== W;
    if (r !== ratio) for (const id of [...meshes.keys()]) if (!meshes.get(id).p) discard(id);
    [W, H, ratio] = [w, h, r];
    R = Math.max(620, W * 1.95);
    base = -(shelf.offsetTop + shelf.offsetHeight);
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    canvas.style.height = `${H}px`;
    // An off-centre view: the viewer faces the middle of the shelf, however tall the page is.
    const near = 300, k = near / EYE;
    camera.position.set(W / 2, eyeY, EYE);
    camera.projectionMatrix.makePerspective((-W / 2) * k, (W / 2) * k, -eyeY * k, (-H - eyeY) * k, near, 4000);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    if (reshape) shapePlank();
    dirty = true;
    render(performance.now());
  }
  new ResizeObserver(resize).observe(area);

  // Where a point in the scene lands on the page, measured from the canvas's top left corner.
  const project = (x, y, z) => {
    const k = EYE / (EYE - z);
    return [W / 2 + (x - W / 2) * k, -(eyeY + (y - eyeY) * k)];
  };
  // The reverse: the point at depth z that appears at (px, py).
  const unproject = (px, py, z) => {
    const k = (EYE - z) / EYE;
    return [W / 2 + (px - W / 2) * k, eyeY + (-py - eyeY) * k, z];
  };

  // ---------- where each book goes ----------
  const arcOf = (b) => {
    const away = b.el.offsetLeft + b.w / 2 - shelf.scrollLeft - W / 2;
    return (period ? away - period * Math.round(away / period) : away) / R;
  };

  const viewReach = () => Math.min(1.1, (W / 2 + 130) / R + 0.07);

  function slot(b, forward = 0, up = 0, a = arcOf(b)) {
    const r = R + forward - 4;
    return { x: W / 2 + r * Math.sin(a), y: base + up, z: r * Math.cos(a) - R, ry: a };
  }

  function desk(b) {
    const stage = area.querySelector(".stage");
    if (!stage || !stage.offsetParent) return null;
    const A = area.getBoundingClientRect(), S = stage.getBoundingClientRect();
    const scale = Math.min(1.5, (S.height - 88) / b.h, (S.width - 44) / (b.d + b.w * 0.4));
    const px = S.left - A.left + S.width / 2, py = S.top - A.top + S.height / 2;
    const [x, y, z] = unproject(px, py, 70);
    // Turn it to face the viewer, who stands above and to one side, then give it a casual angle.
    const aside = Math.atan((W / 2 - x) / EYE), above = Math.atan((eyeY - y) / EYE);
    return { x, y, z, scale, ry: -Math.PI / 2 + aside + 0.27 + mouse.x * 0.16, rx: -above + 0.09 + mouse.y * 0.1, rz: -0.055 };
  }

  function place(m, now) {
    const { group: g, b } = m;
    if (!m.p && (m.rise || m.slide) && b.el.isConnected) return arrive(m, now);
    m.rise = m.slide = null;
    const intro = introHeight ? clamp((now - introAt - Math.abs(arcOf(b) + 0.35) * 620) / 480) : 1;
    const from = b.el.isConnected ? slot(b, m.lift * 46, m.lift * 12) : { x: W / 2, y: base + 60, z: 0, ry: 0 };
    if (!m.p) {
      if (b.el.isConnected) m.arc = arcOf(b);
      const fall = 1 - intro;
      g.position.set(from.x, from.y + introHeight * fall * fall, from.z);
      g.rotation.set(m.lift * 0.05, from.ry, lean * (1 - m.lift), "YXZ");
      g.scale.setScalar(1);
      m.mesh.position.set(0, b.h / 2, 0);
      if (m.shadow) m.shadow.visible = false;
      return intro < 1;
    }
    const to = desk(b) ?? m.lastDesk;
    if (!to) return false;
    m.lastDesk = to;
    // Slide out of the row, then turn the cover round while falling to the desk.
    const p = m.p, out = smooth(p / 0.26), go = smooth((p - 0.17) / 0.83), turn = smooth((p - 0.16) / 0.6);
    const start = b.el.isConnected ? slot(b, mix(m.lift * 46, 215, out), m.lift * 12) : from;
    const drop = go ** 1.5;
    // Half a book's height moves the turning point from the foot to the middle.
    const middle = b.h / 2;
    const since = m.landed ? (now - m.landed) / 1000 : 9;
    const bounce = still() ? 0 : Math.exp(-6.5 * since) * Math.abs(Math.sin(since * 11)) * 15;
    g.position.set(mix(start.x, to.x, go), mix(start.y + middle, to.y, drop) + bounce, mix(start.z, to.z, go) + Math.sin(Math.PI * go) * 150 + bounce * 2);
    g.rotation.set(mix(0, to.rx, go) + Math.sin(Math.PI * go) * 0.3, mix(start.ry, to.ry, turn), mix(0, to.rz, go) + Math.sin(Math.PI * go) * -0.1 - bounce * 0.002, "XZY");
    g.scale.setScalar(mix(1, to.scale, go));
    // As it turns, the book's centre has to move from the spine to the middle of the cover.
    m.mesh.position.set(0, 0, (b.d / 2) * turn);
    hang(m, middle, (b.d / 2) * turn);
    if (!m.shadow) {
      m.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, fog: false }));
      scene.add(m.shadow);
    }
    const height = clamp((g.position.z - to.z) / 170 + (g.position.y - to.y) / 420), near = smooth((p - 0.55) / 0.45);
    m.shadow.visible = near > 0.01;
    m.shadow.material.opacity = near * (0.85 - height * 0.5);
    const grow = 1.62 + height * 0.5;
    const [sx, sy, sz] = unproject(...project(to.x + 14 + height * 26, to.y - 20 - height * 36, to.z), -70);
    m.shadow.position.set(sx, sy, sz);
    m.shadow.scale.set(b.d * to.scale * grow * 1.06, b.h * to.scale * grow, 1);
    m.shadow.rotation.z = to.rz;
    return bounce > 0.05;
  }

  // Coming up from below, or moving along to a new place.
  function arrive(m, now) {
    const { group: g, b } = m;
    g.scale.setScalar(1);
    m.mesh.position.set(0, b.h / 2, 0);
    if (m.rise) {
      const t = clamp((now - m.rise) / RISE), e = 1 - (1 - t) ** 3, s = slot(b);
      const depth = (H + base) + 330, tilt = 1 - smooth((t - 0.1) / 0.9);
      g.position.set(s.x + tilt * 60, s.y - depth * (1 - e), s.z + Math.sin(Math.PI * e) * 90 + (1 - e) * 60);
      g.rotation.set(tilt * 0.55, s.ry, tilt * 0.85, "YXZ");
      m.arc = s.ry;
      if (t === 1) m.rise = null;
    } else {
      const t = clamp((now - m.slide.at) / 620), a = mix(m.slide.from, arcOf(b), smooth(t)), hop = Math.sin(Math.PI * t);
      const s = slot(b, hop * 34, hop * 10, a);
      g.position.set(s.x, s.y, s.z);
      g.rotation.set(0, s.ry, hop * Math.sign(m.slide.from - arcOf(b)) * 0.07, "YXZ");
      m.arc = a;
      if (t === 1) m.slide = null;
    }
    return true;
  }

  // Tipping forward off the edge, then tumbling out of sight. Returns false once it's gone.
  function tumble(m, now) {
    const { from, at, spin, twist } = m.fall, t = (now - at) / 1000, g = m.group;
    if (t <= 0) return true;
    const tip = Math.min(1, t / 0.26), u = Math.max(0, t - 0.13);
    g.position.set(from.x + spin * 70 * u, from.y - 1900 * u * u, from.z + 60 * tip * tip + 330 * u);
    g.rotation.set(from.rx + 0.42 * tip * tip + 1.7 * u, from.ry + twist * u, from.rz + spin * u, "YXZ");
    return g.position.y > -H - 420;
  }

  // ---------- drawing ----------
  const used = []; // oldest first, so far-away books can be thrown out
  function render(now) {
    const dt = clamp((now - lastTime) / 1000, 0, 0.05);
    lastTime = now;
    let busy = false;
    // Books lean back when the shelf moves fast, then settle.
    // A jump of whole lengths is the endless row starting over, not movement.
    let moved = shelf.scrollLeft - lastScroll;
    if (period) moved -= period * Math.round(moved / period);
    travelled += moved;
    const speed = dt ? moved / dt : 0;
    if (shelf.scrollLeft !== lastScroll) dirty = true;
    lastScroll = shelf.scrollLeft;
    const want = still() || Math.abs(speed) < 60 ? 0 : clamp(speed / 26000, -0.13, 0.13);
    lean += (want - lean) * Math.min(1, dt * 7);
    if (Math.abs(lean) > 0.0006) busy = true;
    else lean = 0;

    const reach = viewReach();
    for (const b of row.values()) {
      let m = meshes.get(b.id);
      const inView = Math.abs(arcOf(b)) < reach;
      if (!inView && !m?.p) {
        if (m) m.group.visible = false;
        continue;
      }
      const start = rising.get(b.id);
      if (start && !m?.p) {
        busy = true;
        if (now < start) {
          if (m) m.group.visible = false;
          continue;
        }
      }
      if (!m) {
        m = build(b);
        dirty = true;
      }
      if (start) {
        rising.delete(b.id);
        if (!m.p) m.rise = start;
      }
      m.group.visible = true;
      m.seen = now;
      const lifted = hover === b.id && !m.p ? 1 : 0;
      if (m.lift !== lifted) {
        m.lift = still() ? lifted : m.lift + (lifted - m.lift) * Math.min(1, dt * 13);
        if (Math.abs(m.lift - lifted) < 0.004) m.lift = lifted;
        busy = true;
      }
    }
    for (const [id, m] of meshes) {
      if (m.fly) {
        const t = still() ? 1 : clamp((now - m.fly.at) / m.fly.ms);
        m.p = mix(m.fly.from, m.fly.to, t);
        busy = true;
        if (t === 1) {
          m.p = m.fly.to;
          if (m.p === 1) m.landed = now;
          m.fly = null;
          if (!m.p) {
            m.landed = 0;
            hang(m, m.b.h, 0);
            if (!row.has(id)) {
              discard(id);
              continue;
            }
          }
        }
      }
      if (m.group.visible && place(m, now)) busy = true;
    }
    if (falling.length) {
      busy = true;
      falling = falling.filter((m) => tumble(m, now) || dispose(m));
    }
    if (meshes.size > 130) {
      const old = [...meshes].filter(([, m]) => !m.p && !m.group.visible).sort((a, b) => a[1].seen - b[1].seen);
      for (const [id] of old.slice(0, meshes.size - 90)) discard(id);
    }
    if (dirty || busy) {
      wood.offset.x = (travelled / 900) % 1;
      renderer.render(scene, camera);
    }
    dirty = false;
  }
  let alive = true;
  (function loop(now) {
    if (!alive) return;
    if (now !== undefined && W > 1) render(now);
    requestAnimationFrame(loop);
  })();

  // ---------- what the page can ask for ----------
  return {
    // list: {id, el, w, h, d, item, lines, font, face, marks, watched, urgent, library, flip}. how is "drop" to let them
    // fall into place, "change" to tumble the old ones off and bring the new ones up, or "".
    // If length is given, the row repeats endlessly every that many pixels.
    setBooks(list, how = "", length = 0) {
      if (length !== period) lastScroll = shelf.scrollLeft;
      period = length;
      const next = new Map(list.map((b) => [b.id, b]));
      const now = performance.now(), reach = viewReach();
      rising.clear();
      if (how === "change" && !still()) {
        for (const [id, m] of meshes) {
          if (m.p || !m.group.visible) continue;
          const b = next.get(id), to = b ? arcOf(b) : 9;
          if (Math.abs(to) < reach && Math.abs(to - m.arc) * R < W * 0.9) {
            // Still wanted and nearby: it just moves along.
            if (!m.rise && Math.abs(to - m.arc) * R > 1) m.slide = { from: m.arc, at: now + 90 };
            continue;
          }
          const { position: p, rotation: r } = m.group;
          m.fall = { from: { x: p.x, y: p.y, z: p.z, rx: r.x, ry: r.y, rz: r.z }, at: now + Math.random() * 190, spin: (Math.random() - 0.5) * 2.6, twist: (Math.random() - 0.5) * 2.4 };
          meshes.delete(id);
          falling.push(m);
        }
        const wait = falling.length ? FALL : 60;
        for (const b of next.values()) {
          const a = arcOf(b), m = meshes.get(b.id);
          if (Math.abs(a) < reach && !(m && (m.p || m.group.visible))) rising.set(b.id, now + wait + (a / reach + 1) * 260 + Math.random() * 40);
        }
      }
      for (const [id, m] of meshes) {
        const b = next.get(id);
        if (b && b.marks === m.b.marks && b.face === m.b.face) m.b = b;
        else if (m.p) {
          // The open book stays on the desk even when the filters hide it.
          if (b) {
            // Keep the drawn cover, so it doesn't flicker.
            const { p, fly, landed, lift, cover, asked } = m, same = b.face === m.b.face;
            if (same) m.cover = new T.MeshLambertMaterial();
            discard(id);
            const fresh = build(b);
            Object.assign(fresh, { p, fly, landed, lift });
            if (same) {
              fresh.cover.dispose();
              fresh.mesh.material[1] = cover;
              Object.assign(fresh, { cover, asked });
              if (cover.map) cover.color.set(tone(b));
            } else needCover(fresh);
          }
        } else discard(id);
      }
      row.clear();
      for (const [id, b] of next) row.set(id, b);
      if (how === "drop" && !still()) {
        introAt = now;
        introHeight = 420;
      } else introHeight = 0;
      dirty = true;
    },
    forget: discard,
    hover(id) {
      if (hover === id) return;
      hover = id;
      const m = meshes.get(id);
      if (m) needCover(m);
      dirty = true;
    },
    open(id) {
      for (const [other, m] of meshes) if (other !== id && (m.p || m.fly)) this.close(other);
      const b = row.get(id);
      const m = meshes.get(id) ?? (b && build(b));
      if (!m) return;
      needCover(m);
      m.group.visible = true;
      m.landed = 0;
      m.fly = { at: performance.now(), from: m.p || 0.0001, to: 1, ms: FLY };
      m.p ||= 0.0001;
      dirty = true;
    },
    close(id) {
      const m = meshes.get(id);
      if (!m || !m.p) return;
      m.landed = 0;
      m.fly = { at: performance.now(), from: m.p, to: 0, ms: RETURN * Math.max(0.4, m.p) };
      dirty = true;
    },
    look(x, y) {
      mouse = { x, y };
      for (const m of meshes.values()) if (m.p) dirty = true;
    },
    // Which book is under the pointer?
    pick(clientX, clientY) {
      const A = canvas.getBoundingClientRect(), x = clientX - A.left, y = clientY - A.top;
      let best = null, gap = Infinity;
      for (const b of row.values()) {
        if (meshes.get(b.id)?.p || rising.has(b.id)) continue;
        const box = this.box(b.id);
        if (!box || x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
        const away = Math.abs(x - (box.left + box.right) / 2);
        if (away < gap) [best, gap] = [b.id, away];
      }
      return best;
    },
    // The spine's place on the canvas, at rest.
    box(id) {
      const b = row.get(id);
      if (!b || Math.abs(arcOf(b)) > 1) return null;
      const s = slot(b), half = b.w / 2 + 1;
      const [x1, bottom] = project(s.x - half * Math.cos(s.ry), s.y, s.z), [x2, top] = project(s.x + half * Math.cos(s.ry), s.y + b.h, s.z);
      return { left: x1, right: x2, top: top - 14, bottom: bottom + 6 };
    },
    destroy() {
      alive = false;
      renderer.dispose();
    },
  };
}
