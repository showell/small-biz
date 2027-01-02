export const canvas = document.getElementById("pos");
export const ctx = canvas.getContext("2d");
export const PAD = 10;

export const C = {
  bg: "#efebe2", panel: "#ffffff", ink: "#1d1d1d", muted: "#77736a", edge: "#c9c1b0",
  tab: "#ddd6c6", on: "#3a5a40", tile: "#f8f6f0", size: "#e4eedf", select: "#fff1b8",
  addOn: "#e8e2f3", addOnOn: "#5b3f8c", no: "#5f5a52", danger: "#8a1538", pink: "#f9c6d6", record: "#2f6f3e",
  shade: "rgba(30, 26, 20, 0.45)", fake: "#8a8378", pickOn: "#2c5d8a", pick: "#e1ebf4", deal: "#2f6f3e",
  dealBg: "#d8ecd9", later: "#d98a1c",
};

let hits = [];
let dpr = 1;
let view = { s: 1, ox: 0, oy: 0 };

export function place(s, ox, oy) {
  view = { s, ox, oy };
  ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
}

function font(px, weight) {
  return `${weight || "500"} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
}

export function text(s, x, y, { px = 18, weight, color = C.ink, align = "left", maxWidth } = {}) {
  let size = px;
  ctx.font = font(size, weight);
  while (maxWidth && size > 10 && ctx.measureText(s).width > maxWidth) {
    size -= 1;
    ctx.font = font(size, weight);
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}

export function rect(x, y, w, h, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export function hit(x, y, w, h, action, quiet) {
  const { s, ox, oy } = view;
  hits.push({ x: ox + x * s, y: oy + y * s, w: w * s, h: h * s, action, quiet });
}

export function button(x, y, w, h, label, action, { fill = C.tile, color = C.ink, px = 18, weight } = {}) {
  rect(x, y, w, h, fill, C.edge);
  text(label, x + w / 2, y + h / 2, { px, weight, color, align: "center", maxWidth: w - 12 });
  if (action) hit(x, y, w, h, action);
}

export function checkbox(x, y, on, label, action) {
  rect(x, y, 36, 36, on ? C.on : C.panel, C.edge);
  if (on) {
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 9, y + 18);
    ctx.lineTo(x + 15, y + 25);
    ctx.lineTo(x + 27, y + 11);
    ctx.stroke();
  }
  text(label, x + 50, y + 18, { px: 20, weight: "600" });
  hit(x - 8, y - 8, 66 + ctx.measureText(label).width, 52, action);
}

export function pill(label, fill, right, y) {
  rect(right - 52, y, 46, 22, fill);
  text(label, right - 29, y + 11, { px: 12, weight: "800", color: "#fff", align: "center" });
}

export function servedIcon(served, cx, cy) {
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fillStyle = served ? C.deal : C.later;
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (served) {
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx - 1.5, cy + 5);
    ctx.lineTo(cx + 6.5, cy - 5);
  } else {
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + 5, cy + 3);
  }
  ctx.stroke();
}

export function startFrame() {
  dpr = window.devicePixelRatio || 1;
  const W = window.innerWidth;
  const H = window.innerHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
  }
  place(1, 0, 0);
  hits = [];
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  return { W, H };
}

export function shade(W, H) {
  hits = [];
  ctx.fillStyle = C.shade;
  ctx.fillRect(0, 0, W, H);
  hit(0, 0, W, H, () => {}, true);
}

const press = { key: null, action: null, quiet: false, until: 0 };
let pressTimer = 0;

function hitKey(h) {
  return `${h.x},${h.y},${h.w},${h.h}`;
}

function drawPressed() {
  const h = hits.find((r) => hitKey(r) === press.key);
  if (!h || press.quiet) return;
  ctx.beginPath();
  ctx.roundRect(h.x, h.y, h.w, h.h, 8);
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.fill();
  ctx.strokeStyle = C.on;
  ctx.lineWidth = 3;
  ctx.stroke();
}

export function finishFrame(W, H) {
  place(1, 0, 0);
  drawPressed();
  const off = hits.filter((h) => h.x < -0.5 || h.y < -0.5 || h.x + h.w > W + 0.5 || h.y + h.h > H + 0.5);
  window.offScreen = off.length;
  if (off.length > 0) {
    ctx.fillStyle = C.danger;
    ctx.fillRect(0, H - 28, W, 28);
    text(`A button is off the screen at ${W}×${H}`, W / 2, H - 14, { px: 15, weight: "800", color: "#fff", align: "center" });
  }
}

let reported = "";
let reportTimer = 0;

function reportViewport() {
  const size = `${window.innerWidth}x${window.innerHeight}`;
  if (size === reported) return;
  reported = size;
  fetch(`viewport?w=${window.innerWidth}&h=${window.innerHeight}`, { method: "POST" }).catch(() => {});
}

function hitAt(e) {
  const r = canvas.getBoundingClientRect();
  const px = e.clientX - r.left;
  const py = e.clientY - r.top;
  for (let i = hits.length - 1; i >= 0; i -= 1) {
    const h = hits[i];
    if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) return h;
  }
  return null;
}

export function listen(draw) {
  function release() {
    clearTimeout(pressTimer);
    press.key = null;
    press.action = null;
    draw();
  }
  canvas.addEventListener("pointerdown", (e) => {
    const h = hitAt(e);
    clearTimeout(pressTimer);
    press.key = h ? hitKey(h) : null;
    press.action = h ? h.action : null;
    press.quiet = h ? !!h.quiet : false;
    press.until = performance.now() + 150;
    if (h) canvas.setPointerCapture(e.pointerId);
    draw();
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!press.key) return;
    const h = hitAt(e);
    const action = h && hitKey(h) === press.key ? press.action : null;
    const wait = Math.max(0, press.until - performance.now());
    if (action) action();
    draw();
    pressTimer = setTimeout(release, wait);
  });
  canvas.addEventListener("pointercancel", release);
  window.addEventListener("resize", () => {
    draw();
    clearTimeout(reportTimer);
    reportTimer = setTimeout(reportViewport, 1000);
  });
  reportViewport();
  setInterval(() => { if (!press.key) draw(); }, 30000);
}
