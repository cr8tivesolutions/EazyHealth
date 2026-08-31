import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { db, pool, usersTable, passwordResetTokensTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import app from "../app.js";
import { hashResetToken } from "../agents/passwordReset/PasswordResetAgent.js";
import { OrchestratorService } from "../orchestrator/OrchestratorService.js";
import * as delivery from "../lib/password-reset-delivery.js";
import { logger } from "../lib/logger.js";

const fixtureIds: number[] = [];
const beforePassword = "Fictional-before-password-123";
const afterPassword = "Fictional-after-password-456";
let temporary: string;
let previewDirectory: string;
let originalUsers: Array<{ id: number; passwordHash: string }>;

async function makeAccount() {
  const email = `recovery-${randomUUID()}@example.test`;
  const response = await request(app)
    .post("/api/auth/register")
    .send({ name: "Fictional recovery test", email, password: beforePassword })
    .expect(201);
  fixtureIds.push(response.body.user.id);
  return {
    id: response.body.user.id as number,
    email,
    session: response.body.token as string,
  };
}
async function listPreviews() {
  return (await readdir(previewDirectory).catch(() => [])).filter((name) =>
    name.endsWith(".html"),
  );
}
async function requestLink(account: { email: string }) {
  const before = new Set(await listPreviews());
  const response = await request(app)
    .post("/api/auth/forgot-password")
    .set("Host", "untrusted.example")
    .send({ email: account.email })
    .expect(200);
  const added = (await listPreviews()).filter((name) => !before.has(name));
  expect(added).toHaveLength(1);
  const html = await readFile(path.join(previewDirectory, added[0]!), "utf8");
  const link = html.match(/href="([^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
  const url = new URL(link!);
  expect(url.origin).toBe("http://localhost:5173");
  const token = new URLSearchParams(url.hash.slice(1)).get("token")!;
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(JSON.stringify(response.body).includes(token)).toBe(false);
  expect(response.headers["cache-control"]).toBe("no-store");
  return { token, response };
}
const confirm = (token: string, password = afterPassword) =>
  request(app).post("/api/auth/reset-password").send({ token, password });
const login = (email: string, password: string) =>
  request(app).post("/api/auth/login").send({ email, password });

beforeAll(async () => {
  const target = new URL(process.env.DATABASE_URL!);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(target.hostname) ||
    target.pathname !== "/eazyhealth_dev" ||
    target.username !== "eazyhealth_app"
  )
    throw new Error(
      "Recovery tests require the explicitly configured local development database and app role",
    );
  const {
    rows: [identity],
  } = await pool.query(
    "SELECT rolsuper FROM pg_roles WHERE rolname = current_user",
  );
  if (identity.rolsuper)
    throw new Error("Recovery tests refuse an administrator database role");
  originalUsers = await db
    .select({ id: usersTable.id, passwordHash: usersTable.passwordHash })
    .from(usersTable);
  temporary = await mkdtemp(
    path.join(os.tmpdir(), "eazyhealth-recovery-test-"),
  );
  previewDirectory = path.join(temporary, ".local", "password-reset-mail");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("HOST", "127.0.0.1");
  vi.stubEnv("PASSWORD_RESET_DELIVERY", "local-preview");
  vi.stubEnv("APP_PUBLIC_URL", "http://localhost:5173/");
  vi.stubEnv("PASSWORD_RESET_PREVIEW_DIR", previewDirectory);
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  try {
    if (fixtureIds.length)
      await db.delete(usersTable).where(inArray(usersTable.id, fixtureIds));
    if (originalUsers) {
      const after = await db
        .select({ id: usersTable.id, passwordHash: usersTable.passwordHash })
        .from(usersTable);
      // Only report a boolean on failure; never put existing password hashes in test output.
      expect(
        after.length === originalUsers.length &&
          originalUsers.every((old) =>
            after.some(
              (current) =>
                current.id === old.id &&
                current.passwordHash === old.passwordHash,
            ),
          ),
      ).toBe(true);
    }
  } finally {
    vi.unstubAllEnvs();
    await pool.end();
    if (temporary) {
      const target = path.resolve(temporary);
      if (
        !target.startsWith(path.join(os.tmpdir(), "eazyhealth-recovery-test-"))
      )
        throw new Error(
          "Refusing cleanup outside the owned recovery-test directory",
        );
      await rm(target, { recursive: true, force: true });
    }
  }
});

describe("Self-service recovery on the local database", () => {
  it("resets a fictional account, accepts the new password, and revokes old sign-ins", async () => {
    const account = await makeAccount();
    const { token } = await requestLink({ email: account.email.toUpperCase() });
    await login(account.email, beforePassword).expect(200);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${account.session}`)
      .expect(200);
    const [stored] = await db
      .select()
      .from(passwordResetTokensTable)
      .where(eq(passwordResetTokensTable.userId, account.id));
    expect(stored!.tokenHash === token).toBe(false);
    expect(stored!.tokenHash === hashResetToken(token)).toBe(true);
    await confirm(token).expect(200);
    await login(account.email, beforePassword).expect(401);
    const signedIn = await login(account.email, afterPassword).expect(200);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${account.session}`)
      .expect(401);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${signedIn.body.token}`)
      .expect(200);
  });
  it("uses the same acknowledgement for known and unknown addresses", async () => {
    const account = await makeAccount();
    const known = await requestLink(account);
    const count = (await listPreviews()).length;
    const unknown = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: `missing-${randomUUID()}@example.test` })
      .expect(200);
    expect(unknown.body).toEqual(known.response.body);
    expect(unknown.body.message).toContain("not email delivery");
    expect((await listPreviews()).length).toBe(count);
  });
  it("reports unavailable delivery consistently and leaves the password and tokens unchanged", async () => {
    const account = await makeAccount();
    vi.spyOn(delivery, "preparePreviewDelivery").mockResolvedValue(null);
    const known = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: account.email })
      .expect(503);
    const unknown = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: `missing-${randomUUID()}@example.test` })
      .expect(503);
    expect(known.body).toEqual(unknown.body);
    expect(known.body.error).toContain("unavailable");
    expect(
      await db
        .select()
        .from(passwordResetTokensTable)
        .where(eq(passwordResetTokensTable.userId, account.id)),
    ).toHaveLength(0);
    await login(account.email, beforePassword).expect(200);
  });
  it("rejects an expired link without changing the password", async () => {
    const account = await makeAccount();
    const { token } = await requestLink(account);
    await db
      .update(passwordResetTokensTable)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(passwordResetTokensTable.tokenHash, hashResetToken(token)));
    await confirm(token).expect(400);
    await login(account.email, beforePassword).expect(200);
  });
  it("consumes a link exactly once, even with simultaneous requests", async () => {
    const account = await makeAccount();
    const { token } = await requestLink(account);
    const passwords = [afterPassword, "Fictional-concurrent-password-789"];
    const results = await Promise.all(
      passwords.map((password) => confirm(token, password)),
    );
    expect(results.map((result) => result.status).sort()).toEqual([200, 400]);
    await login(
      account.email,
      passwords[results.findIndex((result) => result.status === 200)]!,
    ).expect(200);
    await confirm(token).expect(400);
  });
  it("invalidates an older link when a new link is requested", async () => {
    const account = await makeAccount();
    const first = await requestLink(account);
    const second = await requestLink(account);
    await confirm(first.token).expect(400);
    await confirm(second.token).expect(200);
  });
  it("invalidates existing links and sessions after an administrator reset", async () => {
    const account = await makeAccount();
    const { token } = await requestLink(account);
    const result = await OrchestratorService.runAdminPasswordResetWorkflow({
      userId: account.id,
    });
    expect(result.ok).toBe(true);
    await confirm(token).expect(400);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${account.session}`)
      .expect(401);
  });
  it("does not misreport a write failure as sent, and removes the unusable token", async () => {
    const account = await makeAccount();
    const errorSpy = vi.spyOn(logger, "error");
    vi.spyOn(delivery, "saveResetPreview").mockRejectedValue(
      new Error("Fictional sensitive delivery details must not be logged"),
    );
    const response = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: account.email })
      .expect(200);
    expect(response.body.message).toContain("a preview can be saved");
    expect(JSON.stringify(response.body).includes("we've sent")).toBe(false);
    expect(
      await db
        .select()
        .from(passwordResetTokensTable)
        .where(eq(passwordResetTokensTable.userId, account.id)),
    ).toHaveLength(0);
    expect(errorSpy).toHaveBeenCalledWith(
      "Password recovery preview could not be saved. Check local folder permissions.",
    );
  });
  it("allows retry after a weak password and rejects malformed links", async () => {
    const account = await makeAccount();
    const { token } = await requestLink(account);
    await confirm(token, "123").expect(400);
    await confirm("invalid").expect(400);
    await confirm(token).expect(200);
  });
  it("rejects legacy sign-ins without the new password-version binding", async () => {
    const account = await makeAccount();
    const legacy = jwt.sign(
      { userId: account.id, role: "patient" },
      process.env.SESSION_SECRET!,
      { algorithm: "HS256" },
    );
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${legacy}`)
      .expect(401);
  });
  it("allows retry after a temporary confirmation failure without exposing the token", async () => {
    const account = await makeAccount();
    const { token } = await requestLink(account);
    vi.spyOn(
      OrchestratorService,
      "runPasswordResetConfirmWorkflow",
    ).mockRejectedValueOnce(new Error("Fictional private error details"));
    const failed = await confirm(token).expect(503);
    expect(failed.body.error).toContain("try again");
    expect(JSON.stringify(failed.body).includes(token)).toBe(false);
    await confirm(token).expect(200);
  });
  it("rate-limits repeated requests without revealing account existence", async () => {
    const email = `rate-${randomUUID()}@example.test`;
    for (let i = 0; i < 5; i++)
      await request(app)
        .post("/api/auth/forgot-password")
        .send({ email })
        .expect(200);
    const limited = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email })
      .expect(429);
    expect(limited.headers["retry-after"]).toBe("900");
  });
});
