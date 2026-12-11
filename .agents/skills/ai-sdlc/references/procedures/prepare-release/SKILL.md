---
name: prepare-release
description: Check whether the integration branch is ready to go to production and report what the release contains, its risks and its rollback. Use before merging the integration branch into the production branch, before a production deploy, or when asked whether a release is ready. Changes nothing.
---

# Prepare a release

Produce a readiness report for promoting the integration branch to the
production branch (or a pre-production branch such as `staging` to
production, where the repository uses one). Read only: do not merge, push,
tag or deploy. The release manager does that.

Read the branch names from the **Branches** section of the repository's
`CLAUDE.md` or `AGENTS.md`. Where none is named, the integration branch is
`dev` and the production branch is `main`. Below, `<integration>` and
`<production>` stand for those names.

## Steps

1. Fetch and compare: `git fetch origin`, then
   `git log --oneline origin/<production>..origin/<integration>`. List the
   merged pull requests in the range
   (`gh pr list --base <integration> --state merged --limit 100`) and match
   them to the commits.
2. For each pull request, confirm:
   - its checks passed (`gh pr checks <number>`);
   - the repository owner reviewed the change before merging. GitHub does not
     record an approval from the PR author, and no approval check is required;
   - a feature has an accepted change record in `docs/changes/`.
3. Check the latest CI run on the integration branch passed
   (`gh run list --branch <integration> --limit 5`).
4. Look for release risks in `git diff origin/<production>...origin/<integration>`:
   - new or renamed environment variables (`.env.example` files, build
     configuration, configuration packages) that production needs before
     deploy;
   - changes to caching rules, authentication, or API contracts that need
     another service released first;
   - database or API changes another service has not deployed yet;
   - new dependencies, and any open Dependabot or code scanning alerts
     (`gh api repos/{owner}/{repo}/code-scanning/alerts?state=open`).
5. Read `docs/incidents/` for anything that applies to this release.
6. Report:
   - **Ready** or **Not ready**, with the reason.
   - **Included changes**, one line each with its pull request.
   - **Before release:** environment variables to set, other releases to
     wait for, people to tell.
   - **Rollback:** how to return to the previous production version (for
     example, promote the previous production deployment on the hosting
     platform; then revert the merge on the production branch through a pull
     request).
7. Give the completed report to the repository owner to review before they
   create a release pull request. It is decision evidence; no automated PR or
   review gate consumes it.

   ```markdown
   ## Release readiness

   Status: Ready
   Prepared from dev commit: <full current dev SHA>

   ## Included changes

   <one line per pull request>

   ## Before release

   <required actions, or Nothing>

   ## Rollback

   <verified rollback steps>
   ```

   Do not recommend a release when status is Not ready. The owner checks the
   report against the current `dev` tip and decides whether to create and
   merge the release PR.

## Eventorch adapter rules

Read the root instructions first. Both assistants use the same accepted
change folder and human gates. Codex reads this procedure as Markdown; slash
commands shown above are Claude invocations, not Codex commands.
Do not re-request an acceptance already given for the current artifact.
New tests require owner authorization. No external messages, merges or
production operations are authorized by reading this procedure.
