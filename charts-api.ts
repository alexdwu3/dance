import type { Chart } from "./chart";

export const SCORES_HOST =
  "https://alexwu-dance-scores.ample-cod-8725.chatgpt.site";

export function chartsEndpoint(level: number, href = globalThis.location?.href) {
  if (import.meta.env?.DEV && href)
    return new URL("/charts?level=" + level, new URL(href).origin).href;
  return SCORES_HOST + "/charts?level=" + level;
}

export async function readPublishedChart(
  level: number,
  href?: string,
): Promise<Chart | undefined> {
  const response = await fetch(chartsEndpoint(level, href), {
    signal: AbortSignal.timeout(5500),
    credentials: "omit",
    cache: "no-store",
  });
  if (response.status === 404) return;
  if (!response.ok) throw Error("Published charts are unavailable.");
  return (await response.json()) as Chart;
}

export async function publishChart(chart: Chart, href?: string) {
  const response = await fetch(chartsEndpoint(chart.level, href), {
    method: "POST",
    body: JSON.stringify(chart),
    headers: { "Content-Type": "text/plain" },
    signal: AbortSignal.timeout(5500),
    credentials: "omit",
  });
  if (!response.ok) throw Error("Publish failed.");
  const saved = await readPublishedChart(chart.level, href);
  if (
    !saved ||
    saved.level !== chart.level ||
    saved.title !== chart.title ||
    saved.artist !== chart.artist ||
    saved.duration !== chart.duration ||
    saved.bpm !== chart.bpm ||
    saved.offset !== chart.offset ||
    JSON.stringify(saved.taps) !== JSON.stringify(chart.taps)
  )
    throw Error("Publish failed.");
  return saved;
}
