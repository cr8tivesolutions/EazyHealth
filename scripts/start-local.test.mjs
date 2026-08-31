import assert from "node:assert/strict";
import { mkdtempSync, rmdirSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  PROTOCOL,
  StartupError,
  validateSettings,
  readSettings,
  serviceEnvironment,
  dependencyPaths,
  pipeName,
  controllerRequest,
  assertPortAvailable,
  redact,
} from "./local-startup.mjs";

// Deliberately fictional credentials; these tests never contact a database.
const settings = {
  DATABASE_URL:
    "postgresql://fake_user:fake%21password@127.0.0.1:5432/fake_dev",
  SESSION_SECRET: "fictional-key-for-unit-tests-only-".repeat(2),
  LOG_LEVEL: "info",
};
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const launcher = path.join(root, "scripts/start-local.mjs");

test("accepts a valid local configuration and forces development mode", () => {
  const config = validateSettings({
    ...settings,
    NODE_ENV: "production",
    OTHER_SECRET: "not included",
  });
  assert.equal(config.NODE_ENV, "development");
  assert.equal(config.OTHER_SECRET, undefined);
});

for (const [label, url] of [
  ["missing", undefined],
  ["malformed", "not-a-connection"],
  ["remote", "postgresql://u:p@database.example.com/db"],
  ["wrong protocol", "https://localhost/db"],
  ["missing database", "postgresql://localhost/"],
  [
    "query host override",
    "postgresql://localhost/db?host=database.example.com",
  ],
  ["fragment", "postgresql://localhost/db#unexpected"],
]) {
  test(`refuses a ${label} database URL without revealing it`, () => {
    assert.throws(
      () => validateSettings({ ...settings, DATABASE_URL: url }),
      (error) =>
        error instanceof StartupError &&
        !error.message.includes(settings.SESSION_SECRET) &&
        (!url || !error.message.includes(url)),
    );
  });
}

test("accepts IPv6 loopback and defaults invalid log levels", () => {
  assert.equal(
    validateSettings({
      ...settings,
      DATABASE_URL: "postgres://u:p@[::1]/fake_dev",
      LOG_LEVEL: "arbitrary",
    }).LOG_LEVEL,
    "info",
  );
});

for (const key of [undefined, "", "too-short"]) {
  test(`refuses an absent or weak session key (${key?.length ?? "missing"})`, () => {
    assert.throws(
      () => validateSettings({ ...settings, SESSION_SECRET: key }),
      /session key/,
    );
  });
}

test("frontend and build environment exclude private and inherited settings", () => {
  const inherited = {
    Path: "test-path",
    SystemRoot: "C:\\Windows",
    DATABASE_URL: "inherited-secret",
    VITE_PASSWORD: "never-client-side",
    SESSION_SECRET: "inherited-key",
    NODE_OPTIONS: "--inspect",
    REPL_ID: "remote",
    PORT: "9999",
  };
  for (const service of ["web", "build"]) {
    const env = serviceEnvironment(
      service,
      validateSettings(settings),
      inherited,
    );
    assert.equal(env.Path, inherited.Path);
    for (const key of [
      "DATABASE_URL",
      "SESSION_SECRET",
      "VITE_PASSWORD",
      "NODE_OPTIONS",
      "REPL_ID",
    ])
      assert.equal(env[key], undefined);
  }
  const web = serviceEnvironment("web", settings, inherited);
  assert.equal(web.PORT, "5173");
  assert.equal(web.BASE_PATH, "/");
  assert.equal(web.API_PROXY_TARGET, "http://127.0.0.1:3000");
});

test("only API receives validated private settings and a loopback listener", () => {
  const api = serviceEnvironment("api", validateSettings(settings), {});
  assert.equal(api.DATABASE_URL, settings.DATABASE_URL);
  assert.equal(api.SESSION_SECRET, settings.SESSION_SECRET);
  assert.equal(api.HOST, "127.0.0.1");
  assert.equal(api.PORT, "3000");
  assert.equal(api.PASSWORD_RESET_DELIVERY, "local-preview");
  assert.equal(api.APP_PUBLIC_URL, "http://localhost:5173/");
  assert.equal(
    path.basename(api.PASSWORD_RESET_PREVIEW_DIR),
    "password-reset-mail",
  );
  for (const service of ["web", "build"]) {
    const env = serviceEnvironment(service, validateSettings(settings), {});
    assert.equal(env.PASSWORD_RESET_PREVIEW_DIR, undefined);
    assert.equal(env.PASSWORD_RESET_DELIVERY, undefined);
  }
});

test("diagnostics redact URLs, encoded passwords, decoded passwords, and signing keys", () => {
  const text = [
    settings.DATABASE_URL,
    settings.SESSION_SECRET,
    "fake%21password",
    "fake!password",
    "postgres://other:secret@localhost/other",
  ].join("\n");
  const output = redact(text, settings);
  for (const value of [
    settings.DATABASE_URL,
    settings.SESSION_SECRET,
    "fake%21password",
    "fake!password",
    "other:secret",
  ])
    assert.ok(!output.includes(value));
  assert.match(output, /redacted/);
});

test("missing settings and dependencies give clear errors, including paths with spaces", () => {
  const temp = mkdtempSync(path.join(os.tmpdir(), "eazyhealth startup test "));
  try {
    assert.throws(() => readSettings(temp), /missing or unreadable/);
    assert.throws(() => dependencyPaths(temp), /dependencies are missing/);
    assert.equal(pipeName(temp), pipeName(path.join(temp, ".")));
    assert.notEqual(pipeName(temp), pipeName(root));
  } finally {
    rmdirSync(temp);
  }
});

test("an occupied port is reported without stopping its listener", async () => {
  const server = net.createServer((socket) => socket.end());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  try {
    await assert.rejects(assertPortAvailable(port), /already in use/);
    assert.equal(server.listening, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  await assertPortAvailable(port);
});

test("controller protocol reports status and safely handles missing sessions", async () => {
  if (process.platform !== "win32") return;
  const pipe = `${pipeName(root)}-test-${process.pid}`;
  assert.equal(await controllerRequest(pipe), null);
  const server = net.createServer((socket) => {
    socket.once("data", (chunk) => {
      const request = JSON.parse(chunk.toString());
      assert.equal(request.command, "status");
      socket.end(`${JSON.stringify({ protocol: PROTOCOL, state: "ready" })}\n`);
    });
  });
  await new Promise((resolve) => server.listen(pipe, resolve));
  try {
    assert.equal((await controllerRequest(pipe)).state, "ready");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("an unrelated controller is not treated as an EazyHealth session", async () => {
  if (process.platform !== "win32") return;
  const pipe = `${pipeName(root)}-wrong-${process.pid}`;
  const server = net.createServer((socket) =>
    socket.once("data", () => socket.end('{"protocol":"unrelated"}\n')),
  );
  await new Promise((resolve) => server.listen(pipe, resolve));
  try {
    await assert.rejects(controllerRequest(pipe), /could not be contacted/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("help works from another folder without reading private settings", () => {
  const result = spawnSync(process.execPath, [launcher, "--help"], {
    cwd: os.tmpdir(),
    encoding: "utf8",
    windowsHide: true,
  });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Double-click/);
});

test("unknown and conflicting options stop before startup", () => {
  for (const args of [["--invalid"], ["--check", "--stop"]]) {
    const result = spawnSync(process.execPath, [launcher, ...args], {
      cwd: os.tmpdir(),
      encoding: "utf8",
      windowsHide: true,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unknown or conflicting/);
    assert.ok(!result.stdout.includes("Checking private settings"));
  }
});
