# Independent verification guide

Use a fresh read-only reviewer after implementation and before reporting the
change complete. Give it the accepted change record and include untracked
files. The reviewer must not edit files.

1. Read `AGENTS.md`, `REVIEW.md`, the accepted specification and plan, and
   relevant detailed rules.
2. Inspect the complete change: tracked, staged and untracked files, plus the
   branch diff against `dev` where applicable. Do not rely on the author's
   summary.
3. Check that the implementation follows the accepted behavior and plan,
   handles relevant success and failure paths, and does not weaken existing
   checks or add unrelated work.
4. Run the narrowest read-only checks from
   `docs/engineering/development-guide.md`; do not edit, commit, push, merge
   or open a pull request.
5. Report **Pass** or **Fail** first. List confirmed problems with file and
   line references, then list anything that could not be confirmed.
