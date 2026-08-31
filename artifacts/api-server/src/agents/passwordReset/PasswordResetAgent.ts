import { randomBytes, createHash } from "node:crypto";

/** How long a password reset token remains valid, in milliseconds (1 hour). */
const TOKEN_TTL_MS = 60 * 60 * 1000;

export type PasswordResetInput =
  | { mode: "request"; email: string }
  | { mode: "confirm"; token: string; password: string };

export type PasswordResetResult =
  | {
      ok: true;
      mode: "request";
      email: string;
      token: string;
      tokenHash: string;
      expiresAt: Date;
    }
  | { ok: true; mode: "confirm"; tokenHash: string; password: string }
  | { ok: false; reason: string; status: number };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Deterministic hash for storing/looking up reset tokens (tokens are high-entropy). */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * PasswordResetAgent validates password-reset requests and confirmations. It is
 * the single place that decides whether a reset request is well-formed and that
 * mints the secure, time-limited token material. The orchestrator persists the
 * token hash and sends the email; this agent never touches the database.
 */
export class PasswordResetAgent {
  static async run(input: PasswordResetInput): Promise<PasswordResetResult> {
    if (input.mode === "request") {
      const email = input.email?.trim().toLowerCase();
      if (!email || !EMAIL_RE.test(email)) {
        return {
          ok: false,
          reason: "Please enter a valid email address",
          status: 400,
        };
      }

      const token = randomBytes(32).toString("base64url");
      const tokenHash = hashResetToken(token);
      const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);

      return { ok: true, mode: "request", email, token, tokenHash, expiresAt };
    }

    const token = input.token?.trim();
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      return {
        ok: false,
        reason: "This reset link is invalid or has expired",
        status: 400,
      };
    }

    const password = input.password ?? "";
    if (password.length < 6) {
      return {
        ok: false,
        reason: "Password must be at least 6 characters",
        status: 400,
      };
    }

    return {
      ok: true,
      mode: "confirm",
      tokenHash: hashResetToken(token),
      password,
    };
  }
}
