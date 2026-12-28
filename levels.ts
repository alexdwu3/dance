import tracks from "./tracks.json";
import featured from "./featured-song.json";
import { buildLevels, fromChart, Round } from "./game";
import { applyChart, type Chart } from "./chart";
import { readAll } from "./charts-api";
const edits = import.meta.glob<Chart>("./charts/level-*.json", {
  eager: true,
  import: "default",
});
export const levels = buildLevels(
  fromChart(featured, featured.audio.url),
  tracks,
).map((song, index) => {
  const chart = edits["./charts/level-" + (index + 1) + ".json"];
  if (!chart) return song;
  try {
    const edited = applyChart(chart, song, index + 1);
    new Round(edited);
    return edited;
  } catch (error) {
    console.warn("Ignoring incompatible chart for level " + (index + 1), error);
    return song;
  }
});
export const originals = levels.slice();
export const revisions = levels.map(() => 0);
export async function loadPublishedCharts() {
  try {
    const rows = await readAll();
    originals.forEach((song, i) => {
      const row = rows.find((r) => r.level === i + 1);
      levels[i] = song;
      revisions[i] = 0;
      if (!row) return;
      try {
        const edited = row.chart ? applyChart(row.chart, song, i + 1) : song;
        new Round(edited);
        levels[i] = edited;
        revisions[i] = row.revision;
      } catch {
        console.warn("Using bundled chart for level", i + 1);
      }
    });
    return true;
  } catch {
    console.warn("Chart service unavailable. Keeping last known charts.");
    return false;
  }
}
