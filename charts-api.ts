import type { Chart } from "./chart";
export const SCORES_HOST =
  "https://alexwu-dance-scores.ample-cod-8725.chatgpt.site";
export function chartsEndpoint(level: number, _href?: string) {
  return SCORES_HOST + "/charts?level=" + level;
}
export type Published = {
  level: number;
  revision: number;
  chart: Chart | null;
  arrows: number;
  created: number;
};
export type HistoryData = {
  versions: { id: number; created: number; arrows: number; original: number }[];
  draft: Chart | null;
  updated?: number;
};
export async function readAll(): Promise<Published[]> {
  const res = await fetch(SCORES_HOST + "/charts", {
    cache: "no-store",
    credentials: "omit",
    signal: AbortSignal.timeout(3500),
  });
  if (!res.ok) throw Error("Chart store unavailable");
  const data = await res.json();
  if (!Array.isArray(data)) throw Error("Invalid chart list");
  return data;
}
export async function admin<T = unknown>(
  level: number,
  key: string,
  action: string,
  data: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch(chartsEndpoint(level), {
    method: "POST",
    body: JSON.stringify({ action, key, ...data }),
    headers: { "Content-Type": "text/plain" },
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (res.status === 401) window.dispatchEvent(new Event("editor-expired"));
  const result = await res.json();
  if (!res.ok) throw Error(result.message || "Request failed. Try again.");
  return result;
}
