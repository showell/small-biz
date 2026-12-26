const INLINE = new Set(["COSTS", "EACH"]);
const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

export class MenuError extends Error {
  constructor(line, message) {
    super(`line ${line}: ${message}`);
    this.line = line;
  }
}

export function parsePrice(text, n) {
  const m = /^(\d*)(?:\.(\d*))?$/.exec(text);
  if (!m || (m[1] === "" && !m[2])) throw new MenuError(n, `"${text}" is not a price`);
  if (m[2] !== undefined && m[2].length !== 2) {
    throw new MenuError(n, `price ${text} needs zero or two decimal places`);
  }
  if (m[1].length > 3) throw new MenuError(n, `price ${text} is over 999.99`);
  return { text, pennies: Number(m[1] || "0") * 100 + Number(m[2] || "0") };
}

function readName(words, n, what) {
  if (words.length === 0) throw new MenuError(n, `${what} needs a name`);
  const keyword = words.find((w) => INLINE.has(w));
  if (keyword) throw new MenuError(n, `${keyword} is a keyword and can't be part of a name`);
  return words.join(" ");
}

function readCost(words, n, keyword) {
  const at = words.indexOf("COSTS");
  if (at < 0) return { name: readName(words, n, keyword), price: null, each: false };
  const name = readName(words.slice(0, at), n, keyword);
  const after = words.slice(at + 1);
  if (after.length === 0) throw new MenuError(n, "COSTS needs a price");
  const price = parsePrice(after[0], n);
  const each = after[1] === "EACH";
  if (each && keyword !== "ADD") throw new MenuError(n, "only an ADD takes EACH");
  const extra = after.slice(each ? 2 : 1);
  if (extra.length > 0) throw new MenuError(n, `unexpected "${extra.join(" ")}" after the price`);
  return { name, price, each };
}

function checkIndent(n, keyword, indent, expected, where) {
  if (indent !== expected) {
    throw new MenuError(n, `${keyword} is indented ${indent} spaces, but ${where} it takes ${expected}`);
  }
}

function checkUnique(list, name, n, what) {
  if (list.some((x) => x.name === name)) throw new MenuError(n, `${what} "${name}" appears twice`);
}

export function parseTime(text, n) {
  const m = /^(\d{1,2})(?::(\d\d))?(am|pm)$/.exec(text);
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12 || Number(m[2] || "0") > 59) {
    throw new MenuError(n, `"${text}" is not a time like 7am or 5:30pm`);
  }
  return (Number(m[1]) % 12 + (m[3] === "pm" ? 12 : 0)) * 60 + Number(m[2] || "0");
}

function readWhen(words, n) {
  const to = words.indexOf("TO");
  if (to < 2 || to !== words.length - 2) throw new MenuError(n, "WHEN takes days, then a time TO a time: WHEN TUESDAY 7am TO 10am");
  const days = words.slice(0, to - 1).map((d) => {
    if (!DAYS.includes(d)) throw new MenuError(n, `"${d}" is not a day; days are ${DAYS.join(", ")}`);
    return DAYS.indexOf(d);
  });
  const from = parseTime(words[to - 1], n);
  const until = parseTime(words[to + 1], n);
  if (from >= until) throw new MenuError(n, `${words[to - 1]} TO ${words[to + 1]} ends before it starts`);
  return { days, from, to: until };
}

function resolveTarget(categories, name, n) {
  const found = [];
  for (const category of categories) {
    for (const item of category.items) {
      if (item.sizes.length === 0 && item.name === name) found.push({ item, size: null });
      item.sizes.forEach((s, i) => {
        if (`${s.name} ${item.name}` === name) found.push({ item, size: i });
      });
    }
  }
  if (found.length === 0) throw new MenuError(n, `no item is called "${name}"`);
  if (found.length > 1) throw new MenuError(n, `"${name}" names items in more than one category`);
  return found[0];
}

