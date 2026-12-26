import { parseMenu } from "./menu.js";
import { newLine, lineName, basePrice, orderPennies, tapAddOn, dropAddOn, formatPennies } from "./order.js";

const canvas = document.getElementById("pos");
const ctx = canvas.getContext("2d");
const state = { menu: null, error: null, category: 0, lines: [], selected: -1, recorded: [] };
let hits = [];

const C = {
  bg: "#efebe2", panel: "#ffffff", ink: "#1d1d1d", muted: "#77736a", edge: "#c9c1b0",
  tab: "#ddd6c6", on: "#3a5a40", tile: "#f8f6f0", size: "#e4eedf", select: "#fff1b8",
  addOn: "#e8e2f3", danger: "#b23a3a", record: "#2f6f3e",
};
const PAD = 10;

function font(px, weight) {
  return `${weight || "500"} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
}

function text(s, x, y, { px = 18, weight, color = C.ink, align = "left", base = "middle", maxWidth } = {}) {
  let size = px;
  ctx.font = font(size, weight);
  while (maxWidth && size > 10 && ctx.measureText(s).width > maxWidth) {
    size -= 1;
    ctx.font = font(size, weight);
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(s, x, y);
}

function rect(x, y, w, h, fill, stroke) {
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

function hit(x, y, w, h, action) {
  hits.push({ x, y, w, h, action });
}

function button(x, y, w, h, label, action, { fill = C.tile, color = C.ink, px = 18, weight } = {}) {
  rect(x, y, w, h, fill, C.edge);
  text(label, x + w / 2, y + h / 2, { px, weight, color, align: "center", maxWidth: w - 12 });
  if (action) hit(x, y, w, h, action);
}

function addLine(item, size) {
  state.lines.push(newLine(item, size));
  state.selected = state.lines.length - 1;
}

function selectedLine() {
  return state.lines[state.selected] || null;
}

function drawTabs(x, y, w, h) {
  const cats = state.menu.categories;
  const tw = (w - PAD * (cats.length - 1)) / cats.length;
  cats.forEach((cat, i) => {
    const on = i === state.category;
    button(x + i * (tw + PAD), y, tw, h, cat.name, () => { state.category = i; },
      { fill: on ? C.on : C.tab, color: on ? "#fff" : C.ink, px: 17, weight: "700" });
  });
}

function drawTile(item, x, y, w, h) {
  if (item.sizes.length === 0) {
    rect(x, y, w, h, C.tile, C.edge);
    text(item.name, x + 12, y + h * 0.36, { px: 20, weight: "600", maxWidth: w - 24 });
    text(item.price.text, x + w - 12, y + h * 0.72, { px: 20, color: C.muted, align: "right" });
    hit(x, y, w, h, () => addLine(item, null));
    return;
  }
  rect(x, y, w, h, C.tile, C.edge);
  text(item.name, x + 12, y + 22, { px: 20, weight: "600", maxWidth: w - 24 });
  const top = y + 44;
  const sh = h - 44 - 8;
  const n = item.sizes.length;
  const sw = (w - 16 - 6 * (n - 1)) / n;
  item.sizes.forEach((size, i) => {
    const sx = x + 8 + i * (sw + 6);
    rect(sx, top, sw, sh, C.size, C.edge);
    text(size.name, sx + sw / 2, top + sh * 0.34, { px: 18, weight: "700", align: "center", maxWidth: sw - 8 });
    text(size.price.text, sx + sw / 2, top + sh * 0.72, { px: 17, color: C.muted, align: "center" });
    hit(sx, top, sw, sh, () => addLine(item, i));
  });
}

function drawItems(x, y, w, h) {
  const items = state.menu.categories[state.category].items;
  const cols = Math.max(1, Math.floor((w + PAD) / (230 + PAD)));
  const tw = (w - PAD * (cols - 1)) / cols;
  const th = 120;
  items.forEach((item, i) => {
    const tx = x + (i % cols) * (tw + PAD);
    const ty = y + Math.floor(i / cols) * (th + PAD);
    if (ty + th <= y + h) drawTile(item, tx, ty, tw, th);
  });
}

function drawAddOns(x, y, w, h) {
  rect(x, y, w, h, C.panel, C.edge);
  const line = selectedLine();
  if (!line) {
    text("Tap an item to start a line", x + 14, y + h / 2, { color: C.muted });
    return;
  }
  text(`Add to: ${lineName(line)}`, x + 14, y + 20, { px: 16, color: C.muted, maxWidth: w - 28 });
  if (line.item.addOns.length === 0) {
    text("No add-ons for this item", x + 14, y + h * 0.62, { color: C.muted });
    return;
  }
  const by = y + 40;
  const bh = h - 50;
  const bw = Math.min(220, (w - 14 - PAD * line.item.addOns.length) / line.item.addOns.length);
  line.item.addOns.forEach((a, i) => {
    const bx = x + 14 + i * (bw + PAD);
    const count = line.counts[i];
    const label = a.each && count > 0 ? `${a.name} ×${count}` : a.name;
    const mw = a.each && count > 0 ? 44 : 0;
    button(bx, by, bw - mw, bh, `${label}  ${a.price.text}`, () => tapAddOn(line, i),
      { fill: count > 0 ? C.on : C.addOn, color: count > 0 ? "#fff" : C.ink, px: 17, weight: "600" });
    if (mw) button(bx + bw - mw + 4, by, mw - 4, bh, "−", () => dropAddOn(line, i), { px: 26, weight: "700" });
  });
}

function lineBlock(line) {
  const rows = [{ label: lineName(line), price: basePrice(line).text, main: true }];
  line.item.addOns.forEach((a, i) => {
    const count = line.counts[i];
    if (count === 0) return;
    rows.push({
      label: count > 1 ? `+ ${count} × ${a.name}` : `+ ${a.name}`,
      price: count > 1 ? formatPennies(a.price.pennies * count) : a.price.text,
    });
  });
  return rows;
}

function drawOrder(x, y, w, h) {
  rect(x, y, w, h, C.panel, C.edge);
  const count = state.lines.length;
  text("ORDER", x + 16, y + 26, { px: 20, weight: "800" });
  text(count === 1 ? "1 item" : `${count} items`, x + w - 16, y + 26, { px: 18, color: C.muted, align: "right" });
  const footH = 190;
  const top = y + 52;
  const bottom = y + h - footH;
  const RH = 28;
  const blocks = state.lines.map((line, i) => ({ i, rows: lineBlock(line) }));
  const heights = blocks.map((b) => b.rows.length * RH + 10);
  let first = blocks.length;
  let used = 0;
  while (first > 0 && used + heights[first - 1] <= bottom - top - (first > 1 ? RH : 0)) {
    first -= 1;
    used += heights[first];
  }
  let cy = top;
  if (first > 0) {
    text(`↑ ${first} earlier ${first === 1 ? "line" : "lines"}`, x + 16, cy + RH / 2, { px: 15, color: C.muted });
    cy += RH;
  }
  blocks.slice(first).forEach((b, k) => {
    const bh = heights[first + k];
    const on = b.i === state.selected;
    if (on) rect(x + 6, cy, w - 12, bh - 4, C.select);
    b.rows.forEach((r, j) => {
      const ry = cy + 4 + j * RH + RH / 2;
      const ix = r.main ? x + 16 : x + 34;
      text(r.label, ix, ry, { px: r.main ? 19 : 16, weight: r.main ? "600" : "400", color: r.main ? C.ink : C.muted, maxWidth: w - 110 - (ix - x) });
      text(r.price, x + w - 16, ry, { px: r.main ? 19 : 16, color: r.main ? C.ink : C.muted, align: "right" });
    });
    hit(x, cy, w, bh, () => { state.selected = b.i; });
    cy += bh;
  });
  const fy = y + h - footH;
  ctx.fillStyle = C.edge;
  ctx.fillRect(x + 10, fy, w - 20, 1);
  text("TOTAL", x + 16, fy + 32, { px: 20, weight: "700" });
  text(formatPennies(orderPennies(state.lines)), x + w - 16, fy + 32, { px: 34, weight: "800", align: "right" });
  const by = fy + 64;
  const bw = (w - 32 - 2 * PAD) / 3;
  const bh = 64;
  button(x + 16, by, bw, bh, "REMOVE", selectedLine() ? removeSelected : null,
    { color: selectedLine() ? C.danger : C.edge, weight: "700" });
  button(x + 16 + bw + PAD, by, bw, bh, "CLEAR", count ? clearOrder : null,
    { color: count ? C.ink : C.edge, weight: "700" });
  button(x + 16 + 2 * (bw + PAD), by, bw, bh, "RECORD", count ? recordOrder : null,
    { fill: count ? C.record : C.tab, color: "#fff", weight: "800" });
  const done = state.recorded.length;
  const sum = state.recorded.reduce((s, o) => s + o.pennies, 0);
  text(`Recorded: ${done} ${done === 1 ? "order" : "orders"}, ${formatPennies(sum)}`, x + 16, y + h - 32, { px: 16, color: C.muted });
}

function removeSelected() {
  state.lines.splice(state.selected, 1);
  state.selected = Math.min(state.selected, state.lines.length - 1);
}

function clearOrder() {
  state.lines = [];
  state.selected = -1;
}

function recordOrder() {
  state.recorded.push({ lines: state.lines, pennies: orderPennies(state.lines), at: new Date() });
  clearOrder();
}

function draw() {
  const dpr = window.devicePixelRatio || 1;
  const W = window.innerWidth;
  const H = window.innerHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  hits = [];
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  if (state.error) {
    text("The menu didn't load:", PAD * 2, 40, { px: 22, weight: "700", color: C.danger });
    text(state.error, PAD * 2, 76, { px: 18, maxWidth: W - PAD * 4 });
    return;
  }
  if (!state.menu) return;
  const orderW = Math.max(320, Math.round(W * 0.34));
  const mw = W - orderW - PAD * 3;
  const addOnH = 110;
  drawTabs(PAD, PAD, mw, 64);
  drawItems(PAD, PAD + 64 + PAD, mw, H - 64 - addOnH - PAD * 4);
  drawAddOns(PAD, H - addOnH - PAD, mw, addOnH);
  drawOrder(W - orderW - PAD, PAD, orderW, H - PAD * 2);
}

canvas.addEventListener("pointerdown", (e) => {
  const r = canvas.getBoundingClientRect();
  const px = e.clientX - r.left;
  const py = e.clientY - r.top;
  for (let i = hits.length - 1; i >= 0; i -= 1) {
    const h = hits[i];
    if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) {
      h.action();
      draw();
      return;
    }
  }
});
window.addEventListener("resize", draw);

fetch("kava-shop.menu", { cache: "no-store" })
  .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
  .then((t) => { state.menu = parseMenu(t); })
  .catch((e) => { state.error = e.message; })
  .finally(draw);
