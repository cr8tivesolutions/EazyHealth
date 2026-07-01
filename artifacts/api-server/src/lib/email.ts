// Email sending via the Replit Gmail connector (integration: google-mail).
// The SDK handles identity, OAuth token refresh, and auth headers automatically.
// Never cache the client — tokens expire; construct it fresh per call.
import { ReplitConnectors } from "@replit/connectors-sdk";
import { logger } from "./logger.js";

export type SendEmailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

/** Builds a base64url-encoded RFC 2822 message for the Gmail send endpoint. */
function buildRawMessage(input: SendEmailInput): string {
  const boundary = "eazyhealth_" + Math.random().toString(36).slice(2);
  const headers = [
    `To: ${input.to}`,
    `Subject: ${input.subject}`,
    "MIME-Version: 1.0",
  ];

  let body: string;
  if (input.html) {
    headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
    body =
      `--${boundary}\r\n` +
      `Content-Type: text/plain; charset="UTF-8"\r\n\r\n` +
      `${input.text}\r\n\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: text/html; charset="UTF-8"\r\n\r\n` +
      `${input.html}\r\n\r\n` +
      `--${boundary}--`;
  } else {
    headers.push(`Content-Type: text/plain; charset="UTF-8"`);
    body = input.text;
  }

  const message = headers.join("\r\n") + "\r\n\r\n" + body;
  return Buffer.from(message).toString("base64url");
}

/**
 * Sends an email through the connected Gmail account. Returns true on success.
 * Throws on failure so callers can decide how to surface the error.
 */
export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  const connectors = new ReplitConnectors();
  const raw = buildRawMessage(input);

  const response = await connectors.proxy("google-mail", "/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    logger.error({ status: response.status, detail }, "Gmail send failed");
    throw new Error(`Gmail send failed with status ${response.status}`);
  }

  return true;
}
