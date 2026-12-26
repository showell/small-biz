import { parseMenu } from "./menu.js";
import { isScheduled, bogoSpecial, formatWhen, formatNow, formatTime } from "./specials.js";
import { newLine, lineName, basePrice, linePennies, orderPennies, setCount, formatPennies } from "./order.js";

const canvas = document.getElementById("pos");
const ctx = canvas.getContext("2d");
const state = { menu: null, error: null, category: 0, lines: [], selected: -1, recorded: [], popup: null, screen: "orders", forced: new Set() };
let hits = [];
let menuW = 0;

const C = {
  bg: "#efebe2", panel: "#ffffff", ink: "#1d1d1d", muted: "#77736a", edge: "#c9c1b0",
  tab: "#ddd6c6", on: "#3a5a40", tile: "#f8f6f0", size: "#e4eedf", select: "#fff1b8",
  addOn: "#e8e2f3", addOnOn: "#5b3f8c", no: "#5f5a52", danger: "#8a1538", pink: "#f9c6d6", record: "#2f6f3e",
  shade: "rgba(30, 26, 20, 0.45)", fake: "#8a8378", pickOn: "#2c5d8a", pick: "#e1ebf4", deal: "#2f6f3e", dealBg: "#d8ecd9", later: "#d98a1c",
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

function hit(x, y, w, h, action, quiet) {
  hits.push({ x, y, w, h, action, quiet });
}

function button(x, y, w, h, label, action, { fill = C.tile, color = C.ink, px = 18, weight } = {}) {
  rect(x, y, w, h, fill, C.edge);
  text(label, x + w / 2, y + h / 2, { px, weight, color, align: "center", maxWidth: w - 12 });
  if (action) hit(x, y, w, h, action);
}

function activeSpecials() {
  const now = new Date();
  return state.menu.specials.filter((s) => state.forced.has(s.name) || isScheduled(s, now));
}

function onDeal(item, size) {
  return bogoSpecial(activeSpecials(), item, size) !== null;
}

function orderTotal() {
  return orderPennies(state.lines);
}

function freePartner(line) {
  return state.lines.find((l) => l.free && l.free.with === line) || null;
}

function servedIcon(served, cx, cy) {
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

function owedLines() {
  const owed = [];
  state.recorded.forEach((order, k) => order.lines.forEach((line) => {
    if (!line.served) owed.push({ line, order: k + 1, at: order.at });
  }));
  return owed;
}

function openOwed() {
  state.popup = { kind: "owed", rows: owedLines() };
}

function drawOwedPopup() {
  const rows = state.popup.rows;
  const pw = Math.min(760, menuW - 20);
  const rowH = 72;
  const gap = 16;
  const shown = rows.slice(0, 5);
  const ph = 120 + shown.length * (rowH + gap) + (rows.length > 5 ? 28 : 0) + 40 + 88 + 32;
  const px = PAD + (menuW - pw) / 2;
  const py = Math.max(20, (window.innerHeight - ph) / 2);
  rect(px, py, pw, ph, C.panel, C.edge);
  text("Owed drinks", px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  const left = rows.filter((r) => !r.line.served).length;
  text(left === 0 ? "All served" : left === 1 ? "1 drink to serve" : `${left} drinks to serve`, px + pw / 2, py + 92, { px: 18, color: C.muted, align: "center" });
  shown.forEach((r, i) => {
    const ry = py + 120 + i * (rowH + gap);
    servedIcon(r.line.served, px + 52, ry + rowH / 2);
    text(lineName(r.line), px + 84, ry + rowH * 0.34, { px: 22, weight: "700", maxWidth: pw - 360 });
    text(`Order ${r.order}, ${formatTime(r.at.getHours() * 60 + r.at.getMinutes())}`, px + 84, ry + rowH * 0.74, { px: 16, color: C.muted });
    if (r.line.served) {
      text("DONE", px + pw - 32 - 100, ry + rowH / 2, { px: 22, weight: "800", color: C.deal, align: "center" });
    } else {
      button(px + pw - 32 - 200, ry, 200, rowH, "SERVE IT", () => { r.line.served = true; },
        { fill: C.record, color: "#fff", px: 20, weight: "800" });
    }
  });
  if (rows.length > 5) text(`and ${rows.length - 5} more`, px + 84, py + 120 + 5 * (rowH + gap) + 10, { px: 16, color: C.muted });
  button(px + 32, py + ph - 88 - 32, pw - 64, 88, "BACK TO ORDER", () => { state.popup = null; }, { px: 22, weight: "800" });
}

function badge(x, y) {
  rect(x - 54, y, 48, 22, C.deal);
  text("BOGO", x - 30, y + 11, { px: 12, weight: "800", color: "#fff", align: "center" });
}

function addLine(item, size) {
  const line = newLine(item, size);
  state.lines.push(line);
  const special = bogoSpecial(activeSpecials(), item, size);
  if (special) state.lines.push(newLine(item, size, { special: special.name, with: line }));
  chooseAddOns(state.lines.indexOf(line));
}

function chooseAddOns(i) {
  state.selected = i;
  const line = state.lines[i];
  if (line.item.addOns.length > 0 || line.item.choices || line.free || freePartner(line)) state.popup = { kind: "addOns", line };
}

function selectedLine() {
  return state.lines[state.selected] || null;
}

function tabRows() {
  return Math.max(...state.menu.categories.map((c) => c.row)) + 1;
}

function tabsHeight() {
  const rows = tabRows();
  return rows === 1 ? 64 : rows * 52 + (rows - 1) * 8;
}

function drawTabs(x, y, w) {
  const rows = tabRows();
  const th = rows === 1 ? 64 : 52;
  for (let r = 0; r < rows; r += 1) {
    const cats = state.menu.categories.map((cat, i) => ({ cat, i })).filter((c) => c.cat.row === r);
    const tw = (w - PAD * (cats.length - 1)) / cats.length;
    cats.forEach(({ cat, i }, k) => {
      const on = i === state.category;
      button(x + k * (tw + PAD), y + r * (th + 8), tw, th, cat.name, () => { state.category = i; },
        { fill: on ? C.on : C.tab, color: on ? "#fff" : C.ink, px: 17, weight: "700" });
    });
  }
}

function fakePill(x, y) {
  rect(x - 52, y, 46, 22, C.fake);
  text("FAKE", x - 29, y + 11, { px: 12, weight: "800", color: "#fff", align: "center" });
}

function drawTile(item, x, y, w, h) {
  if (item.sizes.length === 0) {
    rect(x, y, w, h, C.tile, C.edge);
    text(item.name, x + 12, y + h * 0.36, { px: 20, weight: "600", maxWidth: w - 24 });
    if (item.fake) fakePill(x + 64, y + h - 32);
    text(item.price.text, x + w - 12, y + h * 0.72, { px: 20, color: C.muted, align: "right" });
    if (onDeal(item, null)) badge(x + w, y + 8);
    hit(x, y, w, h, () => addLine(item, null));
    return;
  }
  rect(x, y, w, h, C.tile, C.edge);
  text(item.name, x + 12, y + 22, { px: 20, weight: "600", maxWidth: w - (item.fake ? 84 : 24) });
  if (item.fake) fakePill(x + w - 4, y + 10);
  const top = y + 44;
  const sh = h - 44 - 8;
  const n = item.sizes.length;
  const sw = (w - 16 - 6 * (n - 1)) / n;
  item.sizes.forEach((size, i) => {
    const sx = x + 8 + i * (sw + 6);
    rect(sx, top, sw, sh, C.size, C.edge);
    if (size.note) {
      text(size.name, sx + sw / 2, top + sh * 0.24, { px: 17, weight: "700", align: "center", maxWidth: sw - 8 });
      text(size.note, sx + sw / 2, top + sh * 0.5, { px: 13, color: C.muted, align: "center", maxWidth: sw - 8 });
      text(size.price.text, sx + sw / 2, top + sh * 0.77, { px: 16, color: C.muted, align: "center" });
    } else {
      text(size.name, sx + sw / 2, top + sh * 0.34, { px: 18, weight: "700", align: "center", maxWidth: sw - 8 });
      text(size.price.text, sx + sw / 2, top + sh * 0.72, { px: 17, color: C.muted, align: "center" });
    }
    if (onDeal(item, i)) badge(sx + sw, top - 11);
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

function lineBlock(line) {
  const rows = [{ label: lineName(line), price: line.free ? "FREE" : basePrice(line).text, main: true, priceDeal: !!line.free }];
  line.item.addOns.forEach((a, i) => {
    const count = line.counts[i];
    if (count === 0) return;
    rows.push({
      label: count > 1 ? `+ ${count} × ${a.name}` : `+ ${a.name}`,
      price: count > 1 ? formatPennies(a.price.pennies * count) : a.price.text,
    });
  });
  if (line.free) rows.push({ label: "BOGO: already paid", price: "", deal: true });
  if (line.item.fake) rows.push({ label: "FAKE item, for training", price: "" });
  return rows;
}

const RH = 28;

function blockHeight(line) {
  return lineBlock(line).length * RH + 10;
}


function visibleRange(heights, space) {
  const n = heights.length;
  let first = n;
  let used = 0;
  while (first > 0 && used + heights[first - 1] <= space - (first > 1 ? RH : 0)) {
    first -= 1;
    used += heights[first];
  }
  if (state.selected < 0 || state.selected >= first) return { first, last: n };
  first = state.selected;
  let last = first;
  used = RH;
  while (last < n && used + heights[last] <= space - (last < n - 1 ? RH : 0)) {
    used += heights[last];
    last += 1;
  }
  return { first, last: Math.max(last, first + 1) };
}

function drawOrder(x, y, w, h) {
  rect(x, y, w, h, C.panel, C.edge);
  const count = state.lines.length;
  text("ORDER", x + 16, y + 26, { px: 20, weight: "800" });
  text(count === 1 ? "1 item" : `${count} items`, x + w - 16, y + 26, { px: 18, color: C.muted, align: "right" });
  if (count === 0) text("Tap an item to start the order", x + 16, y + 76, { px: 17, color: C.muted });
  const footH = 190;
  const top = y + 52;
  const heights = state.lines.map(blockHeight);
  const { first, last } = visibleRange(heights, y + h - footH - top);
  let cy = top;
  if (first > 0) {
    text(`↑ ${first} earlier ${first === 1 ? "line" : "lines"}`, x + 16, cy + RH / 2, { px: 15, color: C.muted });
    cy += RH;
  }
  const bars = [];
  for (let i = first; i < last; i += 1) {
    const line = state.lines[i];
    const bh = heights[i];
    const on = i === state.selected;
    if (on) rect(x + 6, cy, w - 12, bh - 4, C.select);
    hit(x + 6, cy, w - 12, bh - 4, () => chooseAddOns(i));
    servedIcon(line.served, x + 30, cy + 4 + RH / 2);
    hit(x + 6, cy, 46, bh - 4, () => { line.served = !line.served; });
    const rows = lineBlock(line);
    const next = state.lines[i + 1];
    if (next && next.free && next.free.with === line && i + 1 < last) bars.push([cy + 6, bh + heights[i + 1] - 16]);
    rows.forEach((r, j) => {
      const ry = cy + 4 + j * RH + RH / 2;
      const ix = r.main ? x + 52 : x + 70;
      const color = r.deal ? C.deal : r.main ? C.ink : C.muted;
      text(r.label, ix, ry, { px: r.main ? 19 : 16, weight: r.main ? "600" : r.deal ? "700" : "400", color, maxWidth: w - 110 - (ix - x) });
      text(r.price, x + w - 16, ry, { px: r.main ? 19 : 16, weight: r.deal || r.priceDeal ? "800" : "400", color: r.priceDeal ? C.deal : color, align: "right" });
    });
    cy += bh;
  }
  ctx.fillStyle = C.deal;
  bars.forEach(([by, bh]) => ctx.fillRect(x + 8, by, 4, bh));
  if (last < count) {
    text(`↓ ${count - last} later ${count - last === 1 ? "line" : "lines"}`, x + 16, cy + RH / 2, { px: 15, color: C.muted });
  }
  const fy = y + h - footH;
  ctx.fillStyle = C.edge;
  ctx.fillRect(x + 10, fy, w - 20, 1);
  text("TOTAL", x + 16, fy + 32, { px: 20, weight: "700" });
  text(formatPennies(orderTotal()), x + w - 16, fy + 32, { px: 34, weight: "800", align: "right" });
  const by = fy + 64;
  const bw = (w - 32 - 2 * PAD) / 3;
  const bh = 64;
  button(x + 16, by, bw, bh, "REMOVE", selectedLine() ? askRemove : null,
    { fill: selectedLine() ? C.pink : C.tile, color: selectedLine() ? C.danger : C.edge, weight: "700" });
  button(x + 16 + bw + PAD, by, bw, bh, "CLEAR", count ? askClear : null,
    { fill: count ? C.pink : C.tile, color: count ? C.danger : C.edge, weight: "700" });
  button(x + 16 + 2 * (bw + PAD), by, bw, bh, "RECORD", count ? recordOrder : null,
    { fill: count ? C.record : C.tab, color: "#fff", weight: "800" });
  const done = state.recorded.length;
  const sum = state.recorded.reduce((s, o) => s + o.pennies, 0);
  text("Recorded", x + 16, y + h - 44, { px: 13, color: C.muted });
  text(`${done} ${done === 1 ? "order" : "orders"}, ${formatPennies(sum)}`, x + 16, y + h - 24, { px: 15, color: C.muted, maxWidth: w - 290 });
  const owed = owedLines().length;
  button(x + w - 16 - 110 - PAD - 120, y + h - 54, 120, 44, `OWED ${owed}`, owed ? openOwed : null,
    { fill: owed ? C.later : C.tile, color: owed ? "#fff" : C.edge, px: 16, weight: "800" });
  button(x + w - 16 - 110, y + h - 54, 110, 44, "ADMIN", () => { state.screen = "admin"; }, { px: 16, weight: "700" });
}

function removeSelected() {
  const line = state.lines[state.selected];
  state.lines = state.lines.filter((l) => l !== line && !(l.free && l.free.with === line));
  state.selected = Math.min(state.selected, state.lines.length - 1);
}

function askRemove() {
  const line = selectedLine();
  const partner = freePartner(line);
  state.popup = {
    title: `Remove ${lineName(line)}?`,
    body: partner ? `Its free ${lineName(partner)} goes too.` : `${formatPennies(linePennies(line))} comes off the order.`,
    choices: [
      { label: "NEVER MIND", action: () => {} },
      { label: "I AM SURE, REMOVE IT!", action: removeSelected, danger: true },
    ],
  };
}

function askClear() {
  const count = state.lines.length;
  state.popup = {
    title: "Clear the whole order?",
    body: `${count === 1 ? "1 item" : `${count} items`}, ${formatPennies(orderTotal())}, will be thrown away.`,
    choices: [
      { label: "NEVER MIND", action: () => {} },
      { label: "I AM SURE, CLEAR IT!", action: clearOrder, danger: true },
    ],
  };
}

function drawShade(W, H) {
  hits = [];
  ctx.fillStyle = C.shade;
  ctx.fillRect(0, 0, W, H);
  hit(0, 0, W, H, () => {}, true);
}

function drawYesNo(line, i, x, y, h) {
  const on = line.counts[i] === 1;
  const bw = 150;
  button(x, y, bw, h, "NO", () => setCount(line, i, 0),
    { fill: on ? C.tile : C.no, color: on ? C.edge : "#fff", px: 22, weight: "800" });
  button(x + bw + 40, y, bw, h, on ? "✓ YES" : "YES", () => setCount(line, i, 1),
    { fill: on ? C.addOnOn : C.tile, color: on ? "#fff" : C.edge, px: 22, weight: "800" });
}

function drawCounter(line, i, x, y, h) {
  const count = line.counts[i];
  const bw = 110;
  button(x, y, bw, h, "−", count > 0 ? () => setCount(line, i, count - 1) : null,
    { color: count > 0 ? C.ink : C.edge, px: 40, weight: "700" });
  text(String(count), x + bw + 60, y + h / 2, { px: 44, weight: "800", align: "center", color: count > 0 ? C.addOnOn : C.muted });
  button(x + bw + 120, y, bw, h, "+", () => setCount(line, i, count + 1),
    { fill: C.addOn, px: 40, weight: "700" });
}

function drawServeChoice(line, x, y, h) {
  const bw = 150;
  button(x, y, bw, h, line.served ? "✓ NOW" : "NOW", () => { line.served = true; },
    { fill: line.served ? C.deal : C.tile, color: line.served ? "#fff" : C.edge, px: 22, weight: "800" });
  button(x + bw + 40, y, bw, h, "LATER", () => { line.served = false; },
    { fill: line.served ? C.tile : C.later, color: line.served ? C.edge : "#fff", px: 22, weight: "800" });
}

function choiceRows(item) {
  if (!item.choices) return [];
  const rows = item.choices.map((r) => [...r]);
  rows[rows.length - 1].push("Other");
  return rows;
}

function drawChoices(line, x, y, w) {
  const bh = 60;
  const gap = 14;
  choiceRows(line.item).forEach((options, r) => {
    const bw = (w - gap * (options.length - 1)) / options.length;
    options.forEach((option, k) => {
      const on = line.choice === option;
      button(x + k * (bw + gap), y + r * (bh + gap), bw, bh, on ? `✓ ${option}` : option, () => { line.choice = option; },
        { fill: on ? C.pickOn : C.pick, color: on ? "#fff" : C.ink, px: 19, weight: "700" });
    });
  });
  return choiceRows(line.item).length * (bh + gap);
}

function drawAddOnPopup() {
  const line = state.popup.line;
  const addOns = line.item.addOns;
  const bogo = freePartner(line) !== null;
  const rows = addOns.length + (line.free ? 1 : 0);
  const pw = Math.min(820, menuW - 20);
  const rowH = 80;
  const gap = 20;
  const choicesH = choiceRows(line.item).length * 74;
  const ph = 124 + choicesH + 88 + 28 + rows * (rowH + gap) + 12;
  const px = PAD + (menuW - pw) / 2;
  const py = Math.max(12, (window.innerHeight - ph) / 2);
  rect(px, py, pw, ph, C.panel, C.edge);
  text(line.free ? `Free ${lineName(line)}` : lineName(line), px + pw / 2, py + 46,
    { px: 30, weight: "800", align: "center", color: line.free ? C.deal : C.ink, maxWidth: pw - 48 });
  const total = formatPennies(linePennies(line));
  const sub = bogo ? `BOGO: tell the customer they get a second one free!  Line total ${total}`
    : line.free ? `BOGO, already paid.  Add-ons ${total}` : `Line total ${total}`;
  text(sub, px + pw / 2, py + 90, { px: 20, weight: bogo ? "800" : "500", color: bogo ? C.deal : C.muted, align: "center", maxWidth: pw - 48 });
  let ry = py + 124;
  ry += drawChoices(line, px + 32, ry, pw - 64);
  const picked = !line.item.choices || line.choice !== null;
  const chosen = line.counts.some((c) => c > 0);
  const label = !picked ? "PICK ONE ABOVE" : chosen ? "DONE" : addOns.length > 0 ? "NO OPTIONS" : "DONE";
  button(px + 32, ry, pw - 64, 88, label, picked ? () => { state.popup = null; } : null,
    { fill: picked ? C.record : C.tab, color: picked ? "#fff" : C.muted, px: 24, weight: "800" });
  ry += 88 + 28;
  const controlsX = px + pw - 32 - 340;
  addOns.forEach((a, i) => {
    text(a.name, px + 32, ry + rowH * 0.36, { px: 24, weight: "700", maxWidth: controlsX - px - 48 });
    text(a.each ? `${a.price.text} each` : a.price.text, px + 32, ry + rowH * 0.74, { px: 18, color: C.muted });
    if (a.each) drawCounter(line, i, controlsX, ry, rowH);
    else drawYesNo(line, i, controlsX, ry, rowH);
    ry += rowH + gap;
  });
  if (line.free) {
    text("Serve it", px + 32, ry + rowH * 0.36, { px: 24, weight: "700", color: C.deal, maxWidth: controlsX - px - 48 });
    text("Already paid", px + 32, ry + rowH * 0.74, { px: 18, color: C.muted });
    drawServeChoice(line, controlsX, ry, rowH);
  }
}

function drawPopup(W, H) {
  const p = state.popup;
  if (p.kind === "addOns") {
    drawShade(W, H);
    drawAddOnPopup();
    return;
  }
  if (p.kind === "owed") {
    drawShade(W, H);
    drawOwedPopup();
    return;
  }
  drawShade(W, H);
  const pw = Math.min(640, menuW - 20);
  const ph = 340;
  const px = PAD + (menuW - pw) / 2;
  const py = (H - ph) / 2;
  rect(px, py, pw, ph, C.panel, C.edge);
  text(p.title, px + pw / 2, py + 64, { px: 30, weight: "800", align: "center", maxWidth: pw - 48 });
  text(p.body, px + pw / 2, py + 120, { px: 20, color: C.muted, align: "center", maxWidth: pw - 48 });
  const gap = 80;
  const n = p.choices.length;
  const bw = (pw - 64 - gap * (n - 1)) / n;
  const bh = 96;
  p.choices.forEach((c, i) => {
    button(px + 32 + i * (bw + gap), py + ph - bh - 40, bw, bh, c.label, () => {
      state.popup = null;
      c.action();
    }, { fill: c.danger ? C.pink : C.tile, color: c.danger ? C.danger : C.ink, px: 20, weight: "800" });
  });
}

function clearOrder() {
  state.lines = [];
  state.selected = -1;
}

function recordOrder() {
  state.recorded.push({ lines: state.lines, pennies: orderTotal(), at: new Date() });
  clearOrder();
}

function drawAdmin(W, H) {
  const now = new Date();
  text("SPECIALS", PAD * 3, 46, { px: 30, weight: "800" });
  text(`Now: ${formatNow(now)}`, PAD * 3, 84, { px: 18, color: C.muted });
  button(W - PAD * 3 - 280, 20, 280, 72, "BACK TO ORDERS", () => { state.screen = "orders"; },
    { fill: C.record, color: "#fff", px: 20, weight: "800" });
  const cardH = 136;
  state.menu.specials.forEach((s, i) => {
    const cx = PAD * 3;
    const cy = 120 + i * (cardH + 20);
    const cw = W - PAD * 6;
    const forced = state.forced.has(s.name);
    const scheduled = isScheduled(s, now);
    rect(cx, cy, cw, cardH, C.panel, C.edge);
    text(s.name, cx + 24, cy + 34, { px: 24, weight: "800", maxWidth: cw - 420 });
    text(`Buy one, get one free: ${s.bogo.map((b) => b.name).join(", ")}`, cx + 24, cy + 72, { px: 18, maxWidth: cw - 420 });
    text(`Schedule: ${s.when.map(formatWhen).join("; ")}`, cx + 24, cy + 104, { px: 18, color: C.muted, maxWidth: cw - 420 });
    const status = forced ? "turned on by hand" : scheduled ? "by schedule" : "";
    const sx = cx + cw - 380;
    rect(sx, cy + 20, 140, 40, forced || scheduled ? C.dealBg : C.tab);
    text(forced || scheduled ? "ON" : "OFF", sx + 70, cy + 40, { px: 18, weight: "800", align: "center", color: forced || scheduled ? C.deal : C.muted });
    text(status, sx + 70, cy + 84, { px: 14, color: C.muted, align: "center", maxWidth: 160 });
    const bx = cx + cw - 24 - 200;
    if (forced) {
      button(bx, cy + 28, 200, 80, "BACK TO SCHEDULE", () => state.forced.delete(s.name), { px: 17, weight: "800" });
    } else if (!scheduled) {
      button(bx, cy + 28, 200, 80, "TURN ON NOW", () => state.forced.add(s.name), { fill: C.record, color: "#fff", px: 18, weight: "800" });
    }
  });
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
  if (state.screen === "admin") {
    drawAdmin(W, H);
    drawPressed();
    return;
  }
  const orderW = Math.max(320, Math.round(W * 0.34));
  const mw = W - orderW - PAD * 3;
  menuW = mw;
  const tabsH = tabsHeight();
  drawTabs(PAD, PAD, mw);
  drawItems(PAD, PAD + tabsH + PAD, mw, H - tabsH - PAD * 3);
  drawOrder(W - orderW - PAD, PAD, orderW, H - PAD * 2);
  if (state.popup) drawPopup(W, H);
  drawPressed();
}

const press = { key: null, action: null, until: 0 };
let pressTimer = 0;

function hitKey(h) {
  return `${h.x},${h.y},${h.w},${h.h}`;
}

function drawPressed() {
  const h = hits.find((r) => hitKey(r) === press.key);
  if (!h || h.quiet) return;
  ctx.beginPath();
  ctx.roundRect(h.x, h.y, h.w, h.h, 8);
  ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
  ctx.fill();
  ctx.strokeStyle = C.on;
  ctx.lineWidth = 3;
  ctx.stroke();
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
window.addEventListener("resize", draw);
setInterval(() => { if (!press.key) draw(); }, 30000);

fetch("kava-shop.menu", { cache: "no-store" })
  .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
  .then((t) => { state.menu = parseMenu(t); })
  .catch((e) => { state.error = e.message; })
  .finally(draw);
