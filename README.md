# Team Radar

A free daily sports puzzle: guess the mystery NFL, NBA, NHL or MLB team in 8 tries. Each guess shows league, conference, division, first season and distance, and draws a ring on the radar.

- Static site in `public/`, no build step. Host on Cloudflare Pages with output directory `public`.
- Team data: `public/teams.js`. Game logic: `public/game.js` (tested by `npm test`).
- Puzzle #1 is 26 Nov 2026; the answer changes at local midnight and cycles through all 124 teams before repeating.
- Sister site: [Away Game](https://away-game.pages.dev/), where fans find bars showing their team.
