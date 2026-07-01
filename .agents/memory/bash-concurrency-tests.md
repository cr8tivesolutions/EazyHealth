---
name: Bash concurrency tests
description: Pitfalls when testing race conditions with parallel curl in bash.
---

To test a concurrency/race fix from bash:

1. Set up all prerequisite state **synchronously first** (insert the token row, capture vars), THEN fire the parallel requests. Writing `VAR=... && setup && (curl A) & (curl B) & wait` backfires: `&` binds looser than `&&`, so `curl B` runs in its own subshell in parallel with the setup — it sees unset vars (empty token) and fires before the insert lands, producing a bogus "invalid body" instead of a real race.
2. Redirect each curl to its own temp file and print after `wait`, so interleaved stdout doesn't confuse you.
3. `UID` is a readonly bash variable — pick another name (e.g. `MYUID`) when capturing a user id.
4. A filesystem-wide `find /` will time out in this environment; scope searches to the project.
