import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  getPreviewDelivery,
  preparePreviewDelivery,
  saveResetPreview,
  buildResetPreview,
} from "../lib/password-reset-delivery.js";
import { ResetRateLimiter } from "../lib/password-reset-limits.js";

const fake = {
  NODE_ENV: "development",
  HOST: "127.0.0.1",
  PASSWORD_RESET_DELIVERY: "local-preview",
  APP_PUBLIC_URL: "http://localhost:5173/",
  DATABASE_URL: "postgresql://fake:fake@localhost/fake_dev",
  PASSWORD_RESET_PREVIEW_DIR: path.join(
    os.tmpdir(),
    "eazyhealth-unit",
    ".local",
    "password-reset-mail",
  ),
};
afterEach(() => vi.unstubAllEnvs());

describe("Local password-reset delivery boundaries", () => {
  it("accepts only explicitly enabled local preview settings", () => {
    expect(getPreviewDelivery(fake)?.baseUrl).toBe("http://localhost:5173/");
    expect(getPreviewDelivery({})).toBeNull();
  });
  it.each([
    { NODE_ENV: "production" },
    { NODE_ENV: "test" },
    { HOST: "0.0.0.0" },
    { PASSWORD_RESET_DELIVERY: "replit-gmail" },
    { PASSWORD_RESET_DELIVERY: "disabled" },
    { APP_PUBLIC_URL: "https://example.com/" },
    { APP_PUBLIC_URL: "http://localhost/redirect/" },
    { APP_PUBLIC_URL: "http://localhost/?next=https://example.com" },
    { APP_PUBLIC_URL: "http://user:password@localhost/" },
    { DATABASE_URL: "postgres://u:p@database.example.com/dev" },
    { DATABASE_URL: "postgres://localhost/db?host=example.com" },
    { PASSWORD_RESET_PREVIEW_DIR: path.join(os.tmpdir(), "public") },
    { PASSWORD_RESET_PREVIEW_DIR: ".local/password-reset-mail" },
  ])("refuses unsafe or unavailable configuration %j", (override) => {
    expect(getPreviewDelivery({ ...fake, ...override })).toBeNull();
  });
  it("escapes profile text and keeps the reset token in a fragment", () => {
    const html = buildResetPreview(
      {
        name: '<script>alert("x")</script>',
        email: "fake+<tag>@example.test",
        token: "a".repeat(43),
      },
      getPreviewDelivery(fake)!,
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("LOCAL TEST PREVIEW — NOT SENT BY EMAIL");
    expect(html).toContain("#token=");
    expect(html).not.toContain("?token=");
    expect(html).toContain('content="no-referrer"');
    expect(html).toContain("default-src 'none'");
  });
  it("creates a private preview and removes its own capability-check probe", async () => {
    const temporary = await mkdtemp(
      path.join(os.tmpdir(), "eazyhealth-mail-unit-"),
    );
    try {
      for (const [key, value] of Object.entries({
        ...fake,
        PASSWORD_RESET_PREVIEW_DIR: path.join(
          temporary,
          ".local",
          "password-reset-mail",
        ),
      }))
        vi.stubEnv(key, value);
      const delivery = await preparePreviewDelivery();
      expect(delivery).not.toBeNull();
      expect(await readdir(delivery!.directory)).toEqual([]);
      await saveResetPreview(
        {
          name: "Fictional Person",
          email: "fictional@example.test",
          token: "a".repeat(43),
        },
        delivery!,
      );
      const files = await readdir(delivery!.directory);
      expect(files).toHaveLength(1);
      expect(files[0]).toMatch(/\.html$/);
      expect(files[0]).not.toContain("fictional");
      expect(
        await readFile(path.join(delivery!.directory, files[0]!), "utf8"),
      ).toContain("NOT SENT BY EMAIL");
    } finally {
      const target = path.resolve(temporary);
      if (!target.startsWith(path.join(os.tmpdir(), "eazyhealth-mail-unit-")))
        throw new Error("Refusing cleanup outside the test directory");
      await rm(target, { recursive: true, force: true });
    }
  });
});

describe("Bounded reset-attempt limits", () => {
  it("limits a key until the window expires", () => {
    const limiter = new ResetRateLimiter(1000, 5);
    expect(limiter.allow("fictional", 2, 0)).toBe(true);
    expect(limiter.allow("fictional", 2, 100)).toBe(true);
    expect(limiter.allow("fictional", 2, 200)).toBe(false);
    expect(limiter.allow("fictional", 2, 1000)).toBe(true);
  });
  it("does not grow beyond its bounded capacity", () => {
    const limiter = new ResetRateLimiter(1000, 1);
    expect(limiter.allow("one", 1, 0)).toBe(true);
    expect(limiter.allow("two", 1, 0)).toBe(false);
    expect(limiter.allow("two", 1, 1000)).toBe(true);
  });
});
