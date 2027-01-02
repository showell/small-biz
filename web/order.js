export function newLine(item, size, free = null) {
  return { item, size, counts: item.addOns.map(() => 0), choice: null, served: !free, free };
}

export function miscItem(pennies, name) {
  return {
    name: name.trim() || "Misc",
    price: { text: formatPennies(pennies), pennies },
    sizes: [], addOns: [], choices: null, fake: false, misc: true,
  };
}

export function lineName(line) {
  const name = line.size === null ? line.item.name : `${line.item.sizes[line.size].name} ${line.item.name}`;
  return line.choice ? `${name}, ${line.choice}` : name;
}

export function basePrice(line) {
  return line.size === null ? line.item.price : line.item.sizes[line.size].price;
}

export function linePennies(line) {
  return line.item.addOns.reduce((sum, a, i) => sum + a.price.pennies * line.counts[i], line.free ? 0 : basePrice(line).pennies);
}

export function orderPennies(lines) {
  return lines.reduce((sum, line) => sum + linePennies(line), 0);
}

export function setCount(line, i, count) {
  const most = line.item.addOns[i].each ? Infinity : 1;
  line.counts[i] = Math.min(most, Math.max(0, count));
}

export function itemCount(count) {
  return count === 1 ? "1 item" : `${count} items`;
}

export function formatPennies(pennies) {
  return `${Math.floor(pennies / 100)}.${String(pennies % 100).padStart(2, "0")}`;
}
