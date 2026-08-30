# Local Windows development

Use fictional data while testing. A successful local build is not approval for patient use.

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
