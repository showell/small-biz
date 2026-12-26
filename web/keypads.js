import { button, C } from "./canvas.js";

const PAD_KEYS = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], ["00", "0", "⌫"]];
const BOARD_KEYS = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", "'"],
  ["Z", "X", "C", "V", "B", "N", "M", "-", ".", "⌫"],
];

function keyStyle(key) {
  return key === "⌫" ? { fill: C.tab, px: 26, weight: "700" } : { px: 24, weight: "700" };
}

export const NUMBER_PAD_H = 4 * 72 + 3 * 12;

export function drawNumberPad(x, y, w, onKey) {
  const gap = 12;
  const kw = (w - 2 * gap) / 3;
  PAD_KEYS.forEach((row, r) => row.forEach((key, k) => {
    button(x + k * (kw + gap), y + r * (72 + gap), kw, 72, key, () => onKey(key), keyStyle(key));
  }));
}

export const KEYBOARD_H = 5 * 60 + 4 * 10;

export function drawKeyboard(x, y, w, onKey) {
  const gap = 8;
  const kw = (w - 9 * gap) / 10;
  BOARD_KEYS.forEach((row, r) => row.forEach((key, k) => {
    button(x + k * (kw + gap), y + r * (60 + 10), kw, 60, key, () => onKey(key), keyStyle(key));
  }));
  button(x + 2 * (kw + gap), y + 4 * 70, 6 * kw + 5 * gap, 60, "SPACE", () => onKey("SPACE"), { px: 20, weight: "700" });
}
