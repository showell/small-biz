const KEYWORDS = new Set(["CATEGORY", "ITEM", "SIZE", "ADD", "COSTS", "EACH"]);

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
  const keyword = words.find((w) => KEYWORDS.has(w));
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

export function parseMenu(text) {
  const categories = [];
  let category = null;
  let item = null;

  function closeItem() {
    if (!item) return;
    if (item.price === null && item.sizes.length < 2) {
      throw new MenuError(item.line, `ITEM ${item.name} needs a COSTS or at least two SIZE lines`);
    }
    item.addOns = [...category.addOns, ...item.addOns];
    item = null;
  }

  function closeCategory() {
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
    if (keyword === "CATEGORY") {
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
      throw new MenuError(n, `a line starts with CATEGORY, ITEM, SIZE or ADD, not "${keyword}"`);
    }
  });
  closeCategory();
  if (categories.length === 0) throw new MenuError(1, "the menu has no CATEGORY");
  return { categories: categories.map(({ name, items }) => ({
    name,
    items: items.map(({ name, price, sizes, addOns }) => ({ name, price, sizes, addOns })),
  })) };
}
