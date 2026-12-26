import { isScheduled, bogoSpecial } from "./specials.js";
import { newLine, miscItem, lineName, linePennies, orderPennies, formatPennies } from "./order.js";

export const state = {
  menu: null, error: null, screen: "orders", category: 0,
  lines: [], selected: -1, recorded: [], popup: null, forced: new Set(),
};

export function activeSpecials() {
  const now = new Date();
  return state.menu.specials.filter((s) => state.forced.has(s.name) || isScheduled(s, now));
}

export function onDeal(item, size) {
  return bogoSpecial(activeSpecials(), item, size) !== null;
}

export function freePartner(line) {
  return state.lines.find((l) => l.free && l.free.with === line) || null;
}

export function selectedLine() {
  return state.lines[state.selected] || null;
}

export function owedLines() {
  const owed = [];
  state.recorded.forEach((order, k) => order.lines.forEach((line) => {
    if (!line.served) owed.push({ line, order: k + 1, at: order.at });
  }));
  return owed;
}

export function chooseAddOns(i) {
  state.selected = i;
  const line = state.lines[i];
  if (line.item.addOns.length > 0 || line.item.choices || line.free || freePartner(line)) {
    state.popup = { kind: "addOns", line };
  }
}

export function addLine(item, size) {
  const line = newLine(item, size);
  state.lines.push(line);
  const special = bogoSpecial(activeSpecials(), item, size);
  if (special) state.lines.push(newLine(item, size, { special: special.name, with: line }));
  chooseAddOns(state.lines.indexOf(line));
}

function removeSelected() {
  const line = selectedLine();
  state.lines = state.lines.filter((l) => l !== line && !(l.free && l.free.with === line));
  state.selected = Math.min(state.selected, state.lines.length - 1);
}

function clearOrder() {
  state.lines = [];
  state.selected = -1;
}

export function recordOrder() {
  state.recorded.push({ lines: state.lines, pennies: orderPennies(state.lines), at: new Date() });
  clearOrder();
}

function confirm(title, body, sure, action) {
  state.popup = {
    kind: "confirm", title, body,
    choices: [
      { label: "NEVER MIND", action: () => {} },
      { label: sure, action, danger: true },
    ],
  };
}

export function askRemove() {
  const line = selectedLine();
  const partner = freePartner(line);
  confirm(`Remove ${lineName(line)}?`,
    partner ? `Its free ${lineName(partner)} goes too.` : `${formatPennies(linePennies(line))} comes off the order.`,
    "I AM SURE, REMOVE IT!", removeSelected);
}

export function askClear() {
  const count = state.lines.length;
  confirm("Clear the whole order?",
    `${count === 1 ? "1 item" : `${count} items`}, ${formatPennies(orderPennies(state.lines))}, will be thrown away.`,
    "I AM SURE, CLEAR IT!", clearOrder);
}

export function openMisc() {
  state.popup = { kind: "misc", step: "price", pennies: 0, name: "" };
}

export function addMisc() {
  const { pennies, name } = state.popup;
  state.popup = null;
  state.lines.push(newLine(miscItem(pennies, name), null));
  state.selected = state.lines.length - 1;
}

export function openOwed() {
  state.popup = { kind: "owed", rows: owedLines() };
}
