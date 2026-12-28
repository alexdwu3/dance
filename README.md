# Alexander Wu • Rhythm portfolio

Use Node 24. Run `npm ci`, then `npm run dev`. Run `npm test` and `npm run build` before releasing. Serve dist/ over HTTP. For GitHub Pages, upload the contents of dist/ as the Pages artifact, keeping index.html at the root. Relative paths work under a project subdirectory such as `/dance/`. The bundled résumé is the public version without a phone number.

## Change the tune

Liquid Motion and the Phase Club artist credit are fictional demo metadata for the original Sound-generated instrumental. Selection takes place outside this site. For a refresh, prepare a cleared, constant-tempo clip of about 20–30 seconds. Trim it to start where playback should begin. Use a fresh MP3 filename under public/ for each release. Replace public/song.json and deploy both together. No TypeScript changes are needed.

- title and artist are display strings. audio is the filename relative to the site root.
- bpm is quarter notes per minute. offset is the time in seconds of the reference beat in the encoded clip. duration is the playback cutoff in seconds and must fit the file.
- notes contains ordered pairs of beat number and direction string. U, L, R and D are up, left, right and down. Use two distinct letters for simultaneous taps. Fractional beats work. The hit time is offset + beat × 60 / bpm. With this chart, beat 3 lands at 1.811 seconds. To place a transient at time t, use (t − offset) × bpm / 60.
- In a DAW align the beat grid with the first strong transient. Check a second transient near the end for drift. Leave at least 1.3 seconds before the first hit and 0.6 seconds after the last. Start with singles two beats apart. Add occasional chords after the first third. Audition on speakers and check the first and final eight beats. Avoid Bluetooth when checking sync.
- Run npm test against the new chart and verify playback in a browser. The hit window is ±200 ms with a perfect inside 95 ms. Personal bests are scoped to the chart in local storage.

game.ts owns scoring and the audio clock. main.ts coordinates input and views. content.ts contains portfolio copy. glints.ts supplies optional WebGL highlights. The external song selection utility is independent.

## Default track

Altogether by Warpstr is the default playable track. The browser plays the official 30-second iTunes preview URL from `featured-song.json` (`audio.url`) directly. The recording is not downloaded into the repository or bundled with the site. If the preview cannot load, skip still opens the portfolio.

The ending fade starts after the last note’s hit window so that note can be heard and hit at full volume. The musical chart is unchanged.

## Local chart audition

Open the tune selector on the landing page to keep the Altogether preview, choose a matching user-supplied 29.976-second excerpt, or switch to the Liquid Motion demo. A local file stays in memory and is never uploaded. Duration checks cannot verify the actual edit or its alignment. The game maps the absolute note times from featured.json, counting simultaneous notes only once per key.
