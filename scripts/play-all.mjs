// Plays every game in a headless browser and saves screenshots to shots/.
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const URL = process.env.URL || "http://localhost:8787";
const b = await chromium.launch();
const errs = [];
const ctx = await b.newContext({ ...devices["iPhone 13"] });
const p = await ctx.newPage();
p.on("pageerror", e => errs.push(e.message)); p.on("console", m => m.type() === "error" && errs.push(m.text()));
const close = async () => { if (await p.locator("#dlg-help[open]").count()) await p.click("#dlg-help [data-close]"); await p.waitForTimeout(200); };

// Legend: two wrong guesses, then the answer
await p.goto(URL + "/legend/"); await p.waitForTimeout(700);
await p.screenshot({ path: "shots/legend-help.png" }); await close();
const ans = await p.evaluate(() => { const T = Game.buildTeams(TEAMS_RAW); const L = Puzzles.buildLegends(LEGENDS_RAW, T); return Puzzles.legendForDay(L, Game.dayNumber(new Date())).name; });
for (const g of ["Wayne Gretzky", "Derek Jeter", "Michael Jordan"].filter(x => x !== ans)) { await p.fill("#q", g); await p.keyboard.press("Enter"); await p.waitForTimeout(900); }
await p.fill("#q", "gr"); await p.waitForTimeout(200); await p.screenshot({ path: "shots/legend-typing.png" }); await p.fill("#q", "");
await p.screenshot({ path: "shots/legend-mid.png", fullPage: true });
await p.fill("#q", ans); await p.keyboard.press("Enter"); await p.waitForTimeout(1500);
await p.screenshot({ path: "shots/legend-won.png", fullPage: true });

// Trivia: answer the first option each time
await p.goto(URL + "/trivia/"); await p.waitForTimeout(700); await close();
await p.screenshot({ path: "shots/trivia-q1.png" });
for (let i = 0; i < 5; i++) {
  await p.click("#quiz .opt >> nth=0"); await p.waitForTimeout(250);
  if (i === 0) await p.screenshot({ path: "shots/trivia-answered.png" });
  if (i < 4) await p.click("#btn-next");
}
await p.waitForTimeout(400); await p.screenshot({ path: "shots/trivia-done.png", fullPage: true });

// Groups: one wrong guess, then solve
await p.goto(URL + "/groups/"); await p.waitForTimeout(700); await close();
await p.screenshot({ path: "shots/groups-start.png", fullPage: true });
const groups = await p.evaluate(() => Puzzles.groupsForDay(Game.buildTeams(TEAMS_RAW), Game.dayNumber(new Date())).groups.map(g => g.ids));
const wrong = [groups[0][0], groups[0][1], groups[0][2], groups[1][0]];
for (const id of wrong) await p.click(`.gt[data-id="${id}"]`);
await p.screenshot({ path: "shots/groups-picked.png", fullPage: true });
await p.click("#btn-submit"); await p.waitForTimeout(400);
await p.click("#btn-clear");
for (const [gi, g] of groups.entries()) {
  for (const id of g) await p.click(`.gt[data-id="${id}"]`);
  await p.click("#btn-submit"); await p.waitForTimeout(400);
  if (gi === 1) await p.screenshot({ path: "shots/groups-mid.png", fullPage: true });
}
await p.waitForTimeout(400); await p.screenshot({ path: "shots/groups-done.png", fullPage: true });
// Menu shows the done dots
await p.goto(URL + "/"); await p.waitForTimeout(700); await close();
await p.screenshot({ path: "shots/team-menu.png" });
console.log("legend answer:", ans, "errors:", errs);
await b.close();
