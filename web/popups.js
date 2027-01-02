import { ctx, C, PAD, text, rect, hit, button, checkbox, servedIcon, shade, place } from "./canvas.js";
import {
  state, freePartner, addMisc, customers, startOrder, startNewCustomer, orderSummary, typeClockPin,
} from "./state.js";
import { typePennies, typeText, PIN_LENGTH } from "./entry.js";
import { byName, sortNames } from "./people.js";
import { drawNumberPad, drawKeyboard, NUMBER_PAD_H, KEYBOARD_H } from "./keypads.js";
import { lineName, linePennies, setCount, formatPennies } from "./order.js";
import { formatTime } from "./specials.js";

function frame(area, H, maxW, ph) {
  const s = Math.min(1, (H - 24) / ph);
  const pw = Math.min(maxW, (area.w - 20) / s);
  place(s, area.x + (area.w - pw * s) / 2, Math.max(12, (H - ph * s) / 2));
  rect(0, 0, pw, ph, C.panel, C.edge);
  return { px: 0, py: 0, pw };
}

function close() {
  state.popup = null;
}

function drawConfirm(area, H) {
  const p = state.popup;
  const ph = 340;
  const { px, py, pw } = frame(area, H, 640, ph);
  text(p.title, px + pw / 2, py + 64, { px: 30, weight: "800", align: "center", maxWidth: pw - 48 });
  text(p.body, px + pw / 2, py + 120, { px: 20, color: C.muted, align: "center", maxWidth: pw - 48 });
  const gap = 80;
  const n = p.choices.length;
  const bw = (pw - 64 - gap * (n - 1)) / n;
  const bh = 96;
  p.choices.forEach((c, i) => {
    button(px + 32 + i * (bw + gap), py + ph - bh - 40, bw, bh, c.label, () => {
      close();
      c.action();
    }, { fill: c.danger ? C.pink : C.tile, color: c.danger ? C.danger : C.ink, px: 20, weight: "800" });
  });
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
  button(x + bw + 120, y, bw, h, "+", () => setCount(line, i, count + 1), { fill: C.addOn, px: 40, weight: "700" });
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

const PICK_H = 60;
const PICK_GAP = 14;

function drawChoices(line, x, y, w) {
  choiceRows(line.item).forEach((options, r) => {
    const bw = (w - PICK_GAP * (options.length - 1)) / options.length;
    options.forEach((option, k) => {
      const on = line.choice === option;
      button(x + k * (bw + PICK_GAP), y + r * (PICK_H + PICK_GAP), bw, PICK_H, on ? `✓ ${option}` : option,
        () => {
          line.choice = option;
          if (line.item.addOns.length === 0 && !line.free) close();
        },
        { fill: on ? C.pickOn : C.pick, color: on ? "#fff" : C.ink, px: 19, weight: "700" });
    });
  });
}

function drawAddOns(area, H) {
  const line = state.popup.line;
  const addOns = line.item.addOns;
  const bogo = freePartner(line) !== null;
  const rowH = 80;
  const gap = 20;
  const rows = addOns.length + (line.free ? 1 : 0);
  const picksH = choiceRows(line.item).length * (PICK_H + PICK_GAP);
  const { px, py, pw } = frame(area, H, 820, 124 + picksH + 88 + 28 + rows * (rowH + gap) + 12);
  text(line.free ? `Free ${lineName(line)}` : lineName(line), px + pw / 2, py + 46,
    { px: 30, weight: "800", align: "center", color: line.free ? C.deal : C.ink, maxWidth: pw - 48 });
  const total = formatPennies(linePennies(line));
  const sub = bogo ? `BOGO: tell the customer they get a second one free!  Line total ${total}`
    : line.free ? `BOGO, already paid.  Add-ons ${total}` : `Line total ${total}`;
  text(sub, px + pw / 2, py + 90, { px: 20, weight: bogo ? "800" : "500", color: bogo ? C.deal : C.muted, align: "center", maxWidth: pw - 48 });
  let ry = py + 124;
  drawChoices(line, px + 32, ry, pw - 64);
  ry += picksH;
  const picked = !line.item.choices || line.choice !== null;
  const chosen = line.counts.some((c) => c > 0);
  const label = !picked ? "PICK ONE ABOVE" : addOns.length > 0 && !chosen ? "NO OPTIONS" : "DONE";
  button(px + 32, ry, pw - 64, 88, label, picked ? close : null,
    { fill: picked ? C.record : C.tab, color: picked ? "#fff" : C.muted, px: 24, weight: "800" });
  ry += 88 + 28;
  const controlsX = px + pw - 32 - 340;
  const nameW = controlsX - px - 48;
  addOns.forEach((a, i) => {
    text(a.name, px + 32, ry + rowH * 0.36, { px: 24, weight: "700", maxWidth: nameW });
    text(a.each ? `${a.price.text} each` : a.price.text, px + 32, ry + rowH * 0.74, { px: 18, color: C.muted });
    if (a.each) drawCounter(line, i, controlsX, ry, rowH);
    else drawYesNo(line, i, controlsX, ry, rowH);
    ry += rowH + gap;
  });
  if (line.free) {
    text("Serve it", px + 32, ry + rowH * 0.36, { px: 24, weight: "700", color: C.deal, maxWidth: nameW });
    text("Already paid", px + 32, ry + rowH * 0.74, { px: 18, color: C.muted });
    drawServeChoice(line, controlsX, ry, rowH);
  }
}

function drawOwed(area, H) {
  const rows = state.popup.rows;
  const rowH = 72;
  const gap = 16;
  const cols = area.w >= 1100 ? 2 : 1;
  const fit = Math.max(1, Math.floor((H - 24 - 120 - 28 - 40 - 88 - 32) / (rowH + gap)));
  const shown = rows.slice(0, cols * fit);
  const more = rows.length - shown.length;
  const ph = 120 + Math.ceil(shown.length / cols) * (rowH + gap) + (more > 0 ? 28 : 0) + 40 + 88 + 32;
  const { px, py, pw } = frame(area, H, cols === 2 ? Infinity : 760, ph);
  text("Owed drinks", px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  const left = rows.filter((r) => !r.line.served).length;
  text(left === 0 ? "All served" : left === 1 ? "1 drink to serve" : `${left} drinks to serve`,
    px + pw / 2, py + 92, { px: 18, color: C.muted, align: "center" });
  const cw = (pw - 64 - (cols - 1) * 32) / cols;
  shown.forEach((r, i) => {
    const cx = px + 32 + (i % cols) * (cw + 32);
    const ry = py + 120 + Math.floor(i / cols) * (rowH + gap);
    servedIcon(r.line.served, cx + 20, ry + rowH / 2);
    text(lineName(r.line), cx + 52, ry + rowH * 0.34, { px: 22, weight: "700", maxWidth: cw - 272 });
    text(`${r.customer}, ${formatTime(r.at.getHours() * 60 + r.at.getMinutes())}`, cx + 52, ry + rowH * 0.74, { px: 16, color: C.muted, maxWidth: cw - 272 });
    if (r.line.served) {
      text("DONE", cx + cw - 100, ry + rowH / 2, { px: 22, weight: "800", color: C.deal, align: "center" });
    } else {
      button(cx + cw - 200, ry, 200, rowH, "SERVE IT", () => { r.line.served = true; },
        { fill: C.record, color: "#fff", px: 20, weight: "800" });
    }
  });
  if (more > 0) text(`and ${more} more`, px + 84, py + 120 + Math.ceil(shown.length / cols) * (rowH + gap) + 10, { px: 16, color: C.muted });
  button(px + 32, py + ph - 88 - 32, pw - 64, 88, "BACK TO ORDER", close, { px: 22, weight: "800" });
}

function drawMiscPrice(area, H) {
  const p = state.popup;
  const ph = 100 + 84 + 20 + NUMBER_PAD_H + 28 + 88 + 32;
  const { px, py, pw } = frame(area, H, 640, ph);
  text("Misc item: price", px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  rect(px + 32, py + 100, pw - 64, 84, C.select, C.edge);
  text(formatPennies(p.pennies), px + pw - 56, py + 142, { px: 48, weight: "800", align: "right" });
  const padW = Math.min(420, pw - 64);
  drawNumberPad(px + (pw - padW) / 2, py + 204, padW, (key) => { p.pennies = typePennies(p.pennies, key); });
  const ready = p.pennies > 0;
  const gap = 40;
  const bw = (pw - 64 - 2 * gap) / 3;
  const by = py + ph - 88 - 32;
  button(px + 32, by, bw, 88, "CANCEL", close, { px: 20, weight: "800" });
  button(px + 32 + bw + gap, by, bw, 88, "DESCRIBE", ready ? () => { p.step = "name"; } : null,
    { color: ready ? C.ink : C.edge, px: 20, weight: "800" });
  button(px + 32 + 2 * (bw + gap), by, bw, 88, "ADD IT", ready ? addMisc : null,
    { fill: ready ? C.record : C.tab, color: ready ? "#fff" : C.muted, px: 20, weight: "800" });
}

function drawMiscName(area, H) {
  const p = state.popup;
  const ph = 100 + 72 + 24 + KEYBOARD_H + 28 + 88 + 32;
  const { px, py, pw } = frame(area, H, 820, ph);
  text(`Misc item: ${formatPennies(p.pennies)}`, px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  rect(px + 32, py + 100, pw - 64, 72, C.select, C.edge);
  text(p.name === "" ? "Describe it" : `${p.name}|`, px + 52, py + 136,
    { px: 28, weight: "700", color: p.name === "" ? C.muted : C.ink, maxWidth: pw - 104 });
  drawKeyboard(px + 32, py + 196, pw - 64, (key) => { p.name = typeText(p.name, key); });
  const gap = 80;
  const bw = (pw - 64 - gap) / 2;
  const by = py + ph - 88 - 32;
  button(px + 32, by, bw, 88, "BACK", () => { p.step = "price"; }, { px: 20, weight: "800" });
  button(px + 32 + bw + gap, by, bw, 88, "ADD IT", addMisc, { fill: C.record, color: "#fff", px: 20, weight: "800" });
}

function drawMisc(area, H) {
  if (state.popup.step === "price") drawMiscPrice(area, H);
  else drawMiscName(area, H);
}

function drawOpenOrder(o, x, y, w, h) {
  const on = o === state.order;
  rect(x, y, w, h, on ? C.on : C.select, C.edge);
  text(o.customer, x + w / 2, y + h * 0.36, { px: 19, weight: "700", align: "center", color: on ? "#fff" : C.ink, maxWidth: w - 16 });
  text(orderSummary(o.lines), x + w / 2, y + h * 0.72, { px: 14, align: "center", color: on ? "#fff" : C.muted, maxWidth: w - 16 });
  hit(x, y, w, h, () => startOrder(o.customer));
}

function drawPickNames(area, H) {
  const open = [...state.open].sort((a, b) => byName(a.customer, b.customer));
  const openNames = new Set(open.map((o) => o.customer));
  const names = customers().filter((n) => !openNames.has(n));
  const gap = 12;
  const cols = Math.max(4, Math.floor((area.w - 84 + gap) / (170 + gap)));
  const openH = 64;
  const openRows = Math.ceil(open.length / cols);
  const nameRows = Math.ceil(names.length / cols);
  const openBlock = open.length > 0 ? 36 + openRows * (openH + gap) + 8 : 0;
  const fixed = 100 + openBlock + 36 + 16 + 88 + 32;
  const nameH = Math.max(56, Math.min(80, (H - 24 - fixed) / Math.max(1, nameRows) - gap));
  const ph = fixed + nameRows * (nameH + gap);
  const { px, py, pw } = frame(area, H, Infinity, ph);
  text("Who is ordering?", px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  const bw = (pw - 64 - gap * (cols - 1)) / cols;
  const cell = (i, top, h) => [px + 32 + (i % cols) * (bw + gap), top + Math.floor(i / cols) * (h + gap)];
  let y = py + 92;
  if (open.length > 0) {
    text("Open orders", px + 32, y + 12, { px: 16, weight: "700", color: C.muted });
    open.forEach((o, i) => {
      const [x, oy] = cell(i, y + 36, openH);
      drawOpenOrder(o, x, oy, bw, openH);
    });
    y += openBlock;
  }
  text("Start an order", px + 32, y + 12, { px: 16, weight: "700", color: C.muted });
  names.forEach((name, i) => {
    const [x, ny] = cell(i, y + 36, nameH);
    button(x, ny, bw, nameH, name, () => startOrder(name), { px: 19, weight: "700" });
  });
  const gap2 = 80;
  const bw2 = (pw - 64 - gap2) / 2;
  const by = py + ph - 88 - 32;
  button(px + 32, by, bw2, 88, "CANCEL", close, { px: 20, weight: "800" });
  button(px + 32 + bw2 + gap2, by, bw2, 88, "SOMEONE NEW", () => { state.popup.step = "new"; }, { px: 20, weight: "800" });
}

function drawPickNew(area, H) {
  const p = state.popup;
  const ph = 100 + 72 + 24 + KEYBOARD_H + 24 + 36 + 24 + 88 + 32;
  const { px, py, pw } = frame(area, H, 820, ph);
  text("New customer", px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  rect(px + 32, py + 100, pw - 64, 72, C.select, C.edge);
  text(p.name === "" ? "Their name" : `${p.name}|`, px + 52, py + 136,
    { px: 28, weight: "700", color: p.name === "" ? C.muted : C.ink, maxWidth: pw - 104 });
  drawKeyboard(px + 32, py + 196, pw - 64, (key) => { p.name = typeText(p.name, key); });
  checkbox(px + 32, py + 196 + KEYBOARD_H + 24, p.regular, "regular customer", () => { p.regular = !p.regular; });
  const ready = p.name.trim() !== "";
  const gap = 80;
  const bw = (pw - 64 - gap) / 2;
  const by = py + ph - 88 - 32;
  button(px + 32, by, bw, 88, "BACK", () => { p.step = "names"; }, { px: 20, weight: "800" });
  button(px + 32 + bw + gap, by, bw, 88, "START ORDER", ready ? startNewCustomer : null,
    { fill: ready ? C.record : C.tab, color: ready ? "#fff" : C.muted, px: 20, weight: "800" });
}

function drawPick(area, H) {
  if (state.popup.step === "names") drawPickNames(area, H);
  else drawPickNew(area, H);
}

function drawClockNames(area, H) {
  const p = state.popup;
  const names = sortNames(state.menu.people.staff.map((s) => s.name));
  const cols = 3;
  const rowH = 80;
  const gap = 16;
  const rows = Math.ceil(names.length / cols);
  const ph = 116 + rows * (rowH + gap) + 24;
  const { px, py, pw } = frame(area, H, 700, ph);
  text("Clock in", px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  text(names.length > 0 ? "Tap your name" : "The menu names no OWNER or STAFF, so nobody can clock in",
    px + pw / 2, py + 88, { px: 18, color: C.muted, align: "center", maxWidth: pw - 48 });
  const bw = (pw - 64 - gap * (cols - 1)) / cols;
  names.forEach((name, i) => {
    button(px + 32 + (i % cols) * (bw + gap), py + 116 + Math.floor(i / cols) * (rowH + gap), bw, rowH, name, () => {
      p.member = state.menu.people.staff.find((s) => s.name === name);
      p.pin = "";
      p.wrong = false;
    }, { px: 22, weight: "700" });
  });
}

function drawClockPin(area, H) {
  const p = state.popup;
  const ph = 100 + 56 + 36 + NUMBER_PAD_H + 28 + 88 + 32;
  const { px, py, pw } = frame(area, H, 640, ph);
  text(`${p.member.name}, your PIN`, px + pw / 2, py + 50, { px: 30, weight: "800", align: "center", maxWidth: pw - 48 });
  for (let k = 0; k < PIN_LENGTH; k += 1) {
    ctx.beginPath();
    ctx.arc(px + pw / 2 + (k - (PIN_LENGTH - 1) / 2) * 44, py + 124, 12, 0, Math.PI * 2);
    ctx.fillStyle = k < p.pin.length ? C.ink : C.tab;
    ctx.fill();
  }
  if (p.wrong) text("Wrong PIN, try again", px + pw / 2, py + 170, { px: 18, weight: "700", color: C.danger, align: "center" });
  const padW = Math.min(420, pw - 64);
  drawNumberPad(px + (pw - padW) / 2, py + 192, padW, typeClockPin);
  button(px + 32, py + ph - 88 - 32, pw - 64, 88, "BACK", () => { p.member = null; }, { px: 20, weight: "800" });
}

function drawClockIn(area, H) {
  if (state.popup.member === null) drawClockNames(area, H);
  else drawClockPin(area, H);
}

const POPUPS = {
  confirm: { draw: drawConfirm, area: "menu" },
  addOns: { draw: drawAddOns, area: "menu" },
  owed: { draw: drawOwed, area: "screen" },
  misc: { draw: drawMisc, area: "menu" },
  pick: { draw: drawPick, area: "screen" },
  clockIn: { draw: drawClockIn, area: "screen" },
};

export function popupTakesScreen() {
  return state.popup !== null && POPUPS[state.popup.kind].area === "screen";
}

export function drawPopup(W, H, menuW) {
  const { draw, area } = POPUPS[state.popup.kind];
  if (area === "menu") shade(W, H);
  draw(area === "screen" ? { x: 0, w: W } : { x: PAD, w: menuW }, H);
  place(1, 0, 0);
}
