import { createHash } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

/** Small single-process guard for local development; a deployment needs shared limits. */
export class ResetRateLimiter {
  private readonly entries = new Map<
    string,
    { count: number; expiresAt: number }
  >();
  constructor(
    private readonly windowMs = 15 * 60_000,
    private readonly capacity = 10_000,
  ) {}

  allow(key: string, limit: number, now = Date.now()): boolean {
    for (const [entryKey, entry] of this.entries)
      if (entry.expiresAt <= now) this.entries.delete(entryKey);
    const entry = this.entries.get(key);
    if (entry) {
      if (entry.count >= limit) return false;
      entry.count += 1;
      return true;
    }
    if (this.entries.size >= this.capacity) return false;
    this.entries.set(key, { count: 1, expiresAt: now + this.windowMs });
    return true;
  }
}

export function passwordResetLimit(kind: "request" | "confirm") {
  const limiter = new ResetRateLimiter();
  return (req: Request, res: Response, next: NextFunction): void => {
    const ipAllowed = limiter.allow(
      `ip:${req.ip ?? "unknown"}`,
      kind === "request" ? 30 : 20,
    );
    const normalizedEmail =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const emailKey = createHash("sha256").update(normalizedEmail).digest("hex");
    const accountAllowed =
      kind !== "request" ||
      !normalizedEmail ||
      limiter.allow(`email:${emailKey}`, 5);
    if (!ipAllowed || !accountAllowed) {
      res.setHeader("Retry-After", "900");
      res
        .status(429)
        .json({
          error:
            "Too many password recovery attempts. Please wait 15 minutes and try again.",
        });
      return;
    }
    next();
  };
}
