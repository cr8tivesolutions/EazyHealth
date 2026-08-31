import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { parseEnv } from "node:util";

export const WEBSITE = "http://localhost:5173/";
export const PROTOCOL = "eazyhealth-local-v1";

export class StartupError extends Error {}

export function validateSettings(settings) {
  let database;
  try {
    database = new URL(settings.DATABASE_URL);
  } catch {
    throw new StartupError(
      "The private .env.local file needs a valid DATABASE_URL. Do not paste its contents into chat.",
    );
  }
  if (
    !["postgres:", "postgresql:"].includes(database.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(database.hostname) ||
    database.pathname.length < 2 ||
    database.search ||
    database.hash
  ) {
    throw new StartupError(
      "This launcher only accepts a local PostgreSQL URL without extra connection options. It will not connect to a remote database.",
    );
  }
  if (Buffer.byteLength(settings.SESSION_SECRET ?? "", "utf8") < 32) {
    throw new StartupError(
      "The private session key is missing or too short. See Private configuration in docs/local-development.md; do not share the key.",
    );
  }
  return {
    DATABASE_URL: settings.DATABASE_URL,
    SESSION_SECRET: settings.SESSION_SECRET,
    NODE_ENV: "development",
    LOG_LEVEL: [
      "fatal",
      "error",
      "warn",
      "info",
      "debug",
      "trace",
      "silent",
    ].includes(settings.LOG_LEVEL)
      ? settings.LOG_LEVEL
      : "info",
  };
}

export function readSettings(root) {
  let contents;
  try {
    contents = readFileSync(path.join(root, ".env.local"), "utf8");
  } catch {
    throw new StartupError(
      "The private .env.local file is missing or unreadable. Follow Private configuration in docs/local-development.md first.",
    );
  }
  try {
    const tracked = execFileSync("git", ["ls-files", "--", ".env.local"], {
      cwd: root,
      encoding: "utf8",
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (tracked.trim()) throw new Error("tracked");
    execFileSync("git", ["check-ignore", "-q", ".env.local"], {
      cwd: root,
      windowsHide: true,
      stdio: "ignore",
    });
  } catch {
    throw new StartupError(
      "Cannot confirm that .env.local is excluded from Git. Keep this file private and check your Git installation and ignore rules.",
    );
  }
  let settings;
  try {
    settings = parseEnv(contents);
  } catch {
    throw new StartupError(
      "The private .env.local file could not be read as settings. Check its format locally without sharing it.",
    );
  }
  return validateSettings(settings);
}

// Deliberately exclude inherited credentials, NODE_OPTIONS, and VITE_* settings.
export function serviceEnvironment(service, settings, inherited = process.env) {
  const allowed = new Set([
    "path",
    "systemroot",
    "windir",
    "comspec",
    "pathext",
    "temp",
    "tmp",
    "userprofile",
    "appdata",
    "localappdata",
    "programfiles",
    "programfiles(x86)",
    "programdata",
    "systemdrive",
    "homedrive",
    "homepath",
    "home",
    "lang",
  ]);
  const base = Object.fromEntries(
    Object.entries(inherited).filter(([key]) => allowed.has(key.toLowerCase())),
  );
  base.NODE_ENV = "development";
  base.NO_COLOR = "1";
  if (service === "api")
    return {
      ...base,
      ...settings,
      PORT: "3000",
      HOST: "127.0.0.1",
      PASSWORD_RESET_DELIVERY: "local-preview",
      APP_PUBLIC_URL: WEBSITE,
      PASSWORD_RESET_PREVIEW_DIR: path.resolve(
        import.meta.dirname,
        "..",
        ".local",
        "password-reset-mail",
      ),
    };
  if (service === "web")
    return {
      ...base,
      PORT: "5173",
      BASE_PATH: "/",
      API_PROXY_TARGET: "http://127.0.0.1:3000",
    };
  return base;
}

export function dependencyPaths(root) {
  try {
    const api = createRequire(
      path.join(root, "artifacts/api-server/package.json"),
    );
    const web = createRequire(
      path.join(root, "artifacts/eazyhealth/package.json"),
    );
    const db = createRequire(path.join(root, "lib/db/package.json"));
    api.resolve("esbuild");
    api.resolve("esbuild-plugin-pino");
    return { vite: web.resolve("vite"), pg: db.resolve("pg") };
  } catch {
    throw new StartupError(
      "Some app dependencies are missing. Follow the dependency setup instructions; this launcher does not install packages automatically.",
    );
  }
}

export async function checkDatabase(settings, pgPath) {
  const { Client } = createRequire(import.meta.url)(pgPath);
  const client = new Client({
    connectionString: settings.DATABASE_URL,
    connectionTimeoutMillis: 4000,
    query_timeout: 4000,
    statement_timeout: 4000,
    options: "-c default_transaction_read_only=on",
  });
  client.on("error", () => {});
  try {
    await client.connect();
    const {
      rows: [row],
    } = await client.query(
      "SELECT rolsuper, to_regclass('public.users') IS NOT NULL AS schema_ready FROM pg_roles WHERE rolname = current_user",
    );
    if (!row || row.rolsuper)
      throw new StartupError(
        "Use the local eazyhealth_app database account, not the PostgreSQL administrator account.",
      );
    if (!row.schema_ready)
      throw new StartupError(
        "The local database is reachable but its app tables are missing. Complete the database setup first; startup will not change the schema.",
      );
  } catch (error) {
    if (error instanceof StartupError) throw error;
    if (error.code === "28P01")
      throw new StartupError(
        "PostgreSQL rejected the saved login. Check the database password in .env.local privately.",
      );
    if (error.code === "3D000")
      throw new StartupError(
        "The configured local database does not exist. Complete the database setup first.",
      );
    throw new StartupError(
      "The local database could not be reached or checked. Open Windows Services and confirm postgresql-x64-18 is running, then check the private connection settings.",
    );
  } finally {
    await client.end().catch(() => {});
  }
}

export function pipeName(root) {
  const canonical = realpathSync(root).toLowerCase();
  return `\\\\.\\pipe\\eazyhealth-local-${createHash("sha256").update(canonical).digest("hex").slice(0, 24)}`;
}

export async function controllerRequest(pipe, command = "status") {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(pipe);
    let data = "";
    socket.setTimeout(2000, () =>
      socket.destroy(new Error("Controller timed out")),
    );
    socket.on("connect", () =>
      socket.write(`${JSON.stringify({ protocol: PROTOCOL, command })}\n`),
    );
    socket.on("data", (chunk) => {
      data += chunk;
      if (data.length > 8192)
        socket.destroy(new Error("Invalid controller response"));
      if (!data.includes("\n")) return;
      try {
        const message = JSON.parse(data.split("\n")[0]);
        if (message.protocol !== PROTOCOL) throw new Error("Wrong controller");
        socket.destroy();
        resolve(message);
      } catch (error) {
        socket.destroy(error);
      }
    });
    socket.on("error", (error) => {
      if (["ENOENT", "ECONNREFUSED"].includes(error.code)) resolve(null);
      else
        reject(
          new StartupError(
            "The local launcher could not be contacted. No other programs were stopped.",
          ),
        );
    });
    socket.on("end", () => {
      if (!data.includes("\n"))
        reject(
          new StartupError("The local launcher closed before responding."),
        );
    });
  });
}

export async function assertPortAvailable(port) {
  // Check both Windows localhost address families. Never stop an existing listener.
  for (const host of ["127.0.0.1", "::1"]) {
    const occupied = await new Promise((resolve, reject) => {
      const socket = net.createConnection({ host, port });
      socket.setTimeout(1500, () => socket.destroy(new Error("timeout")));
      socket.on("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.on("error", (error) => {
        if (
          [
            "ECONNREFUSED",
            "EAFNOSUPPORT",
            "ENETUNREACH",
            "EADDRNOTAVAIL",
          ].includes(error.code)
        )
          resolve(false);
        else
          reject(
            new StartupError(
              `Could not check port ${port}. No programs were stopped.`,
            ),
          );
      });
    });
    if (occupied)
      throw new StartupError(
        `Port ${port} is already in use by a program outside this launcher. Close the old app's terminal with Ctrl+C, then try again. Nothing has been stopped.`,
      );
  }
}

export function redact(text, settings) {
  const privateValues = [settings.DATABASE_URL, settings.SESSION_SECRET];
  try {
    const password = new URL(settings.DATABASE_URL).password;
    privateValues.push(password, decodeURIComponent(password));
  } catch {
    /* Invalid settings are handled before services start. */
  }
  for (const value of privateValues
    .filter(Boolean)
    .sort((a, b) => b.length - a.length))
    text = text.split(value).join("[redacted]");
  return text.replace(
    /postgres(?:ql)?:\/\/[^\s"'<>]+/gi,
    "[redacted database URL]",
  );
}
