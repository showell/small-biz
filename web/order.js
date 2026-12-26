export function newLine(item, size) {
  return { item, size, counts: item.addOns.map(() => 0) };
}

export function lineName(line) {
  return line.size === null ? line.item.name : `${line.item.sizes[line.size].name} ${line.item.name}`;
}

export function basePrice(line) {
  return line.size === null ? line.item.price : line.item.sizes[line.size].price;
}

export function linePennies(line) {
  return line.item.addOns.reduce((sum, a, i) => sum + a.price.pennies * line.counts[i], basePrice(line).pennies);
}

export function orderPennies(lines) {
  return lines.reduce((sum, line) => sum + linePennies(line), 0);
}

export function tapAddOn(line, i) {
  line.counts[i] = line.item.addOns[i].each ? line.counts[i] + 1 : 1 - line.counts[i];
}

export function dropAddOn(line, i) {
  line.counts[i] = Math.max(0, line.counts[i] - 1);
}

export function formatPennies(pennies) {
  return `${Math.floor(pennies / 100)}.${String(pennies % 100).padStart(2, "0")}`;
}
