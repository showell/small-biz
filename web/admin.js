import { C, PAD, text, rect, button } from "./canvas.js";
import { state } from "./state.js";
import { isScheduled, formatWhen, formatNow } from "./specials.js";

export function drawAdmin(W) {
  const now = new Date();
  text("SPECIALS", PAD * 3, 46, { px: 30, weight: "800" });
  text(`Now: ${formatNow(now)}`, PAD * 3, 84, { px: 18, color: C.muted });
  button(W - PAD * 3 - 280, 20, 280, 72, "BACK TO ORDERS", () => { state.screen = "orders"; },
    { fill: C.record, color: "#fff", px: 20, weight: "800" });
  const cardH = 136;
  state.menu.specials.forEach((s, i) => {
    const cx = PAD * 3;
    const cy = 120 + i * (cardH + 20);
    const cw = W - PAD * 6;
    const forced = state.forced.has(s.name);
    const scheduled = isScheduled(s, now);
    const on = forced || scheduled;
    rect(cx, cy, cw, cardH, C.panel, C.edge);
    text(s.name, cx + 24, cy + 34, { px: 24, weight: "800", maxWidth: cw - 420 });
    text(`Buy one, get one free: ${s.bogo.map((b) => b.name).join(", ")}`, cx + 24, cy + 72, { px: 18, maxWidth: cw - 420 });
    text(`Schedule: ${s.when.map(formatWhen).join("; ")}`, cx + 24, cy + 104, { px: 18, color: C.muted, maxWidth: cw - 420 });
    const sx = cx + cw - 380;
    rect(sx, cy + 20, 140, 40, on ? C.dealBg : C.tab);
    text(on ? "ON" : "OFF", sx + 70, cy + 40, { px: 18, weight: "800", align: "center", color: on ? C.deal : C.muted });
    text(forced ? "turned on by hand" : scheduled ? "by schedule" : "", sx + 70, cy + 84, { px: 14, color: C.muted, align: "center", maxWidth: 160 });
    const bx = cx + cw - 24 - 200;
    if (forced) {
      button(bx, cy + 28, 200, 80, "BACK TO SCHEDULE", () => state.forced.delete(s.name), { px: 17, weight: "800" });
    } else if (!scheduled) {
      button(bx, cy + 28, 200, 80, "TURN ON NOW", () => state.forced.add(s.name), { fill: C.record, color: "#fff", px: 18, weight: "800" });
    }
  });
}
