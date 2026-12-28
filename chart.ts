import type { Song } from "./game";
export type Tap = { time: number; key: string };
export type Chart = {
  level: number;
  title: string;
  artist: string;
  duration: number;
  bpm: number;
  offset: number;
  taps: Tap[];
};
export function snap(
  time: number,
  bpm: number,
  offset: number,
  division: number,
) {
  if (!division) return time;
  const step = 60 / bpm / division;
  return offset + Math.round((time - offset) / step) * step;
}
export function clean(taps: Tap[], duration: number) {
  const seen = new Set<string>();
  return taps
    .map(({ time, key }) => ({
      time: Math.round(time * 1000000) / 1000000,
      key,
    }))
    .filter(({ time, key }) => {
      const id = time + key;
      if (
        time < 1 ||
        time > duration - 0.4 ||
        !Number.isFinite(time) ||
        !/^[ULRD]$/.test(key) ||
        seen.has(id)
      )
        return false;
      seen.add(id);
      return true;
    })
    .sort((a, b) => a.time - b.time);
}
export function readChart(input: Chart, base: Song, level: number): Chart {
  if (
    input.level !== level ||
    input.title !== base.title ||
    input.artist !== base.artist ||
    input.duration !== base.duration
  )
    throw Error("Select the matching level and track first.");
  const { bpm, offset, taps } = input;
  if (
    !Number.isFinite(bpm) ||
    bpm < 40 ||
    bpm > 300 ||
    !Number.isFinite(offset) ||
    Math.abs(offset) > base.duration ||
    !Array.isArray(taps) ||
    taps.length > 1000 ||
    taps.some(
      (t) => !t || !Number.isFinite(t.time) || typeof t.key !== "string",
    ) ||
    clean(taps, base.duration).length !== taps.length
  )
    throw Error("Check the tempo, note times and duplicate arrows.");
  return {
    level,
    title: base.title,
    artist: base.artist,
    duration: base.duration,
    bpm,
    offset,
    taps: clean(taps, base.duration),
  };
}
export function applyChart(input: Chart, base: Song, level: number): Song {
  const { bpm, offset, taps } = readChart(input, base, level);
  if (!taps.length) throw Error("Add an arrow first.");
  const grouped = new Map<number, string>();
  for (const { time, key } of taps)
    grouped.set(time, (grouped.get(time) ?? "") + key);
  return {
    ...base,
    bpm,
    offset,
    notes: Array.from(grouped, ([time, keys]) => [
      ((time - offset) * bpm) / 60,
      keys,
    ]),
  };
}
