(() => {
  const { $, esc, today, SITE, store, share, countdown, openStats, wireDialogs, firstVisitHelp, reduceMotion } = window.UI;
  const G = window.Game, P = window.Puzzles;
  const TEAMS = G.buildTeams(window.TEAMS_RAW);
  const LEGENDS = P.buildLegends(window.LEGENDS_RAW, TEAMS);
  const BY_ID = new Map(LEGENDS.map(p => [p.id, p]));
  const MAX = P.LEGEND_MAX;
  const st = store("fanradar:legend:v1", MAX);
  let game;

  function startDaily() {
    const rec = st.s.days[today] || { g: [], done: false, won: false };
    game = { mode: "daily", label: `#${today + 1}`, target: P.legendForDay(LEGENDS, today), guesses: rec.g.filter(id => BY_ID.has(id)), done: rec.done, won: rec.won };
    render(false);
  }
  function startPractice() {
    let target; do { target = LEGENDS[Math.floor(Math.random() * LEGENDS.length)]; } while (target === game.target);
    game = { mode: "practice", label: "practice", target, guesses: [], done: false, won: false };
    render(false); $("#q").focus();
  }
  function persist() { if (game.mode === "daily") { st.s.days[today] = { g: game.guesses, done: game.done, won: game.won }; st.save(); } }

  function guess(p) {
    if (game.done || !p || game.guesses.includes(p.id)) return;
    game.guesses.push(p.id);
    const r = P.compareLegend(p, game.target);
    if (r.win || game.guesses.length >= MAX) {
      game.done = true; game.won = r.win;
      persist();
      if (game.mode === "daily") st.record(game.won, game.won ? game.guesses.length - 1 : null);
    } else persist();
    render(true);
  }

  const arrow = d => (d === "up" ? "▲" : d === "down" ? "▼" : "");
  function rowHtml(p, i, fresh) {
    const r = P.compareLegend(p, game.target);
    const tile = (k, cls, body, label) => `<div class="tile ${cls}${fresh ? " flip" : ""}" style="--i:${k}" aria-label="${esc(label)}">${body}</div>`;
    const word = c => (c === "hit" ? "match" : c === "near" ? "close" : "no match");
    return `<li class="row${r.win ? " won" : ""}" style="--c1:${p.team.c1};--c2:${p.team.c2}">
      <p class="team"><span class="sw" aria-hidden="true"></span><b>${esc(p.name)}</b><span class="n">${i + 1}</span></p>
      <div class="tiles">
        ${tile(0, r.league, p.league, `League ${p.league}, ${word(r.league)}`)}
        ${tile(1, r.pos, p.pos, `Position ${p.pos}, ${word(r.pos)}`)}
        ${tile(2, r.team, esc(p.team.nick), `Team ${p.team.name}, ${word(r.team)}`)}
        ${tile(3, r.debut, `${p.debut}<i>${arrow(r.debutDir)}</i>`, `Debut ${p.debut}, ${word(r.debut)}${r.debutDir ? `, mystery player debuted ${r.debutDir === "up" ? "later" : "earlier"}` : ""}`)}
        ${tile(4, r.num, `#${p.num}<i>${arrow(r.numDir)}</i>`, `Number ${p.num}, ${word(r.num)}${r.numDir ? `, mystery number is ${r.numDir === "up" ? "higher" : "lower"}` : ""}`)}
      </div></li>`;
  }

  function render(fresh) {
    const n = game.guesses.length, left = MAX - n;
    $("#puzzle-name").textContent = game.mode === "daily" ? `Legend ${game.label}. Find today's retired star.` : "Practice round. Find a random retired star.";
    $("#left").innerHTML = game.done ? (game.won ? `Found in <b>${n}</b>` : "Out of guesses") : `<b>${left}</b> guess${left === 1 ? "" : "es"} left`;
    $("#rows").innerHTML = game.guesses.map((id, i) => rowHtml(BY_ID.get(id), i, fresh && i === n - 1)).reverse().join("");
    $(".board").hidden = !n;
    $("#ask").hidden = game.done;
    renderResult(fresh);
  }

  function renderResult(fresh) {
    const box = $("#result");
    if (!game.done) { box.hidden = true; return; }
    const t = game.target, n = game.guesses.length;
    box.style.setProperty("--c1", t.team.c1); box.style.setProperty("--c2", t.team.c2);
    box.innerHTML = `
      <p class="verdict">${game.won ? (n === 1 ? "First try. Unreal." : n <= 3 ? `Got it in ${n}. Sharp.` : `Got it in ${n}.`) : "The mystery legend was"}</p>
      <h2 class="reveal"><span class="sw" aria-hidden="true"></span>${esc(t.name)}</h2>
      <p class="facts">${esc(t.pos)} for the ${esc(t.team.name)}. First ${t.league} game in ${t.debut}. Wore #${t.num}.</p>
      <div class="acts">
        <button class="go" type="button" id="btn-share">Share result</button>
        ${game.mode === "daily" ? `<button class="ghost" type="button" id="btn-practice">Play a practice round</button>` : `<button class="ghost" type="button" id="btn-practice">Another practice round</button><button class="ghost" type="button" id="btn-daily">Back to today's legend</button>`}
      </div>
      ${game.mode === "daily" ? `<p class="next">Next legend in <b id="countdown"></b></p>` : ""}
      <a class="away" href="/trivia/"><b>Keep going</b><span>Try today's Daily Five trivia</span></a>`;
    box.hidden = false;
    $("#btn-share").onclick = () => {
      const E = { hit: "🟩", near: "🟨", miss: "⬛" };
      const lines = game.guesses.map(id => { const r = P.compareLegend(BY_ID.get(id), game.target); return [r.league, r.pos, r.team, r.debut, r.num].map(k => E[k]).join("") + (r.win ? " 🎯" : ""); });
      share(`Fan Radar Legend ${game.mode === "daily" ? game.label : "practice"} ${game.won ? n : "X"}/${MAX}\n${lines.join("\n")}\n${SITE}/legend/`);
    };
    $("#btn-practice").onclick = startPractice;
    const back = $("#btn-daily"); if (back) back.onclick = startDaily;
    const cd = $("#countdown"); if (cd) countdown(cd);
    if (fresh) setTimeout(() => box.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" }), 900);
  }

  // input + suggestions
  const q = $("#q"), list = $("#sugg");
  let opts = [], active = -1;
  function showSugg() {
    opts = P.searchLegends(LEGENDS, q.value, new Set(game.guesses));
    active = opts.length ? 0 : -1;
    list.innerHTML = opts.map((p, i) => `<li role="option" id="o${i}" data-i="${i}" style="--c1:${p.team.c1};--c2:${p.team.c2}"${i === active ? ' aria-selected="true"' : ""}><span class="sw"></span>${esc(p.name)}<small>${p.league}</small></li>`).join("");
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
  }
  function pick(p) { q.value = ""; list.hidden = true; q.setAttribute("aria-expanded", "false"); guess(p); if (!game.done) q.focus(); }
  q.addEventListener("input", showSugg);
  q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
    else if (e.key === "Escape") list.hidden = true;
  });
  list.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); pick(opts[+li.dataset.i]); } });
  q.addEventListener("blur", () => setTimeout(() => { list.hidden = true; }, 120));
  $("#ask").addEventListener("submit", e => {
    e.preventDefault();
    const s = q.value.trim();
    if (!s) { $("#err").textContent = "Type a player's name first."; return; }
    const exact = LEGENDS.find(p => p.name.toLowerCase() === s.toLowerCase());
    if (exact && game.guesses.includes(exact.id)) { $("#err").textContent = `You already guessed ${exact.name}.`; return; }
    const p = exact || (opts.length && !list.hidden ? opts[Math.max(active, 0)] : P.searchLegends(LEGENDS, s, new Set(game.guesses), 1)[0]);
    if (!p) { $("#err").textContent = `No legend matches "${s}". This game uses 108 retired stars, so try a name like Gretzky or Jeter.`; return; }
    pick(p);
  });

  wireDialogs();
  $("#btn-help").onclick = () => $("#dlg-help").showModal();
  $("#btn-stats").onclick = () => openStats(st.s.stats, { title: "Guesses to win", labels: Array.from({ length: MAX }, (_, i) => String(i + 1)), mine: game.mode === "daily" && game.won ? game.guesses.length - 1 : -1 });
  startDaily();
  firstVisitHelp(st);
})();
