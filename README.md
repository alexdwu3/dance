# Alexander Wu • Rhythm portfolio

Use Node 24. Run `npm ci`, then `npm run dev`. Run `npm test` and `npm run build` before releasing. Serve dist/ over HTTP. For GitHub Pages, upload the contents of dist/ as the Pages artifact, keeping index.html at the root. Relative paths work under a project subdirectory such as `/dance/`. The bundled résumé is the public version without a phone number.

game.ts owns scoring and the audio clock. main.ts coordinates input and views. content.ts contains portfolio copy. glints.ts supplies optional WebGL highlights. The external song selection utility is independent.

## Default track

Altogether by Warpstr is the default playable track. The browser plays the official 30-second iTunes preview URL from `featured-song.json` (`audio.url`) directly. The recording is not downloaded into the repository or bundled with the site. If the preview cannot load, skip still opens the portfolio.

The ending fade starts after the last note’s hit window so that note can be heard and hit at full volume. The musical chart is unchanged.

## Listening note

Click the track name to view the play count, listening window and album release date. Update `listening` and `albumReleaseDate` in `featured-song.json` with each refresh. The count and period come from the Last.fm snapshot in alexdwu3.github.io’s src/data/top-track.json. Dates use YYYY-MM-DD.


## Ten levels

Level 1 lasts 20 seconds. Levels 2–10 last 30 seconds. The level picker shows each level's duration. Grok Bot can edit individual entries of tracks.json, ordered 1–10. A null uses the featured preview. Replace a slot with an object like the following, using a licensed, CORS-enabled HTTPS audio URL or a path relative to public/. Provide at least 20 seconds of playback for level 1 and at least 30 seconds for levels 2–10. Use 90–180 BPM (double or halve the tempo when appropriate). Offset is the first downbeat in seconds from the start of the audio.

    {"title":"Track title","artist":"Artist","audio":"tracks/02.mp3","bpm":128,"offset":0.12}

Each chart follows that song's whole-beat accents, with at most one attack per beat. Slot order is not a difficulty target. Level 1 is a 20-second chart for Into the Groove. Test each replacement by ear and run npm test and npm run build. Changing a track retains the level's rankings. The homepage listening note describes the featured track independently.

## Global scores

picker.ts uses https://alexwu-dance-scores.ample-cod-8725.chatgpt.site/scores?level=1 (levels 1–10). GET returns up to five results. POST uses a text/plain JSON body with initials, points and run (UUID). The live scores API currently stores only three uppercase letters A–Z. Rankings sort by score then earliest submission. Scores are self-reported. The separate hosted worker checks achievable point totals and trims to five atomically. Update its limits if arrow counts or scoring change. The leaderboard is optional during play.

The chart editor publishes with the same host at `/charts?level=1` (levels 1–10). GET returns the published chart JSON. POST uses a text/plain JSON body with the chart. The game loads those published charts after the files in `charts/`. The live scores worker currently has no `/charts` route, so Publish cannot update the live game until that route is added and deployed. Local `npm run dev` stores published charts in memory for the development server.
