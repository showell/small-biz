export function byName(a, b) {
  return a.localeCompare(b, "en", { sensitivity: "base" });
}

export function sortNames(names) {
  return [...names].sort(byName);
}

export function customerNames(people, added) {
  return sortNames([...people.staff.map((s) => s.name), ...people.regulars, ...added]);
}

export function findName(names, typed) {
  const key = typed.trim().toLowerCase();
  return names.find((n) => n.toLowerCase() === key) || null;
}
