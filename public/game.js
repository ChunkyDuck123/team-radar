// Pure game logic, shared by the page and the Node tests.
(function (root) {
  const MAX_GUESSES = 8;
  const NEAR_YEARS = 10;
  const NEAR_MILES = 400;
  // Puzzle #1 is 26 Nov 2026 (local time).
  const EPOCH = [2026, 10, 26];

  const slug = s => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  function buildTeams(raw) {
    return raw.map(([name, league, conf, div, year, city, lat, lon, c1, c2]) => ({
      id: slug(name), name, league, conf, div, year, city, lat, lon, c1, c2,
      nick: nickname(name),
    }));
  }

  // "Detroit Red Wings" -> "Red Wings"; works off known two-word nicknames.
  const TWO = ["Red Wings", "Maple Leafs", "Blue Jackets", "Golden Knights", "Trail Blazers", "Red Sox", "White Sox", "Blue Jays"];
  function nickname(name) {
    const two = TWO.find(t => name.endsWith(t));
    if (two) return two;
    const parts = name.split(" ");
    return parts[parts.length - 1];
  }

  // Days since EPOCH for a local Date. Uses calendar dates, so DST shifts never skip a day.
  function dayNumber(date) {
    const a = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const b = Date.UTC(EPOCH[0], EPOCH[1], EPOCH[2]);
    return Math.floor((a - b) / 86400000);
  }

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffled(n, seed) {
    const order = Array.from({ length: n }, (_, i) => i);
    const rnd = mulberry32(seed);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  // Each cycle of 124 days uses every team once, in a fresh order.
  // The first team of a cycle is never the last team of the one before.
  function teamIndexForDay(day, n) {
    const d = ((day % n) + n) % n;
    const cycle = Math.floor(day / n);
    let order = shuffled(n, 20261126 + cycle * 7919);
    if (d === 0 && cycle > 0) {
      const prev = shuffled(n, 20261126 + (cycle - 1) * 7919);
      if (order[0] === prev[n - 1]) order = [order[1], order[0], ...order.slice(2)];
    }
    return order[d];
  }

  const R = 3958.8; // miles
  const rad = d => d * Math.PI / 180;
  function miles(a, b) {
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  // Compass bearing in degrees from a toward b (0 = north, 90 = east).
  function bearing(a, b) {
    const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
    const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }

  // Compare a guess with the answer. Each clue is "hit", "near" or "miss".
  function compare(g, t) {
    const sameLeague = g.league === t.league;
    const dist = Math.round(miles(g, t));
    const yearGap = t.year - g.year;
    return {
      league: sameLeague ? "hit" : "miss",
      conf: sameLeague && g.conf === t.conf ? "hit" : "miss",
      div: sameLeague && g.div === t.div ? "hit" : "miss",
      year: yearGap === 0 ? "hit" : Math.abs(yearGap) <= NEAR_YEARS ? "near" : "miss",
      yearDir: yearGap > 0 ? "up" : yearGap < 0 ? "down" : "",
      dist: dist <= 5 ? "hit" : dist <= NEAR_MILES ? "near" : "miss",
      miles: dist,
      bearing: dist <= 5 ? null : bearing(g, t),
      win: g.id === t.id,
    };
  }

  const EMOJI = { hit: "🟩", near: "🟨", miss: "⬛" };
  function shareText({ label, results, won, url }) {
    const score = won ? `${results.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
    const lines = results.map(r => [r.league, r.conf, r.div, r.year, r.dist].map(k => EMOJI[k]).join("") + (r.win ? " 🎯" : ""));
    return `Fan Radar ${label} ${score}\n${lines.join("\n")}\n${url}`;
  }

  // Search by team name, nickname, city or league. Best matches first.
  function search(teams, q, exclude = new Set(), limit = 7) {
    const s = q.trim().toLowerCase().replace(/\./g, "");
    if (!s) return [];
    const scored = [];
    for (const t of teams) {
      if (exclude.has(t.id)) continue;
      const name = t.name.toLowerCase().replace(/\./g, "");
      const nick = t.nick.toLowerCase();
      const city = t.city.toLowerCase().replace(/\./g, "");
      let score = -1;
      if (nick.startsWith(s)) score = 0;
      else if (name.startsWith(s)) score = 1;
      else if (name.split(" ").some(w => w.startsWith(s))) score = 2;
      else if (city.startsWith(s)) score = 3;
      else if (t.league.toLowerCase() === s) score = 4;
      else if (name.includes(s)) score = 5;
      if (score >= 0) scored.push([score, t]);
    }
    scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name));
    return scored.slice(0, limit).map(x => x[1]);
  }

  function awayGameUrl(t) {
    const base = t.league === "NFL" ? "" : `/${t.league.toLowerCase()}`;
    return `https://away-game.pages.dev${base}/teams/${t.id}/`;
  }

    // Pick a deterministic item index for a given day and puzzle "salt", cycling through all n items.
  function dailyIndex(day, n, salt) {
    const cycle = Math.floor(day / n), d = ((day % n) + n) % n;
    return shuffled(n, salt + cycle * 7919)[d];
  }
  // Seeded RNG for a given day and puzzle, for games that build a puzzle from the data.
  const dayRng = (day, salt) => mulberry32(salt * 100003 + day * 7919 + 17);
  // Shuffle a copy of an array with a seeded rng.
  function shuffleWith(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const api = { mulberry32, shuffled, dailyIndex, dayRng, shuffleWith, MAX_GUESSES, NEAR_YEARS, NEAR_MILES, slug, buildTeams, nickname, dayNumber, teamIndexForDay, miles, bearing, compare, shareText, search, awayGameUrl };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Game = api;
})(typeof window !== "undefined" ? window : globalThis);
