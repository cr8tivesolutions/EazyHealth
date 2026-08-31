import { randomUUID } from "node:crypto";
import { mkdir, realpath, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const RESET_UNAVAILABLE =
  "Password recovery is unavailable on this installation. No reset instructions were sent. Contact the app administrator.";
export const RESET_PREVIEW_ACKNOWLEDGEMENT =
  "Request received. This installation uses local test previews, not email delivery. If an account matches and a preview can be saved, its reset instructions will be in the private Test Emails folder. Double-click Open Test Emails.cmd in the EazyHealth folder. If no new preview appears, check the address or ask the app administrator for help.";

export type PreviewDelivery = { directory: string; baseUrl: string };

/** Explicit opt-in only: never send real email or enable previews on a deployment. */
export function getPreviewDelivery(
  env: NodeJS.ProcessEnv = process.env,
): PreviewDelivery | null {
  if (
    env.PASSWORD_RESET_DELIVERY !== "local-preview" ||
    env.NODE_ENV !== "development"
  )
    return null;
  if (!["127.0.0.1", "::1"].includes(env.HOST ?? "")) return null;
  try {
    const appUrl = new URL(env.APP_PUBLIC_URL!);
    const database = new URL(env.DATABASE_URL!);
    const loopback = ["localhost", "127.0.0.1", "[::1]"];
    if (
      !loopback.includes(appUrl.hostname) ||
      appUrl.protocol !== "http:" ||
      appUrl.username ||
      appUrl.password ||
      appUrl.search ||
      appUrl.hash ||
      appUrl.pathname !== "/"
    )
      return null;
    if (
      !loopback.includes(database.hostname) ||
      !["postgres:", "postgresql:"].includes(database.protocol) ||
      database.search ||
      database.hash
    )
      return null;
    const directory = env.PASSWORD_RESET_PREVIEW_DIR ?? "";
    if (
      !path.isAbsolute(directory) ||
      path.basename(directory) !== "password-reset-mail" ||
      path.basename(path.dirname(directory)) !== ".local"
    )
      return null;
    return { directory: path.resolve(directory), baseUrl: appUrl.href };
  } catch {
    return null;
  }
}

/** Check the same delivery capability for known and unknown email addresses. */
export async function preparePreviewDelivery(): Promise<PreviewDelivery | null> {
  const delivery = getPreviewDelivery();
  if (!delivery) return null;
  let probe: string | undefined;
  try {
    await mkdir(delivery.directory, { recursive: true, mode: 0o700 });
    const actual = await realpath(delivery.directory);
    const canonical = (value: string) =>
      process.platform === "win32" ? value.toLowerCase() : value;
    if (canonical(actual) !== canonical(delivery.directory)) return null;
    probe = path.join(delivery.directory, `.ready-${randomUUID()}`);
    await writeFile(probe, "", { flag: "wx", mode: 0o600 });
    return delivery;
  } catch {
    return null;
  } finally {
    if (probe) await unlink(probe).catch(() => {});
  }
}

export function escapePreviewHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );
}

export function buildResetPreview(
  input: { name: string; email: string; token: string },
  delivery: PreviewDelivery,
): string {
  const resetUrl = new URL("reset-password", delivery.baseUrl);
  // Fragments are not sent in HTTP requests or referrer headers.
  resetUrl.hash = new URLSearchParams({ token: input.token }).toString();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>EazyHealth — local test email</title><style>body{font:18px/1.6 system-ui;max-width:680px;margin:40px auto;padding:24px;color:#123}a{color:#00695c}.notice{background:#fff3cd;padding:16px;border-radius:8px}</style></head><body><h1>Reset your EazyHealth password</h1><p class="notice"><strong>LOCAL TEST PREVIEW — NOT SENT BY EMAIL.</strong><br>This file contains a private, one-use reset link. Do not upload it, commit it, or share a screenshot of its link.</p><p>To: ${escapePreviewHtml(input.email)}</p><p>Hello ${escapePreviewHtml(input.name)},</p><p>A password reset was requested. The link expires in one hour and can be used once. If you requested another link afterward, use the newest preview.</p><p><a rel="noreferrer" href="${escapePreviewHtml(resetUrl.href)}">Choose a new password</a></p><p>If you did not request this, do not use the link. Merely requesting a reset does not change your password.</p></body></html>`;
}

export async function saveResetPreview(
  input: { name: string; email: string; token: string },
  delivery: PreviewDelivery,
): Promise<void> {
  const file = path.join(
    delivery.directory,
    `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID()}.html`,
  );
  try {
    await writeFile(file, buildResetPreview(input, delivery), {
      flag: "wx",
      mode: 0o600,
    });
  } catch {
    // Exact newly created preview only; never delete other messages or folders.
    await unlink(file).catch(() => {});
    throw new Error("Local password-reset preview could not be saved");
  }
}
