import assert from "node:assert/strict";
import { Round, GHOST_PENALTY } from "./game.ts";
import song from "./public/song.json" with { type: "json" };
const round = new Round(song);
for (const { key, time } of round.notes) {
  assert.equal(round.hit(key, time), "Perfect");
}
assert.equal(round.score, round.notes.length * 1000);
assert.equal(round.max, round.notes.length);
const test = new Round(song);
assert.equal(test.hit("U", test.notes[0].time - 0.15), "Good");
assert.equal(test.hit("R", test.notes[1].time - 0.23), "Miss");
assert.equal(test.combo, 0);
assert.equal(test.score, 650 - GHOST_PENALTY);
assert.equal(test.miss(test.notes[1].time + 0.22), true);
assert.equal(test.combo, 0);
assert.throws(() => new Round({ ...song, notes: [[3, "Z"]] }));

import { EARLY_WINDOW, LATE_WINDOW, PERFECT_WINDOW, judgeOffset } from "./game.ts";
assert.equal(EARLY_WINDOW, HIT_WINDOW);
assert.equal(LATE_WINDOW, HIT_WINDOW);
assert.equal(judgeOffset(0), "Perfect");
assert.equal(judgeOffset(-0.04), "Perfect");
assert.equal(judgeOffset(0.04), "Perfect");
assert.equal(judgeOffset(-0.15), "Good");
assert.equal(judgeOffset(0.15), "Good");
assert.equal(judgeOffset(-(EARLY_WINDOW + 0.01)), "");
assert.equal(judgeOffset(LATE_WINDOW + 0.01), "");

