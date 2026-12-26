import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMenu, parsePrice } from "../web/menu.js";
import { newLine, lineName, linePennies, orderPennies, setCount, formatPennies } from "../web/order.js";

const menu = parseMenu(readFileSync(new URL("../web/kava-shop.menu", import.meta.url), "utf8"));
assert.deepEqual(menu.categories.map((c) => c.name), ["HOUSE KRATOM TEA", "KAVA BOWLS", "COFFEE DRINKS", "SODAS"]);
const tea = menu.categories[0].items[0];
assert.equal(tea.name, "House Tea");
assert.deepEqual(tea.sizes.map((s) => [s.name, s.price.text, s.price.pennies]), [["12oz", "6.00", 600], ["20oz", "8.00", 800]]);
assert.deepEqual(tea.addOns.map((a) => [a.name, a.price.text, a.each]), [["Creamer", ".50", false], ["Flavor Shot", ".50", true]]);
const colada = menu.categories[1].items[2];
assert.deepEqual(colada.addOns.map((a) => a.name), ["Extra Coconut"]);
assert.equal(menu.categories[1].items[1].price.pennies, 400);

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
  ["CATEGORY A\n  ITEM SIZE COSTS 3\n", 2, "keyword"],
  ["CATEGORY A\n  ITEM B COSTS 6.5\n", 2, "two decimal"],
  ["  ITEM B COSTS 3\n", 1, "needs a CATEGORY"],
];
for (const [t, line, why] of refused) {
  assert.throws(() => parseMenu(t), (e) => e.line === line && e.message.includes(why), JSON.stringify(t));
}

const line = newLine(tea, 1);
assert.equal(lineName(line), "20oz House Tea");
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
assert.deepEqual([5, 50, 600, 1825, 99999].map(formatPennies), ["0.05", "0.50", "6.00", "18.25", "999.99"]);

console.log("menu and order tests: PASS");
