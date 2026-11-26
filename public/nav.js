// Shared game menu. Marks a game "done" once today's puzzle is finished.
(() => {
  const GAMES = [
    { id: "team", href: "/", label: "Team", key: "teamradar:v1" },
    { id: "legend", href: "/legend/", label: "Legend", key: "fanradar:legend:v1" },
    { id: "trivia", href: "/trivia/", label: "Trivia", key: "fanradar:trivia:v1" },
    { id: "groups", href: "/groups/", label: "Groups", key: "fanradar:groups:v1" },
  ];
  const today = window.Game.dayNumber(new Date());
  const done = key => { try { const s = JSON.parse(localStorage.getItem(key)); return !!(s && s.days && s.days[today] && s.days[today].done); } catch (e) { return false; } };
  const here = document.body.dataset.game;
  const el = document.getElementById("games");
  if (!el) return;
  el.innerHTML = GAMES.map(g => `<a href="${g.href}"${g.id === here ? ' aria-current="page"' : ""}${done(g.key) ? ' class="done"' : ""}>${g.label}${done(g.key) ? '<span class="sr"> (done today)</span>' : ""}</a>`).join("");
  window.FanRadarNav = { refresh: () => el.querySelectorAll("a").forEach((a, i) => a.classList.toggle("done", done(GAMES[i].key))) };
})();
