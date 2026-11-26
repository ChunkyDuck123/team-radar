import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const URL = process.env.URL || "http://localhost:8787/";
const b = await chromium.launch();
const errs = [];
async function run(name, ctxOpts, guesses, scale) {
  const ctx = await b.newContext({ ...ctxOpts, ...(scale ? { deviceScaleFactor: scale } : {}) });
  const p = await ctx.newPage();
  p.on("console", m => m.type() === "error" && errs.push(name + ": " + m.text()));
  p.on("pageerror", e => errs.push(name + ": " + e.message));
  await p.goto(URL); await p.waitForTimeout(800); console.log(name, await p.evaluate(() => ({ open: document.querySelector("#dlg-help").open, w: innerWidth, vis: getComputedStyle(document.querySelector("#dlg-help")).display })));
  await p.screenshot({ path: `shots/${name}-help.png` });
  await p.click("#dlg-help [data-close]");
  const target = await p.evaluate(() => { const T = Game.buildTeams(TEAMS_RAW); return T[Game.teamIndexForDay(Game.dayNumber(new Date()), T.length)].name; });
  console.log(name, "target", target);
  await p.screenshot({ path: `shots/${name}-start.png` });
  for (const g of guesses) {
    await p.fill("#q", g.slice(0, 5)); await p.waitForTimeout(150);
    if (g === guesses[0]) await p.screenshot({ path: `shots/${name}-typing.png` });
    await p.fill("#q", g); await p.keyboard.press("Enter"); await p.waitForTimeout(1200);
  }
  await p.screenshot({ path: `shots/${name}-mid.png`, fullPage: true });
  await p.fill("#q", target); await p.keyboard.press("Enter"); await p.waitForTimeout(2200);
  await p.screenshot({ path: `shots/${name}-won.png`, fullPage: true });
  await p.click("#btn-stats"); await p.waitForTimeout(300);
  await p.screenshot({ path: `shots/${name}-stats.png` });
  await ctx.close();
}
await run("phone", devices["iPhone 13"], ["Detroit Lions", "Seattle Kraken", "Miami Heat", "Denver Nuggets"]);
await run("desk", { viewport: { width: 1280, height: 900 } }, ["Boston Red Sox", "Dallas Stars", "Phoenix Suns"], 1);
console.log("errors:", errs);
await b.close();
