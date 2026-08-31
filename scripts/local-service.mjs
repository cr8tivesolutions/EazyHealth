import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const service = process.argv[2];
let server;
let stopping = false;

async function stop() {
  if (stopping) return;
  stopping = true;
  const deadline = setTimeout(() => process.exit(0), 4000);
  try {
    if (service === "api" && server) {
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
    } else if (server) await server.close();
  } finally {
    clearTimeout(deadline);
    process.exit(0);
  }
}

// Losing the launcher also stops its children; no stale PID files or broad kills.
process.on("disconnect", stop);
process.on("message", (message) => {
  if (message?.command === "stop") void stop();
});
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

try {
  if (!process.send)
    throw new Error("Start this service with Start EazyHealth.cmd.");
  if (service === "api") {
    ({ server } = await import(
      pathToFileURL(path.join(root, "artifacts/api-server/dist/index.mjs")).href
    ));
    if (!server.listening)
      await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
      });
  } else if (service === "web") {
    const requireWeb = createRequire(
      path.join(root, "artifacts/eazyhealth/package.json"),
    );
    const { createServer } = await import(
      pathToFileURL(requireWeb.resolve("vite")).href
    );
    server = await createServer({
      configFile: path.join(root, "artifacts/eazyhealth/vite.config.ts"),
      mode: "development",
      server: { host: "127.0.0.1", allowedHosts: ["localhost"] },
    });
    await server.listen();
  } else throw new Error("Unknown local service.");
  if (stopping || !process.connected) await stop();
  else process.send({ ready: service });
} catch (error) {
  console.error(error);
  process.exit(1);
}
