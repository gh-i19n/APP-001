<!-- Pull requests go into dev. Only dev goes into main. -->

## What changed

<!-- The visible result, in a few lines. -->

## Why

<!-- The problem this solves. Link the issue: Closes #123 -->

## Change record

<!-- docs/changes/<issue-number>-<slug>/ for features, or "Small fix" -->

## Checks run

<!-- Paste each command's result line. Never list a check you did not run. -->

## Not checked

<!-- What you could not verify, and why. Write "Nothing" if everything ran. -->

## Screenshots

<!-- One screenshot of each new or changed screen, saved under
docs/screenshots/<change-name>/ and shown here. Write "No screen changes"
if none changed. -->

## Database

- [ ] This change adds a Flyway migration. Applied migrations were not edited.

## Personal data

- [ ] This change collects, shows, stores or sends personal data in a new way.
      If ticked, link the data protection impact assessment or the decision
      that none is needed.

## Manual review

<!-- Until the ANTHROPIC_API_KEY secret exists, Claude review is a manual gate:
review against REVIEW.md (or run /ai-native-sdlc:verify-change and the
security-reviewer agent), write the findings here, then tick the box. -->

If you authored this PR, submit a GitHub review comment saying that you
reviewed this PR on the current commit, or complete the attestation below.
GitHub does not allow authors to approve their own PRs.

- [ ] I reviewed this change against `REVIEW.md` and recorded the findings below.

Reviewed commit:

Findings:

<!-- A person writes findings and ticks the manual-review box after reviewing.
Assistant reviewer evidence is supporting evidence, not this attestation. -->
<!-- Paste the full current head commit after "Reviewed commit:". A new commit
requires a fresh review. An independent current-commit approval also satisfies
the local review gate. Never let an assistant fill this attestation for you. -->

## AI assistance

- [ ] Claude or another assistant wrote part of this change, and I have read
      and understood all of it.
