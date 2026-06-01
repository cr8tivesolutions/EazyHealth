---
name: EazyHealth app notes
description: Durable, non-obvious facts about the EazyHealth healthcare web app (artifacts/eazyhealth + api-server)
---

# EazyHealth durable notes

## DB has REAL user data — do not reseed
The dev Postgres holds real users, not the seeded test fixtures. The admin account documented in `replit.md` (`admin@eazyhealth.ng` / `Admin1234!`) does NOT exist — the real admin is a normal user row whose password is unknown. Seeded test patient creds also absent.
**Why:** A previous session assumed seeded creds and login failed; the data is real.
**How to apply:** Never run a reseed/reset that wipes the `users` table. For e2e/manual verification, register a fresh patient via `/api/auth/register` (returns a JWT) and exercise patient flows from there. Provider/admin e2e via curl is blocked because elevating a role requires the real admin login.

## Generated client error shape
`useMutation`/`useQuery` errors from `@workspace/api-client-react` are `ErrorType<ErrorResponse>` = `ApiError`. The server error body lives on `err.data?.error` (a `{ error: string }` object), NOT `err.error`. `ApiError` also has `.status`, `.statusText`, `.message`.

## Provider notifications
Provider notifications live in the `notifications` table, keyed by `recipientUserId` (the doctor's *linked login user*, doctors.userId — not doctorId). They are created as a side-effect of the consultation booking workflow: one `consultation_booked` always, plus a `report_shared` when a report was shared. Creation is fire-and-forget — NotificationAgent failures are logged (`orchestrator:notification skipped`) and never block the booking. Doctors with no linked user get nothing (they can't sign in anyway). Read endpoints: `GET /api/doctor/notifications` (returns `{notifications, unreadCount}`) and `POST /api/doctor/notifications/read` (body `{ids?}` — omit/null to mark all read). Pharmacies have no triggering events yet, so they get no notifications despite the generic table.
**Why:** keying by user (not doctorId) matches how the doctor dashboard authenticates (req.userId → role lookup), so the same JWT works after an admin promotes a user to doctor.

## Consent-scoped report sharing
Report sharing to a doctor is per-consultation via `consultation_report_access` rows (cols: consultationId, reportId, patientUserId, doctorId, consentGiven, revokedAt, accessExpiresAt). Booking only creates a row when both `reportId` and `shareReportConsent` are sent AND ConsentAgent confirms the patient owns the report. Doctor read requires: doctor role, doctor linked to consultation, active access (consentGiven, not revoked, status pending/confirmed). Patient revoke = `DELETE /api/consultations/:id/report-access`. The doctor report-view workflow also re-checks access.doctorId/patientUserId and report.userId against the consultation as defense-in-depth.
