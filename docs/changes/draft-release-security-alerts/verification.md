# Security alert remediation verification

Date: 2026-12-16 | Branch: `codex/security-alert-remediation` | Base: `origin/dev` at `95ace03f7e4b42b18289936f6179c87cf82ff19d`

## Local checks

| Check                                     | Result                                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| AI SDLC build-stage prerequisite          | Passed; accepted intent, specification and plan verified.                                       |
| Java production compilation               | Passed with `./gradlew compileJava --rerun-tasks` after the final log-sanitization change.      |
| Frozen frontend install                   | Passed with `pnpm install --frozen-lockfile`.                                                   |
| Frontend lint                             | Passed across all 11 lint tasks.                                                                |
| Frontend type-check                       | Passed across all 11 type-check tasks.                                                          |
| Frontend production build                 | Passed across planner, portal and vendor applications.                                          |
| Dependency audit                          | Fresh `pnpm audit` and `pnpm audit --dev` report no known vulnerabilities.                      |
| Retained workflow and evaluation checks   | 65 passed; 0 failed. Product application tests were not added or run, per the owner's decision. |
| Changed-file format and whitespace checks | Passed with `check-changed-format.mjs`, responsive-audit syntax check and `git diff --check`.   |
| Independent verification                  | Passed; no confirmed code blockers.                                                             |
| Independent security review               | Passed; no blocking findings. The reviewed exception log now records only the exception class.  |

The responsive-audit output setup was manually exercised with its default
temporary root, a caller-selected directory, an existing file, a direct
symlink, and a symlinked parent. It created a private mode-0700 run directory,
preserved the selected parent's mode, and rejected file and symlink paths
without changing their targets. The two successful setup cases stopped at the
expected unavailable local Chrome endpoint; they do not verify browser
navigation or screenshots.

## Security review evidence

- The package authorization alert is a false positive: missing or invalid IDs
  fail closed, the caller must have event `READ` permission, and package lookup
  is scoped to both package and event IDs. GitHub alert #22 was dismissed as a
  false positive with that evidence.
- The disabled-CSRF alert is a false positive for this stateless API: it uses
  bearer headers and has no cookie or HTTP-session authentication path.
  Browser cookies are handled by the same-origin BFF. GitHub alert #6 was
  dismissed as a false positive with that evidence.
- The quota-mutating brief export now uses `POST`; browser EventSource calls
  use same-origin BFF routes and no longer put bearer tokens in URLs.
- The follow-up log review covered Resend and workflow email delivery,
  password recovery, Big Idea review, brief answer merging, field projection,
  budget estimates, brief classification, planning issue validation and
  resolution, exports and shared exception handling. These paths no longer log
  recipient addresses, subjects, extracted brief values, model-provided labels,
  user-controlled questions or field paths, provider response bodies,
  exception messages/stacks, output paths, or responsive-audit page text.
  Audit failures emit fixed diagnostics or an HTTP status; stdout contains only
  the generated directory name and route count.
- The first independent security review found a symlinked-parent/check-create
  gap in responsive-audit output setup and a null-action exception in the
  package permission guard. Both were fixed; the output-path scenarios above
  were rerun. The first review also found missing comments on the two new
  route handlers; those comments have been added.
- Final independent verification passed after the follow-up privacy fixes.
  The final security review found no blocking issues and recommended replacing
  one remaining exception-message log; that message and the associated user
  field path are now omitted, and the verifier confirmed the updated log.

## GitHub status and limits

On 2026-12-16, GitHub reports 17 open CodeQL alerts (10 high, 7 medium) and
147 open Dependabot alerts (13 critical, 63 high, 64 medium, 7 low) on the
default `main` branch. The two verified false-positive findings are dismissed.
The remaining findings refer to code and dependency versions still present on
`main`; local branch checks do not close them. The remediation branch has not
been pushed or scanned by GitHub, so the remote alert state can only be
confirmed after the repository owner publishes and merges the changes and
GitHub rescans the default branch.

This verification does not claim release readiness or closure of the remote
findings. Product application tests remain absent by the owner's decision.
