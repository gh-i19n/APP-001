# Independent security and privacy review guide

Use a separate fresh read-only reviewer for changes to authentication,
permissions, uploads, external input, dependencies, workflows or personal data.
Give it the accepted change record and include untracked files. The reviewer
must not edit files, commit, push, merge or call external services.

1. Read `AGENTS.md`, `REVIEW.md`, the accepted change record and the full
   tracked, staged and untracked diff.
2. Trace affected behavior end to end. Check authorization and least
   privilege, secret handling, input validation, shell and path safety,
   workflow permissions and untrusted values, dependency provenance, error
   handling, and any personal or sensitive data flow.
3. Confirm each finding against the code path. Do not report guesses as
   confirmed issues; list unverified concerns separately.
4. Report **No blocking findings** or list findings by severity, with file,
   line, scenario and the smallest correction. Identify any privacy impact
   assessment decision needed under the Nigeria Data Protection Act.
