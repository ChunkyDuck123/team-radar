(() => {
  const G = window.Game;
  const TEAMS = G.buildTeams(window.TEAMS_RAW);
  const BY_ID = new Map(TEAMS.map(t => [t.id, t]));
  const KEY = "teamradar:v1";
  const URL_SITE = "https://fanradar.pages.dev/";
  const $ = s => document.querySelector(s);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- storage (never trusted to exist) ----------
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.days && s.stats) return s; } catch (e) {}
    return { days: {}, stats: { played: 0, wins: 0, streak: 0, max: 0, dist: Array(G.MAX_GUESSES).fill(0), lastWinDay: null }, seenHelp: false };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} if (window.FanRadarNav) window.FanRadarNav.refresh(); }
  const store = load();

  // ---------- current game ----------
  const today = G.dayNumber(new Date());
  let game; // {mode, label, target, guesses:[ids], done, won}

  function startDaily() {
    const rec = store.days[today] || { g: [], done: false, won: false };
    const target = TEAMS[G.teamIndexForDay(today, TEAMS.length)];
    game = { mode: "daily", label: `#${today + 1}`, target, guesses: rec.g.filter(id => BY_ID.has(id)), done: rec.done, won: rec.won };
    render(false);
  }
  function startPractice() {
    let target;
    do { target = TEAMS[Math.floor(Math.random() * TEAMS.length)]; } while (target === game.target);
    game = { mode: "practice", label: "practice", target, guesses: [], done: false, won: false };
    render(false);
    $("#q").focus();
  }

  function persist() {
    if (game.mode !== "daily") return;
    store.days[today] = { g: game.guesses, done: game.done, won: game.won };
    save();
  }

  function finish(won) {
    game.done = true; game.won = won;
    if (game.mode === "daily") {
      const s = store.stats;
      s.played++;
      if (won) {
        s.wins++;
        s.streak = s.lastWinDay === today - 1 ? s.streak + 1 : 1;
        s.max = Math.max(s.max, s.streak);
        s.lastWinDay = today;
        s.dist[game.guesses.length - 1]++;
      } else {
        s.streak = 0;
      }
      persist();
    }
  }

  function guess(team) {
    if (game.done || !team || game.guesses.includes(team.id)) return;
    game.guesses.push(team.id);
    const r = G.compare(team, game.target);
    if (r.win) finish(true);
    else if (game.guesses.length >= G.MAX_GUESSES) finish(false);
    else persist();
    render(true);
  }

  // ---------- radar ----------
  const W = 600, H = 400, LON0 = -127, LON1 = -64, LAT0 = 23.5, LAT1 = 56;
  const KX = Math.cos(40 * Math.PI / 180);
  const SX = W / ((LON1 - LON0) * KX), SY = H / (LAT1 - LAT0);
  const S = Math.min(SX, SY);
  const OX = (W - (LON1 - LON0) * KX * S) / 2, OY = (H - (LAT1 - LAT0) * S) / 2;
  const px = (lat, lon) => [OX + (lon - LON0) * KX * S, OY + (LAT1 - lat) * S];

  // Points on the true circle of radius `mi` around a team's city.
  function ringPath(t, mi) {
    const d = mi / 3958.8, la = t.lat * Math.PI / 180, lo = t.lon * Math.PI / 180;
    let p = "";
    for (let b = 0; b <= 360; b += 5) {
      const br = b * Math.PI / 180;
      const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(br));
      const lo2 = lo + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
      const [x, y] = px(la2 * 180 / Math.PI, lo2 * 180 / Math.PI);
      p += (b ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }
    return p + "Z";
  }

  const STATIONS = (() => { const seen = new Map(); TEAMS.forEach(t => { const k = t.lat.toFixed(1) + t.lon.toFixed(1); if (!seen.has(k)) seen.set(k, t); }); return [...seen.values()]; })();

  function drawScope(animateLast) {
    const parts = [];
    parts.push(`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><defs><clipPath id="clip"><rect width="${W}" height="${H}" rx="18"/></clipPath>
      <radialGradient id="glow" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#1D1A55"/><stop offset="1" stop-color="#0C0A2A"/></radialGradient></defs>
      <g clip-path="url(#clip)"><rect width="${W}" height="${H}" fill="url(#glow)"/>`);
    // graticule every 10 degrees
    for (let lon = -120; lon <= -70; lon += 10) { const [x] = px(40, lon); parts.push(`<line class="grat" x1="${x}" y1="0" x2="${x}" y2="${H}"/>`); }
    for (let lat = 30; lat <= 50; lat += 10) { const [, y] = px(lat, -100); parts.push(`<line class="grat" x1="0" y1="${y}" x2="${W}" y2="${y}"/>`); }
    STATIONS.forEach(t => { const [x, y] = px(t.lat, t.lon); parts.push(`<circle class="stn" cx="${x}" cy="${y}" r="2.2"/>`); });
    const n = game.guesses.length;
    game.guesses.forEach((id, i) => {
      const t = BY_ID.get(id), r = G.compare(t, game.target);
      const [x, y] = px(t.lat, t.lon);
      const last = i === n - 1;
      if (!r.win && r.miles > 5) parts.push(`<path class="ring ${r.dist}${last ? " last" : ""}${last && animateLast && !reduceMotion ? " grow" : ""}" d="${ringPath(t, r.miles)}" style="--o:${x}px ${y}px"/>`);
      parts.push(`<circle class="blip ${r.win ? "win" : r.dist}" cx="${x}" cy="${y}" r="${last ? 6 : 4.5}"/>`);
      if (!r.win) parts.push(`<text class="blabel${last ? " last" : ""}" x="${x + (x > W - 90 ? -10 : 10)}" y="${y + 5}" text-anchor="${x > W - 90 ? "end" : "start"}">${esc(t.nick)}</text>`);
    });
    if (game.done) {
      const [x, y] = px(game.target.lat, game.target.lon);
      parts.push(`<circle class="target${reduceMotion ? "" : " ping"}" cx="${x}" cy="${y}" r="9" style="--o:${x}px ${y}px"/><circle class="target-dot" cx="${x}" cy="${y}" r="5"/>`);
      parts.push(`<text class="tlabel" x="${Math.min(Math.max(x, 70), W - 70)}" y="${y > 40 ? y - 16 : y + 26}">${esc(game.target.city)}</text>`);
    }
    if (!n && !reduceMotion) parts.push(`<g class="sweep" style="--o:${W / 2}px ${H / 2}px"><path d="M${W / 2} ${H / 2} L${W / 2} -260 A 360 360 0 0 1 ${W / 2 + 230} -180 Z" fill="url(#sw)"/></g><defs><linearGradient id="sw" x1="0" x2="1"><stop offset="0" stop-color="#FF3EA5" stop-opacity=".0"/><stop offset="1" stop-color="#FF3EA5" stop-opacity=".28"/></linearGradient></defs>`);
    parts.push(`</g><rect class="frame" width="${W}" height="${H}" rx="18"/></svg>`);
    $("#scope").innerHTML = parts.join("");
    const lastRing = $("#scope .ring.last");
    if (!n) $("#scope").setAttribute("aria-label", "Radar of North America. Your guesses will appear here.");
    else $("#scope").setAttribute("aria-label", `Radar with ${n} guess${n > 1 ? "es" : ""}. Rings show how far each guess is from the mystery team.`);
    return lastRing;
  }

  // ---------- board ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const shortDiv = t => t.div.replace(/^(AFC|NFC|AL|NL) /, "");
  const ARROW = `<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l6 8h-4v10h-4V11H6z"/></svg>`;
  const compass = b => ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(b / 45) % 8];

  function rowHtml(t, i, fresh) {
    const r = G.compare(t, game.target);
    const tile = (k, cls, body, label) => `<div class="tile ${cls}${fresh ? " flip" : ""}" style="--i:${k}" aria-label="${label}">${body}</div>`;
    const yr = r.yearDir === "up" ? "▲" : r.yearDir === "down" ? "▼" : "";
    const yrLabel = r.year === "hit" ? `First season ${t.year}, match` : `First season ${t.year}, mystery team started ${r.yearDir === "up" ? "later" : "earlier"}`;
    const dist = r.win ? "🎯" : r.miles <= 5 ? "Same city" : `${r.miles.toLocaleString()} mi ${ARROW.replace('class="arr"', `class="arr" style="transform:rotate(${Math.round(r.bearing)}deg)"`)}`;
    const distLabel = r.win ? "Correct team" : r.miles <= 5 ? "Same home city" : `${r.miles} miles away, head ${compass(r.bearing)}`;
    return `<li class="row${r.win ? " won" : ""}" style="--c1:${t.c1};--c2:${t.c2}">
      <p class="team"><span class="sw" aria-hidden="true"></span><b>${esc(t.name)}</b><span class="n">${i + 1}</span></p>
      <div class="tiles">
        ${tile(0, r.league, t.league, `League ${t.league}, ${r.league === "hit" ? "match" : "no match"}`)}
        ${tile(1, r.conf, t.conf, `Conference ${t.conf}, ${r.conf === "hit" ? "match" : "no match"}`)}
        ${tile(2, r.div, shortDiv(t), `Division ${t.div}, ${r.div === "hit" ? "match" : "no match"}`)}
        ${tile(3, r.year, `${t.year}<i>${yr}</i>`, yrLabel)}
        ${tile(4, r.win ? "hit" : r.dist, dist, distLabel)}
      </div></li>`;
  }

  function render(fresh) {
    const n = game.guesses.length;
    $("#puzzle-name").textContent = game.mode === "daily" ? `Mystery Team ${game.label}` : "Practice round";
    const left = G.MAX_GUESSES - n;
    $("#left").innerHTML = game.done ? (game.won ? `Found in <b>${n}</b>` : "Out of guesses") : `<b>${left}</b> guess${left === 1 ? "" : "es"} left`;
    const list = game.guesses.map(id => BY_ID.get(id));
    $("#rows").innerHTML = list.map((t, i) => rowHtml(t, i, fresh && i === n - 1)).reverse().join("");
    $(".board").hidden = !n;
    $("#ask").hidden = game.done;
    drawScope(fresh);
    renderResult(fresh);
  }

  function renderResult(fresh) {
    const box = $("#result");
    if (!game.done) { box.hidden = true; return; }
    const t = game.target, n = game.guesses.length;
    box.style.setProperty("--c1", t.c1); box.style.setProperty("--c2", t.c2);
    box.innerHTML = `
      <p class="verdict">${game.won ? (n === 1 ? "First try. Unreal." : n <= 3 ? `Got it in ${n}. Sharp.` : `Got it in ${n}.`) : "The mystery team was"}</p>
      <h2 class="reveal"><span class="sw" aria-hidden="true"></span>${esc(t.name)}</h2>
      <p class="facts">${esc(t.city)}. ${t.league} ${esc(t.div.startsWith(t.conf) ? t.div : t.conf + " " + t.div)}. First season ${t.year}.</p>
      <div class="acts">
        <button class="go" type="button" id="btn-share">Share result</button>
        ${game.mode === "daily" ? `<button class="ghost" type="button" id="btn-practice">Play a practice round</button>` : `<button class="ghost" type="button" id="btn-practice">Another practice round</button><button class="ghost" type="button" id="btn-daily">Back to today's team</button>`}
      </div>
      ${game.mode === "daily" ? `<p class="next">Next mystery team in <b id="countdown"></b></p>` : ""}
      <a class="away" href="${G.awayGameUrl(t)}" rel="noopener"><b>Watching the ${esc(t.nick)} away from home?</b><span>Find their fan bars on Away Game</span></a>`;
    box.hidden = false;
    $("#btn-share").onclick = share;
    $("#btn-practice").onclick = startPractice;
    const back = $("#btn-daily"); if (back) back.onclick = startDaily;
    tick();
    if (fresh) setTimeout(() => box.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" }), 900);
  }

  function tick() {
    const el = $("#countdown"); if (!el) return;
    const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const s = Math.max(0, Math.floor((next - now) / 1000));
    el.textContent = `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, "0")}m`;
    if (s === 0) location.reload();
  }
  setInterval(tick, 30000);

  async function share() {
    const results = game.guesses.map(id => G.compare(BY_ID.get(id), game.target));
    const text = G.shareText({ label: game.mode === "daily" ? game.label : "practice", results, won: game.won, url: URL_SITE });
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      toast("Result copied. Paste it anywhere.");
    } catch (e) {
      if (e && e.name === "AbortError") return;
      toast("Couldn't copy. Long-press the result to copy it.");
    }
  }

  let toastTimer;
  function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 2600); }

  // ---------- input + suggestions ----------
  const q = $("#q"), list = $("#sugg");
  let opts = [], active = -1;
  function showSugg() {
    opts = G.search(TEAMS, q.value, new Set(game.guesses));
    active = opts.length ? 0 : -1;
    list.innerHTML = opts.map((t, i) => `<li role="option" id="o${i}" data-i="${i}" style="--c1:${t.c1};--c2:${t.c2}"${i === active ? ' aria-selected="true"' : ""}><span class="sw"></span>${esc(t.name)}<small>${t.league}</small></li>`).join("");
    list.hidden = !opts.length;
    q.setAttribute("aria-expanded", String(!!opts.length));
    q.setAttribute("aria-activedescendant", active >= 0 ? `o${active}` : "");
    $("#err").textContent = "";
  }
  function setActive(i) {
    if (!opts.length) return;
    active = (i + opts.length) % opts.length;
    [...list.children].forEach((li, k) => li.setAttribute("aria-selected", String(k === active)));
    q.setAttribute("aria-activedescendant", `o${active}`);
    list.children[active].scrollIntoView({ block: "nearest" });
  }
  function pick(t) { q.value = ""; list.hidden = true; q.setAttribute("aria-expanded", "false"); guess(t); if (!game.done) q.focus(); }
  q.addEventListener("input", showSugg);
  q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
    else if (e.key === "Escape") { list.hidden = true; }
  });
  list.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); pick(opts[+li.dataset.i]); } });
  q.addEventListener("blur", () => setTimeout(() => { list.hidden = true; }, 120));
  $("#ask").addEventListener("submit", e => {
    e.preventDefault();
    const s = q.value.trim();
    if (!s) { $("#err").textContent = "Type a team name or city first."; return; }
    const exact = TEAMS.find(t => t.name.toLowerCase() === s.toLowerCase());
    if (exact && game.guesses.includes(exact.id)) { $("#err").textContent = `You already guessed the ${exact.nick}.`; return; }
    const t = exact || (opts.length && !list.hidden ? opts[Math.max(active, 0)] : G.search(TEAMS, s, new Set(game.guesses), 1)[0]);
    if (!t) { $("#err").textContent = `No team matches "${s}". Try a nickname like Lions or a city like Denver.`; return; }
    pick(t);
  });

  // ---------- dialogs ----------
  document.querySelectorAll("dialog").forEach(d => {
    d.addEventListener("click", e => { if (e.target === d || e.target.hasAttribute("data-close")) d.close(); });
  });
  function openStats() {
    const s = store.stats;
    const pct = s.played ? Math.round(100 * s.wins / s.played) : 0;
    $("#nums").innerHTML = [[s.played, "Played"], [pct + "%", "Won"], [s.lastWinDay !== null && s.lastWinDay >= today - 1 ? s.streak : 0, "Streak"], [s.max, "Best streak"]].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join("");
    const top = Math.max(1, ...s.dist);
    const mine = game.mode === "daily" && game.won ? game.guesses.length - 1 : -1;
    $("#dist").innerHTML = s.dist.map((v, i) => `<div class="d${i === mine ? " me" : ""}"><span>${i + 1}</span><i style="--w:${Math.max(6, 100 * v / top)}%">${v}</i></div>`).join("");
    $("#dlg-stats").showModal();
  }
  $("#btn-help").onclick = () => $("#dlg-help").showModal();
  $("#btn-stats").onclick = openStats;

  // ---------- go ----------
  startDaily();
  if (!store.seenHelp) { store.seenHelp = true; save(); $("#dlg-help").showModal(); }

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
})();
