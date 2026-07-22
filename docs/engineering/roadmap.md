# August–December Roadmap

A realistic, five-month plan turning the existing Eventorch codebase into visible, interview-ready professional evidence for senior full-stack SaaS roles. Priority order throughout: **(1) existing Eventorch improvement, (2) backend credibility, (3) frontend credibility, (4) public proof of skills, (5) interview readiness.**

Ground rules carried through every month: no rewrites, no new frameworks or languages picked up just to pad a resume, depth over breadth. Every deliverable below is scoped from the [skill-gaps.md](./skill-gaps.md) list, the [recommendations.md](./recommendations.md) backlog, or the [article-opportunities.md](./article-opportunities.md) menu — nothing here is invented fresh.

---

## August — Stop the bleeding

**Technical goals.** Close every item in [skill-gaps.md](./skill-gaps.md)'s Must Fix list. Re-enable CI (`.github/workflows/ci.yml`). Diagnose and fix the ~30/111 failing backend integration tests (missing `EmailDeliveryPort` test bean, H2 schema-creation gap). Get the portfolio-collaboration feature currently sitting uncommitted on `re-design` committed cleanly, using the branch/commit/PR conventions in [`git-workflow.md`](./git-workflow.md) as the actual first real use of that convention, not just a written policy.

**Engineering deliverables.** CI green on every push. Test suite passing. The portfolio-collaboration feature merged with a clean, well-scoped commit history and a real PR description (template already drafted in `git-workflow.md`).

**Documentation deliverables.** This documentation set itself ships and gets committed (`docs/engineering/`, root `README.md`). Treat August as the month this audit's output stops being a plan and becomes a merged, linkable part of the repo.

**Article opportunities.** None published yet — August is foundation work. Optionally start drafting Article 1 ("Migrating a Live State Machine") since the underlying code isn't changing and the writing can happen in parallel with the CI/test fixes.

**Interview preparation value.** High, indirectly. Nothing in August is itself a talking point, but everything in August removes a reason for an interviewer to discount the talking points that come later. A green CI badge and a clean recent commit log are silent credibility, checked before anyone reads a line of code.

---

## September — Backend credibility

