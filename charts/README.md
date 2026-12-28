# Dance editor

Open /dance/editor/ on Pages or /editor/ in the local development server.
This is an unlisted static tool. The live editor requires the editor password. Edits autosave on this browser.

1. Enter the password directly in the editor and choose a level. Access expires after eight hours. The editor starts from that level's live chart. Use Live chart to copy the currently published version again. Undo restores the previous draft.
2. Choosing a level loads that level's configured game audio, including CORS-enabled HTTPS preview URLs. A matching local clip is an optional override and should start at the same point as the game. Only the first 20 seconds for Level 1 or 30 seconds otherwise are used. The editor restores local clips from IndexedDB on this browser, keyed by track identity. Remove deletes the override and returns to the configured game audio. Project-relative audio loads from the game root. Without audio, the clock and playtest run silently.
3. Adjust BPM and offset in milliseconds to align the grid with the waveform. Positive latency moves recorded taps earlier. Snap applies to new edits. Quantize all applies the grid to existing taps and merges duplicate keys. The first second and final 400 ms are reserved.
4. Clear and record from the beginning, or seek on the waveform to overdub. Use Space to stop. Use WASD or arrow keys. Notes within 45 ms of each other are grouped. Use Ctrl/Cmd+Z to undo a take.
5. Playtest runs at normal speed with the game's timing and controls. Escape pauses. Return to the editor with the Editor button.
6. Save draft stores one private online copy per level. Load it from History on another device. Export JSON creates a local backup.
7. Publish makes the chart available to newly opened games. Refresh an already open game to load the new chart. If the server is offline the game uses the bundled charts.
8. In History, load a previous version, playtest and publish to roll back. Restore original returns the level to the bundled chart after confirmation. The Scores button shows that version’s top five. A changed set of taps gets a separate leaderboard. Returning to the same taps brings back their scores.

The game and editor display tracks in level-order.json order. Entries are stable one-based track IDs used by chart filenames, JSON exports, drafts and score records. Keep the standalone leaderboard’s app/level-order.json in sync when reordering.
