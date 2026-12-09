# Zoro Intelligence 7.12.0 — supervised workflow execution

Use “Smart execute:” or “Run workflow:” followed by up to six create-task, reminder or note commands. Separate commands with semicolons for deterministic execution. If they cannot be safely parsed, the configured OpenAI model can propose a JSON plan from the explicit request. No personal context snapshot is sent to the workflow model. Every proposal is schema-validated, limited to the three supported write types, checked for duplicate actions and invalid reminder times, and stored behind the existing expiring single-use confirmation token. Both voice and chat display the actions. Confirmation executes in sequence, reporting the results. On uncertain errors it stops and does not retry. Workflows are not atomic; inspect tools before retrying a partial result.

The ordinary conversational provider now puts untrusted personal context in a separate user-data message, not its privileged instructions. This reduces but does not eliminate prompt-injection risk.

No migrations or new dependencies. AI planning requires the existing API key and a compatible configured model; explicit semicolon-separated commands can run without it. Calendar, Gmail and destructive actions are excluded from workflows in this release. CI and deployment must be verified separately.
