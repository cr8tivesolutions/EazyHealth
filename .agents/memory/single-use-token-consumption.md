---
name: Single-use token consumption
description: How to enforce one-shot semantics on password-reset / verification tokens without a check-then-act race.
---

Consume a single-use token with ONE atomic statement, not a SELECT followed by an UPDATE.

**Rule:** inside a DB transaction, run a conditional update that both checks liveness and claims the row in a single step:

```
UPDATE tokens SET used_at = now()
WHERE token_hash = ? AND used_at IS NULL AND expires_at > now()
RETURNING user_id;
```

If it returns no row, the token is invalid/expired/already-used — reject. Only the winning transaction proceeds to change the password and invalidate the user's other outstanding tokens.

**Why:** a `SELECT` live-token check followed by a separate `UPDATE ... SET used_at` lets two concurrent requests with the same token both pass the SELECT before either marks it used, so both reset the password — violating single-use. A code review caught exactly this in EazyHealth's `runPasswordResetConfirmWorkflow`.

**How to apply:** hash the new password BEFORE opening the transaction (bcrypt is slow — keep txns short). Verified with a parallel-curl test: exactly one request succeeds, the loser gets "invalid or has expired".
