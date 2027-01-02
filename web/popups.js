import { ctx, C, PAD, text, rect, hit, button, checkbox, servedIcon, shade, place } from "./canvas.js";
import {
  state, freePartner, addMisc, customers, pickCustomer, switchTo, startOrder, startNewCustomer, orderSummary, typeClockPin,
} from "./state.js";
import { typePennies, typeText, PIN_LENGTH } from "./entry.js";
import { byName, sortNames } from "./people.js";
import { drawNumberPad, drawKeyboard, NUMBER_PAD_H, KEYBOARD_H } from "./keypads.js";
import { lineName, linePennies, setCount, formatPennies } from "./order.js";
import { formatTime } from "./specials.js";

function frame(menuW, H, maxW, ph) {
  const s = Math.min(1, (H - 24) / ph);
  const pw = Math.min(maxW, (menuW - 20) / s);
  place(s, PAD + (menuW - pw * s) / 2, Math.max(12, (H - ph * s) / 2));
  rect(0, 0, pw, ph, C.panel, C.edge);
  return { px: 0, py: 0, pw };
}

function close() {
  state.popup = null;
}

function drawConfirm(menuW, H) {
  const p = state.popup;
  const ph = 340;
  const { px, py, pw } = frame(menuW, H, 640, ph);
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

function drawAddOns(menuW, H) {
  const line = state.popup.line;
  const addOns = line.item.addOns;
  const bogo = freePartner(line) !== null;
  const rowH = 80;
  const gap = 20;
  const rows = addOns.length + (line.free ? 1 : 0);
  const picksH = choiceRows(line.item).length * (PICK_H + PICK_GAP);
  const { px, py, pw } = frame(menuW, H, 820, 124 + picksH + 88 + 28 + rows * (rowH + gap) + 12);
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

function drawOwed(menuW, H) {
  const rows = state.popup.rows;
  const rowH = 72;
  const gap = 16;
  const shown = rows.slice(0, 5);
  const ph = 120 + shown.length * (rowH + gap) + (rows.length > 5 ? 28 : 0) + 40 + 88 + 32;
  const { px, py, pw } = frame(menuW, H, 760, ph);
  text("Owed drinks", px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  const left = rows.filter((r) => !r.line.served).length;
  text(left === 0 ? "All served" : left === 1 ? "1 drink to serve" : `${left} drinks to serve`,
    px + pw / 2, py + 92, { px: 18, color: C.muted, align: "center" });
  shown.forEach((r, i) => {
    const ry = py + 120 + i * (rowH + gap);
    servedIcon(r.line.served, px + 52, ry + rowH / 2);
    text(lineName(r.line), px + 84, ry + rowH * 0.34, { px: 22, weight: "700", maxWidth: pw - 360 });
    text(`${r.customer}, ${formatTime(r.at.getHours() * 60 + r.at.getMinutes())}`, px + 84, ry + rowH * 0.74, { px: 16, color: C.muted });
    if (r.line.served) {
      text("DONE", px + pw - 32 - 100, ry + rowH / 2, { px: 22, weight: "800", color: C.deal, align: "center" });
    } else {
      button(px + pw - 32 - 200, ry, 200, rowH, "SERVE IT", () => { r.line.served = true; },
        { fill: C.record, color: "#fff", px: 20, weight: "800" });
    }
  });
  if (rows.length > 5) text(`and ${rows.length - 5} more`, px + 84, py + 120 + 5 * (rowH + gap) + 10, { px: 16, color: C.muted });
  button(px + 32, py + ph - 88 - 32, pw - 64, 88, "BACK TO ORDER", close, { px: 22, weight: "800" });
}

function drawMiscPrice(menuW, H) {
  const p = state.popup;
  const ph = 100 + 84 + 20 + NUMBER_PAD_H + 28 + 88 + 32;
  const { px, py, pw } = frame(menuW, H, 640, ph);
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

function drawMiscName(menuW, H) {
  const p = state.popup;
  const ph = 100 + 72 + 24 + KEYBOARD_H + 28 + 88 + 32;
  const { px, py, pw } = frame(menuW, H, 820, ph);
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

function drawMisc(menuW, H) {
  if (state.popup.step === "price") drawMiscPrice(menuW, H);
  else drawMiscName(menuW, H);
}

function drawCustomers(menuW, H) {
  const open = [...state.open].sort((a, b) => byName(a.customer, b.customer));
  const cols = 2;
  const rowH = 76;
  const gap = 14;
  const rows = Math.ceil(open.length / cols);
  const ph = 116 + rows * (rowH + gap) + 12 + 88 + 20 + 88 + 32;
  const { px, py, pw } = frame(menuW, H, 760, ph);
  text("Customers", px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  text(open.length === 0 ? "No open orders" : open.length === 1 ? "1 open order" : `${open.length} open orders`,
    px + pw / 2, py + 88, { px: 18, color: C.muted, align: "center" });
  const bw = (pw - 64 - gap) / cols;
  open.forEach((o, i) => {
    const bx = px + 32 + (i % cols) * (bw + gap);
    const by = py + 116 + Math.floor(i / cols) * (rowH + gap);
    const on = o === state.order;
    rect(bx, by, bw, rowH, on ? C.on : C.tile, C.edge);
    text(o.customer, bx + 16, by + rowH * 0.36, { px: 22, weight: "700", color: on ? "#fff" : C.ink, maxWidth: bw - 32 });
    text(orderSummary(o.lines), bx + 16, by + rowH * 0.72, { px: 16, color: on ? "#fff" : C.muted, maxWidth: bw - 32 });
    hit(bx, by, bw, rowH, () => switchTo(o));
  });
  const by = py + ph - 32 - 88 - 20 - 88;
  button(px + 32, by, pw - 64, 88, "NEW CUSTOMER", () => pickCustomer(), { fill: C.record, color: "#fff", px: 22, weight: "800" });
  button(px + 32, by + 88 + 20, pw - 64, 88, "BACK", close, { px: 22, weight: "800" });
}

function drawPickNames(menuW, H) {
  const names = customers();
  const openNames = new Set(state.open.map((o) => o.customer));
  const cols = Math.max(4, Math.ceil(names.length / 7));
  const rowH = 56;
  const gap = 12;
  const rows = Math.ceil(names.length / cols);
  const ph = 116 + rows * (rowH + gap) + 16 + 88 + 32;
  const { px, py, pw } = frame(menuW, H, 820, ph);
  text("Who is ordering?", px + pw / 2, py + 50, { px: 30, weight: "800", align: "center" });
  text(openNames.size > 0 ? "Yellow names have an open order" : "Tap a name", px + pw / 2, py + 88, { px: 18, color: C.muted, align: "center" });
  const bw = (pw - 64 - gap * (cols - 1)) / cols;
  names.forEach((name, i) => {
    button(px + 32 + (i % cols) * (bw + gap), py + 116 + Math.floor(i / cols) * (rowH + gap), bw, rowH, name, () => startOrder(name),
      { fill: openNames.has(name) ? C.select : C.tile, px: 19, weight: "700" });
  });
  const gap2 = 80;
  const bw2 = (pw - 64 - gap2) / 2;
  const by = py + ph - 88 - 32;
  button(px + 32, by, bw2, 88, "CANCEL", close, { px: 20, weight: "800" });
  button(px + 32 + bw2 + gap2, by, bw2, 88, "SOMEONE NEW", () => { state.popup.step = "new"; }, { px: 20, weight: "800" });
}

function drawPickNew(menuW, H) {
  const p = state.popup;
  const ph = 100 + 72 + 24 + KEYBOARD_H + 24 + 36 + 24 + 88 + 32;
  const { px, py, pw } = frame(menuW, H, 820, ph);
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

function drawPick(menuW, H) {
  if (state.popup.step === "names") drawPickNames(menuW, H);
  else drawPickNew(menuW, H);
}

function drawClockNames(menuW, H) {
  const p = state.popup;
  const names = sortNames(state.menu.people.staff.map((s) => s.name));
  const cols = 3;
  const rowH = 80;
  const gap = 16;
  const rows = Math.ceil(names.length / cols);
  const ph = 116 + rows * (rowH + gap) + 24;
  const { px, py, pw } = frame(menuW, H, 700, ph);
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

function drawClockPin(menuW, H) {
  const p = state.popup;
  const ph = 100 + 56 + 36 + NUMBER_PAD_H + 28 + 88 + 32;
  const { px, py, pw } = frame(menuW, H, 640, ph);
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

function drawClockIn(menuW, H) {
  if (state.popup.member === null) drawClockNames(menuW, H);
  else drawClockPin(menuW, H);
}

const POPUPS = {
  confirm: drawConfirm, addOns: drawAddOns, owed: drawOwed, misc: drawMisc,
  customers: drawCustomers, pick: drawPick, clockIn: drawClockIn,
};

export function drawPopup(W, H, menuW) {
  shade(W, H);
  POPUPS[state.popup.kind](menuW, H);
  place(1, 0, 0);
}
