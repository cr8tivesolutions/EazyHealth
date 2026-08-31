import { fork, spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import {
  WEBSITE,
  PROTOCOL,
  StartupError,
  readSettings,
  serviceEnvironment,
  dependencyPaths,
  checkDatabase,
  pipeName,
  controllerRequest,
  assertPortAvailable,
  redact,
} from "./local-startup.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pipe = pipeName(root);
const args = new Set(process.argv.slice(2));
const children = new Set();
const logs = [];
const sockets = new Set();
let controller;
let state = "starting";
let shutdown;
let input;
let settings;

function openWebsite() {
  // A fixed URL, with no credentials or user-controlled shell input.
  const child = spawn(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-WindowStyle",
      "Hidden",
      "-Command",
      `Start-Process '${WEBSITE}'`,
    ],
    {
      windowsHide: true,
      stdio: "ignore",
      env: serviceEnvironment("build", {}),
    },
  );
  child.on("error", () => console.log(`Open ${WEBSITE} in your browser.`));
  child.on("exit", (code) => {
    if (code) console.log(`Open ${WEBSITE} in your browser.`);
  });
}

function capture(child, label) {
  const file = path.join(root, ".local", `startup-${label}.log`);
  const log = createWriteStream(file, { flags: "w" });
  logs.push(log);
  log.on("error", () =>
    console.error(`Could not save the ${label} startup log.`),
  );
  for (const stream of [child.stdout, child.stderr]) {
    const lines = createInterface({ input: stream });
    lines.on("line", (line) => log.write(`${redact(line, settings)}\n`));
  }
}

function track(child) {
  children.add(child);
  child.once("close", () => {
    child.launcherClosed = true;
    children.delete(child);
  });
  return child;
}

async function stopChild(child) {
  if (child.launcherClosed) return;
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.kill();
      resolve();
    }, 5500);
    child.once("close", () => {
      clearTimeout(timer);
      resolve();
    });
    if (child.connected) child.send({ command: "stop" }, () => {});
    else child.kill();
  });
}

function stop(code = 0) {
  if (shutdown) return shutdown;
  state = "stopping";
  shutdown = (async () => {
    input?.close();
    process.stdin.pause();
    await Promise.all([...children].map(stopChild));
    if (controller?.listening) {
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => controller.close(resolve));
    }
    await Promise.all(
      logs.map(
        (log) =>
          new Promise((resolve) => {
            if (log.destroyed) resolve();
            else log.end(resolve);
          }),
      ),
    );
    // Windows can keep a pending console/pipe read alive after readline closes.
    // Exit only after our children, controller and diagnostic files are closed.
    process.stdout.write(
      "EazyHealth stopped. PostgreSQL and your saved data were left unchanged.\n",
      () => process.exit(code),
    );
  })();
  return shutdown;
}

function installStopHandlers() {
  process.once("SIGINT", () => void stop());
  process.once("SIGTERM", () => void stop());
  input = createInterface({ input: process.stdin });
  input.on("line", (line) => {
    if (line.trim().toLowerCase() === "q") void stop();
  });
}

async function ownController() {
  controller = net.createServer((socket) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
    socket.on("error", () => {});
    socket.setTimeout(2000, () => socket.destroy());
    let data = "";
    socket.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1024) return socket.destroy();
      if (!data.includes("\n")) return;
      let request;
      try {
        request = JSON.parse(data.split("\n")[0]);
      } catch {
        return socket.destroy();
      }
      if (
        request.protocol !== PROTOCOL ||
        !["status", "stop"].includes(request.command)
      )
        return socket.destroy();
      socket.end(
        `${JSON.stringify({ protocol: PROTOCOL, state, pids: [...children].map((child) => child.pid), url: WEBSITE })}\n`,
        () => {
          if (request.command === "stop") void stop();
        },
      );
    });
  });
  try {
    await new Promise((resolve, reject) => {
      controller.once("error", reject);
      controller.listen(pipe, resolve);
    });
    return true;
  } catch (error) {
    if (error.code !== "EADDRINUSE")
      throw new StartupError(
        "Could not create the local launcher session. No app services were started.",
      );
    const existing = await controllerRequest(pipe);
    if (!existing)
      throw new StartupError(
        "Another launcher just closed. Please try Start EazyHealth again.",
      );
    console.log(
      `EazyHealth is already ${existing.state}. Use the original launcher window.`,
    );
    if (existing.state === "ready" && !args.has("--no-open")) openWebsite();
    return false;
  }
}

async function buildApi() {
  if (state === "stopping") return;
  const child = track(
    spawn(
      process.execPath,
      [path.join(root, "artifacts/api-server/build.mjs")],
      {
        cwd: root,
        env: serviceEnvironment("build", settings),
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      },
    ),
  );
  capture(child, "build");
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill();
      reject(
        new StartupError(
          "The app build timed out. See .local/startup-build.log.",
        ),
      );
    }, 60000);
    child.once("error", () => {
      clearTimeout(timeout);
      reject(
        new StartupError(
          "The app build could not start. See .local/startup-build.log.",
        ),
      );
    });
    child.once("exit", (code) => {
      clearTimeout(timeout);
      code === 0
        ? resolve()
        : reject(
            new StartupError(
              "The app build did not finish. See .local/startup-build.log.",
            ),
          );
    });
  });
}

