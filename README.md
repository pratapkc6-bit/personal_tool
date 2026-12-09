# Zoro Command 8.0.0 — clean-room rebuild

A brand-new mobile-first Next.js application. All old app source, routes and styles are replaced on this branch; the Prisma schema alone is retained for data compatibility. The previous production source remains recoverable from Git history and the backup branch pre-rebuild-v7.

## Run and inspect
npm install --legacy-peer-deps
npm run dev

Preview is enabled by default, with labelled example data and working local task, reminder and note flows. It never writes to a database or sends email. Preview changes disappear on reload. Voice dictation depends on browser support.

## Live setup
Use a separately configured staging database and OAuth callback URL first. Set ZORO_LIVE_ENABLED=true only deliberately, with DATABASE_URL, NEXTAUTH_URL, NEXTAUTH_SECRET, GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Configure an approved Google OAuth redirect URI matching NEXTAUTH_URL + /api/auth/callback/google. Set OPENAI_API_KEY and OPENAI_MODEL for optional AI planning. The schema is retained unchanged; this build never applies a schema push automatically. Preview requires no credentials.

Live mode supports authenticated tasks, notes, reminders, Google calendar read/create, Gmail inbox metadata and draft/send. Every write is previewed and approved with an expiring, one-use token. Internal batches use a serializable DB transaction. External email/calendar writes are limited to one per approval; on uncertain outcomes inspect the source before retrying. Calendar conflict detection, background push, recurring delivery, roster sync, Nepali Patro and the old advanced routes have not been rebuilt yet. Stored daily recurrence is metadata, not a working background scheduler. The design is not production-ready until browser, OAuth, integration and regression checks are performed.
