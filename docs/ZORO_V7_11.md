# Zoro Intelligence 7.11.0

- Scoped conversation continuations: only an outstanding clarification may extend an old command.
- Bare confirmation/cancellation without a pending action terminates safely.
- Reminder updates require the existing server-issued confirmation.
- Daily command briefing combines today's calendar, open tasks, due reminders and stored actionable email results, with per-source failure reporting.
- Complete/reopen a task by title from text or voice; ambiguous or duplicate matches require disambiguation.
- Calendar event previews show overlapping primary-calendar events or unknown availability.
- Calendar read requests such as “show my schedule” are no longer excluded just because they contain “schedule”.

No database migration or new API key is needed. The briefing uses cached email intelligence until the user requests a Gmail scan. Voice availability remains browser-dependent. CI must pass before treating the release as verified.