const timing = new Round(song);
const [earlyNote, onTime, lateNote, missNote, holdNote] = timing.notes;
assert.equal(timing.hit(earlyNote.key, earlyNote.time - 0.15), "Good");
assert.equal(timing.hit(onTime.key, onTime.time), "Perfect");
assert.equal(timing.miss(lateNote.time + 0.12), false);
assert.equal(timing.hit(lateNote.key, lateNote.time + 0.15), "Good");
assert.equal(timing.hit(lateNote.key, lateNote.time + 0.15), "Miss");
assert.equal(timing.combo, 0);
assert.equal(timing.miss(missNote.time + LATE_WINDOW - 0.01), false);
assert.equal(missNote.done, false);
assert.equal(timing.hit(missNote.key, missNote.time + LATE_WINDOW + 0.03), "Miss");
assert.equal(missNote.done, true);
assert.equal(timing.combo, 0);
assert.equal(timing.miss(holdNote.time + LATE_WINDOW - 0.01), false);
assert.equal(holdNote.done, false);
assert.equal(timing.hit(holdNote.key, holdNote.time + 0.16), "Good");
assert.equal(timing.hits, 4);
console.log(
  round.notes.length,
  "notes including chords passed. Early, on-time, slightly late, and missed notes checked.",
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

import {buildLevels, approachTimes, approachSeconds} from "./game.ts";
import tracks from "./tracks.json" with {type:"json"};
assert.equal(tracks.length,10);
assert.equal(tracks[0].title, "Into the Groove");
assert.equal(tracks[0].artist, "Madonna");
assert.equal(tracks[1].title, "Love$ick");
assert.equal(tracks[1].artist, "Mura Masa feat. A$AP Rocky");
assert.equal(tracks[4].title, "Music and Me");
assert.equal(tracks[4].artist, "fakemink");
assert.equal(tracks[5].title, "Under Your Spell");
assert.equal(tracks[6].title, "Sfire 6");
assert.equal(tracks[6].artist, "Sfire");
assert.equal(tracks[8].title, "Underground");
assert.equal(tracks[8].artist, "f5ve");
assert.equal(tracks[9].title, "perfect");
assert.equal(tracks[9].artist, "capoxxo");
assert.deepEqual(approachTimes,[1.22,1.22,1.22,1.22,1.22,1.22,1.22,1.22,1.22,1.22]);
assert.equal(approachSeconds(0),1.22);
assert.equal(approachSeconds(9),1.22);
for (const slots of [[],tracks,...[90,137,180].map(bpm=>Array(10).fill({...preview,bpm}))]){
  const levels=buildLevels(preview,slots);
  for(const [i,l] of levels.entries()){
    assert.equal(l.duration, i ? 30 : 20);
    const last = lastNoteTime(l);
    if (i) {
      assert.ok(last > 28.5, `level ${i+1} last note ${last} should cover the 30-second chart`);
      assert.ok(last <= 29.6 + 1e-6);
    } else {
      assert.ok(last <= 19.6 + 1e-6);
    }
    const arrows = new Round(l).notes.length;
    assert.ok(arrows >= 1);
    const beats = l.notes.map(([beat])=>beat);
    assert.equal(new Set(beats).size, beats.length);
    assert.ok(beats.every((beat,j)=>j===0 || beat>beats[j-1]));
    assert.ok(beats.every(beat=>Math.abs(beat-Math.round(beat))<1e-8));
    const r=new Round(l);
    for(const {time,key} of r.notes) assert.equal(r.hit(key,time),"Perfect");
    assert.equal(r.score,r.notes.length*1000);
  }
}
assert.deepEqual(buildLevels(preview)[0].notes.map(([b,k])=>Math.round(b)+k),
  "6D 8L 11R 13D 15L 17R 18D 19U 21R 23U 26D 28L 30D 32L 35D 37D 39L".split(" "));
assert.ok(new Round(buildLevels(preview,tracks)[0]).notes.length >= 1);
const designed = buildLevels(preview, tracks);
assert.equal(new Set(designed.map(l=>l.notes.length)).size > 1, true);
assert.ok(designed.some((l,i)=>i>0 && l.notes.length < designed[i-1].notes.length));
assert.equal(designed[0].duration, 20);
assert.ok(designed.slice(1).every(l=>l.duration===30));

import {readFileSync} from "node:fs";
const pickerSource = readFileSync(new URL("./picker.ts", import.meta.url), "utf8");
assert.match(pickerSource, /song\.duration\+" SEC/);
assert.doesNotMatch(pickerSource, /"20 SEC/);

import {isFeaturedTrack, featuredListeningNote} from "./track-info.ts";
assert.equal(isFeaturedTrack(preview, featuredSong), true);
assert.equal(isFeaturedTrack(tracks[0], featuredSong), false);
assert.match(featuredListeningNote(featuredSong), /Altogether/);
assert.match(featuredListeningNote(featuredSong), /33 times/);
for (const track of tracks) {
  assert.equal(isFeaturedTrack(track, featuredSong), false);
  assert.notEqual(track.title, featuredSong.title);
}
console.log("Track info stays tied to the featured song or the played level track.");

import {isCompleteInitials, isLetterInitials, normalizeInitialChar, takeInitials} from "./initials.ts";
assert.equal(normalizeInitialChar("a"), "A");
assert.equal(normalizeInitialChar("1"), "1");
assert.equal(normalizeInitialChar("!"), "!");
assert.equal(normalizeInitialChar("-"), "-");
assert.equal(normalizeInitialChar(" "), "");
assert.equal(normalizeInitialChar("\t"), "");
assert.deepEqual(takeInitials("a1! z", 3), ["A","1","!"]);
assert.deepEqual(takeInitials("x y-z", 3), ["X","Y","-"]);
assert.equal(isCompleteInitials("A1!"), true);
assert.equal(isCompleteInitials("A1"), false);
assert.equal(isCompleteInitials("A A"), false);
assert.equal(isLetterInitials("ABC"), true);
assert.equal(isLetterInitials("A1!"), false);
assert.equal(isLetterInitials("123"), false);
console.log("Initials keep digits and symbols, uppercase letters, and reject whitespace.");

const cleanHit = new Round(song);
assert.equal(cleanHit.hit(cleanHit.notes[0].key, cleanHit.notes[0].time), "Perfect");
assert.equal(cleanHit.score, 1000);
assert.equal(cleanHit.combo, 1);
assert.equal(cleanHit.hits, 1);
assert.equal(cleanHit.max, 1);

const chordSong = { ...song, notes: [[3, "LR"], [8, "U"], [12, "D"]] };
const chordRound = new Round(chordSong);
const [leftNote, rightNote, upNote] = chordRound.notes;
assert.equal(chordRound.hit("L", leftNote.time), "Perfect");
assert.equal(chordRound.hit("R", rightNote.time), "Perfect");
assert.equal(chordRound.combo, 2);
assert.equal(chordRound.score, 2000);
assert.equal(chordRound.hit("U", upNote.time), "Perfect");
assert.equal(chordRound.score, 3000);
assert.equal(chordRound.hits, 3);

const ghost = new Round(song);
assert.equal(ghost.hit(ghost.notes[0].key, ghost.notes[0].time), "Perfect");
assert.equal(ghost.hit(ghost.notes[0].key, ghost.notes[0].time), "Miss");
assert.equal(ghost.combo, 0);
assert.equal(ghost.score, 1000 - GHOST_PENALTY);
assert.equal(ghost.hits, 1);
assert.equal(ghost.hit("D", ghost.notes[0].time), "Miss");
assert.equal(ghost.score, 1000 - 2 * GHOST_PENALTY);

function playClean(chart) {
  const played = new Round(chart);
  for (const { key, time } of played.notes) played.hit(key, time);
  return played;
}
function mashChart(chart, keys, step) {
  const mashed = new Round(chart);
  for (let t = 0; t <= chart.duration; t += step)
    for (const key of keys) mashed.hit(key, t);
  mashed.miss(chart.duration);
  return mashed;
}
const mashLevel = buildLevels(preview, tracks)[0];
const cleanLevel = playClean(mashLevel);
assert.equal(cleanLevel.score, cleanLevel.notes.length * 1000);
const sameKeyMash = mashChart(mashLevel, mashLevel.notes[0][1][0], 0.05);
const allKeyMash = mashChart(mashLevel, "ULRD", 0.04);
assert.ok(sameKeyMash.score < cleanLevel.score, "same-key mashing scored " + sameKeyMash.score + " vs clean " + cleanLevel.score);
assert.ok(allKeyMash.score < cleanLevel.score, "all-key mashing scored " + allKeyMash.score + " vs clean " + cleanLevel.score);
assert.ok(sameKeyMash.max < cleanLevel.max);
assert.ok(allKeyMash.max < cleanLevel.max);
console.log(
  "Ghost taps break combo and cost",
  GHOST_PENALTY,
  "pts. Clean",
  cleanLevel.score,
  "same-key mash",
  sameKeyMash.score,
  "all-key mash",
  allKeyMash.score,
);

import { projectAudio } from "./editor-audio.ts";
const editorPage = "https://alexdwu3.github.io/dance/editor/";
for (const track of tracks) {
  const url = projectAudio(track.audio, editorPage);
  assert.equal(url?.href, track.audio);
}
assert.equal(
  projectAudio("flux.mp3", editorPage)?.href,
  "https://alexdwu3.github.io/dance/flux.mp3",
);
assert.equal(projectAudio("../secret.mp3", editorPage), undefined);
assert.equal(projectAudio("javascript:alert(1)", editorPage), undefined);
assert.equal(projectAudio("", editorPage), undefined);
console.log("Editor audio accepts configured preview URLs and project files.");

import { applyChart, clean, readChart, snap } from "./chart.ts";
import { existsSync } from "node:fs";
assert.equal(snap(1.36,120,.1,2),1.35);
assert.equal(snap(1.36,120,.1,0),1.36);
const clip={level:1,title:designed[0].title,artist:designed[0].artist,duration:20,bpm:120,offset:0,
  taps:[{key:"R",time:2.125},{key:"U",time:2},{key:"L",time:2}]};
assert.deepEqual(applyChart(clip,designed[0],1).notes,[[4,"UL"],[4.25,"R"]]);
assert.throws(()=>readChart(clip,designed[1],2));
assert.throws(()=>applyChart({...clip,taps:[]},designed[0],1));
assert.equal(clean([...clip.taps,...clip.taps,{time:.05,key:"U"}],20).length,3);
for (const [i, base] of designed.entries()){
  const path = new URL("./charts/level-"+(i+1)+".json",import.meta.url);
  if (existsSync(path)){
    const edited = applyChart(JSON.parse(readFileSync(path,"utf8")),base,i+1);
    assert.equal(playClean(edited).score,new Round(edited).notes.length*1000);
  }
}
const lovesick = JSON.parse(readFileSync(new URL("./charts/level-2.json", import.meta.url), "utf8"));
assert.equal(lovesick.level, 2);
assert.equal(lovesick.title, "Love$ick");
assert.equal(lovesick.artist, "Mura Masa feat. A$AP Rocky");
assert.equal(lovesick.duration, 30);
assert.equal(lovesick.bpm, 178);
assert.equal(lovesick.offset, 0.04);
assert.equal(lovesick.taps.length, 31);
assert.deepEqual(lovesick.taps, [
  {time:1.725393,key:"D"},{time:3.073708,key:"D"},{time:4.422022,key:"D"},{time:5.770337,key:"D"},
  {time:7.118652,key:"U"},{time:8.466966,key:"U"},{time:9.815281,key:"U"},{time:10.489438,key:"U"},
  {time:11.163596,key:"U"},{time:12.51191,key:"D"},{time:13.186067,key:"R"},{time:13.860225,key:"D"},
  {time:14.534382,key:"R"},{time:15.208539,key:"U"},{time:16.556854,key:"U"},{time:17.231011,key:"U"},
  {time:17.905169,key:"D"},{time:18.579326,key:"R"},{time:19.253483,key:"D"},{time:19.92764,key:"R"},
  {time:20.601798,key:"U"},{time:21.950112,key:"U"},{time:22.62427,key:"U"},{time:23.298427,key:"D"},
  {time:23.972584,key:"R"},{time:24.646742,key:"U"},{time:25.320899,key:"R"},{time:25.995056,key:"U"},
  {time:27.343371,key:"U"},{time:28.017528,key:"U"},{time:28.691685,key:"D"},
]);
const musicAndMe = JSON.parse(readFileSync(new URL("./charts/level-5.json", import.meta.url), "utf8"));
assert.equal(musicAndMe.level, 5);
assert.equal(musicAndMe.title, "Music and Me");
assert.equal(musicAndMe.artist, "fakemink");
assert.equal(musicAndMe.duration, 30);
assert.equal(musicAndMe.bpm, 93.1);
assert.equal(musicAndMe.offset, 0.06);
assert.equal(musicAndMe.taps.length, 43);
assert.deepEqual(musicAndMe.taps, [
  {time:1.993405,key:"D"},{time:2.637873,key:"D"},{time:3.282342,key:"D"},{time:4.571278,key:"D"},
  {time:5.215747,key:"D"},{time:5.860215,key:"D"},{time:7.149151,key:"D"},{time:7.79362,key:"D"},
  {time:8.438088,key:"L"},{time:8.438088,key:"R"},{time:9.727025,key:"D"},{time:10.371493,key:"R"},
  {time:10.371493,key:"L"},{time:11.015961,key:"R"},{time:11.015961,key:"U"},{time:12.304898,key:"D"},
  {time:12.949366,key:"L"},{time:12.949366,key:"R"},{time:13.593835,key:"R"},{time:13.593835,key:"U"},
  {time:14.882771,key:"D"},{time:15.52724,key:"R"},{time:15.52724,key:"U"},{time:16.171708,key:"R"},
  {time:17.460644,key:"D"},{time:18.105113,key:"U"},{time:18.105113,key:"R"},{time:18.749581,key:"R"},
  {time:20.682986,key:"D"},{time:21.00522,key:"R"},{time:21.649689,key:"U"},{time:22.616391,key:"R"},
  {time:23.260859,key:"D"},{time:23.583093,key:"R"},{time:24.227562,key:"U"},{time:25.194264,key:"L"},
  {time:25.838733,key:"D"},{time:26.160967,key:"R"},{time:26.805435,key:"U"},{time:27.772137,key:"R"},
  {time:27.772137,key:"L"},{time:28.416606,key:"D"},{time:29.383308,key:"U"},
]);
const onYourMind = JSON.parse(readFileSync(new URL("./charts/level-4.json", import.meta.url), "utf8"));
assert.equal(onYourMind.level, 4);
assert.equal(onYourMind.title, "On Your Mind");
assert.equal(onYourMind.artist, "FKA twigs & Lil Yachty");
assert.equal(onYourMind.duration, 30);
assert.equal(onYourMind.bpm, 144);
assert.equal(onYourMind.offset, 0.05);
assert.equal(onYourMind.taps.length, 50);
assert.deepEqual(onYourMind.taps, [
  {time:1.716667,key:"D"},{time:2.55,key:"D"},{time:3.383333,key:"D"},{time:4.216667,key:"D"},
  {time:5.05,key:"U"},{time:5.466667,key:"U"},{time:5.883333,key:"U"},{time:8.383333,key:"U"},
  {time:8.8,key:"D"},{time:9.216667,key:"U"},{time:10.05,key:"D"},{time:10.466667,key:"U"},
  {time:10.883333,key:"D"},{time:11.716667,key:"U"},{time:12.133333,key:"D"},{time:12.55,key:"U"},
  {time:13.383333,key:"U"},{time:13.8,key:"D"},{time:14.216667,key:"R"},{time:14.216667,key:"L"},
  {time:15.05,key:"U"},{time:15.466667,key:"D"},{time:15.883333,key:"R"},{time:15.883333,key:"L"},
  {time:16.716667,key:"U"},{time:17.133333,key:"D"},{time:17.55,key:"R"},{time:17.55,key:"L"},
  {time:20.05,key:"U"},{time:20.466667,key:"D"},{time:20.883333,key:"R"},{time:20.883333,key:"U"},
  {time:21.716667,key:"U"},{time:22.133333,key:"D"},{time:22.55,key:"R"},{time:22.55,key:"U"},
  {time:23.383333,key:"U"},{time:23.8,key:"D"},{time:24.216667,key:"R"},{time:24.216667,key:"U"},
  {time:25.05,key:"U"},{time:25.466667,key:"U"},{time:25.883333,key:"U"},{time:26.716667,key:"D"},
  {time:27.133333,key:"D"},{time:27.55,key:"D"},{time:27.966667,key:"D"},{time:28.383333,key:"D"},
  {time:28.8,key:"D"},{time:29.216667,key:"D"},
]);
const perfect = JSON.parse(readFileSync(new URL("./charts/level-10.json", import.meta.url), "utf8"));
assert.equal(perfect.level, 10);
assert.equal(perfect.title, "perfect");
assert.equal(perfect.artist, "capoxxo");
assert.equal(perfect.duration, 30);
assert.equal(perfect.bpm, 160.9);
assert.equal(perfect.offset, 0.26);
assert.equal(perfect.taps.length, 77);
assert.deepEqual(perfect.taps, [
  {time:2.870317,key:"D"},{time:3.243219,key:"D"},{time:3.989024,key:"D"},{time:4.361927,key:"R"},
  {time:4.734829,key:"D"},{time:5.107732,key:"R"},{time:5.480634,key:"D"},{time:5.853536,key:"D"},
  {time:6.226439,key:"D"},{time:6.972244,key:"D"},{time:7.345146,key:"R"},{time:7.718048,key:"D"},
  {time:8.090951,key:"R"},{time:8.463853,key:"D"},{time:8.836756,key:"U"},{time:9.209658,key:"U"},
  {time:9.955463,key:"U"},{time:10.328365,key:"R"},{time:10.701268,key:"U"},{time:11.07417,key:"R"},
  {time:11.447073,key:"U"},{time:11.819975,key:"U"},{time:14.803195,key:"R"},{time:14.803195,key:"U"},
  {time:15.176097,key:"R"},{time:15.176097,key:"U"},{time:15.548999,key:"D"},{time:15.921902,key:"R"},
  {time:16.294804,key:"R"},{time:16.294804,key:"U"},{time:16.667707,key:"R"},{time:16.667707,key:"U"},
  {time:17.040609,key:"D"},{time:17.413511,key:"L"},{time:17.786414,key:"U"},{time:17.786414,key:"R"},
  {time:18.159316,key:"L"},{time:18.532219,key:"R"},{time:18.532219,key:"U"},{time:18.905121,key:"L"},
  {time:19.278024,key:"R"},{time:19.278024,key:"U"},{time:19.650926,key:"L"},{time:20.023828,key:"D"},
  {time:20.396731,key:"U"},{time:20.769633,key:"D"},{time:21.142536,key:"R"},{time:21.142536,key:"U"},
  {time:21.888341,key:"R"},{time:21.888341,key:"U"},{time:22.261243,key:"D"},{time:22.634145,key:"U"},
  {time:23.007048,key:"U"},{time:23.37995,key:"U"},{time:23.752853,key:"D"},{time:24.125755,key:"U"},
  {time:24.125755,key:"R"},{time:24.498658,key:"U"},{time:24.498658,key:"R"},{time:24.87156,key:"U"},
  {time:24.87156,key:"R"},{time:25.244462,key:"L"},{time:25.244462,key:"D"},{time:25.617365,key:"L"},
  {time:25.617365,key:"D"},{time:25.990267,key:"R"},{time:25.990267,key:"U"},{time:26.36317,key:"R"},
  {time:26.36317,key:"U"},{time:26.736072,key:"D"},{time:27.108975,key:"U"},{time:28.227682,key:"U"},
  {time:28.600584,key:"D"},{time:28.973487,key:"U"},{time:28.973487,key:"R"},{time:29.346389,key:"R"},
  {time:29.346389,key:"U"},
]);
assert.match(tracks[0].audio, /^https:\/\/audio-ssl\.itunes\.apple\.com\//);
console.log("Persisted Love$ick, On Your Mind, Music and Me, and perfect charts keep Alex's taps.");
const intoTheGroove = JSON.parse(readFileSync(new URL("./charts/level-1.json", import.meta.url), "utf8"));
assert.equal(intoTheGroove.level, 1);
assert.equal(intoTheGroove.title, "Into the Groove");
assert.equal(intoTheGroove.artist, "Madonna");
assert.equal(intoTheGroove.duration, 20);
assert.equal(intoTheGroove.bpm, 116.6);
assert.equal(intoTheGroove.offset, 0.12);
assert.equal(intoTheGroove.taps.length, 17);
assert.deepEqual(intoTheGroove.taps, [
  {time:3.207479,key:"U"},{time:4.236638,key:"U"},{time:5.265798,key:"U"},{time:6.294957,key:"U"},
  {time:7.324117,key:"D"},{time:8.353276,key:"U"},{time:9.382436,key:"R"},{time:10.411595,key:"U"},
  {time:11.440755,key:"D"},{time:12.469914,key:"U"},{time:13.499074,key:"L"},{time:14.013654,key:"L"},
  {time:14.528233,key:"L"},{time:15.557393,key:"D"},{time:16.586552,key:"U"},{time:17.615712,key:"D"},
  {time:18.644871,key:"U"},
]);
assert.deepEqual(clean(intoTheGroove.taps, 20), intoTheGroove.taps);
const grooveSong = applyChart(intoTheGroove, designed[0], 1);
assert.equal(new Round(grooveSong).notes.length, 17);
assert.equal(tracks[0].title, "Into the Groove");
assert.equal(tracks[0].artist, "Madonna");
console.log("Persisted Into the Groove chart keeps Alex's 17 taps, bpm 116.6, and offset 0.12.");
const claws = JSON.parse(readFileSync(new URL("./charts/level-3.json", import.meta.url), "utf8"));
assert.equal(claws.level, 3);
assert.equal(claws.title, "claws");
assert.equal(claws.artist, "Charli xcx");
assert.equal(claws.duration, 30);
assert.equal(claws.bpm, 135.1);
assert.equal(claws.offset, 0.31);
assert.equal(claws.taps.length, 30);
assert.deepEqual(claws.taps, [
  {time:1.642346,key:"R"},{time:3.418808,key:"R"},{time:5.19527,key:"R"},{time:6.083501,key:"R"},
  {time:6.971732,key:"D"},{time:7.859963,key:"R"},{time:9.636425,key:"R"},{time:10.524656,key:"U"},
  {time:11.412887,key:"R"},{time:12.301118,key:"R"},{time:14.07758,key:"U"},{time:14.965811,key:"R"},
  {time:15.854041,key:"U"},{time:16.742272,key:"R"},{time:17.630503,key:"R"},{time:18.518734,key:"R"},
  {time:19.406965,key:"L"},{time:20.295196,key:"R"},{time:21.183427,key:"D"},{time:22.071658,key:"R"},
  {time:22.959889,key:"U"},{time:23.84812,key:"R"},{time:24.736351,key:"D"},{time:25.624582,key:"D"},
  {time:26.512813,key:"U"},{time:27.401044,key:"U"},{time:28.289275,key:"D"},{time:28.289275,key:"U"},
  {time:29.177506,key:"L"},{time:29.177506,key:"R"},
]);
assert.deepEqual(clean(claws.taps, 30), claws.taps);
const clawsSong = applyChart(claws, designed[2], 3);
assert.equal(new Round(clawsSong).notes.length, 30);
assert.equal(tracks[2].title, "claws");
assert.equal(tracks[2].artist, "Charli xcx");
console.log("Persisted claws chart keeps Alex's 30 taps, bpm 135.1, and offset 0.31.");

import { chartsEndpoint } from "./charts-api.ts";
assert.equal(
  chartsEndpoint(3, "https://alexdwu3.github.io/dance/editor/"),
  "https://alexwu-dance-scores.ample-cod-8725.chatgpt.site/charts?level=3",
);
assert.equal(
  chartsEndpoint(3, "http://localhost:5173/editor/"),
  "https://alexwu-dance-scores.ample-cod-8725.chatgpt.site/charts?level=3",
);
const editorHtml = readFileSync(new URL("./editor/index.html", import.meta.url), "utf8");
const editorSource = readFileSync(new URL("./editor.ts", import.meta.url), "utf8");
assert.match(editorHtml, /id="publish"/);
for(const id of ["history","draft","export","restore"])assert.ok(editorHtml.includes('id="'+id+'"'));
assert.ok(!editorHtml.includes("/admin") && editorHtml.includes('id="passcode"'));
assert.ok(editorSource.includes("/editor-access"));
assert.ok(editorSource.includes("expected: revisions[index]"));
console.log("Editor has server password validation, draft backups, history and version-aware publishing.");

import order from "./level-order.json" with {type:"json"};
assert.deepEqual([...order].sort((a,b)=>a-b),tracks.map((_,i)=>i+1));
assert.deepEqual(order.slice(2,6).map(id=>tracks[id-1].title),
  ["Under Your Spell","claws","On Your Mind","Music and Me"]);

import { fitsClip } from "./game.ts";
assert.ok(fitsClip(29.9,30));
assert.ok(fitsClip(29.85,30));
assert.ok(!fitsClip(29.8,30));
const progressRound = new Round({...song, bpm:120,offset:0,notes:[[4,"UL"],[8,"D"]]});
assert.equal(progressRound.percentage,"0%");
progressRound.hit("U",2);
assert.equal(progressRound.percentage,"33.3%");
progressRound.hit("L",2.12);
assert.equal(progressRound.percentage,"55%");
progressRound.miss(5);
assert.equal(progressRound.percentage,"55%");
progressRound.hit("R",5);
assert.equal(progressRound.percentage,"51.7%");
const seventy = new Round({...song, bpm:120,offset:0,duration:40,notes:Array.from({length:70},(_,i)=>[i+3,"U"])});
for(const [i,n] of seventy.notes.entries()){
  seventy.hit(n.key,n.time);
  if(i===34)assert.equal(seventy.percentage,"50%");
}
assert.equal(seventy.score,70000);
assert.equal(seventy.percentage,"100%");
console.log("Clip tolerance and full-level score percentage passed");