**Technical goals.** Work the "Should Improve" backend items from [skill-gaps.md](./skill-gaps.md): close the remaining method-level `@PreAuthorize` gaps, add server-side auth middleware to the Next.js dashboard (this is listed as frontend but is really an auth-boundary fix, do it alongside the backend authz work since it's the same mental model). Add tests for `PortfolioWorkService`'s merge/enrichment logic and the `PlanningIssuePort` org-wide JPQL join.

**Engineering deliverables.** Authorization coverage complete and verifiable (every event-scoped and org-scoped endpoint has an explicit, tested permission check). Dashboard routes protected server-side, not just client-side.

**Documentation deliverables.** Update [`recommendations.md`](./recommendations.md) to move completed items out of the backlog and into a brief "resolved" note (mirroring how this audit already treats stale `known-issues.md` items) — this itself becomes evidence of an actively maintained engineering log, not a one-time audit.

**Article opportunities.** Publish **Article 4** ("Designing Authorization for a Multi-Tenant SaaS Without Row-Level Security") — by now the gaps it honestly discusses are closed, so the article can end with "and here's how we closed them" instead of "and here's what's still open," which is a stronger ending.

**Interview preparation value.** High and direct. Authorization/multi-tenancy design is one of the most commonly asked senior backend system-design questions — having both a working implementation and a published article about it means the interview answer can point to something real instead of describing it from memory.

---

## October — Frontend credibility

**Technical goals.** Consolidate the three event-module form-validation approaches down to a clearly justified two (zod+RHF for static forms, the hand-rolled resolution-schema validator kept and documented for genuinely dynamic server-driven fields). Fix the `event-sidebar.tsx` Tailwind arbitrary-value violations and the two raw HTML elements in `event-list.tsx`. Add tests for the catalog widgets (`needs-attention-widget.tsx`, `open-items-widget.tsx`).

**Engineering deliverables.** One documented, consistent form-validation pattern. Zero token/component-discipline violations remaining (verifiable — grep for arbitrary Tailwind values and raw `fetch()`/native form elements as a quick self-check). Widget test coverage matching the existing bar set by the planning module.

**Documentation deliverables.** Update [`../architecture/frontend-architecture.md`](./architecture/frontend-architecture.md)'s forms section to describe the consolidated (not aspirational) state.

**Article opportunities.** Publish **Article 5** ("Extending a Bounded Context Without Breaking Its Own Dependency Graph") — the portfolio-collaboration feature is now merged, tested, and battle-tested for a month, which makes for a more credible retrospective than writing about code still in a working tree.

**Interview preparation value.** Medium-high. Frontend architecture discipline (component reuse, one validation pattern, test coverage on business logic) is exactly what a frontend-focused portion of a full-stack interview loop probes for — consistency under scrutiny reads better than one great example next to three sloppy ones.

---

## November — Public proof of skills

**Technical goals.** Minimal, deliberately: a first deployment path (containerize backend + frontend, pick one hosting target, get a real URL up — see [`development/deployment-guide.md`](./development/deployment-guide.md)'s "what a first production deployment would need" list). This is the one net-new technical goal in the whole roadmap, included because "I built this but never shipped it anywhere" is a genuine gap at senior level, not because it's a growth area worth deep investment.

**Engineering deliverables.** A live, linkable demo environment. Basic production hardening from [`recommendations.md`](./recommendations.md) applied before anything real is exposed (hardened CORS, at minimum).

**Documentation deliverables.** [`development/deployment-guide.md`](./development/deployment-guide.md) updated from "no deployment path exists" to describing the real one that now does — this before/after is itself a good "here's what changed" story if asked.

**Article opportunities.** Publish **Article 2** ("Three Product Strategies in a Month: A Real ADR History") and **Article 3** ("Swappable AI Providers Behind One Port"). Two articles this month because the underlying material (the ADR log, the AI gateway) needs no further engineering work — November's engineering effort goes to deployment, and the writing capacity goes to the two articles that were always going to be the strongest, least code-dependent pieces.

**Interview preparation value.** High. A live demo plus two published articles by end of November means every subsequent interview conversation about this project can be "here's the live app, here's the article where I explain the hardest part of it" — a materially different pitch than a private GitHub link.

---

## December — Interview readiness

**Technical goals.** None new. December is deliberately light on code — this is the month to stop building and start rehearsing. If anything breaks in the demo environment, fix it; otherwise, hands off.

**Engineering deliverables.** None new — stability is the deliverable. Confirm CI is still green, the demo is still up, and the last two months of work haven't quietly regressed anything.

**Documentation deliverables.** Publish **Article 6** ("What a Production-Readiness Review Actually Finds") — this is the most personally revealing article (real bugs, real root causes) and works best going out last, once the rest of the portfolio has already established credibility; it reads as candor rather than as the only thing on offer. Do a final pass over every doc in `docs/engineering/` for staleness — anything referencing "currently uncommitted" or "in progress" work from earlier months should be updated to past tense.

**Article opportunities.** Article 6 (above). No new technical writing beyond that — December's writing effort goes into interview prep material instead (see below).

**Interview preparation value.** This is the month's entire purpose. Turn each of [`workflows/`](./workflows/), [`engineering-stories.md`](./engineering-stories.md), and the published articles into a rehearsed two-minute verbal answer — practice saying them out loud, not just having them written down. The strongest single interview asset by this point: being able to pick any of the six workflows and give a Business Problem → Technical Complexity → Tradeoffs answer without looking anything up, because it was written once, in October, and rehearsed in December.

---

## What this roadmap deliberately does not include

- No new frameworks, languages, or "trendy" technologies — see [`skill-gaps.md`](./skill-gaps.md)'s Ignore For Now list. The existing stack is not a liability for the target role.
- No full rewrite of any subsystem. Every technical goal above is a targeted fix or extension of something that already works.
- No speculative future-proofing (API versioning policy, idempotency keys, soft-delete policy) — real concerns, explicitly deferred past December because they don't move an interview outcome.
- No article about a workflow that isn't actually finished and tested — every publish date above is sequenced *after* the underlying engineering work it describes, not in parallel with it, so nothing gets written about code that might still change underneath it.
