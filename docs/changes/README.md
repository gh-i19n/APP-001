# Change records

Every feature and every significant fix gets a folder here, named after its
issue: `docs/changes/<issue-number>-<short-name>/`, for example
`docs/changes/142-triage-and-vitals/`. The folder holds what each stage of this
repository's delivery lifecycle produced, so anyone can see why the code
is the way it is.

| File        | Stage  | Written with    | Accepted by                     |
| ----------- | ------ | --------------- | ------------------------------- |
| `intent.md` | Plan   | `$write-intent` | The product owner               |
| `spec.md`   | Design | `$write-spec`   | The lead developer              |
| `plan.md`   | Build  | `$write-plan`   | The developer who will build it |

Each file starts with a status line: `Draft`, `Accepted`, `Superseded` or
`Closed`. Acceptance is a merged pull request or a commit that changes the
status, so git history records who accepted what and when.

## When to skip

A small fix (a typo, a one-file bug fix, a dependency update) needs no
folder. Write the reasoning in the pull request instead. If a fix turns out
to need design, stop and write an `intent.md`.

## Keeping records true

- If the work departs from `plan.md`, update it in the same commit as the code.
- Never put personal details, credentials or tokens in a record.
- Keep the folders after the work ships. Mark replaced records `Superseded`
  and link their replacement.

## Use in Codex

Start with `$ai-sdlc` or invoke one of the direct skills in
`.agents/skills/`. Resume the same folder across sessions. Record each human
acceptance, its date and evidence in the artifact, then preserve it in Git
history. An assistant verdict does not accept a human gate.
Do not ask for the same acceptance again unless its scope changes materially.
