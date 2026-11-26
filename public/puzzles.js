// Pure logic for the Legend, Trivia and Groups puzzles. Shared by the pages and the Node tests.
(function (root) {
  const G = root.Game || (typeof require !== "undefined" ? require("./game.js") : null);

  // ---------------- Mystery Legend ----------------
  const LEGEND_MAX = 8, LEGEND_SALT = 31337;
  function buildLegends(raw, teams) {
    const byName = new Map(teams.map(t => [t.name, t]));
    return raw.map(([name, league, pos, team, debut, num]) => ({ id: G.slug(name), name, league, pos, team: byName.get(team), debut, num }));
  }
  function legendForDay(legends, day) { return legends[G.dailyIndex(day, legends.length, LEGEND_SALT)]; }
  function compareLegend(g, t) {
    const sameLeague = g.league === t.league;
    const dy = t.debut - g.debut, dn = t.num - g.num;
    return {
      league: sameLeague ? "hit" : "miss",
      pos: sameLeague && g.pos === t.pos ? "hit" : "miss",
      team: g.team.id === t.team.id ? "hit" : sameLeague && g.team.div === t.team.div ? "near" : "miss",
      debut: dy === 0 ? "hit" : Math.abs(dy) <= 5 ? "near" : "miss",
      debutDir: dy > 0 ? "up" : dy < 0 ? "down" : "",
      num: dn === 0 ? "hit" : Math.abs(dn) <= 3 ? "near" : "miss",
      numDir: dn > 0 ? "up" : dn < 0 ? "down" : "",
      win: g.id === t.id,
    };
  }
  function searchLegends(legends, q, exclude = new Set(), limit = 7) {
    const s = q.trim().toLowerCase().replace(/\./g, "");
    if (!s) return [];
    const out = [];
    for (const p of legends) {
      if (exclude.has(p.id)) continue;
      const n = p.name.toLowerCase().replace(/\./g, "");
      const score = n.startsWith(s) ? 0 : n.split(" ").some(w => w.startsWith(s)) ? 1 : n.includes(s) ? 2 : -1;
      if (score >= 0) out.push([score, p]);
    }
    out.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name));
    return out.slice(0, limit).map(x => x[1]);
  }

  // ---------------- Daily Five trivia ----------------
  // Every question is built from the team data, so answers always match the rest of Fan Radar.
  const TRIVIA_SALT = 4242;
  const divLabel = t => (/^(AFC|NFC|AL|NL) /.test(t.div) ? t.div : `${t.league} ${t.div}`);
  const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];

  const QUESTION_TYPES = [
    // Which team plays home games in this city?
    (teams, rnd) => {
      const t = pick(teams, rnd);
      const others = G.shuffleWith(teams.filter(o => o.city !== t.city && o.league !== t.league), rnd).slice(0, 3);
      return { q: `Which of these teams plays its home games in ${t.city}?`, options: [t, ...others].map(x => x.name), answer: t.name, team: t };
    },
    // Which of these started playing first?
    (teams, rnd) => {
      for (let tries = 0; tries < 50; tries++) {
        const four = G.shuffleWith(teams, rnd).slice(0, 4);
        const years = four.map(x => x.year).sort((a, b) => a - b);
        if (years[1] - years[0] < 3) continue; // keep the oldest clearly oldest
        const oldest = four.find(x => x.year === years[0]);
        return { q: "Which of these teams played its first season earliest?", options: four.map(x => x.name), answer: oldest.name, team: oldest, note: four.map(x => `${x.nick} ${x.year}`).join(", ") };
      }
    },
    // Which division?
    (teams, rnd) => {
      const t = pick(teams, rnd);
      const divs = [...new Set(teams.filter(o => o.league === t.league && o.div !== t.div).map(divLabel))];
      return { q: `Which division do the ${t.name} play in?`, options: [divLabel(t), ...G.shuffleWith(divs, rnd).slice(0, 3)], answer: divLabel(t), team: t };
    },
    // Which team is not in this division?
    (teams, rnd) => {
      const t = pick(teams, rnd);
      const mates = G.shuffleWith(teams.filter(o => o.league === t.league && o.div === t.div), rnd).slice(0, 3);
      const odd = pick(teams.filter(o => o.league === t.league && o.div !== t.div), rnd);
      return { q: `Which of these teams is not in the ${divLabel(t)}?`, options: [odd, ...mates].map(x => x.name), answer: odd.name, team: odd, note: `The ${odd.nick} play in the ${divLabel(odd)}.` };
    },
    // First season year
    (teams, rnd) => {
      const t = pick(teams, rnd);
      const wrong = new Set();
      while (wrong.size < 3) { const y = t.year + (Math.floor(rnd() * 9) + 4) * (rnd() < 0.5 ? -1 : 1); if (y !== t.year && y <= 2025) wrong.add(y); }
      return { q: `In what year did the ${t.name} franchise play its first season?`, options: [t.year, ...wrong].map(String), answer: String(t.year), team: t };
    },
    // Closest team
    (teams, rnd) => {
      for (let tries = 0; tries < 50; tries++) {
        const t = pick(teams, rnd);
        const four = G.shuffleWith(teams.filter(o => o.league === t.league && o.id !== t.id), rnd).slice(0, 4);
        const d = four.map(o => [G.miles(t, o), o]).sort((a, b) => a[0] - b[0]);
        if (d[0][0] < 1 || d[1][0] - d[0][0] < 150) continue; // a clear winner, and not the same building
        return { q: `Which of these teams plays closest to the ${t.name}?`, options: four.map(x => x.name), answer: d[0][1].name, team: d[0][1], note: `About ${Math.round(d[0][0]).toLocaleString("en-US")} miles apart.` };
      }
    },
  ];

  function triviaForDay(teams, day) {
    const rnd = G.dayRng(day, TRIVIA_SALT);
    const types = G.shuffleWith(QUESTION_TYPES.map((_, i) => i), rnd).slice(0, 5);
    const used = new Set();
    return types.map(i => {
      let q;
      for (let tries = 0; tries < 20; tries++) { q = QUESTION_TYPES[i](teams, rnd); if (q && !used.has(q.team.id)) break; }
      used.add(q.team.id);
      return { ...q, options: G.shuffleWith(q.options, rnd) };
    }).map((q, i, all) => {
      // Spread the right answers around so the same button isn't right three times in a day.
      const spot = qq => qq.options.indexOf(qq.answer);
      let tries = 0;
      while (all.slice(0, i).filter(o => spot(o) === spot(q)).length >= 2 && tries++ < 20) q.options = G.shuffleWith(q.options, rnd);
      return q;
    });
  }

  // ---------------- Groups ----------------
  const GROUPS_SALT = 9090, GROUPS_MISTAKES = 4;
  const NICK_THEMES = [
    { label: "Named after birds", ids: ["arizona-cardinals", "atlanta-falcons", "baltimore-ravens", "philadelphia-eagles", "seattle-seahawks", "atlanta-hawks", "new-orleans-pelicans", "toronto-blue-jays", "baltimore-orioles", "st-louis-cardinals", "pittsburgh-penguins", "anaheim-ducks"] },
    { label: "Named after big cats", ids: ["cincinnati-bengals", "jacksonville-jaguars", "detroit-lions", "carolina-panthers", "florida-panthers", "detroit-tigers"] },
    { label: "Forces of nature", ids: ["carolina-hurricanes", "tampa-bay-lightning", "oklahoma-city-thunder", "colorado-avalanche", "miami-heat", "calgary-flames"] },
    { label: "Nickname doesn't end in S", ids: ["miami-heat", "orlando-magic", "oklahoma-city-thunder", "utah-jazz", "tampa-bay-lightning", "colorado-avalanche", "minnesota-wild", "seattle-kraken", "utah-mammoth", "boston-red-sox", "chicago-white-sox"] },
    { label: "Royalty and knights", ids: ["sacramento-kings", "los-angeles-kings", "kansas-city-royals", "vegas-golden-knights"] },
    { label: "Named after sea creatures", ids: ["miami-dolphins", "san-jose-sharks", "seattle-kraken", "miami-marlins", "tampa-bay-rays"] },
  ];

  // Teams whose home cities are within 27 miles of each other share a metro area.
  // Anaheim counts as part of greater Los Angeles (the Angels even carry the name).
  function metros(teams) {
    const parent = new Map(teams.map(t => [t.id, t.id]));
    const find = id => (parent.get(id) === id ? id : find(parent.get(id)));
    for (const a of teams) for (const b of teams) if (a.id < b.id && G.miles(a, b) <= (a.city === "Anaheim" || b.city === "Anaheim" ? 35 : 27)) parent.set(find(a.id), find(b.id));
    const groups = new Map();
    teams.forEach(t => { const r = find(t.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(t); });
    return [...groups.values()].map(ts => {
      const counts = new Map(); ts.forEach(t => counts.set(t.city, (counts.get(t.city) || 0) + 1));
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0].replace(/, [A-Z]{2}$/, "");
      return { label: counts.size > 1 ? `the ${top} area` : top, teams: ts };
    });
  }

  function groupCategories(teams) {
    const cats = [];
    const add = (label, members, tier) => { if (members.length >= 4) cats.push({ label, ids: new Set(members.map(t => t.id)), tier }); };
    const by = (f) => { const m = new Map(); teams.forEach(t => { const k = f(t); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }); return m; };
    by(t => t.league + "|" + t.div).forEach((m) => add(divLabel(m[0]), m, 1));
    metros(teams).forEach(m => add(`Home games in ${m.label}`, m.teams, 0));
    by(t => t.year).forEach((m, y) => add(`First season in ${y}`, m, 2));
    NICK_THEMES.forEach(th => add(th.label, th.ids.map(id => teams.find(t => t.id === id)).filter(Boolean), 3));
    return cats;
  }

  // Builds 4 groups of 4 where every shown team fits exactly one of the 4 groups.
  function groupsForDay(teams, day) {
    const cats = groupCategories(teams);
    const byId = new Map(teams.map(t => [t.id, t]));
    for (let attempt = 0; attempt < 400; attempt++) {
      const rnd = G.dayRng(day * 401 + attempt, GROUPS_SALT);
      // one category from each of 4 different kinds when possible, for variety
      const order = G.shuffleWith(cats, rnd);
      const chosen = [];
      for (const c of order) {
        if (chosen.length === 4) break;
        if (chosen.filter(x => x.tier === c.tier).length >= (c.tier === 3 ? 1 : 2)) continue;
        chosen.push(c);
      }
      if (chosen.length < 4) continue;
      const groups = [];
      let ok = true;
      for (const c of chosen) {
        const others = chosen.filter(x => x !== c);
        const pool = [...c.ids].filter(id => !others.some(o => o.ids.has(id)) && !groups.some(g => g.ids.includes(id)));
        if (pool.length < 4) { ok = false; break; }
        groups.push({ label: c.label, tier: c.tier, ids: G.shuffleWith(pool, rnd).slice(0, 4) });
      }
      if (!ok) continue;
      // Final check: each team belongs to exactly one chosen group.
      const all = groups.flatMap(g => g.ids);
      if (new Set(all).size !== 16) continue;
      if (all.some(id => chosen.filter(c => c.ids.has(id)).length !== 1)) continue;
      // No other category may also have 4 of the shown teams, or players could find a valid group we'd reject.
      if (cats.some(c => !chosen.includes(c) && all.filter(id => c.ids.has(id)).length >= 4)) continue;
      // difficulty order: easiest first
      groups.sort((a, b) => a.tier - b.tier);
      groups.forEach((g, i) => { g.level = i; g.teams = g.ids.map(id => byId.get(id)); });
      return { groups, tiles: G.shuffleWith(all, rnd) };
    }
    throw new Error("Couldn't build a groups puzzle for day " + day);
  }

  const api = { metros, LEGEND_MAX, buildLegends, legendForDay, compareLegend, searchLegends, triviaForDay, divLabel, GROUPS_MISTAKES, groupCategories, groupsForDay };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Puzzles = api;
})(typeof window !== "undefined" ? window : globalThis);
