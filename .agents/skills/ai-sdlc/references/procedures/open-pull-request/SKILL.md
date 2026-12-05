---
name: open-pull-request
description: Open a pull request for the current branch into the integration branch, with the repository's template, verification evidence and screenshots. Only a person starts this.
disable-model-invocation: true
argument-hint: "[issue number]"
---

# Open a pull request

Opening a pull request publishes work, so do it only when the person asked.
Never merge it, approve it, or push to a protected branch.

## Branches

Read the branch names from the **Branches** section of the repository's
`CLAUDE.md` or `AGENTS.md`. Where none is named, use these defaults:

- **Integration branch:** `dev`, or the repository's default branch when no
  `dev` branch exists.
- **Production branch:** `main`.

## Steps

1. Confirm the branch is a feature branch, not the integration branch, the
   production branch or another protected branch, and that verification ran
   (`/ai-native-sdlc:verify-change`). If it did not, run it first.
2. Choose the base: the integration branch. A change into the production
   branch only ever comes from the integration branch, as its own release
   pull request.
3. Make sure every new or changed screen has a screenshot at desktop and
   mobile widths, saved where the **Screenshots** section of `CLAUDE.md`
   says. If any is missing, take it first. Never commit screenshots unless
   the repository says to.
4. Read the repository's pull request template (`.github/PULL_REQUEST_TEMPLATE.md`,
   or the organisation default) and fill every section from the real work:
   - **Checks run:** the result lines from verification, never a check that
     did not run.
   - **Not checked:** what could not be verified, and why.
   - **Change record:** the `docs/changes/` folder, or "Small fix".
   - **Personal or sensitive data:** tick only if this change handles such
     data in a new way, and link the assessment.
   - **AI assistance:** leave it unchecked for the person to confirm.
   - **Screenshots:** link local evidence or state "No screen changes".
   - **Manual review**, if the template has it: never tick the box; only a
     person does, after their own review. Write the verifier's and security
     reviewer's findings under it, labelled "Assistant self-review".
   - Link the issue with `Closes #<number>` when `$ARGUMENTS` or the branch
     names one.
5. Show the title and body. After the person confirms, push the branch with
   `git push -u origin <branch>` and run
   `gh pr create --base <integration branch> --title "<title>" --body-file <file>`.
   The title follows Conventional Commits, for example
   `feat(scheduling): appointment reminders`.
6. Report the pull request link and local screenshot paths. External
   messages and screenshot deletion require explicit owner authorization.
   A person merges.

## Eventorch adapter rules

Read the root instructions first. Both assistants use the same accepted
change folder and human gates. Codex reads this procedure as Markdown; slash
commands shown above are Claude invocations, not Codex commands.
Do not re-request an acceptance already given for the current artifact.
New tests require owner authorization. No external messages, merges or
production operations are authorized by reading this procedure.
