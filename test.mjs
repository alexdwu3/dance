import assert from "node:assert/strict";
import { Round } from "./game.ts";
import song from "./public/song.json" with { type: "json" };
const round = new Round(song);
for (const { key, time } of round.notes) {
  assert.equal(round.hit(key, time), "Perfect");
  assert.equal(round.hit(key, time), "");
}
assert.equal(round.score, round.notes.length * 1000);
assert.equal(round.max, round.notes.length);
const test = new Round(song);
assert.equal(test.hit("U", test.notes[0].time - 0.15), "Good");
assert.equal(test.hit("R", test.notes[1].time - 0.23), "");
assert.equal(test.miss(test.notes[1].time + 0.22), true);
assert.equal(test.combo, 0);
assert.throws(() => new Round({ ...song, notes: [[3, "Z"]] }));
console.log(
  round.notes.length,
  "notes including chords passed. Late, early, duplicate and invalid notes checked.",
);

import {fromChart, fadeStart, lastNoteTime, isRemoteAudio, HIT_WINDOW} from "./game.ts";
import chart from "./featured.json" with {type: "json"};
import featuredSong from "./featured-song.json" with {type: "json"};
const featured = new Round(fromChart(chart));
assert.equal(featured.notes.length, chart.notes.length);
for (const [i, note] of chart.notes.entries()) {
  assert.ok(Math.abs(featured.notes[i].time - note.time) < 1e-8);
  assert.equal(featured.hit(note.direction[0].toUpperCase(),note.time),"Perfect");
}
for (const {time,directions} of chart.simultaneous) {
  assert.deepEqual(featured.notes.filter(n=>Math.abs(n.time-time)<1e-8).map(n=>n.key).sort(),
    directions.map(d=>d[0].toUpperCase()).sort());
}
console.log('Featured chart passed:',featured.hits,'hits and',chart.simultaneous.length,'chords');

const preview = fromChart(featuredSong, featuredSong.audio.url);
assert.equal(preview.title, "Altogether");
assert.equal(preview.artist, "Warpstr");
assert.equal(isRemoteAudio(preview.audio), true);
assert.equal(preview.audio, featuredSong.audio.url);
assert.match(preview.audio, /^https:\/\/audio-ssl\.itunes\.apple\.com\//);
assert.equal(isRemoteAudio(song.audio), false);
const previewRound = new Round(preview);
const previewLast = lastNoteTime(preview);
assert.ok(Math.abs(previewLast - 29.528) < 1e-8);
assert.ok(previewLast + HIT_WINDOW < preview.duration);
const oldFade = preview.duration - 0.6;
assert.ok(oldFade < previewLast, "legacy fade started before the final featured note");
const previewFade = fadeStart(preview.duration, previewLast);
assert.ok(previewFade >= previewLast + HIT_WINDOW);
assert.ok(previewFade < preview.duration);
assert.equal(fadeStart(song.duration, lastNoteTime(song)), song.duration - 0.6);
for (const { key, time } of previewRound.notes) {
  assert.equal(previewRound.hit(key, time), "Perfect");
}
console.log(
  "Preview default and fade window passed: last note",
  previewLast,
  "fade starts",
  previewFade,
);

import {buildLevels} from "./game.ts";
const levels = buildLevels(preview);
assert.deepEqual(levels.map(l=>l.duration),[20,25,preview.duration]);
const [easy, medium, hard] = levels.map(l => new Round(l).notes);
const original = new Round(preview).notes;
const opening = notes => notes.filter(n => n.time < 10);
const rest = notes => notes.filter(n => n.time >= 10);
assert.deepEqual(opening(easy), opening(original));
assert.deepEqual(rest(hard), rest(original));
assert.deepEqual([easy, medium, hard].map(n => opening(n).length), [8, 11, 18]);
assert.deepEqual([easy, medium, hard].map(n => n.length), [17, 30, 58]);
for (const notes of [medium, hard]) {
  assert.equal(notes[0].time, 2.028);
  assert.equal(notes[1].time, 2.528);
  for (const note of opening(notes)) {
    const beat = (note.time - preview.offset) * preview.bpm / 60;
    assert.ok(Math.abs(beat - Math.round(beat)) < 1e-8);
  }
}
assert.equal(new Set(opening(hard).map(n => n.time)).size, 16);
for (const [i, notes] of [easy, medium].entries()) {
  assert.ok(notes.at(-1).time < levels[i].duration - HIT_WINDOW);
  assert.equal(new Set(notes.map(n=>n.time)).size,notes.length);
  for (const [j,n] of notes.entries()) {
    if (i === 0 || n.time >= 10)
      assert.ok(original.some(o=>o.time === n.time && o.key === n.key));
    if (n.time>=10 && i===0) assert.ok(n.time-notes[j-1].time>=.95);
    if (j>=2 && i===1) assert.ok(n.time-notes[j-2].time>=1.45);
  }
}
console.log("Level note counts",easy.length,medium.length,hard.length);
