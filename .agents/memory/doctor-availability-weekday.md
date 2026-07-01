---
name: Doctor availability weekday enforcement
description: How EazyHealth derives and enforces a doctor's available weekdays for consultation booking.
---

# Doctor availability weekday enforcement

Doctors store `availableDays` as full English weekday names (e.g. "Monday").
Canonical order is Monday-first; the update workflow dedupes and re-orders to canonical.

## Rules
- The weekday of a booking is derived from the scheduled instant in the **Africa/Lagos** timezone
  (`toLocaleDateString("en-US", { weekday: "long", timeZone: "Africa/Lagos" })`) on **both** the
  server (`BookingAgent`) and the client (`Doctors.tsx` pre-submit check). Keep them in sync.
- **Empty `availableDays` = no restriction** (patient can book any day). Enforcement only runs when
  `availableDays` is non-empty.

**Why:** The app targets Nigeria; using the browser's local timezone client-side caused
mismatches with the server near day boundaries. Empty-means-unrestricted avoids making
already-seeded doctors (who have no availableDays set) suddenly unbookable.

**How to apply:** Any new booking/availability logic must derive weekday in Africa/Lagos and
treat empty availableDays as unrestricted. UI copy must match (do not tell doctors that empty =
unbookable).
