(() => {
  const { $, esc, today, SITE, store, share, countdown, openStats, wireDialogs, firstVisitHelp, toast } = window.UI;
  const G = window.Game, P = window.Puzzles;
  const TEAMS = G.buildTeams(window.TEAMS_RAW);
  const BY_ID = new Map(TEAMS.map(t => [t.id, t]));
  const PZ = P.groupsForDay(TEAMS, today);
  const MAXM = P.GROUPS_MISTAKES;
  const st = store("fanradar:groups:v1", MAXM + 1);
  const rec = st.s.days[today] || { solved: [], guesses: [], mistakes: 0, done: false, won: false };
  st.s.days[today] = rec;
  let order = PZ.tiles.slice();
  let picked = new Set();
  const EMOJI = ["🟨", "🟩", "🟦", "🟪"];
  const groupOf = id => PZ.groups.find(g => g.ids.includes(id));

  function render() {
    const left = MAXM - rec.mistakes;
    $("#left").innerHTML = rec.done ? (rec.won ? `Solved with <b>${rec.mistakes}</b> mistake${rec.mistakes === 1 ? "" : "s"}` : "Out of mistakes") : `<b>${left}</b> mistake${left === 1 ? "" : "s"} left`;
    const shown = rec.done ? PZ.groups.map(g => g.level) : rec.solved;
    const shownOrder = rec.done ? [...rec.solved, ...PZ.groups.map(g => g.level).filter(l => !rec.solved.includes(l))] : shown;
    $("#solved").innerHTML = shownOrder.map(l => {
      const g = PZ.groups[l];
      return `<div class="band lv${l}${rec.solved.includes(l) ? "" : " missed"}"><b>${esc(g.label)}</b><span>${g.teams.map(t => esc(t.name)).join(", ")}</span></div>`;
    }).join("");
    const solvedIds = new Set(shown.flatMap(l => PZ.groups[l].ids));
    const tiles = order.filter(id => !solvedIds.has(id));
    $("#grid").innerHTML = tiles.map(id => {
      const t = BY_ID.get(id);
      return `<button type="button" class="gt${picked.has(id) ? " on" : ""}" data-id="${id}" aria-pressed="${picked.has(id)}" style="--c1:${t.c1};--c2:${t.c2}"><span class="sw" aria-hidden="true"></span><b>${esc(t.name)}</b><small>${t.league}</small></button>`;
    }).join("");
    $("#grid").hidden = !tiles.length;
    $("#gacts").hidden = rec.done;
    $("#btn-submit").disabled = picked.size !== 4;
    $("#btn-clear").disabled = !picked.size;
    $("#grid").querySelectorAll(".gt").forEach(b => b.onclick = () => toggle(b.dataset.id));
    renderResult();
  }

  function toggle(id) {
    if (rec.done) return;
    if (picked.has(id)) picked.delete(id);
    else if (picked.size < 4) picked.add(id);
    else { toast("You've picked 4. Tap one to unpick it."); return; }
    render();
    $(`#grid [data-id="${id}"]`)?.focus();
  }

  function submit() {
    if (picked.size !== 4 || rec.done) return;
    const ids = [...picked].sort();
    if (rec.guesses.some(g => g.slice().sort().join() === ids.join())) { toast("You already tried those four."); return; }
    rec.guesses.push([...picked]);
    const levels = ids.map(id => groupOf(id).level);
    const counts = levels.reduce((m, l) => (m[l] = (m[l] || 0) + 1, m), {});
    const best = Math.max(...Object.values(counts));
    if (best === 4) {
      rec.solved.push(levels[0]);
      picked = new Set();
      if (rec.solved.length === 4) finish(true);
    } else {
      rec.mistakes++;
      toast(best === 3 ? "One away." : "Not a group.");
      const grid = $("#grid"); grid.classList.remove("shake"); void grid.offsetWidth; grid.classList.add("shake");
      if (rec.mistakes >= MAXM) finish(false);
    }
    st.save();
    render();
  }

  function finish(won) {
    rec.done = true; rec.won = won; picked = new Set();
    st.save();
    st.record(won, won ? rec.mistakes : MAXM);
  }

  function renderResult() {
    const box = $("#result");
    if (!rec.done) { box.hidden = true; return; }
    box.innerHTML = `
      <p class="verdict">Groups #${today + 1}</p>
      <h2 class="reveal">${rec.won ? (rec.mistakes === 0 ? "Flawless." : "Solved.") : "So close."}</h2>
      <p class="facts">${rec.won ? `You found all four groups with ${rec.mistakes} mistake${rec.mistakes === 1 ? "" : "s"}.` : "Here's how the 16 teams split up."}</p>
      <div class="acts"><button class="go" type="button" id="btn-share">Share result</button></div>
      <p class="next">Next puzzle in <b id="countdown"></b></p>
      <a class="away" href="/"><b>Keep going</b><span>Try today's Mystery Team</span></a>`;
    box.hidden = false;
    $("#btn-share").onclick = () => share(`Fan Radar Groups #${today + 1} ${rec.won ? `${rec.mistakes} mistake${rec.mistakes === 1 ? "" : "s"}` : "X"}\n${rec.guesses.map(g => g.map(id => EMOJI[groupOf(id).level]).join("")).join("\n")}\n${SITE}/groups/`);
    countdown($("#countdown"));
  }

  $("#btn-submit").onclick = submit;
  $("#btn-clear").onclick = () => { picked = new Set(); render(); };
  $("#btn-shuffle").onclick = () => { order = G.shuffleWith(order, Math.random); render(); };
  wireDialogs();
  $("#btn-help").onclick = () => $("#dlg-help").showModal();
  $("#btn-stats").onclick = () => openStats(st.s.stats, { title: "Mistakes made", labels: ["0", "1", "2", "3", "Lost"], mine: rec.done ? (rec.won ? rec.mistakes : MAXM) : -1, winWord: "Solved" });
  render();
  firstVisitHelp(st);
})();
