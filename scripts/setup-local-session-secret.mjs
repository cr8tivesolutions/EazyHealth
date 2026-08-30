import { randomBytes } from "node:crypto";
import { appendFile, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const envFile = new URL("../.env.local", import.meta.url);

try {
  const tracked = execFileSync("git", ["ls-files", "--", ".env.local"], { cwd: root, encoding: "utf8", windowsHide: true });
  if (tracked.trim()) throw new Error("Stop: .env.local is tracked by Git. Remove it from tracking before adding secrets.");
  execFileSync("git", ["check-ignore", "-q", ".env.local"], { cwd: root, stdio: "ignore", windowsHide: true });
  const source = await readFile(envFile, "utf8");
  const existing = parseEnv(source).SESSION_SECRET;
  if (existing !== undefined) {
    if (Buffer.byteLength(existing.trim(), "utf8") < 32) {
      throw new Error("An existing SESSION_SECRET is too short. Remove only that setting from your private .env.local, then rerun this script.");
    }
    console.log("An existing session secret is configured; no files changed.");
  } else {
    const newline = source.includes("\r\n") ? "\r\n" : "\n";
    const prefix = source.endsWith("\n") ? "" : newline;
    await appendFile(envFile, `${prefix}SESSION_SECRET=${randomBytes(32).toString("hex")}${newline}`, { encoding: "utf8", mode: 0o600 });
    console.log("A private random session secret was added to ignored .env.local. Its value was not displayed. Restart the API to use it.");
  }
} catch (error) {
  console.error(error instanceof Error && !('code' in error) ? error.message : "Setup stopped. Ensure Git is available and an untracked, ignored .env.local exists. No secret was displayed.");
  process.exitCode = 1;
}
