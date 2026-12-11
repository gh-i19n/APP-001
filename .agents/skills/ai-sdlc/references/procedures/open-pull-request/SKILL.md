---
name: open-pull-request
description: Prepare verified pull request evidence and a description for the repository owner to publish.
disable-model-invocation: true
argument-hint: "[issue number]"
---

# Open a pull request

The repository owner creates, reviews and merges pull requests. This procedure
prepares the branch, verification evidence and PR description for the owner to
publish. Never create or publish the PR, approve or merge it, or push to a
protected branch.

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
   - **Screenshots:** link local evidence or state "No screen changes".
   - Link the issue with `Closes #<number>` when `$ARGUMENTS` or the branch
     names one.
5. Review the completed title and body with the owner. The owner pushes the
   branch and creates the PR in GitHub, targeting `dev` for feature work or
   `main` for a release from `dev`. For a release, include the current
   `prepare-release` report so the owner can review the release evidence.

6. Report the prepared PR text, checks and screenshot paths. The owner
   performs their review in GitHub and decides whether to merge.

## Eventorch adapter rules

Read the root instructions first. Both assistants use the same accepted
change folder and human gates. Codex reads this procedure as Markdown; slash
commands shown above are Claude invocations, not Codex commands.
Do not re-request an acceptance already given for the current artifact.
New tests require owner authorization. Reading this procedure does not
authorize publishing a PR, merging, or production operations.
