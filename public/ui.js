// Shared helpers for the Legend, Trivia and Groups pages.
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const today = window.Game.dayNumber(new Date());
  const SITE = "https://fanradar.pages.dev";

  // Per-game saved state. Browser storage can be missing, so every access is guarded.
  function store(key, distSize) {
    let s;
    try { s = JSON.parse(localStorage.getItem(key)); } catch (e) {}
    if (!s || !s.days || !s.stats) s = { days: {}, stats: { played: 0, wins: 0, streak: 0, max: 0, dist: Array(distSize).fill(0), lastWinDay: null }, seenHelp: false };
    const save = () => { try { localStorage.setItem(key, JSON.stringify(s)); } catch (e) {} if (window.FanRadarNav) window.FanRadarNav.refresh(); };
    // Record a finished daily game. `bucket` is the index in the distribution chart.
    const record = (won, bucket) => {
      const st = s.stats;
      st.played++;
      if (won) { st.wins++; st.streak = st.lastWinDay === today - 1 ? st.streak + 1 : 1; st.max = Math.max(st.max, st.streak); st.lastWinDay = today; }
      else st.streak = 0;
      if (bucket != null && bucket >= 0 && bucket < st.dist.length) st.dist[bucket]++;
      save();
    };
    return { s, save, record };
  }

  let toastTimer;
  function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 2600); }

  async function share(text) {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      toast("Result copied. Paste it anywhere.");
    } catch (e) {
      if (e && e.name === "AbortError") return;
      toast("Couldn't copy. Long-press the result to copy it.");
    }
  }

  function countdown(el) {
    const tick = () => {
      const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const sec = Math.max(0, Math.floor((next - now) / 1000));
      el.textContent = `${Math.floor(sec / 3600)}h ${String(Math.floor(sec / 60) % 60).padStart(2, "0")}m`;
      if (sec === 0) location.reload();
    };
    tick(); setInterval(tick, 30000);
  }

  // Stats dialog. labels: names for each distribution bar; mine: bar to highlight.
  function openStats(st, { labels, title, mine = -1, winWord = "Won" }) {
    const pct = st.played ? Math.round(100 * st.wins / st.played) : 0;
    const streak = st.lastWinDay !== null && st.lastWinDay >= today - 1 ? st.streak : 0;
    $("#nums").innerHTML = [[st.played, "Played"], [pct + "%", winWord], [streak, "Streak"], [st.max, "Best streak"]].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join("");
    $("#dist-title").textContent = title;
    const top = Math.max(1, ...st.dist);
    $("#dist").innerHTML = st.dist.map((v, i) => `<div class="d${i === mine ? " me" : ""}"><span>${esc(labels[i])}</span><i style="--w:${Math.max(6, 100 * v / top)}%">${v}</i></div>`).join("");
    $("#dlg-stats").showModal();
  }

  function wireDialogs() {
    document.querySelectorAll("dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d || e.target.hasAttribute("data-close")) d.close(); }));
  }

  // Shows the help dialog once per game.
  function firstVisitHelp(st) { if (!st.s.seenHelp) { st.s.seenHelp = true; st.save(); $("#dlg-help").showModal(); } }

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});

  window.UI = { $, esc, reduceMotion, today, SITE, store, toast, share, countdown, openStats, wireDialogs, firstVisitHelp };
})();
