# Engineering Documentation

This directory packages the Eventorch codebase's existing engineering depth for an external audience — hiring managers, interviewers, or engineers evaluating the project — as distinct from `docs/product/` (the canonical product strategy) and `.ai/memory/` / `.ai/state/` (the AI-agent-facing working memory this project maintains internally).

Nothing here changes application behavior. It's a read of what already exists, plus an honest, prioritized plan for closing the gaps found along the way.

## Understand the system

- **[architecture/](./architecture/)** — how the backend (hexagonal/DDD, ports & adapters, the 5C state machine) and frontend (service → hook → query-key data pipeline, `@eventorch/ui` discipline) are actually put together, with real code excerpts and file paths. Start with [`architecture/system-overview.md`](./architecture/system-overview.md).
- **[workflows/](./workflows/)** — a catalog of high-value workflows already implemented (multi-tenant access control, the 5C lifecycle state machine, AI-assisted brief ingestion, plan readiness evaluation, budget versioning, vendor RFPs, cross-event portfolio collaboration, multi-recipient concept approval), each rated for technical complexity and portfolio value.
- **[decisions/](./decisions/)** — a curated, human-facing extract of the real ADR history, including the story of three superseded product strategies before the current one.
- **[engineering-stories.md](./engineering-stories.md)** — narrative writeups of real decisions and tradeoffs, suitable for a blog post or interview answer.

## Improve the system and its story

- **[recommendations.md](./recommendations.md)** — a prioritized, file-referenced improvement backlog, distinguishing genuinely open issues from ones already resolved since they were first logged.
- **[git-workflow.md](./git-workflow.md)** — branch naming, commit structure, and PR description conventions, illustrated against real in-progress work in this repo.
- **[development/](./development/)** — a contribution guide and an honest deployment guide (including what deployment infrastructure doesn't exist yet).

## Turn it into public proof

- **[article-opportunities.md](./article-opportunities.md)** — technical article pitches grounded in real code, ADRs, and migrations in this repo — no generic tutorials.
- **[skill-gaps.md](./skill-gaps.md)** — a Must Fix / Should Improve / Ignore For Now priority list, judged against one question: will this improve hiring odds by December.
- **[roadmap.md](./roadmap.md)** — a five-month (August–December) plan sequencing the above into monthly technical, documentation, and interview-readiness goals.

---

All claims in this directory were verified directly against the source in this repository at the time of writing, not reconstructed from memory or assumption. Where a claim in an older internal note (`.ai/memory/known-issues.md`) turned out to already be resolved, that's noted explicitly rather than repeated as still open — see [`recommendations.md`](./recommendations.md) for an example.
