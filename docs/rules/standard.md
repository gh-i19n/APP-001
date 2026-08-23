# Standard Engineering Rules

> Stack-agnostic rules that apply to every session and every role. These can be
> copied into any application's instruction file regardless of frontend or
> backend technology.

## Authority, product goal & deprecated material

1. **Read the highest-authority instruction file first.** `CLAUDE.md` /
   `AGENTS.md` (or the equivalent) is the highest-authority repository
   instruction for planning, implementation, review, refactor, and
   documentation.

2. **Canonical product goal.** Every implementation must move the product
   through the lifecycle or strategy defined in the canonical product
   document. There is one domain model for that strategy — never N
   disconnected implementations of the same concept.

3. **Preserve and connect existing planning intelligence.** Existing
   understanding (brief, questions, workstreams, services, risks,
   dependencies, readiness, approvals) remains first-class. Refactors must
   connect these to accountable work and collaboration rather than replace
   them with generic project-management features.

4. **`deprecated/` is quarantined and invalid.** Never use, import, copy,
   cite, search for guidance in, or treat anything under `deprecated/` as a
   requirement, architecture decision, implementation pattern, test fixture,
   or source of truth. It exists only for explicit human-requested historical
   review. No runtime code, build, test, documentation, or agent memory may
   depend on it.

5. **Quarantine obsolete implementation.** During a refactor, code, snippets,
   documents, tests, assets, or configuration that are redundant,
   conflicting, unreachable, incomplete, or unrelated to the canonical goal
   must not remain active. Preserve them under `deprecated/` with their
   repository-relative path when practical. Do not silently delete them.

6. **Do not quarantine blindly.** Before moving active material, verify that
   no supported runtime, build, migration, or test path depends on it.
   Applied migrations remain immutable in the active migration history and
   must never be moved.

7. **Resolve conflicts toward the goal.** If code, documentation, memory, or
   a prior decision conflicts with the canonical goal, stop using the
   conflicting material, record the conflict, and update the active source of
   truth.

## Code comments & documentation (learning mode)

> The repository owner is actively learning full-stack engineering from this
> codebase. This overrides the default of writing minimal comments — comment
> for a reader who is learning, not for a peer who already knows the stack.

1. **Document every function, method, component, and non-trivial block.**
   Every function/method (backend and frontend), every component, and every
   class/subsystem component must carry a short comment explaining what it
   does. One line is enough for something simple; a few lines are warranted
   for real logic, a non-obvious invariant, or a role in a larger flow (a
   layer boundary, a port/adapter, a subsystem component).

2. **Explain WHAT and WHY, in plain language first.** Lead with what the code
   does and why it exists in terms a learner can follow, then add technical
   detail (types, edge cases, the specific library/pattern in play) as
   needed.

3. **Connect code to the bigger picture where it matters.** When a piece of
   code plays a specific architectural role (application-service layer,
   transaction boundary, subsystem component, port a new provider would
   implement), say so. The goal is for comments to teach the codebase's own
   architecture as the owner reads through it.

4. **Applies to new code and to code you're already touching.** When editing
   an existing function/component with no comment, add one as part of the
   change rather than leaving it silently undocumented.

5. **Comment density scales with complexity, not line count.** A trivial
   one-line getter or a simple prop-passthrough needs only a single clear
   line. Save longer explanations for real business logic, a non-obvious
   tradeoff, a workaround, or a pattern worth recognizing elsewhere.

6. **Don't let comments go stale.** If you change what a function/component
   does, update its comment in the same change — a wrong comment misleads a
   learner more than no comment at all.

## Memory & state

- Consult the project's memory files (patterns, decisions, known-issues)
  before starting work.
- Update state files after every meaningful work chunk.
- Memory and state files must not reference `deprecated/` as implementation
  guidance. Supersede stale decisions instead of carrying conflicting
  strategy forward.
- Do not trust a claim in known-issues, recommendations, or skill-gap logs at
  face value — verify against current code/tests before acting on it. These
  logs go stale; the code and test output are the source of truth.

## Development workflow

This is the required sequence for every piece of work, regardless of which
LLM or agent is driving.

1. **Orient before touching code.** Read the memory files (patterns,
   decisions, known-issues) — verify anything cited there against the actual
   code first. Confirm which area of the product the work belongs to. Never
   treat `deprecated/` as guidance.

2. **Branch.** Name it `type/capability-description` (`feature/`, `fix/`,
   `refactor/`, `docs/`, `chore/`) — describe the capability delivered, not
   the file touched. A branch name must survive being read six months later
   with no other context.

3. **Implement inside the layer/component boundaries** defined in the
   frontend and backend rule files. Flag any pre-existing violation
   encountered before continuing unrelated work — don't silently fix and move
   on, and don't silently leave it either.

4. **Do not write new tests immediately after implementation.** Implement the
   change first. Instead of writing the tests it would need, log each one in
   an awaiting-tests file — file/component, the behavior it should cover, and
   why it matters — and leave it unwritten. Wait for the owner to manually
   confirm the implementation works, then wait for them to review the log and
   explicitly tell you which entries to write before authoring any test code.
   This applies only to net-new tests — never skip, weaken, or delete an
   existing test that already covers code you touched.

5. **Verify locally before every commit — no exceptions.** Run the
   repository's full check/lint/typecheck/test/build commands (the same ones
   CI runs). Local verification must catch failures first; a red CI run
   should be the exception, not routine.

6. **Commit in logical, reviewable units.** One logical change per commit.
   Format: `type(scope): imperative summary`, blank line, body explaining
   *why*. Split multi-part work into the sequence of commits a reviewer could
   approve independently. Never bundle unrelated changes into one commit, and
   never commit files you didn't intentionally change (check status/diff
   before staging).

7. **Never push or open a PR without asking first, every time.** `git push`
   and PR creation require an explicit go-ahead from the owner in that
   specific turn — a prior approval or "continue" does not carry forward.

8. **The repository owner is the sole author.** Commits and PRs must show
   only them. Never add `Co-Authored-By` trailers, "Generated with ..."
   footers, or any other assistant byline to commit messages or PR
   descriptions.

9. **Open the PR with this structure:** Problem → Context → Solution →
   Technical approach → Testing → Screenshots → Future improvements.
   Explicitly state what's out of scope.

10. **Update state after each meaningful chunk.** Current-feature and
   last-output state files must reflect reality so the next session doesn't
   have to re-derive context. If a decision supersedes something in the
   decisions file, record the supersession — don't leave both as live,
   conflicting guidance.

11. **Keep `docs/` honest.** It is committed, linkable documentation, not a
    one-time audit snapshot. Treat a stale claim in it the same as a failing
    test — correct it when encountered.
