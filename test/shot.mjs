import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [chrome, url, out, size, ...clicks] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const port = 9333;
const profile = mkdtempSync(join(tmpdir(), "small-biz-shot-"));
const browser = spawn(chrome, ["--headless", "--no-sandbox", "--hide-scrollbars", `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`, `--window-size=${width},${height}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(100);
  }
  throw new Error("chrome did not start");
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let next = 1;
const waiting = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) {
    waiting.get(m.id)(m);
    waiting.delete(m.id);
  }
});
function send(method, params = {}) {
  const id = next++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((r) => waiting.set(id, r));
}

try {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url });
  await sleep(1500);
  for (const c of clicks) {
    const [x, y, hold] = c.split(",");
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: Number(x), y: Number(y), button: "left", clickCount: 1 });
    if (hold === "hold") continue;
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: Number(x), y: Number(y), button: "left", clickCount: 1 });
    await sleep(hold === "fast" ? 0 : 250);
  }
  const shot = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(out, Buffer.from(shot.result.data, "base64"));
  console.log(`wrote ${out} at ${size} after ${clicks.length} clicks`);
  const off = await send("Runtime.evaluate", { expression: "window.offScreen", returnByValue: true });
  if (off.result.result.value > 0) {
    console.log(`off screen: ${off.result.result.value} buttons at ${size}`);
    process.exitCode = 1;
  }
} finally {
  ws.close();
  const exited = new Promise((r) => browser.once("exit", r));
  browser.kill();
  await exited;
  rmSync(profile, { recursive: true, force: true });
}
