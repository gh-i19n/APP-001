---
name: verify-change
description: Verify a finished change against its accepted specification and plan, run the relevant repository checks, and report evidence and gaps accurately.
---

# Verify a change

1. Read the change records and repository instructions. Inspect `git status`,
   the full diff including untracked files, and the affected components.
2. Run the narrowest existing checks first, then required repository checks
   for the affected area. Use the commands in
   `docs/engineering/development-guide.md`.
3. Never weaken or skip existing checks to make a result pass. New tests need
   explicit owner authorization; otherwise log the missing case in
   `docs/testing/awaiting-tests.md`.
4. For UI changes, exercise relevant loading, empty, error, unauthorized, and
   success states at desktop and mobile widths. Check keyboard use, browser
   console and network activity; save screenshots where repository guidance
   requires them.
5. Use a fresh, read-only verifier for the full diff. Use a separate
   read-only security review when the change touches authentication,
   permissions, uploads, external input, dependencies, workflows, or personal
   data. Include untracked files.
6. Report commands and their actual result, browser evidence, reviewer
   findings, and anything not checked. Do not claim a check was run if it was
   not.
