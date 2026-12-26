export const MAX_PENNIES = 99999;
export const MAX_TEXT = 30;

export function typePennies(pennies, key) {
  if (key === "⌫") return Math.floor(pennies / 10);
  const next = key === "00" ? pennies * 100 : pennies * 10 + Number(key);
  return next > MAX_PENNIES ? pennies : next;
}

export function typeText(text, key) {
  if (key === "⌫") return text.slice(0, -1);
  if (text.length >= MAX_TEXT) return text;
  if (key === "SPACE") return text === "" || text.endsWith(" ") ? text : `${text} `;
  const wordStart = text === "" || text.endsWith(" ");
  return text + (wordStart ? key.toUpperCase() : key.toLowerCase());
}