export function parseMenu(text) {
  const categories = [];
  const specials = [];
  let category = null;
  let item = null;
  let special = null;

  function closeItem() {
    if (!item) return;
    if (item.price === null && item.sizes.length < 2) {
      throw new MenuError(item.line, `ITEM ${item.name} needs a COSTS or at least two SIZE lines`);
    }
    item.addOns = [...category.addOns, ...item.addOns];
    item = null;
  }

  function closeSpecial() {
    if (!special) return;
    if (special.bogo.length === 0) throw new MenuError(special.line, `SPECIAL ${special.name} needs a BOGO line`);
    if (special.when.length === 0) throw new MenuError(special.line, `SPECIAL ${special.name} needs a WHEN line`);
    special = null;
  }

  function closeCategory() {
    closeSpecial();
    closeItem();
    if (category && category.items.length === 0) {
      throw new MenuError(category.line, `CATEGORY ${category.name} has no ITEM`);
    }
    category = null;
  }

  text.split("\n").forEach((raw, i) => {
    const n = i + 1;
    const line = raw.replace(/\s+$/, "");
    if (line === "") return;
    if (line.includes("\t")) throw new MenuError(n, "indent with spaces, not tabs");
    const indent = line.length - line.trimStart().length;
    const [keyword, ...words] = line.trim().split(/ +/);
    if (special && keyword !== "SPECIAL" && keyword !== "CATEGORY") {
      checkIndent(n, keyword, indent, 2, "under SPECIAL");
      if (keyword === "BOGO") {
        const name = readName(words, n, keyword);
        if (special.bogo.some((b) => b.name === name)) throw new MenuError(n, `BOGO "${name}" appears twice`);
        special.bogo.push({ name, line: n });
      } else if (keyword === "WHEN") {
        special.when.push(readWhen(words, n));
      } else {
        throw new MenuError(n, `under SPECIAL a line starts with BOGO or WHEN, not "${keyword}"`);
      }
    } else if (keyword === "SPECIAL") {
      checkIndent(n, keyword, indent, 0, "at the top");
      closeCategory();
      const name = readName(words, n, keyword);
      checkUnique(specials, name, n, "SPECIAL");
      special = { name, line: n, bogo: [], when: [] };
      specials.push(special);
    } else if (keyword === "CATEGORY") {
      checkIndent(n, keyword, indent, 0, "at the top");
      closeCategory();
      const name = readName(words, n, keyword);
      checkUnique(categories, name, n, "CATEGORY");
      category = { name, line: n, addOns: [], items: [] };
      categories.push(category);
    } else if (keyword === "ITEM") {
      if (!category) throw new MenuError(n, "an ITEM needs a CATEGORY above it");
      checkIndent(n, keyword, indent, 2, "under CATEGORY");
      closeItem();
      const { name, price } = readCost(words, n, keyword);
      checkUnique(category.items, name, n, "ITEM");
      item = { name, line: n, price, sizes: [], addOns: [] };
      category.items.push(item);
    } else if (keyword === "SIZE") {
      if (!item) throw new MenuError(n, "a SIZE needs an ITEM above it");
      checkIndent(n, keyword, indent, 4, "under ITEM");
      if (item.price !== null) throw new MenuError(n, `ITEM ${item.name} has its own COSTS, so it takes no SIZE`);
      const { name, price } = readCost(words, n, keyword);
      if (price === null) throw new MenuError(n, "a SIZE needs COSTS");
      checkUnique(item.sizes, name, n, "SIZE");
      item.sizes.push({ name, price });
    } else if (keyword === "ADD") {
      if (!category) throw new MenuError(n, "an ADD needs a CATEGORY above it");
      const { name, price, each } = readCost(words, n, keyword);
      if (price === null) throw new MenuError(n, "an ADD needs COSTS");
      if (indent === 2) {
        if (category.items.length > 0) {
          throw new MenuError(n, "a category's ADD comes before its first ITEM (indent 4 to add it to one ITEM)");
        }
        checkUnique(category.addOns, name, n, "ADD");
        category.addOns.push({ name, price, each });
      } else {
        checkIndent(n, keyword, indent, 4, "under ITEM");
        if (!item) throw new MenuError(n, "an ADD indented 4 needs an ITEM above it");
        checkUnique([...category.addOns, ...item.addOns], name, n, "ADD");
        item.addOns.push({ name, price, each });
      }
    } else {
      throw new MenuError(n, `a line starts with CATEGORY, ITEM, SIZE, ADD or SPECIAL, not "${keyword}"`);
    }
  });
  closeCategory();
  if (categories.length === 0) throw new MenuError(1, "the menu has no CATEGORY");
  return {
    categories: categories.map(({ name, items }) => ({ name, items })),
    specials: specials.map(({ name, bogo, when }) => ({
      name,
      when,
      bogo: bogo.map((b) => ({ name: b.name, ...resolveTarget(categories, b.name, b.line) })),
    })),
  };
}
