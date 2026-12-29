# Dance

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

Each chart follows that song's whole-beat accents, with at most one attack per beat. Slot order is not a difficulty target. Level 1 is a 20-second chart for Into the Groove. Test each replacement by ear and run npm test and npm run build. Keep the backend catalog in sync with changes to bundled charts or tracks. The homepage listening note describes the featured track independently.

## Charts and global scores

See [the editor guide](charts/README.md). The editor checks the shared password at /editor-access. Configure DANCE_EDITOR_PASSWORD as a secret in the hosted worker environment. Anyone with the password can edit and publish. Local development allows offline editing and JSON export only.

GET /charts returns one snapshot of current overrides. GET /charts?level=1 returns that published chart or 404 for an original. POST /charts?level=1 requires an editor credential. The publish and restore actions check the previously loaded revision to prevent overwriting newer work. Live chart data contains no audio.

GET and POST /scores?level=1&revision=0 target the bundled chart. Omit revision for the latest leaderboard. Tap times and directions determine which scores are comparable. Scores remain self-reported. Existing scores belong to the original board.

When replacing bundled songs or editing the original files in Git, run `node charts/catalog.mjs` from the repo root to produce the metadata for worker/catalog.json in the separately hosted backend. Review existing published overrides and archive incompatible rankings before replacing a track. Publishing from the editor needs no catalog update.

## Portfolio acceptance checklist

- Landing shows Dance and Explore portfolio. Keep the name, role and availability on the portfolio hub.
- Dance explains WASD, arrows and touch. Start always launches level 1 directly, including after a reload with previous progress. Offer level selection from the portfolio hub and results only. Keep the direct portfolio path available during play.
- After a song, briefly show the score and turn the four targets into navigation. Keep next level, replay, score submission and track info optional.
- Up opens the personal greeting, 2026 highlights, NYC or remote senior engineering availability, contact links and a portrait of Alex. No duplicate About heading.
- Left combines work history, education and the public résumé. Keep the five-person team size consistent in the PDF and on screen. Omit private contact details from the public PDF.
- Right features Crate and Dance, including source and playback links for Dance.
- Down opens the ten portfolio photos, including Ruby and Juju, in a scrollable gallery. The panel has no Gallery heading. Check full-size navigation and Escape.
- Test the hub and dialogs with keyboard, pointer and touch at desktop and mobile sizes.
