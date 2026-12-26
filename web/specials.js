import { basePrice } from "./order.js";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function isScheduled(special, date) {
  const minute = date.getHours() * 60 + date.getMinutes();
  return special.when.some((w) => w.days.includes(date.getDay()) && minute >= w.from && minute < w.to);
}

export function formatTime(minute) {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}

export function formatWhen(w) {
  return `${w.days.map((d) => DAY_NAMES[d]).join(", ")} ${formatTime(w.from)} to ${formatTime(w.to)}`;
}

export function formatNow(date) {
  return `${DAY_NAMES[date.getDay()]} ${formatTime(date.getHours() * 60 + date.getMinutes())}`;
}

export function discounts(lines, active) {
  const out = lines.map(() => null);
  const paired = lines.map(() => false);
  for (const special of active) {
    for (const target of special.bogo) {
      let waiting = -1;
      lines.forEach((line, i) => {
        if (paired[i] || line.item !== target.item || line.size !== target.size) return;
        if (waiting < 0) {
          waiting = i;
          return;
        }
        out[i] = { name: special.name, pennies: basePrice(line).pennies };
        paired[waiting] = true;
        paired[i] = true;
        waiting = -1;
      });
    }
  }
  return out;
}
