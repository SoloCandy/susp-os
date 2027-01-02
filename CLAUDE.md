@AGENTS.md

## Claude Code only

- **Shared guidance lives in `AGENTS.md`** (imported above) so other agents read the same
  rules. Put new project guidance there, not here; this file is only for Claude-specific setup.
- **Staying current with `main`:** a SessionStart hook (`.claude/hooks/sync-main.sh`, wired in
  `.claude/settings.json`) fetches `origin/main` and fast-forwards a clean local `main`; its
  `[sync-main]` line says what it did or why it didn't. It only runs at session start, so the
  fetch-before-commit rule in `AGENTS.md` still applies.
- **Cross-project rules** for all SUSP.OS projects are in `../CLAUDE.md` (the SUSP-OS
  manager), which Claude Code loads automatically from the parent folder. A cloud session
  has only this repo, so it doesn't get them: follow `AGENTS.md`, and say what you couldn't run.
