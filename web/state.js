import { isScheduled, bogoSpecial } from "./specials.js";
import { newLine, miscItem, lineName, linePennies, orderPennies, itemCount, formatPennies } from "./order.js";
import { customerNames, findName } from "./people.js";
import { typePin, PIN_LENGTH } from "./entry.js";

export const state = {
  menu: null, error: null, screen: "orders", category: 0,
  staff: null, order: null, open: [], added: [], recorded: [], popup: null, forced: new Set(),
};

export function activeSpecials() {
  const now = new Date();
  return state.menu.specials.filter((s) => state.forced.has(s.name) || isScheduled(s, now));
}

export function onDeal(item, size) {
  return bogoSpecial(activeSpecials(), item, size) !== null;
}

export function orderLines() {
  return state.order ? state.order.lines : [];
}

export function freePartner(line) {
  return orderLines().find((l) => l.free && l.free.with === line) || null;
}

export function selectedLine() {
  return state.order ? state.order.lines[state.order.selected] || null : null;
}

export function owedLines() {
  const owed = [];
  state.recorded.forEach((order) => order.lines.forEach((line) => {
    if (!line.served) owed.push({ line, customer: order.customer, at: order.at });
  }));
  return owed;
}

export function chooseAddOns(i) {
  state.order.selected = i;
  const line = state.order.lines[i];
  if (line.item.addOns.length > 0 || line.item.choices || line.free || freePartner(line)) {
    state.popup = { kind: "addOns", line };
  }
}

export function addLine(item, size) {
  if (!state.order) {
    pickCustomer(() => addLine(item, size));
    return;
  }
  const lines = state.order.lines;
  const line = newLine(item, size);
  lines.push(line);
  const special = bogoSpecial(activeSpecials(), item, size);
  if (special) lines.push(newLine(item, size, { special: special.name, with: line }));
  chooseAddOns(lines.indexOf(line));
}

function removeSelected() {
  const order = state.order;
  const line = selectedLine();
  order.lines = order.lines.filter((l) => l !== line && !(l.free && l.free.with === line));
  order.selected = Math.min(order.selected, order.lines.length - 1);
}

function closeOrder() {
  state.open = state.open.filter((o) => o !== state.order);
  state.order = null;
}

export function recordOrder() {
  const { customer, lines } = state.order;
  state.recorded.push({ customer, staff: state.staff.name, lines, pennies: orderPennies(lines), at: new Date() });
  closeOrder();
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

export function orderSummary(lines) {
  return lines.length === 0 ? "No items yet" : `${itemCount(lines.length)}, ${formatPennies(orderPennies(lines))}`;
}

export function askClear() {
  const { customer, lines } = state.order;
  confirm(`Clear ${customer}'s order?`,
    lines.length === 0 ? "It has no items yet." : `${orderSummary(lines)}, will be thrown away.`,
    "I AM SURE, CLEAR IT!", closeOrder);
}

export function openMisc() {
  if (!state.order) {
    pickCustomer(openMisc);
    return;
  }
  state.popup = { kind: "misc", step: "price", pennies: 0, name: "" };
}

export function addMisc() {
  const { pennies, name } = state.popup;
  state.popup = null;
  state.order.lines.push(newLine(miscItem(pennies, name), null));
  state.order.selected = state.order.lines.length - 1;
}

export function openOwed() {
  state.popup = { kind: "owed", rows: owedLines() };
}

export function customers() {
  return customerNames(state.menu.people, state.added);
}

export function openCustomers() {
  state.popup = { kind: "customers" };
}

export function pickCustomer(then = null) {
  state.popup = { kind: "pick", step: "names", name: "", regular: false, then };
}

export function switchTo(order) {
  state.popup = null;
  state.order = order;
}

export function startOrder(name) {
  const then = state.popup.then;
  state.popup = null;
  state.order = state.open.find((o) => o.customer === name) || null;
  if (!state.order) {
    state.order = { customer: name, lines: [], selected: -1 };
    state.open.push(state.order);
  }
  if (then) then();
}

export function startNewCustomer() {
  const { name, regular } = state.popup;
  const known = findName([...customers(), ...state.open.map((o) => o.customer)], name);
  if (!known && regular) state.added.push(name.trim());
  startOrder(known || name.trim());
}

export function clockOut() {
  state.staff = null;
  state.popup = { kind: "clockIn", member: null, pin: "", wrong: false };
}

export function clockInOnLoad(name) {
  state.staff = state.menu.people.staff.find((s) => s.name === name) || null;
  if (!state.staff) clockOut();
}

export function typeClockPin(key) {
  const p = state.popup;
  p.pin = typePin(p.pin, key);
  p.wrong = false;
  if (p.pin.length < PIN_LENGTH) return;
  if (p.pin === p.member.pin) {
    state.staff = p.member;
    state.popup = null;
  } else {
    p.pin = "";
    p.wrong = true;
  }
}
