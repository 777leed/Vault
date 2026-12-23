import type { Track } from "./storage";
import type { DragEvent } from "react";
type Origin = { x: number; y: number; w: number };
// One imperative boundary for the hand-drawn SVG and its interruptible animations.
const $ = (id: string) => document.getElementById(id)!;
const quiet = matchMedia("(prefers-reduced-motion: reduce)");
let active: Track | undefined;
let landing: Animation | undefined,
  leaving: Element | undefined,
  overlay: SVGImageElement | null = null,
  cue: Animation | undefined;
function resetMotion() {
  landing?.cancel();
  cue?.cancel();
  leaving?.remove();
  overlay?.remove();
  overlay = null;
}
function locationOf(track: Track) {
  const v = $("vault");
  const rect = Array.from(v.querySelectorAll<HTMLElement>(".item"))
    .find((b) => b.dataset.id === track.id)
    ?.getBoundingClientRect();
  const dock = v.getBoundingClientRect();
  if (rect && rect.y >= dock.y - 6 && rect.y < dock.bottom)
    return {
      x: rect.x + rect.width / 2,
      y: rect.y + rect.width / 2,
      w: rect.width,
    };
  return {
    x: dock.x + dock.width / 2,
    y: dock.bottom - dock.width * 0.3,
    w: dock.width * 0.6,
  };
}
function insertRecord(r: Track, drop?: Origin) {
  if (quiet.matches || document.body.classList.contains("listening")) return;
  const press = $("press"),
    d = disc(),
    unit = 241 / d.r;
  const from = drop || locationOf(r);
  if (active) {
    const old = press.cloneNode(true) as SVGGElement;
    const oldRotor = old.querySelector<SVGGElement>("#record")!;
    oldRotor.style.transform = getComputedStyle($("record")).transform;
    old.removeAttribute("id");
    for (const el of old.querySelectorAll("[id]")) el.removeAttribute("id");
    old.style.pointerEvents = "none";
    press.before(old);
    leaving = old;
    const to = locationOf(active);
    old
      .animate(
        [
          { transform: "translate(0px,0px) scale(1)", opacity: 1 },
          {
            transform: "translate(-50px,-38px) scale(1.03)",
            opacity: 0.85,
            offset: 0.36,
          },
          {
            transform:
              "translate(" +
              (to.x - d.x) * unit +
              "px," +
              (to.y - d.y) * unit +
              "px) scale(.64)",
            opacity: 0,
          },
        ],
        { duration: 470, easing: "cubic-bezier(.4,0,.3,1)" },
      )
      .finished.then(() => old.remove());
  }
  const dx = (from.x - d.x) * unit,
    dy = (from.y - d.y) * unit;
  const start = drop?.w || Math.min(from.w, d.r * 2) * 0.9;
  const frames = Array.from({ length: 65 }, (_, i) => {
    const t = i / 64,
      u = t * t * (3 - 2 * t),
      lift = Math.sin(Math.PI * t) ** 2;
    const x = dx * (1 - u) - lift * (drop ? 14 : 48),
      y = dy * (1 - u) - lift * (drop ? 38 : 125);
    const size =
      1 +
      (start / (2 * d.r) - 1) * (1 - u) +
      0.06 * lift -
      0.009 * Math.sin(t * Math.PI * 4) * lift;
    return {
      transform: "translate(" + x + "px," + y + "px) scale(" + size + ")",
      opacity: drop ? 1 : Math.min(1, t * 6),
    };
  });
  landing = press.animate(frames, { duration: drop ? 535 : 690 });
  const armNode = $("arm");
  cue = armNode.animate(
    [
      { transform: getComputedStyle(armNode).transform },
      { transform: "rotate(-9deg)", offset: 0.22 },
      { transform: "rotate(-9deg)", offset: 0.62 },
      { transform: "rotate(10deg)" },
    ],
    { duration: drop ? 765 : 930, easing: "ease-in-out" },
  );
}
export function dragPreview(e: DragEvent, r: Track, img: HTMLImageElement) {
  const size = Math.round(disc().r * 1.46);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!,
    m = size / 2;
  ctx.beginPath();
  ctx.arc(m, m, m, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, 0, 0, size, size);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#19191b";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(m, m, m * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = "#171719";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(m, m, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  e.dataTransfer.setDragImage(c, m, m);
  return size;
}
export function surface() {
  const canvas = document.createElement("canvas"),
    n = 1024;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d")!;
  if (!ctx.createConicGradient) return;
  const g = ctx.createConicGradient(-Math.PI * 0.72, n / 2, n / 2);
  for (const side of [0, 0.5]) {
    for (const [stop, a] of [
      [0, 0],
      [0.045, 0.035],
      [0.086, 0.16],
      [0.108, 0.22],
      [0.142, 0.08],
      [0.205, 0],
      [0.29, 0],
      [0.35, 0.055],
      [0.38, 0.04],
      [0.43, 0],
    ]) {
      g.addColorStop(
        stop + side,
        "rgba(245,249,255," + a * (side ? 0.75 : 1) + ")",
      );
    }
  }
  g.addColorStop(1, "transparent");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, n, n);
  $("light").setAttribute("href", canvas.toDataURL());
}
export function artwork(name: string) {
  let h = 0;
  for (const c of name) h = (31 * h + c.charCodeAt(0)) >>> 0;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = [
    "#627886",
    "#a36350",
    "#717d62",
    "#876f80",
    "#527b78",
    "#ab744c",
    "#625e7a",
    "#9b5863",
    "#546181",
  ][h % 9];
  ctx.fillRect(0, 0, 512, 512);
  return canvas.toDataURL();
}
function ink(rgb: number[]) {
  const c = rgb.slice();
  function linear(x: number) {
    return x <= 10 ? x / 3294.6 : ((x / 255 + 0.055) / 1.055) ** 2.4;
  }
  while (
    0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]) >
    0.175
  )
    for (let i = 0; i < 3; i++) c[i] = Math.floor(c[i] * 0.94);
  return "rgb(" + c.join(",") + ")";
}
let accentToken = "";
function accent(src: string) {
  const token = (accentToken = src);
  const img = new Image();
  img.onload = () => {
    if (accentToken !== token) return;
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(img, 0, 0, 32, 32);
    const pixels = ctx.getImageData(0, 0, 32, 32).data,
      bins = new Map<string, { sum: number[]; weight: number; n: number }>();
    for (let i = 0; i < pixels.length; i += 4) {
      const rgb = Array.from(pixels.slice(i, i + 3)),
        key = rgb.map((n) => n >> 5).join("");
      const bin = bins.get(key) || { sum: [0, 0, 0], weight: 0, n: 0 };
      bin.n++;
      bin.weight += 1 + (Math.max(...rgb) - Math.min(...rgb)) / 30;
      rgb.forEach((x, j) => (bin.sum[j] += x));
      bins.set(key, bin);
    }
    const colors = [...bins.values()]
      .sort((a, b) => b.weight - a.weight)
      .map((b) => b.sum.map((n) => Math.round(n / b.n)));
    const main = colors[0],
      other =
        colors.find((rgb) => rgb.some((n, i) => Math.abs(n - main[i]) > 65)) ||
        main.map((n) => Math.min(255, n + 55));
    document.documentElement.style.setProperty("--accent", ink(main));
    document.documentElement.style.setProperty(
      "--tone",
      "rgb(" + other.join(",") + ")",
    );
  };
  img.src = src;
}
// Album covers are pre-rendered as circular bitmaps so a square image can
// never flash outside the platter while SVG masks/clip paths rasterize.
const discs = new Map<string, string>();
const pendingDiscs = new Map<string, Promise<string>>();
export function discArtwork(src: string) {
  const ready = discs.get(src);
  if (ready) return Promise.resolve(ready);
  const pending = pendingDiscs.get(src);
  if (pending) return pending;
  const task = new Promise<string>((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const size = 640,
          edge = Math.min(image.naturalWidth, image.naturalHeight) || size,
          canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d")!;
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(
          image,
          (image.naturalWidth - edge) / 2,
          (image.naturalHeight - edge) / 2,
          edge,
          edge,
          0,
          0,
          size,
          size,
        );
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(src);
      }
    };
    image.onerror = () => resolve(src);
    image.src = src;
  }).then((url) => {
    discs.set(src, url);
    pendingDiscs.delete(src);
    return url;
  });
  pendingDiscs.set(src, task);
  return task;
}
export function discSrc(src: string) {
  return discs.get(src) || src;
}
export function disc() {
  const p = ($("press").parentNode as SVGGElement).getScreenCTM()!,
    r = 241 * Math.hypot(p.a, p.b);
  return { x: p.e, y: p.f, r };
}
async function spiral(
  src: string,
  x: number | undefined,
  y: number | undefined,
  r: Track,
) {
  if (quiet.matches || x === undefined || y === undefined || !r) return;
  const rotor = $("record"),
    base = $("album-cover");
  overlay?.remove();
  const art = base.cloneNode(false) as SVGImageElement;
  overlay = art;
  art.removeAttribute("id");
  art.setAttribute("clip-path", "url(#disc)");
  art.setAttribute("href", src);
  art.style.opacity = "0";
  base.after(art);
  const decoded = new Image();
  decoded.src = src;
  await decoded.decode().catch(() => {});
  if (overlay !== art || active?.id !== r.id) {
    art.remove();
    return;
  }
  const m = (rotor as unknown as SVGGElement).getScreenCTM()!;
  const point = new DOMPoint(x, y).matrixTransform(m.inverse());
  const angle = Math.atan2(point.y, point.x),
    radius = Math.min(218, Math.hypot(point.x, point.y));
  const phase = Math.atan2(m.b, m.a);
  const turn = phase < 0 ? phase + Math.PI * 2 : phase;
  const arc = document.body.classList.contains("on") ? 5.2 : 8.4;
  const frames = Array.from({ length: 81 }, (_, i) => {
    const t = i / 80,
      u = t * t * (3 - 2 * t),
      q = u * u * (3 - 2 * u);
    const theta = angle + q * arc,
      dist = radius * (1 - u);
    const size = 0.24 + 0.76 * u;
    return {
      transform:
        "translate(" +
        Math.cos(theta) * dist +
        "px," +
        Math.sin(theta) * dist +
        "px) rotate(" +
        -turn * (1 - q) +
        "rad) scale(" +
        size +
        ")",
      opacity: Math.min(1, t * 9),
    };
  });
  const motion = art.animate(frames, { duration: 860, fill: "forwards" });
  await motion.finished.catch(() => {});
  if (overlay === art && active?.id === r.id) {
    motion.cancel();
    art.style.opacity = "";
    base.remove();
    art.id = "album-cover";
    overlay = null;
  } else art.remove();
}
export async function snapDisc(record: Track) {
  if (quiet.matches || !Element.prototype.animate) return;
  const cover = await discArtwork(record.cover);
  const onDeck = active?.id === record.id;
  const deck = disc();
  const src = onDeck
    ? { x: deck.x, y: deck.y, w: deck.r * 2 }
    : locationOf(record);
  const size = onDeck
    ? src.w
    : Math.min(innerWidth * 0.55, innerHeight * 0.4, 280);
  const x = onDeck
    ? src.x
    : Math.max(
        size * 0.83,
        Math.min(innerWidth - size * 0.83, src.x - size * 0.5),
      );
  const y = onDeck
    ? src.y
    : Math.max(
        size * 0.63,
        Math.min(innerHeight - size * 0.78, src.y - size * 0.36),
      );
  const lift = onDeck ? 160 : 340;
  const ns = "http://www.w3.org/2000/svg";
  const clone = $("press").cloneNode(true) as SVGGElement;
  clone.querySelector("#album-cover")!.setAttribute("href", cover);
  const rotor = clone.querySelector<SVGGElement>("#record")!;
  rotor.style.transform = onDeck
    ? getComputedStyle($("record")).transform
    : "rotate(-12deg)";
  clone.removeAttribute("id");
  for (const el of clone.querySelectorAll("[id]")) el.removeAttribute("id");
  const cut = [
    [57, 0],
    [54, 16],
    [55, 21],
    [50, 33],
    [52, 36],
    [48, 43],
    [50, 50],
    [46, 57],
    [48, 60],
    [43, 74],
    [45, 77],
    [40, 100],
  ];
  const edge = cut.map(([u, v]) => u + "% " + v + "%").join(",");
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.className = "fracture";
  Object.assign(layer.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: 20,
    left: x - size / 2 + "px",
    top: y - size / 2 + "px",
    width: size + "px",
    height: size + "px",
  });
  const pieces = [];
  for (const side of [-1, 1]) {
    const part = document.createElement("div"),
      svg = document.createElementNS(ns, "svg");
    const end = side < 0 ? "0%" : "100%";
    Object.assign(part.style, {
      position: "absolute",
      inset: "0",
      filter: "drop-shadow(0 6px 6px #0003)",
    });
    svg.setAttribute("viewBox", "-241 -241 482 482");
    svg.style.clipPath =
      "polygon(" + end + " 0%," + edge + "," + end + " 100%)";
    svg.append(clone.cloneNode(true));
    const line = document.createElementNS(ns, "polyline");
    line.setAttribute(
      "points",
      cut
        .map(([u, v]) => [(u - 50) * 4.82, (v - 50) * 4.82].join(","))
        .join(" "),
    );
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "#fcfcff");
    line.setAttribute("stroke-width", "4");
    line.setAttribute("clip-path", "url(#disc)");
    svg.append(line);
    part.append(svg);
    layer.append(part);
    pieces.push({ side, part, line });
  }
  document.body.append(layer);
  const total = lift + 660;
  layer.animate(
    [
      {
        transform:
          "translate(" +
          (src.x - x) +
          "px," +
          (src.y - y) +
          "px) scale(" +
          src.w / size +
          ")",
        opacity: onDeck ? 1 : 0,
      },
      {
        transform: "translate(0,-6px) scale(1.05)",
        opacity: 1,
        offset: lift / total,
      },
      { transform: "translate(0,0) scale(1)", opacity: 1 },
    ],
    { duration: total },
  );
  for (const { side, part, line } of pieces) {
    line.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.82 }, { opacity: 1 }],
      { duration: lift },
    );
    part.animate(
      [
        {
          transform: "translate(0,0) rotate(0deg)",
          easing: "cubic-bezier(.12,.75,.28,1)",
        },
        {
          transform:
            "translate(" + side * 16 + "%,-9%) rotate(" + side * 13 + "deg)",
          offset: 0.27,
          easing: "cubic-bezier(.45,0,.82,.48)",
        },
        {
          transform:
            "translate(" + side * 41 + "%,87%) rotate(" + side * 52 + "deg)",
        },
      ],
      { delay: lift, duration: 660 },
    );
    part.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.44 }, { opacity: 0 }],
      { delay: lift, duration: 660, fill: "forwards" },
    );
  }
  layer
    .animate([{ opacity: 1 }, { opacity: 1 }], { duration: total })
    .finished.finally(() => layer.remove());
  if (onDeck)
    $("press").animate(
      [
        { opacity: 0, transform: "scale(.94)" },
        { opacity: 0, offset: 0.54 },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: total },
    );
}

/** Resolve once the browser has decoded the image, so it paints on the first frame. */
export function decodeImage(src: string) {
  if (!src || src === "data:,") return Promise.resolve();
  const image = new Image();
  image.src = src;
  return image.decode().catch(() => {});
}
let mountToken = 0;
export async function mountDisc(
  track?: Track,
  drop?: Origin,
  animate = true,
) {
  const token = ++mountToken;
  resetMotion();
  const raw = track?.cover || artwork("Vault");
  const src = await discArtwork(raw);
  if (token !== mountToken) return;
  $("album-cover").setAttribute("href", src);
  accent(raw);
  await decodeImage(src);
  if (token !== mountToken) return;
  if (track && animate) insertRecord(track, drop);
  active = track;
}
export async function replaceCover(track: Track, x?: number, y?: number) {
  if (active?.id !== track.id) return;
  const src = await discArtwork(track.cover);
  if (active?.id !== track.id) return;
  active = track;
  await spiral(src, x, y, track);
  if (active === track) {
    $("album-cover").setAttribute("href", src);
    accent(track.cover);
  }
}