async function startService(label) {
  if (state === "stopping") return;
  const child = track(
    fork(path.join(root, "scripts/local-service.mjs"), [label], {
      cwd: root,
      env: serviceEnvironment(label, settings),
      windowsHide: true,
      execArgv: ["--enable-source-maps"],
      stdio: ["ignore", "pipe", "pipe", "ipc"],
    }),
  );
  capture(child, label);
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () =>
        reject(
          new StartupError(
            `The ${label} service did not become ready. See .local/startup-${label}.log.`,
          ),
        ),
      30000,
    );
    child.once("error", () => {
      clearTimeout(timeout);
      reject(
        new StartupError(
          `Could not start the ${label} service. See .local/startup-${label}.log.`,
        ),
      );
    });
    child.on("message", (message) => {
      if (message?.ready === label) {
        clearTimeout(timeout);
        resolve();
      }
    });
    child.once("exit", () => {
      clearTimeout(timeout);
      const error = new StartupError(
        `The ${label} service stopped. See .local/startup-${label}.log.`,
      );
      reject(error);
      if (state === "ready") {
        console.error(error.message);
        void stop(1);
      }
    });
  });
}

async function verifyWebsite() {
  for (const port of [3000, 5173]) {
    const response = await fetch(`http://127.0.0.1:${port}/api/healthz`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok || (await response.json()).status !== "ok")
      throw new Error("Unhealthy API or proxy");
  }
  const response = await fetch("http://127.0.0.1:5173/", {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || !(await response.text()).includes('id="root"'))
    throw new Error("Website not ready");
}

async function main() {
  if (
    [...args].some(
      (arg) =>
        !["--check", "--stop", "--status", "--no-open", "--help"].includes(arg),
    ) ||
    ["--check", "--stop", "--status", "--help"].filter((arg) => args.has(arg))
      .length > 1
  ) {
    throw new StartupError(
      "Unknown or conflicting option. Run node scripts/start-local.mjs --help.",
    );
  }
  if (args.has("--help")) {
    console.log(
      "Double-click Start EazyHealth.cmd to start; Stop EazyHealth.cmd to stop.\nOptions: --check (read-only setup check), --status, --stop, --no-open (skip browser).",
    );
    return;
  }
  if (
    process.platform !== "win32" ||
    Number(process.versions.node.split(".")[0]) < 24
  )
    throw new StartupError("This Windows launcher needs Node.js 24 or newer.");
  if (args.has("--status") || args.has("--stop")) {
    const current = await controllerRequest(
      pipe,
      args.has("--stop") ? "stop" : "status",
    );
    if (!current) {
      console.log(
        "No launcher-owned EazyHealth session is running. Manually started programs were left alone.",
      );
      return;
    }
    if (args.has("--status")) {
      console.log(JSON.stringify(current));
      return;
    }
    console.log("Stopping the EazyHealth launcher session...");
    for (let attempt = 0; attempt < 40; attempt++) {
      await delay(250);
      if (!(await controllerRequest(pipe))) {
        console.log("EazyHealth stopped. Your database was left running.");
        return;
      }
    }
    throw new StartupError(
      "Shutdown is taking longer than expected. Check the original launcher window.",
    );
  }
  if (!args.has("--check")) {
    if (!(await ownController())) return;
    installStopHandlers();
  }
  console.log(
    "EazyHealth local startup\nChecking private settings and installed tools...",
  );
  settings = readSettings(root);
  const dependencies = dependencyPaths(root);
  console.log("Checking the local database (read-only)...");
  await checkDatabase(settings, dependencies.pg);
  if (state === "stopping") return;
  if (args.has("--check")) {
    console.log(
      "Setup checks passed. No app services started and no data changed.",
    );
    return;
  }
  await assertPortAvailable(3000);
  await assertPortAvailable(5173);
  if (state === "stopping") return;
  await mkdir(path.join(root, ".local"), { recursive: true });
  if (state === "stopping") return;
  console.log("Preparing the app...");
  await buildApi();
  if (state === "stopping") return;
  console.log("Starting the API...");
  await startService("api");
  if (state === "stopping") return;
  console.log("Starting the website...");
  await startService("web");
  if (state === "stopping") return;
  try {
    await verifyWebsite();
  } catch {
    throw new StartupError(
      "The website or API connection did not pass its startup check. See .local/startup-api.log and .local/startup-web.log.",
    );
  }
  if (state === "stopping") return;
  state = "ready";
  console.log(
    `\nReady: ${WEBSITE}\nKeep this window open. Press Ctrl+C or type Q then Enter to stop.\nYou can also double-click Stop EazyHealth.cmd. Use fictional test data only.`,
  );
  if (!args.has("--no-open")) openWebsite();
}

main().catch(async (error) => {
  if (state === "stopping") return;
  console.error(
    `\n${error instanceof StartupError ? error.message : "Startup could not finish. Check the local startup logs or ask for help; do not share private settings."}`,
  );
  await stop(1);
});
