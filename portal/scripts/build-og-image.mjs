// Draws app/opengraph-image.png from the home page's own art, text and fonts.
// Usage: node scripts/build-og-image.mjs [home page address]   (needs Google Chrome on a Mac)
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const home = process.argv[2] ?? "http://localhost:3003/";
const profile = mkdtempSync(join(tmpdir(), "og-"));
const port = 9391;
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Runs in the page: keeps the logo, headline and drawing, and lays them out as a 1200 × 630 card. */
function card() {
  const art = document.querySelector("main > section > div:last-child");
  art.querySelector("button").remove();
  art.className = art.className.replace("max-w-[34rem]", "");
  const [logo, title, intro] = ["header a", "main h1", "main h1 + p"].map((s) => document.querySelector(s));
  const root = document.querySelector("#top");
  for (const part of [logo, title, intro]) part.removeAttribute("class");
  root.replaceChildren(logo, title, intro, art);
  document.querySelector("nextjs-portal")?.remove();
  root.style.cssText = "position:relative;width:1200px;height:630px;overflow:hidden;background:white;border-bottom:16px solid #7044de";
  logo.style.cssText = "position:absolute;left:64px;top:52px;display:flex;align-items:center;gap:10px;font-size:38px;font-weight:800;letter-spacing:-.045em";
  logo.querySelector("svg").style.cssText = "width:44px;height:46px";
  title.style.cssText = "position:absolute;left:64px;top:186px;width:560px;font-size:74px;line-height:1.1;font-weight:780;letter-spacing:-.055em";
  title.querySelector("span").style.color = "#7044de";
  intro.style.cssText = "position:absolute;left:66px;top:464px;width:480px;font-size:25px;line-height:1.5;color:#5a5a6b";
  art.style.cssText = "position:absolute;right:28px;top:104px;width:640px;margin:0";
}

try {
  let page;
  for (let i = 0; i < 40 && !page; i++) {
    await sleep(250);
    page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((all) => all.find((x) => x.type === "page"), () => undefined);
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((open) => (socket.onopen = open));
  const waiting = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message);
  };
  const call = (method, params = {}) => new Promise((done) => {
    waiting.set(++id, done);
    socket.send(JSON.stringify({ id, method, params }));
  });
  // Less motion shows the finished drawing.
  await call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await call("Emulation.setDeviceMetricsOverride", { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await call("Page.navigate", { url: home });
  await sleep(3000);
  const { result } = await call("Runtime.evaluate", { expression: `(${card})()` });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception.description);
  await sleep(800);
  const shot = await call("Page.captureScreenshot", { format: "png" });
  writeFileSync(new URL("../app/opengraph-image.png", import.meta.url), Buffer.from(shot.result.data, "base64"));
  console.log("app/opengraph-image.png");
  socket.close();
} finally {
  chrome.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
}
