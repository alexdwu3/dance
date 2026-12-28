import { defineConfig, type Plugin } from "vite";

const published = new Map<number, unknown>();

function chartsStore(): Plugin {
  return {
    name: "dance-charts-store",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        if (url.pathname !== "/charts") return next();
        const level = Number(url.searchParams.get("level"));
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Access-Control-Allow-Origin", "*");
        if (!Number.isInteger(level) || level < 1 || level > 10) {
          res.statusCode = 400;
          res.end("Invalid level");
          return;
        }
        if (req.method === "GET") {
          const chart = published.get(level);
          if (!chart) {
            res.statusCode = 404;
            res.end("No published chart");
            return;
          }
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(chart));
          return;
        }
        if (req.method === "POST") {
          const chunks: Uint8Array[] = [];
          req.on("data", (chunk: Uint8Array) => chunks.push(chunk));
          req.on("end", () => {
            try {
              const text = new TextDecoder().decode(
                chunks.reduce((all, chunk) => {
                  const next = new Uint8Array(all.length + chunk.length);
                  next.set(all);
                  next.set(chunk, all.length);
                  return next;
                }, new Uint8Array()),
              );
              const chart = JSON.parse(text) as {
                level?: number;
                taps?: unknown;
              };
              if (!chart || chart.level !== level || !Array.isArray(chart.taps))
                throw Error();
              published.set(level, chart);
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify(chart));
            } catch {
              res.statusCode = 400;
              res.end("Invalid chart");
            }
          });
          return;
        }
        res.statusCode = 405;
        res.end("Method not allowed");
      });
    },
  };
}

export default defineConfig({
  plugins: [chartsStore()],
  build: {
    rollupOptions: {
      input: { game: "index.html", editor: "editor/index.html" },
    },
  },
});
