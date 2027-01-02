import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMenu, parsePrice, parseTime } from "../web/menu.js";
import { isScheduled, bogoSpecial, formatWhen } from "../web/specials.js";
import { typePennies, typeText, typePin } from "../web/entry.js";
import { sortNames, customerNames, findName } from "../web/people.js";
import { newLine, miscItem, lineName, linePennies, orderPennies, setCount, formatPennies } from "../web/order.js";

const menu = parseMenu(readFileSync(new URL("../web/kava-shop.menu", import.meta.url), "utf8"));
assert.deepEqual(menu.categories.map((c) => [c.name, c.row, !!c.fake]), [
  ["KAVA", 0, false], ["HOUSE KRATOM TEA", 0, false], ["HOUSE MIXED DRINKS", 0, false], ["SHOTS", 0, false],
  ["SELTZERS", 1, false], ["BY THE GALLON", 1, false], ["HOT", 1, false], ["ESPRESSO & TEA", 1, false], ["ICED", 1, false], ["SNACKS", 1, true]]);
const shell = menu.categories[0].items[0];
assert.deepEqual(shell.sizes.map((s) => s.name), ["Single", "Double", "Triple"]);
const tea = menu.categories[1].items[0];
assert.equal(tea.name, "House Tea");
assert.deepEqual(tea.sizes.map((s) => [s.name, s.price.text, s.price.pennies]), [["12oz", "6.00", 600], ["20oz", "8.00", 800]]);
assert.deepEqual(tea.addOns.map((a) => [a.name, a.price.text, a.each]), [["Creamer", ".50", false], ["Flavor Shot", ".50", true]]);
assert.deepEqual(tea.choices, [["Red", "Green", "White"]]);
assert.equal(tea.fake, false);
const kratomAid = menu.categories[2].items[0];
assert.equal(kratomAid.price.pennies, 700);
assert.equal(kratomAid.choices, null);
const mitra9 = menu.categories[4].items[0];
assert.equal(mitra9.choices.length, 2);
assert.equal(mitra9.choices.flat().length, 9);
const gallon = menu.categories[5].items[0];
assert.deepEqual(gallon.sizes.map((s) => [s.name, s.note]), [["1/2 Gallon", "64 oz"], ["Gallon", "128 oz"]]);
assert.deepEqual(gallon.choices, [["Red", "Green", "White"]]);
assert.deepEqual(menu.categories.filter((c) => c.items.some((x) => x.fake)).map((c) => c.name), ["SNACKS"]);
assert.deepEqual(menu.people.staff.map((s) => [s.name, s.pin, s.owner]), [
  ["Amber", "1234", true], ["John", "1234", true],
  ["Gloria", "1234", false], ["Josie", "1234", false], ["Maddy", "1234", false], ["Steve", "1234", false]]);
assert.deepEqual(menu.people.regulars, ["Ashley", "Brian", "Dave", "Donnie", "Greg", "Jackson", "Josh", "Mike", "Sue", "Tristan", "Zach"]);
assert.deepEqual(parseMenu("CATEGORY A\n  ITEM B COSTS 3\nSPECIAL S\n  BOGO B\n  WHEN MONDAY 7am TO 9am\nSTAFF Mary Ann PIN 0042\nREGULAR Al\n").people,
  { staff: [{ name: "Mary Ann", pin: "0042", owner: false }], regulars: ["Al"] });
assert.deepEqual(parseMenu("CATEGORY A\n  ITEM B COSTS 3\n").people, { staff: [], regulars: [] });
const colada = parseMenu("CATEGORY A\n  ITEM Colada COSTS 9.00\n    ADD Extra Coconut COSTS .50\n").categories[0].items[0];
assert.deepEqual(colada.addOns.map((a) => a.name), ["Extra Coconut"]);
const fakeOne = parseMenu("CATEGORY A\n  FAKE ITEM B COSTS 1\n  ITEM C COSTS 2\n").categories[0].items;
assert.deepEqual(fakeOne.map((x) => x.fake), [true, false]);
const shared = parseMenu("CATEGORY A\n  CHOOSE X OR Y Z\n  /\n  CHOOSE W\n  ITEM B COSTS 1\n").categories[0].items[0];
assert.deepEqual(shared.choices, [["X", "Y Z"], ["W"]]);

