(() => {
  const { $, esc, today, SITE, store, share, countdown, openStats, wireDialogs, firstVisitHelp } = window.UI;
  const G = window.Game, P = window.Puzzles;
  const TEAMS = G.buildTeams(window.TEAMS_RAW);
  const QS = P.triviaForDay(TEAMS, today);
  const st = store("fanradar:trivia:v1", 6);
  const rec = st.s.days[today] || { a: [], done: false };
  st.s.days[today] = rec;
  let showing = Math.min(rec.a.length, QS.length - 1); // question index on screen

  const score = () => rec.a.filter((a, i) => QS[i].options[a] === QS[i].answer).length;

  function pips() {
    $("#pips").innerHTML = QS.map((q, i) => {
      const a = rec.a[i];
      const cls = a == null ? (i === showing && !rec.done ? "now" : "") : q.options[a] === q.answer ? "hit" : "bad";
      return `<i class="${cls}"></i>`;
    }).join("");
  }

  function renderQuestion() {
    const i = showing, q = QS[i], a = rec.a[i], answered = a != null;
    $("#left").innerHTML = rec.done ? `<b>${score()}</b> of 5 right` : `Question <b>${i + 1}</b> of 5`;
    $("#quiz").innerHTML = `
      <h2 class="qtext">${esc(q.q)}</h2>
      <div class="opts">${q.options.map((o, k) => {
        let cls = "opt";
        if (answered) cls += o === q.answer ? " hit" : k === a ? " bad" : " dim";
        return `<button type="button" class="${cls}" data-k="${k}"${answered ? " disabled" : ""}>${esc(o)}</button>`;
      }).join("")}</div>
      ${answered ? `<p class="explain">${q.options[a] === q.answer ? "Correct." : `Not quite. It's ${esc(q.answer)}.`}${q.note ? " " + esc(q.note) : ""}</p>
      ${i < QS.length - 1 ? `<button type="button" class="go wide" id="btn-next">Next question</button>` : ""}` : ""}`;
    $("#quiz").querySelectorAll(".opt:not([disabled])").forEach(b => b.onclick = () => answer(+b.dataset.k));
    const next = $("#btn-next"); if (next) next.onclick = () => { showing++; renderQuestion(); $("#quiz .opt")?.focus(); };
    pips();
  }

  function answer(k) {
    if (rec.a[showing] != null) return;
    rec.a[showing] = k;
    if (rec.a.length === QS.length && rec.a.every(x => x != null)) {
      rec.done = true; rec.score = score();
      st.save();
      st.record(rec.score >= 3, rec.score);
      renderResult();
    } else st.save();
    renderQuestion();
    $("#btn-next")?.focus();
  }

  function renderResult() {
    if (!rec.done) { $("#result").hidden = true; return; }
    const s = score();
    const verdict = ["Tough one. Tomorrow's yours.", "One on the board.", "Two right. Not bad.", "Three right. Solid.", "Four of five. So close.", "Perfect day."][s];
    $("#result").innerHTML = `
      <p class="verdict">Daily Five #${today + 1}</p>
      <h2 class="reveal">${s} / 5</h2>
      <p class="facts">${verdict} Tap the dots above to look back at any question.</p>
      <div class="acts"><button class="go" type="button" id="btn-share">Share result</button></div>
      <p class="next">Next five in <b id="countdown"></b></p>
      <a class="away" href="/groups/"><b>Keep going</b><span>Try today's Groups puzzle</span></a>`;
    $("#result").hidden = false;
    $("#btn-share").onclick = () => share(`Fan Radar Daily Five #${today + 1} ${s}/5\n${QS.map((q, i) => (q.options[rec.a[i]] === q.answer ? "🟩" : "🟥")).join("")}\n${SITE}/trivia/`);
    countdown($("#countdown"));
  }

  // Once finished, the dots let you review each question.
  $("#pips").addEventListener("click", e => {
    if (!rec.done) return;
    const i = [...$("#pips").children].indexOf(e.target);
    if (i >= 0) { showing = i; renderQuestion(); }
  });

  wireDialogs();
  $("#btn-help").onclick = () => $("#dlg-help").showModal();
  $("#btn-stats").onclick = () => openStats(st.s.stats, { title: "Correct answers", labels: ["0", "1", "2", "3", "4", "5"], mine: rec.done ? score() : -1, winWord: "3+ right" });
  if (rec.done) showing = 0;
  renderQuestion();
  renderResult();
  firstVisitHelp(st);
})();
