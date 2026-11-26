import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = {}; require("../public/teams.js"); require("../public/legends.js");
const G = require("../public/game.js"); globalThis.Game = G;
const P = require("../public/puzzles.js");
const T = G.buildTeams(window.TEAMS_RAW);
const L = P.buildLegends(window.LEGENDS_RAW, T);
assert.equal(L.length, 108); assert.ok(L.every(p => p.team), "every legend has a team");
assert.equal(new Set(L.map(p => p.id)).size, L.length, "unique legend ids");
// legend compare
const mj = L.find(p => p.name === "Michael Jordan"), sp = L.find(p => p.name === "Scottie Pippen"), ip = L.find(p => p.name === "Isiah Thomas");
let r = P.compareLegend(sp, mj); assert.equal(r.team, "hit"); assert.equal(r.pos, "miss"); assert.equal(r.debut, "near"); assert.equal(r.debutDir, "down"); assert.equal(r.num, "miss");
r = P.compareLegend(ip, mj); assert.equal(r.team, "near", "Pistons and Bulls share the Central");
assert.equal(P.searchLegends(L, "jord")[0].name, "Michael Jordan");
// every legend appears once per cycle
const seen = new Set(); for (let d = 0; d < L.length; d++) seen.add(P.legendForDay(L, d).id); assert.equal(seen.size, L.length);
// trivia: 400 days of valid questions
for (let d = 0; d < 400; d++) {
  const qs = P.triviaForDay(T, d);
  assert.equal(qs.length, 5);
  for (const q of qs) {
    assert.equal(q.options.length, 4, q.q); assert.equal(new Set(q.options).size, 4, "unique options: " + q.q + " " + q.options);
    assert.ok(q.options.includes(q.answer), q.q);
  }
  assert.equal(new Set(qs.map(q => q.team.id)).size, 5, "five different teams day " + d);
}
// trivia answers are actually right
const qs = P.triviaForDay(T, 3); console.log(qs.map(q => q.q + " -> " + q.answer).join("\n"));
// groups: 400 days solvable and unambiguous
const cats = P.groupCategories(T);
for (let d = 0; d < 400; d++) {
  const pz = P.groupsForDay(T, d);
  assert.equal(pz.tiles.length, 16); assert.equal(new Set(pz.tiles).size, 16);
  for (const g of pz.groups) { const c = cats.find(c => c.label === g.label); assert.ok(g.ids.every(id => c.ids.has(id)), g.label); }
}
const pz = P.groupsForDay(T, 0); console.log(pz.groups.map(g => g.label + ": " + g.teams.map(t => t.name).join(", ")).join("\n"));
console.log("PASS");