for (const [t, p] of [["6", 600], ["6.00", 600], [".50", 50], ["0.50", 50], ["999.99", 99999], ["0", 0]]) {
  assert.equal(parsePrice(t, 1).pennies, p, t);
  assert.equal(parsePrice(t, 1).text, t);
}
for (const [t, why] of [["6.5", "two decimal"], ["6.", "two decimal"], ["6.500", "two decimal"], ["1000", "999.99"],
  [".", "not a price"], ["", "not a price"], ["$6", "not a price"], ["6,00", "not a price"]]) {
  assert.throws(() => parsePrice(t, 3), (e) => e.message.startsWith("line 3: ") && e.message.includes(why), t);
}

assert.equal(parseMenu("CATEGORY COFFEE\n  ITEM Large Latte COSTS 5\n").categories[0].items[0].name, "Large Latte");

const refused = [
  ["", 1, "no CATEGORY"],
  ["CATEGORY A\n", 1, "has no ITEM"],
  ["CATEGORY A\n  ITEM B\n    SIZE 12oz COSTS 3\n", 2, "at least two SIZE"],
  ["CATEGORY A\n  ITEM B COSTS 3\n    SIZE 12oz COSTS 3\n", 3, "takes no SIZE"],
  ["CATEGORY A\n    ITEM B COSTS 3\n", 2, "indented 4 spaces, but under CATEGORY it takes 2"],
  ["CATEGORY A\n  ITEM B COSTS 3\n  ADD C COSTS .50\n", 3, "before its first ITEM"],
  ["CATEGORY A\n  ITEM B COSTS 3\n  ITEM B COSTS 4\n", 3, "appears twice"],
  ["CATEGORY A\n  ADD C COSTS .50\n  ITEM B COSTS 3\n    ADD C COSTS .50\n", 4, "appears twice"],
  ["CATEGORY A\n  ITEM B COSTS 3 EACH\n", 2, "only an ADD takes EACH"],
  ["CATEGORY A\n  ITEM B COSTS 3 please\n", 2, "unexpected"],
  ["CATEGORY A\n  ITEM B COSTS\n", 2, "needs a price"],
  ["CATEGORY A\n  ITEM B COSTS 3\n  thing\n", 3, "starts with CATEGORY"],
  ["CATEGORY A\n\tITEM B COSTS 3\n", 2, "tabs"],
  ["CATEGORY A\n  ITEM Big EACH COSTS 3\n", 2, "keyword"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSPECIAL S\n  BOGO B\n", 3, "needs a WHEN"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSPECIAL S\n  WHEN MONDAY 7am TO 9am\n", 3, "needs a BOGO"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSPECIAL S\n  BOGO C\n  WHEN MONDAY 7am TO 9am\n", 4, "no item is called"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSPECIAL S\n  BOGO B\n  WHEN FUNDAY 7am TO 9am\n", 5, "not a day"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSPECIAL S\n  BOGO B\n  WHEN MONDAY 10am TO 9am\n", 5, "ends before"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSPECIAL S\n  BOGO B\n  WHEN MONDAY 7 TO 9am\n", 5, "not a time"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSPECIAL S\n  BOGO B\n  ITEM C COSTS 3\n", 5, "BOGO or WHEN"],
  ["CATEGORY A\n  ITEM B COSTS 3\nCATEGORY C\n  ITEM B COSTS 3\nSPECIAL S\n  BOGO B\n  WHEN MONDAY 7am TO 9am\n", 6, "more than one category"],
  ["CATEGORY A\n  ITEM B COSTS 6.5\n", 2, "two decimal"],
  ["  ITEM B COSTS 3\n", 1, "needs a CATEGORY"],
  ["CATEGORY A\n  ITEM B COSTS 3\n    CHOOSE X OR\n", 3, "before and after each OR"],
  ["CATEGORY A\n  ITEM B COSTS 3\n    CHOOSE X OR Other\n", 3, "always offered"],
  ["CATEGORY A\n  ITEM B COSTS 3\n    CHOOSE X\n    CHOOSE X\n", 4, "appears twice"],
  ["CATEGORY A\n  CHOOSE X\n  ITEM B COSTS 3\n    CHOOSE Y\n", 4, "already gives"],
  ["CATEGORY A\n  ITEM B COSTS 3\n    /\n", 3, "between two CHOOSE"],
  ["CATEGORY A\n  ITEM B COSTS 3\n    CHOOSE X\n    /\n", 2, "ends with a /"],
  ["/\nCATEGORY A\n  ITEM B COSTS 3\n", 1, "between two categories"],
  ["CATEGORY A\n  ITEM B COSTS 3\n/\n/\nCATEGORY C\n  ITEM D COSTS 3\n", 4, "two / lines"],
  ["CATEGORY A\n  ITEM B COSTS 3\n/\n", 4, "ends the categories"],
  ["CATEGORY A\n  FAKE SIZE B COSTS 3\n", 2, "FAKE goes before"],
  ["CATEGORY A\n  ITEM B COSTS 3\n/ x\n", 3, "stands alone"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSTAFF Maddy\n", 3, "needs a PIN"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSTAFF Maddy PIN 123\n", 3, "not four digits"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSTAFF Maddy PIN 12345\n", 3, "not four digits"],
  ["CATEGORY A\n  ITEM B COSTS 3\nOWNER Amber PIN 12a4\n", 3, "not four digits"],
  ["CATEGORY A\n  ITEM B COSTS 3\nOWNER PIN 1234\n", 3, "needs a name"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSTAFF Steve PIN 1234\nREGULAR steve\n", 4, "already named on line 3"],
  ["CATEGORY A\n  ITEM B COSTS 3\nREGULAR Al\nREGULAR Al\n", 4, "already named on line 3"],
  ["CATEGORY A\n  ITEM B COSTS 3\nREGULAR Pin PIN\n", 3, "keyword"],
  ["CATEGORY A\n  ITEM B COSTS 3\n  REGULAR Al\n", 3, "indented 2 spaces, but at the top it takes 0"],
  ["CATEGORY A\n  ITEM B COSTS 3\nSPECIAL S\n  BOGO B\n  WHEN MONDAY 7am TO 9am\n  STAFF Al PIN 1234\n", 6, "indented 2 spaces, but at the top it takes 0"],
  ["STAFF Al PIN 1234\n", 1, "no CATEGORY"],
];
for (const [t, line, why] of refused) {
  assert.throws(() => parseMenu(t), (e) => e.line === line && e.message.includes(why), JSON.stringify(t));
}

const line = newLine(tea, 1);
assert.equal(lineName(line), "20oz House Tea");
assert.equal(line.served, true);
setCount(line, 0, 1);
setCount(line, 1, 3);
setCount(line, 1, 2);
assert.deepEqual(line.counts, [1, 2]);
assert.equal(linePennies(line), 800 + 50 + 100);
setCount(line, 0, 2);
assert.equal(line.counts[0], 1);
setCount(line, 0, 0);
setCount(line, 1, -1);
assert.deepEqual(line.counts, [0, 0]);
assert.equal(orderPennies([line, newLine(colada, null)]), 800 + 900);
assert.equal(line.choice, null);
assert.deepEqual([5, 50, 600, 1825, 99999].map(formatPennies), ["0.05", "0.50", "6.00", "18.25", "999.99"]);

assert.equal(parseMenu("CATEGORY COFFEE TO GO\n  ITEM Latte COSTS 5\n").categories[0].name, "COFFEE TO GO");
assert.deepEqual(["12am", "7am", "12pm", "5:30pm", "11:59pm"].map((t) => parseTime(t, 1)), [0, 420, 720, 1050, 1439]);

const [tuesday] = menu.specials;
const happy = parseMenu("CATEGORY K\n  ITEM Kava Shell COSTS 4\nSPECIAL Weekday Happy Hour\n  BOGO Kava Shell\n  WHEN MONDAY TUESDAY WEDNESDAY THURSDAY FRIDAY 4pm TO 6pm\n").specials[0];
assert.equal(tuesday.name, "Tuesday Morning Tea");
assert.deepEqual(tuesday.bogo.map((b) => [b.name, b.item.name, b.size]), [["12oz House Tea", "House Tea", 0], ["20oz House Tea", "House Tea", 1]]);
assert.equal(formatWhen(tuesday.when[0]), "Tuesday 7am to 10am");
assert.equal(formatWhen(happy.when[0]), "Monday, Tuesday, Wednesday, Thursday, Friday 4pm to 6pm");
assert.equal(isScheduled(tuesday, new Date(2026, 11, 29, 7, 0)), true);
assert.equal(isScheduled(tuesday, new Date(2026, 11, 29, 9, 59)), true);
assert.equal(isScheduled(tuesday, new Date(2026, 11, 29, 10, 0)), false);
assert.equal(isScheduled(tuesday, new Date(2026, 11, 29, 6, 59)), false);
assert.equal(isScheduled(tuesday, new Date(2026, 11, 30, 8, 0)), false);

assert.equal(bogoSpecial([tuesday, happy], tea, 0), tuesday);
assert.equal(bogoSpecial([tuesday, happy], tea, 1), tuesday);
assert.equal(bogoSpecial([happy], tea, 0), null);
assert.equal(bogoSpecial([tuesday, happy], happy.bogo[0].item, null), happy);
const paid = newLine(tea, 0);
const free = newLine(tea, 0, { special: tuesday.name, with: paid });
assert.equal(paid.served, true);
assert.equal(free.served, false);
assert.equal(linePennies(free), 0);
setCount(free, 1, 2);
assert.equal(linePennies(free), 100);
assert.equal(orderPennies([paid, free]), 700);

const typed = (keys, f, start) => keys.reduce(f, start);
assert.equal(typed(["4", "5", "0"], typePennies, 0), 450);
assert.equal(typed(["5", "00"], typePennies, 0), 500);
assert.equal(typed(["4", "5", "0", "⌫"], typePennies, 0), 45);
assert.equal(typed(["9", "9", "9", "9", "9", "9"], typePennies, 0), 99999);
assert.equal(typed(["9", "9", "9", "9", "00"], typePennies, 0), 9999);
assert.equal(typed(["0", "0"], typePennies, 0), 0);
assert.equal(typed(["M", "A", "N", "G", "O", "SPACE", "SPACE", "S", "M", "O", "O", "T", "H", "I", "E"], typeText, ""), "Mango Smoothie");
assert.equal(typed(["SPACE", "A", "⌫", "⌫"], typeText, ""), "");
assert.equal(typed(Array(40).fill("X"), typeText, "").length, 30);
const misc = newLine(miscItem(450, "  "), null);
assert.equal(lineName(misc), "Misc");
assert.equal(misc.item.price.text, "4.50");
assert.equal(linePennies(newLine(miscItem(50, "Mango Smoothie"), null)), 50);

assert.equal(typed(["1", "2", "3", "4", "5"], typePin, ""), "1234");
assert.equal(typed(["1", "00", "00"], typePin, ""), "1000");
assert.equal(typed(["1", "2", "⌫", "⌫", "⌫"], typePin, ""), "");

assert.deepEqual(sortNames(["zach", "Amber", "brian", "Al"]), ["Al", "Amber", "brian", "zach"]);
const everyone = customerNames(menu.people, ["Bea"]);
assert.deepEqual(everyone.slice(0, 5), ["Amber", "Ashley", "Bea", "Brian", "Dave"]);
assert.equal(everyone.length, 6 + 11 + 1);
assert.ok(everyone.includes("Steve") && everyone.includes("John"));
assert.equal(findName(everyone, "  jackson "), "Jackson");
assert.equal(findName(everyone, "Jack"), null);

console.log("menu and order tests: PASS");
