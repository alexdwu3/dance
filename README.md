# Dance

Alex Wu's rhythm-game portfolio. Play at https://alexdwu3.github.io/dance/.

Hit arrows on the beat with WASD, the arrow keys, or touch. There are 10 levels, and each level has a global top-5 leaderboard. After a song, the four targets open the portfolio.

Each level streams an official iTunes preview. Those recordings are not stored in this repository.

The chart editor is at https://alexdwu3.github.io/dance/editor/ (`/editor/` in local development).

Built with TypeScript, Vite, the Web Audio API, and Three.js. Hosted on GitHub Pages.

## Local

Use Node 24.

```sh
npm ci
npm run dev
npm test
npm run build
```

`npm run build` writes `dist/` with relative paths so the site can live under `/dance/`.
