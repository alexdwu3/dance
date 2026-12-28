import fs from "node:fs";
import { createHash } from "node:crypto";
const { buildLevels, Round, fromChart } = await import(
  process.cwd() + "/game.ts"
);
const { applyChart, clean } = await import(process.cwd() + "/chart.ts");
const read = (f) => JSON.parse(fs.readFileSync(f));
const catalog = buildLevels(
  fromChart(read("featured-song.json")),
  read("tracks.json"),
).map((s, i) => {
  const path = "charts/level-" + (i + 1) + ".json";
  if (fs.existsSync(path)) s = applyChart(read(path), s, i + 1);
  const taps = clean(new Round(s).notes, s.duration);
  const signature = createHash("sha256")
    .update(JSON.stringify(taps.map((t) => [t.time, t.key]).sort()))
    .digest("hex");
  return {
    title: s.title,
    artist: s.artist,
    duration: s.duration,
    count: taps.length,
    signature,
  };
});
console.log(JSON.stringify(catalog, null, 2));
