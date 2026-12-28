# Alexander Wu • Rhythm portfolio

Use Node 24. Run `npm ci`, then `npm run dev`. Run `npm test` and `npm run build` before releasing. Serve dist/ over HTTP. For GitHub Pages, upload the contents of dist/ as the Pages artifact, keeping index.html at the root. Relative paths work under a project subdirectory such as `/dance/`. The bundled résumé is the public version without a phone number.

game.ts owns scoring and the audio clock. main.ts coordinates input and views. content.ts contains portfolio copy. glints.ts supplies optional WebGL highlights. The external song selection utility is independent.

## Default track

Altogether by Warpstr is the default playable track. The browser plays the official 30-second iTunes preview URL from `featured-song.json` (`audio.url`) directly. The recording is not downloaded into the repository or bundled with the site. If the preview cannot load, skip still opens the portfolio.

The ending fade starts after the last note’s hit window so that note can be heard and hit at full volume. The musical chart is unchanged.

## Listening note

Click the track name to view the play count, listening window and album release date. Update `listening` and `albumReleaseDate` in `featured-song.json` with each refresh. The count and period come from the Last.fm snapshot in alexdwu3.github.io’s src/data/top-track.json. Dates use YYYY-MM-DD.
