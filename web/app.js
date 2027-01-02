import { parseMenu } from "./menu.js";
import { lineName, basePrice, orderPennies, formatPennies } from "./order.js";
import { ctx, C, PAD, text, rect, hit, button, pill, servedIcon, startFrame, drawPressed, listen } from "./canvas.js";
import { state, onDeal, selectedLine, owedLines, addLine, chooseAddOns, recordOrder, askRemove, askClear, openOwed, openMisc } from "./state.js";
import { drawPopup } from "./popups.js";
import { drawAdmin } from "./admin.js";

function tabRows() {
  return Math.max(...state.menu.categories.map((c) => c.row)) + 1;
}

function tabHeight() {
  return tabRows() === 1 ? 52 : 42;
}

function tabsHeight() {
  const rows = tabRows();
  return rows * tabHeight() + (rows - 1) * 8;
}

function drawTabs(x, y, w) {
  const rows = tabRows();
  const th = tabHeight();
  for (let r = 0; r < rows; r += 1) {
    const cats = state.menu.categories.map((cat, i) => ({ cat, i })).filter((c) => c.cat.row === r);
    const tw = (w - PAD * (cats.length - 1)) / cats.length;
    cats.forEach(({ cat, i }, k) => {
      const on = i === state.category;
      button(x + k * (tw + PAD), y + r * (th + 8), tw, th, cat.name, () => { state.category = i; },
        { fill: on ? C.on : C.tab, color: on ? "#fff" : C.ink, px: 15, weight: "700" });
    });
  }
}

function drawSize(item, i, x, y, w, h) {
  const size = item.sizes[i];
  rect(x, y, w, h, C.size, C.edge);
  if (size.note) {
    text(size.name, x + w / 2, y + h * 0.24, { px: 15, weight: "700", align: "center", maxWidth: w - 8 });
    text(size.note, x + w / 2, y + h * 0.5, { px: 12, color: C.muted, align: "center", maxWidth: w - 8 });
    text(size.price.text, x + w / 2, y + h * 0.77, { px: 14, color: C.muted, align: "center" });
  } else {
    text(size.name, x + w / 2, y + h * 0.34, { px: 16, weight: "700", align: "center", maxWidth: w - 8 });
    text(size.price.text, x + w / 2, y + h * 0.72, { px: 15, color: C.muted, align: "center" });
  }
  if (onDeal(item, i)) pill("BOGO", C.deal, x + w, y - 11);
  hit(x, y, w, h, () => addLine(item, i));
}

