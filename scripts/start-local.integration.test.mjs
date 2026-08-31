// Explicit opt-in: this starts/stops local app processes, rebuilds the API,
// and performs read-only DB preflight checks. It never creates test accounts.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import {
  assertPortAvailable,
  controllerRequest,
  pipeName,
} from "./local-startup.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const launcher = path.join(root, "scripts/start-local.mjs");
const pipe = pipeName(root);

function run(args, { wrapper = false } = {}) {
  const child = spawn(
    wrapper ? "cmd.exe" : process.execPath,
    wrapper
      ? [
          "/d",
          "/s",
          "/c",
          `""${path.join(root, "Start EazyHealth.cmd")}" ${args.join(" ")}"`,
        ]
      : [launcher, ...args],
    {
      cwd: os.tmpdir(),
      windowsHide: true,
      windowsVerbatimArguments: wrapper,
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    output += chunk;
  });
  const closed = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve(code));
  });
  return { child, closed, output: () => output };
}

async function waitUntil(condition, message, timeout = 30000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await condition()) return;
    await delay(150);
  }
  assert.fail(message);
}

async function waitReady(session) {
  await waitUntil(async () => {
    if (session.child.exitCode !== null)
      assert.fail(`Launcher exited before ready: ${session.output()}`);
    return (await controllerRequest(pipe))?.state === "ready";
  }, "Launcher did not become ready");
}

async function waitStopped() {
  await waitUntil(
    async () => (await controllerRequest(pipe)) === null,
    "Launcher did not stop",
  );
  await waitUntil(async () => {
    try {
      await assertPortAvailable(3000);
      await assertPortAvailable(5173);
      return true;
    } catch {
      return false;
    }
  }, "An owned app port was left occupied");
}

test(
  "Windows local launcher lifecycle (read-only database checks)",
  { timeout: 180000 },
  async (t) => {
    assert.equal(process.platform, "win32");
    assert.equal(
      await controllerRequest(pipe),
      null,
      "Stop your launcher session before running lifecycle tests.",
    );
    await assertPortAvailable(3000);
    await assertPortAvailable(5173);
    let session;
    async function step(name, action) {
      let failure;
      await t.test(name, async () => {
        try {
          await action();
        } catch (error) {
          failure = error;
          throw error;
        }
      });
      // Stop at the first broken boundary instead of producing cascading failures.
      if (failure) throw failure;
    }
    try {
      await step(
        "Start file works from another folder and reaches ready",
        async () => {
          session = run(["--no-open"], { wrapper: true });
          await waitReady(session);
          assert.match(session.output(), /Ready:/);
        },
      );
      await step(
        "repeat launch preserves the same two owned service processes",
        async () => {
          const before = await controllerRequest(pipe);
          assert.equal(before.pids.length, 2);
          const duplicate = run(["--no-open"], { wrapper: true });
          assert.equal(await duplicate.closed, 0);
          assert.match(duplicate.output(), /already ready/);
          assert.deepEqual((await controllerRequest(pipe)).pids, before.pids);
        },
      );
      await step(
        "Q in the original startup window stops both services",
        async () => {
          session.child.stdin.write("q\n");
          assert.equal(
            await Promise.race([
              session.closed,
              delay(10000).then(() => {
                throw new Error("The startup window stayed open after Q");
              }),
            ]),
            0,
          );
          await waitStopped();
        },
      );
      await step(
        "Stop file stops a fresh launcher session; repeat stop is harmless",
        async () => {
          session = run(["--no-open"]);
          await waitReady(session);
          const stop = spawn(
            "cmd.exe",
            ["/d", "/s", "/c", `""${path.join(root, "Stop EazyHealth.cmd")}""`],
            {
              cwd: os.tmpdir(),
              windowsHide: true,
              windowsVerbatimArguments: true,
              stdio: "ignore",
            },
          );
          assert.equal(
            await new Promise((resolve) => stop.once("close", resolve)),
            0,
          );
          assert.equal(await session.closed, 0);
          await waitStopped();
          const again = run(["--stop"]);
          assert.equal(await again.closed, 0);
          assert.match(again.output(), /No launcher-owned/);
        },
      );
      await step(
        "closing the parent abruptly does not orphan its app processes",
        async () => {
          session = run(["--no-open"]);
          await waitReady(session);
          // This exact handle belongs to the test; never kill unrelated Node processes.
          session.child.kill();
          await session.closed;
          await waitStopped();
        },
      );
      await step("an unrelated occupied port is left untouched", async () => {
        const unrelated = net.createServer((socket) => socket.end());
        await new Promise((resolve) =>
          unrelated.listen(3000, "127.0.0.1", resolve),
        );
        try {
          const refused = run(["--no-open"]);
          assert.equal(await refused.closed, 1);
          assert.match(refused.output(), /Port 3000 is already in use/);
          assert.equal(unrelated.listening, true);
          assert.equal(await controllerRequest(pipe), null);
        } finally {
          await new Promise((resolve) => unrelated.close(resolve));
        }
      });
      await step(
        "PostgreSQL remains reachable after all stop/failure tests",
        async () => {
          const check = run(["--check"]);
          assert.equal(await check.closed, 0);
          assert.match(check.output(), /Setup checks passed/);
        },
      );
    } finally {
      // Precondition established there was no user-owned session; only stop this test's session.
      if (await controllerRequest(pipe)) await controllerRequest(pipe, "stop");
      if (
        session?.child.exitCode === null &&
        session?.child.signalCode === null
      ) {
        await Promise.race([session.closed, delay(7000)]);
        if (
          session.child.exitCode === null &&
          session.child.signalCode === null
        )
          session.child.kill();
      }
    }
  },
);
