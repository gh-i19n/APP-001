# Skill Gap Priority List (target: senior full-stack interviews by December)

An honest assessment, judged the way a senior reviewer would judge this codebase in a technical interview or take-home review. Every item is scored against one question: **will fixing this improve your chances of getting hired by December?** Job-market relevance, interview impact, and portfolio value are the only criteria — not code-quality purism for its own sake.

---

## Must Fix

*Required before this codebase is put in front of an interviewer or linked from a resume.*

**1. No public documentation exists.** Before this audit, there was no README, no architecture doc, no visible engineering narrative. A codebase an interviewer can't quickly orient in gets a shallow look, no matter how good the code underneath is. *(Addressed by this documentation set — see [`README.md`](../../README.md) and this directory. The remaining work is keeping it current as the branch evolves.)*

**2. CI is fully disabled.** `.github/workflows/ci.yml` is entirely commented out. An interviewer who checks the Actions tab or the workflow file sees a red flag immediately — it reads as "we gave up on this," even though the actual reason (a mid-refactor test-bean gap) is mundane and fixable. This is the single highest-leverage item on this entire list: it's fast to fix, and its absence actively undermines everything else here.

**3. Failing backend integration tests.** ~30/111 tests reportedly fail to load Spring context due to a missing `EmailDeliveryPort` test bean. A broken test suite is worse than no test suite in an interview context — it invites the question "why didn't you fix this," and there's no good answer to give live.

**4. The commit history doesn't match the code quality.** Recent commit messages ("fix: redisign the entire dashbaord for best user experience, removed the papaer background," repeated three times; "fix: several fixes, but the most important is...") are vague, typo-laden, and bundle unrelated changes. A senior interviewer who opens the commit log before reading a single file forms an impression in about ten seconds — right now that impression undersells the work. See [`git-workflow.md`](./git-workflow.md).

**5. No deployment story.** There's no Dockerfile, no CI/CD, no hosted demo. For a senior full-stack role, "I built this but never deployed it" is a real, noticeable gap — deployment experience is table stakes, not a bonus, at senior level.

---

## Should Improve

*High value, but secondary to the Must Fix list — these strengthen the story rather than remove a red flag.*

**6. Server-side auth middleware on the dashboard.** Currently client-side-route-protection only. Worth fixing both because it's a real security gap and because "how do you protect authenticated routes in Next.js App Router" is a plausible interview question this codebase should be able to answer cleanly.

**7. Missing method-level `@PreAuthorize` on a few endpoints.** The authorization *pattern* (`EventPermissions`) is genuinely strong and worth showcasing — but a reviewer who finds an endpoint where the pattern wasn't applied will discount the whole story a little. Closing the gap makes the RBAC narrative airtight rather than "mostly."

**8. Three parallel form-validation systems in the events module.** Not wrong, exactly, but if asked to walk through "how do forms work in this app," having to explain three different approaches for what's often the same underlying job is a weaker answer than having one clear pattern with a documented exception.

**9. No test coverage on the newest, most narratively-useful code.** The cross-event portfolio collaboration feature — the best "extending a bounded context" story in the codebase — has zero tests. If this becomes the centerpiece of an interview conversation ("walk me through something you built recently"), being able to say "and here's the test for the tricky merge logic" makes the story land better.

**10. A handful of Tailwind/styling rule violations** (`event-sidebar.tsx`) and two raw HTML elements bypassing the shared component library (`event-list.tsx`). Low individual severity, but a reviewer doing a careful pass (the kind a senior-level interview loop sometimes includes) will find them, and "the stated rule and the actual code disagree in a few places" is a small but real credibility ding.

---

## Ignore For Now

*Real, legitimate engineering concerns — but not worth the time between now and December given everything above.*

**11. API versioning policy, idempotency keys, soft-delete policy.** These are the kind of thing a genuinely senior engineer *should* eventually think about, and it's fine to say so in an interview ("we haven't needed v2 yet, and here's what I'd do when we do") — but writing speculative policy for problems that haven't occurred yet produces nothing an interviewer will find compelling. Time is better spent elsewhere.

**12. Duplicate `icons/` folder and `statusPill` map deduplication.** Real, but genuinely cosmetic — not the kind of thing that shows up in a code review an interviewer would do, and not a good subject for an article or story.

**13. Learning a new framework, language, or "hot" technology to pad the stack.** Nothing about the current stack (Java/Spring Boot, Next.js/React, PostgreSQL) is a liability for a senior full-stack SaaS role — it's a mainstream, in-demand combination. Chasing a trend technology between now and December would cost real time and produce shallow, unconvincing depth compared to going deeper on what's already here. The instruction to "prefer depth over breadth" applies directly: three well-told stories about this codebase beat a half-finished side project in an unrelated stack.

**14. Rewriting or "modernizing" working code that isn't blocking anything.** Several parts of this codebase (the AI gateway pattern, the readiness engine, the authorization layering) are already at a standard worth showing, not improving. Time spent polishing things that already work is time not spent on the five Must Fix items above.

---

## The honest bottom line

The engineering underneath this codebase is genuinely senior-level in several places — the AI gateway pattern, the authorization design, the state-machine migration, and the ADR discipline are all real, defensible, interview-worthy work. The gap isn't skill; it's **visibility and hygiene**: no docs existed until this audit, CI is off, tests are red, and the commit history doesn't reflect the quality of what's being committed. Every item in Must Fix is about making the existing work legible and trustworthy to an outside reviewer — none of it requires learning anything new.
