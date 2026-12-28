# Dance editor

Open /dance/editor/ on Pages or /editor/ in the local development server.
This is an unlisted static tool. Anyone with the link can edit their own browser drafts. It cannot publish or submit scores.

1. Choose a level. The editor starts from that level's live chart. Use Live chart to copy the currently published version again. Undo restores the previous draft.
2. Choosing a level loads that level's configured game audio, including CORS-enabled HTTPS preview URLs. A matching local clip is an optional override and should start at the same point as the game. Only the first 20 seconds for Level 1 or 30 seconds otherwise are used. The editor restores local clips from IndexedDB on this browser, keyed by track identity. Remove deletes the override and returns to the configured game audio. Project-relative audio loads from the game root. Without audio, the clock and playtest run silently.
3. Adjust BPM and offset in milliseconds to align the grid with the waveform. Positive latency moves recorded taps earlier. Snap applies to new edits. Quantize all applies the grid to existing taps and merges duplicate keys. The first second and final 400 ms are reserved.
4. Clear and record from the beginning, or seek on the waveform to overdub. Use Space to stop. Use WASD or arrow keys. Notes within 45 ms of each other are grouped. Use Ctrl/Cmd+Z to undo a take.
5. Playtest runs at normal speed with the game's timing and controls. Escape pauses. Return to the editor with the Editor button.
6. Export JSON. To publish, add the file here with its original name (for example level-1.json). Only the corresponding level changes. Title, artist, level and duration must match the track. Taps use absolute seconds. No audio, server credentials or editor history are included. Run npm test and npm run build before merging. Verify that the separate scores worker's point limits and rankings are appropriate for the new chart before publishing. Removing an override restores the built-in chart.
