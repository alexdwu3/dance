import tracks from "./tracks.json";
import featured from "./featured-song.json";
import { buildLevels, fromChart, Round } from "./game";
import { applyChart, type Chart } from "./chart";
import { readPublishedChart } from "./charts-api";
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
export async function loadPublishedCharts() {
  await Promise.all(
    levels.map(async (song, index) => {
      try {
        const chart = await readPublishedChart(index + 1);
        if (!chart) return;
        const edited = applyChart(chart, song, index + 1);
        new Round(edited);
        levels[index] = edited;
      } catch (error) {
        console.warn(
          "Ignoring published chart for level " + (index + 1),
          error,
        );
      }
    }),
  );
}
