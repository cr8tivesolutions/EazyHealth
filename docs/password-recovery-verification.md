# Local password recovery — verification, 31 August 2026

## Outcome and scope

Local recovery now follows this path: Forgot password request → API → hashed,
expiring database token → private HTML email preview → password confirmation →
new-password sign-in. This is a local development feature, not live email delivery
or approval for patient use. No real email service was connected or contacted.

Use **Open Test Emails.cmd** in the repository to find local previews. The launcher
must be running. Follow the instructions in [Local development](local-development.md).

## Verified

- All **119 API tests** passed, including **30 new recovery/delivery checks**.
- All **21 startup unit tests** passed with the added preview-environment checks.
- All workspace TypeScript checks passed.
- The API build and production website build passed. The website still reports
  its existing large-bundle warning and source-map warnings in UI dependencies.
- A separate live check through port 5173 verified the proxy, real API, local
  PostgreSQL database, preview creation, successful password change, new-password
  login, rejection of the old password and session, and single-use token handling.
- The user manually tried the on-screen password-reset flow and confirmed it
  works well.
- Requesting the live test's private preview through Vite returned **403** and
  did not return the token. Preview files and private settings are ignored by Git.
- Expired, superseded, reused, malformed, and simultaneously submitted links were
  tested. Only one simultaneous confirmation succeeded.
- Unavailable delivery returns a consistent 503 for known and unknown addresses.
  Acknowledgements never claim email was sent or guarantee preview creation.
- Temporary confirmation failures return a retryable error, rather than being
  labelled an expired link. Delivery errors do not log tokens or addresses.
- The fictional accounts and their preview files were removed. All ten table
  counts returned to baseline; the existing account's password hash was unchanged.

## Safety choices

Previews require explicit development mode, a loopback API listener, a loopback
database and reset destination, and a private `.local/password-reset-mail` path.
They are never exposed by an API endpoint. Both Vite configurations deny `.local`
file access. Names and addresses in previews are HTML-escaped; no remote assets
or scripts are loaded. Reset links use URL fragments and a no-referrer policy.

Tokens remain random, hashed in the database, time-limited, and single-use.
Password confirmation takes a short per-account transaction. Existing sessions
are bound to a keyed fingerprint of the stored password hash, so changing that
hash invalidates previous sign-ins without adding a database column. This update
requires older sessions to sign in again but does not change their passwords.
These protections were checked against the
[OWASP password recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

## Remaining boundaries

- Automated visual browser verification was not repeated: browser URL policy
  blocked the earlier local browser check. Browser interaction was confirmed
  manually by the user, separately from the automated API/proxy checks above.
- Real inbox delivery and password-change notification emails remain unconfigured.
  Standalone or production APIs report recovery unavailable instead of using the
  former implicit Replit Gmail connection.
- Rate limits are bounded but process-local and reset when the server restarts.
  Public deployment requires shared abuse controls and further security review.
- The existing six-character password minimum has not been expanded in this
  change. A consistent stronger password policy remains a production-readiness item.
- Previews contain private links and remain on disk until manually removed.
  Only the verification run's own temporary previews were deleted.

## Generator maintenance

The updated API specification was regenerated with the installed Orval version.
Zod index generation is now disabled because this package maintains its own
exports; the generator had added an export for a file it does not produce.
Regeneration and subsequent type checking both passed after that correction.