function drawTile(item, x, y, w, h) {
  rect(x, y, w, h, C.tile, C.edge);
  if (item.sizes.length === 0) {
    text(item.name, x + 12, y + h * 0.36, { px: 18, weight: "600", maxWidth: w - 24 });
    if (item.fake) pill("FAKE", C.fake, x + 64, y + h - 32);
    text(item.price.text, x + w - 12, y + h * 0.72, { px: 18, color: C.muted, align: "right" });
    if (onDeal(item, null)) pill("BOGO", C.deal, x + w, y + 8);
    hit(x, y, w, h, () => addLine(item, null));
    return;
  }
  text(item.name, x + 12, y + 22, { px: 18, weight: "600", maxWidth: w - (item.fake ? 84 : 24) });
  if (item.fake) pill("FAKE", C.fake, x + w - 4, y + 10);
  const n = item.sizes.length;
  const sw = (w - 16 - 6 * (n - 1)) / n;
  item.sizes.forEach((_, i) => drawSize(item, i, x + 8 + i * (sw + 6), y + 44, sw, h - 52));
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

function lineRows(line) {
  const rows = [{ label: lineName(line), price: line.free ? "FREE" : basePrice(line).text, main: true, freePrice: !!line.free }];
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
  if (line.item.misc) rows.push({ label: "MISC: not on the menu", price: "" });
  return rows;
}

const RH = 28;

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

function drawLine(line, i, rows, x, y, w, h) {
  if (i === state.selected) rect(x + 6, y, w - 12, h - 4, C.select);
  const selected = i === state.selected;
  hit(x + 6, y, w - 12, h - 4, () => (selected ? chooseAddOns(i) : (state.selected = i)), !selected);
  servedIcon(line.served, x + 30, y + 4 + RH / 2);
  hit(x + 6, y, 46, h - 4, () => { line.served = !line.served; });
  rows.forEach((r, j) => {
    const ry = y + 4 + j * RH + RH / 2;
    const ix = r.main ? x + 52 : x + 70;
    const color = r.deal ? C.deal : r.main ? C.ink : C.muted;
    text(r.label, ix, ry, { px: r.main ? 19 : 16, weight: r.main ? "600" : r.deal ? "700" : "400", color, maxWidth: w - 110 - (ix - x) });
    text(r.price, x + w - 16, ry, { px: r.main ? 19 : 16, weight: r.deal || r.freePrice ? "800" : "400", color: r.freePrice ? C.deal : color, align: "right" });
  });
}

function drawLines(x, top, w, bottom) {
  const lines = state.lines;
  const rows = lines.map(lineRows);
  const heights = rows.map((r) => r.length * RH + 10);
  const { first, last } = visibleRange(heights, bottom - top);
  let y = top;
  if (first > 0) {
    text(`↑ ${first} earlier ${first === 1 ? "line" : "lines"}`, x + 16, y + RH / 2, { px: 15, color: C.muted });
    y += RH;
  }
  const bars = [];
  for (let i = first; i < last; i += 1) {
    const next = lines[i + 1];
    if (next && next.free && next.free.with === lines[i] && i + 1 < last) bars.push([y + 6, heights[i] + heights[i + 1] - 16]);
    drawLine(lines[i], i, rows[i], x, y, w, heights[i]);
    y += heights[i];
  }
  ctx.fillStyle = C.deal;
  bars.forEach(([by, bh]) => ctx.fillRect(x + 8, by, 4, bh));
  const later = lines.length - last;
  if (later > 0) text(`↓ ${later} later ${later === 1 ? "line" : "lines"}`, x + 16, y + RH / 2, { px: 15, color: C.muted });
}

function drawOrder(x, y, w, h) {
  rect(x, y, w, h, C.panel, C.edge);
  const count = state.lines.length;
  text("ORDER", x + 16, y + 26, { px: 20, weight: "800" });
  text(count === 1 ? "1 item" : `${count} items`, x + w - 16, y + 26, { px: 18, color: C.muted, align: "right" });
  if (count === 0) text("Tap an item to start the order", x + 16, y + 76, { px: 17, color: C.muted });
  const fy = y + h - 190;
  drawLines(x, y + 52, w, fy);
  ctx.fillStyle = C.edge;
  ctx.fillRect(x + 10, fy, w - 20, 1);
  text("TOTAL", x + 16, fy + 32, { px: 20, weight: "700" });
  text(formatPennies(orderPennies(state.lines)), x + w - 16, fy + 32, { px: 34, weight: "800", align: "right" });
  const by = fy + 64;
  const bw = (w - 32 - 2 * PAD) / 3;
  const picked = selectedLine() !== null;
  button(x + 16, by, bw, 64, "REMOVE", picked ? askRemove : null,
    { fill: picked ? C.pink : C.tile, color: picked ? C.danger : C.edge, weight: "700" });
  button(x + 16 + bw + PAD, by, bw, 64, "CLEAR", count ? askClear : null,
    { fill: count ? C.pink : C.tile, color: count ? C.danger : C.edge, weight: "700" });
  button(x + 16 + 2 * (bw + PAD), by, bw, 64, "RECORD", count ? recordOrder : null,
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

function draw() {
  const { W, H } = startFrame();
  if (state.error) {
    text("The menu didn't load:", PAD * 2, 40, { px: 22, weight: "700", color: C.danger });
    text(state.error, PAD * 2, 76, { px: 18, maxWidth: W - PAD * 4 });
    return;
  }
  if (!state.menu) return;
  if (state.screen === "admin") {
    drawAdmin(W);
  } else {
    const orderW = Math.max(320, Math.round(W * 0.34));
    const menuW = W - orderW - PAD * 3;
    const tabsH = tabsHeight();
    drawTabs(PAD, PAD, menuW);
    drawItems(PAD, PAD + tabsH + PAD, menuW, H - tabsH - PAD * 4 - 72);
    button(PAD, H - PAD - 72, 220, 72, "MISC", openMisc, { fill: C.tab, px: 22, weight: "800" });
    drawOrder(W - orderW - PAD, PAD, orderW, H - PAD * 2);
    if (state.popup) drawPopup(W, H, menuW);
  }
  drawPressed();
}

listen(draw);
fetch("kava-shop.menu", { cache: "no-store" })
  .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
  .then((t) => { state.menu = parseMenu(t); })
  .catch((e) => { state.error = e.message; })
  .finally(draw);
