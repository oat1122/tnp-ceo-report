# CLAUDE.md

This file is intentionally minimal. The full AI-readable project
index lives in [`AGENTS.md`](AGENTS.md), which is the broader
convention recognized by multiple AI tools (Cursor, Continue, etc.).
Claude Code reads it through the `@` import directive below — keep
project guidance in `AGENTS.md` so it stays in one place.

@AGENTS.md

---

## What's where (one-line jump table)

- **Project overview + index of rules / skills / agents** →
  [`AGENTS.md`](AGENTS.md)
- **Architecture rationale (why this structure, what NOT to add)** →
  [`ARCHITECTURE.md`](ARCHITECTURE.md)
- **Install / env / deploy** → [`setup.md`](setup.md)
- **Day-to-day rules** → [`.claude/rules/`](.claude/rules/)
- **Reusable workflows (skills)** → [`.claude/skills/`](.claude/skills/)
- **Specialist + role sub-agents** → [`.claude/agents/`](.claude/agents/)
