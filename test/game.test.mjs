import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = {}; require("../public/teams.js");
const G = require("../public/game.js");
const T = G.buildTeams(window.TEAMS_RAW);
const by = n => T.find(t => t.name === n);

assert.equal(T.length, 124);
assert.equal(new Set(T.map(t => t.id)).size, 124, "unique ids");
// every 124-day cycle covers every team once, and no team repeats on back-to-back days
for (let c = 0; c < 5; c++) {
  const seen = new Set(); for (let d = c * 124; d < (c + 1) * 124; d++) seen.add(G.teamIndexForDay(d, 124));
  assert.equal(seen.size, 124, "cycle covers all teams");
}
for (let d = 1; d < 2000; d++) assert.notEqual(G.teamIndexForDay(d, 124), G.teamIndexForDay(d - 1, 124), "no repeat day " + d);
// day numbers: local calendar, survive DST
assert.equal(G.dayNumber(new Date(2026, 10, 26, 0, 1)), 0);
assert.equal(G.dayNumber(new Date(2026, 10, 26, 23, 59)), 0);
assert.equal(G.dayNumber(new Date(2026, 10, 27, 0, 0)), 1);
assert.equal(G.dayNumber(new Date(2027, 2, 15)) - G.dayNumber(new Date(2027, 2, 13)), 2);
// distance sanity: Detroit to Chicago is about 240 miles, heading west
const r = G.compare(by("Detroit Lions"), by("Chicago Bears"));
assert.ok(r.miles > 220 && r.miles < 260, "Det-Chi " + r.miles);
assert.ok(r.bearing > 250 && r.bearing < 290, "bearing west " + r.bearing);
assert.equal(r.dist, "near"); assert.equal(r.league, "hit"); assert.equal(r.div, "hit"); assert.equal(r.year, "near"); assert.equal(r.yearDir, "down");
// same-named divisions in different leagues never match
const p = G.compare(by("Boston Celtics"), by("Boston Bruins"));
assert.equal(p.league, "miss"); assert.equal(p.conf, "miss"); assert.equal(p.div, "miss"); assert.equal(p.dist, "hit");
assert.equal(p.year, "miss");
