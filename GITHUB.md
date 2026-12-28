# Rhythm portfolio handoff

This export preserves the app from revision 90ec1de5b49e7a6522bca0444f7b3247a5cb196a, then updates default audio, the ending fade, and the bundled résumé. The hosting-specific project ID, Git history, build output and installed packages are omitted. The original featured-song.json, this guide and a GitHub Actions workflow are additions.

Publish this as its own GitHub Pages project site. Do not put it in `alexdwu3/alexdwu3.github.io`, and do not replace `https://alexdwu3.github.io/`. The intended repository is `alexdwu3/dance`, with the live URL `https://alexdwu3.github.io/dance/`.

## Run locally

Use Node 24. From the directory containing package.json run these commands.

```sh
npm ci
npm test
npm run build
npm run dev
```

Open the local URL printed by Vite. The app uses relative URLs for project subpaths.

## Publish to GitHub Pages

1. The bundled `public/Alexander_Wu_Resume.pdf` is the public résumé and does not include a phone number. Keep using that public file.
2. Create a separate repository named `dance` with main as the default branch. Commit the project files at its root, including .github and .gitignore. Do not publish into the existing user-site repository.
3. In repository Settings → Pages, select GitHub Actions as the build source.
4. Pushes to main run the Rhythm portfolio workflow, which tests and builds the app, then publishes dist. Pull requests run checks only. The workflow can also be started manually with workflow_dispatch on main.
5. Open `https://alexdwu3.github.io/dance/`. Test DANCE, keyboard and touch input, skip, replay, the four portfolio links and the résumé download. Confirm the default track is Altogether and that the browser requests the iTunes preview URL.

## Track state

- Altogether by Warpstr is the default playable track. The runtime plays `featured-song.json` `audio.url` directly in the browser. No Altogether recording is stored in the repository.
- The local audio picker remains an optional fallback for a matching 29.976-second excerpt.
- public/song.json and public/flux.mp3 remain available as the Liquid Motion demo.
- featured.json is the chart imported for local-file playback. featured-song.json is the source manifest used for the default preview. game.ts converts absolute timestamps into beats. Each simultaneous pair already appears in notes.
- If the preview fails to load, skip and the portfolio pages stay reachable.
- The ending fade waits until after the last note’s hit window. The chart itself is unchanged.

## Shared editing

Treat GitHub main as the source of truth after import. Both tools need access to the same repository. Suggested roles follow Alex’s preference.

- Codex leads application changes, reviews integration and maintains the release workflow.
- Grokbot can contribute music metadata, beatmaps, refresh tooling and other scoped changes.
- Use separate branches such as codex/landing and grokbot/chart. Start from current main, communicate overlapping files through the pull request, run tests and build, then merge through review. Pull the merged changes before starting the next task.
- Avoid committing credentials, local recordings or generated build directories. Publishing is a separate manual action.
