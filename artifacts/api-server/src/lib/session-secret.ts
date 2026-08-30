export function requireSessionSecret(value: string | undefined): string {
  if (!value || Buffer.byteLength(value.trim(), "utf8") < 32) {
    throw new Error(
      "SESSION_SECRET must be configured with at least 32 bytes of private random data. See docs/local-development.md.",
    );
  }
  return value;
}
