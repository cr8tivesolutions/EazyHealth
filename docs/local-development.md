# Local Windows development

Use fictional data while testing. A successful local build is not approval for patient use.

## Everyday startup: double-click one file

1. Open `C:\Users\Iobic\Projects\EazyHealth` in File Explorer.
2. Double-click **Start EazyHealth.cmd** (Windows may hide the `.cmd` extension).
3. Wait for **Ready**. Your browser opens at `http://localhost:5173/`.
4. Keep the startup window open while using the app.

To finish, double-click **Stop EazyHealth.cmd**, or press **Ctrl+C** in the startup
window. You can also type **Q** and press Enter there. The database service stays
running; your accounts and saved data are not removed. Closing the startup window
also disconnects its app services. Closing only the browser does not stop the app.

You can create a Windows desktop shortcut to **Start EazyHealth.cmd**; leave the
original file in this folder. The launcher works even when started from another folder.

This needs Windows, Node.js 24 or newer, Git, the already-installed app dependencies,
and your configured local PostgreSQL database. It checks private settings, checks
the database without changing data, rebuilds the API, starts the API and website,
and checks that the website can reach the API. The app services listen only on
this computer, not the Wi-Fi network. Database credentials and the session key
are passed only to the API, never to the website process.

Starting it again reuses its existing session. If an older, manually started app
or another program occupies port 3000 or 5173, the launcher stops with an explanation
and leaves that program alone. Close the old app's terminal with Ctrl+C and retry.
The Stop file only stops services owned by this launcher.

If startup reports a database connection problem, open **Windows Services** and
check that **postgresql-x64-18** is running. It normally starts with Windows.
The launcher does not change service settings, install packages, create tables,
generate a new secret, or reset the database. It accepts only loopback PostgreSQL
connections, without URL query parameters, to avoid accidentally starting against
a remote database.

If help is needed, share the short message in the startup window, not `.env.local`.
Diagnostic logs are overwritten each launch in the Git-ignored `.local` folder:
`startup-build.log`, `startup-api.log`, and `startup-web.log`. Known private values
are redacted, but review logs before sharing them.

Optional checks from the repository root:

```powershell
node scripts/start-local.mjs --check
node scripts/start-local.mjs --status
node --test scripts/start-local.test.mjs
```

`--check` only checks configuration, dependencies, and database access. It does not
start servers or modify database records. `--status` reports the launcher session.
For troubleshooting, `node scripts/start-local.mjs --no-open` starts normally without
opening a browser. The manual commands below remain available for advanced use.

Developer-only lifecycle regression tests are available with
`node --test scripts/start-local.integration.test.mjs`. Stop all app servers first.
These tests rebuild and launch the app, test duplicate launches and shutdown,
and check PostgreSQL read-only. They do not open a browser or create accounts.

## Private configuration

Keep your local PostgreSQL connection in the ignored root `.env.local`. Do not share
or commit that file. `.env.example` contains no credentials. The API does not load
environment files automatically; the startup command below loads this file explicitly.

From the repository root, run once:

```powershell
node scripts/setup-local-session-secret.mjs
```

This appends a random signing key without printing it or changing your database
connection. Running it again preserves an existing valid key. The API refuses to
start without a key of at least 32 bytes. Use a cryptographically random key, not a
memorable password. Replacing the key invalidates existing sign-ins; accounts and
passwords are unchanged. After a key change, restart the API and sign in again.

## Start the API

In a PowerShell window at the repository root:

```powershell
pnpm --dir artifacts/api-server run build
$env:PORT = "3000"
node --env-file=.env.local --enable-source-maps artifacts/api-server/dist/index.mjs
```

Keep that window open. Avoid starting a second copy on the same port.

## Start the website

In a separate PowerShell window at the repository root:

```powershell
$env:PORT = "5173"
$env:BASE_PATH = "/"
$env:API_PROXY_TARGET = "http://127.0.0.1:3000"
pnpm --filter @workspace/eazyhealth run dev
```

Open `http://localhost:5173`. `/api/healthz` at that address checks the local proxy.
Never put database credentials or the signing key in a `VITE_` variable.

## Current feature boundaries

- Password recovery now supports private **local test previews**, not real inbox
  delivery. The one-click launcher enables this automatically. Start the app,
  use **Forgot password**, then double-click **Open Test Emails.cmd** in the repo
  and open the newest HTML file. Its **Choose a new password** link opens the app.
  Use fictional test accounts, never real patient information.
- Previews live in `.local/password-reset-mail`, are ignored by Git, and are
  blocked by both Vite development servers' private-file deny lists. They contain
  usable reset links: do not share, upload, or screenshot the link. Delete old
  previews through File Explorer when finished. Closing the app does not delete
  them; links expire after one hour and can only be used once. A newer request
  invalidates older links. If you refresh the password form, reopen its preview
  because the token is kept only in page memory and removed from the address bar.
- A successful password change invalidates earlier sign-ins. This update also
  requires everyone with an older session to sign in once again; it does not
  change their existing password. Invalid/expired links and temporary server or
  connection failures are shown differently so a temporary error can be retried.
- A standalone API (including Replit) defaults to **recovery unavailable**, rather
  than pretending email was sent. Real email delivery must be selected, configured,
  and verified before public use. The old Replit Gmail helper is no longer called
  by password recovery. An acknowledgement deliberately does not reveal whether
  an email address exists or guarantee that its private preview was saved.
- Manual preview configuration uses `PASSWORD_RESET_DELIVERY=local-preview`,
  `NODE_ENV=development`, `HOST=127.0.0.1`, `APP_PUBLIC_URL=http://localhost:5173/`,
  and an absolute `PASSWORD_RESET_PREVIEW_DIR` ending in
  `.local/password-reset-mail`. It also requires a loopback PostgreSQL URL.
  The launcher supplies these server-only settings without editing `.env.local`.
  Production mode, a public listener, a remote database, and remote reset-link
  destinations refuse preview delivery. No reset link is returned in an API
  response or written to startup logs.
- Reset requests have single-process limits of five requests per address and
  thirty per source IP per fifteen minutes; confirmation attempts have a twenty
  per source IP limit. These reset on server restart and are not a substitute for
  distributed abuse protection before deployment. Password-policy improvements
  and real password-change email notifications remain part of production readiness.
- Report upload and automated analysis are disabled. The old implementation did
  not store the selected document and returned simulated findings. The API now
  rejects new report submissions with 503. Existing records remain in the database,
  but simulated findings and the placeholder document URL are not returned to any role.
- Medication reminders store a schedule; they do not send automatic dose alerts.
  Use a separate alarm. Dates use `YYYY-MM-DD`, times use 24-hour `HH:MM`.
- Consultation requests require provider confirmation. Check My Consultations
  for the status and meeting link. There is no automatic email delivery.

## Regression checks

Run type checking with `pnpm run typecheck`. API tests use a temporary random
signing key supplied by Vitest, not your local private key. They require a disposable
local PostgreSQL database with the schema applied. Existing integration tests add
uniquely named fictional fixtures and remove them afterward; never point them at
production. Load a dedicated test database configuration before running
`pnpm --dir artifacts/api-server test`.

`passwordRecovery.test.ts` exercises the full reset API with uniquely named
fictional accounts and a temporary preview directory. It checks expiry, reuse,
simultaneous confirmation, new-password login, previous-session rejection,
unavailable delivery, and cleanup. Existing account password hashes must remain
unchanged. `passwordResetDelivery.test.ts` checks local-only configuration,
preview escaping, and bounded attempt limits.

Security reference: [OWASP Forgot Password guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
