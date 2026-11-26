# Fan Radar

Four free daily sports puzzles at https://fanradar.pages.dev:

- **Mystery Team** (`/`): guess the NFL, NBA, NHL or MLB team in 8 tries; each miss draws a distance ring on the radar.
- **Mystery Legend** (`/legend/`): guess one of 108 retired stars by league, position, team, debut year and number.
- **Daily Five** (`/trivia/`): five multiple-choice questions, generated from the team data.
- **Groups** (`/groups/`): sort 16 teams into 4 hidden groups (division, metro area, first season, nickname theme). Every puzzle is checked so no other group of 4 fits.

Static site in `public/`, no build step. Cloudflare Pages project `fanradar`, output directory `public`, auto deploys from `main`.

- Data: `public/teams.js`, `public/legends.js`. Logic: `public/game.js`, `public/puzzles.js` (tested by `npm test`).
- Puzzle #1 is 26 Nov 2026; puzzles change at local midnight.
- When you change a CSS/JS file, bump the `?v=` numbers in the HTML and the cache name in `public/sw.js`.
- Sister site: [Away Game](https://away-game.pages.dev/).
