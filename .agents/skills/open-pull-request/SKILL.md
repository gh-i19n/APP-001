---
name: open-pull-request
description: Prepare a verified pull request title, body, and evidence for the repository owner to publish after reviewing the exact requested head and base.
---

# Prepare a pull request

This skill prepares the pull request content and evidence. The owner creates,
reviews, and merges it. Do not publish, approve, merge, or push to a protected
branch.

1. Confirm the exact head and base branches requested. Feature work targets
   `dev`; a release targets `main` with `dev` as its head. Do not substitute a
   branch.
2. Review the completed change verification and current branch status. For UI
   changes, include required screenshots. Do not invent a passed check or an
   owner review.
3. Read `.github/PULL_REQUEST_TEMPLATE.md` and prepare a title and body using
   its sections. Include problem, context, solution, technical approach,
   testing, screenshots, future improvements, and explicit exclusions.
4. Include the change record link, exact commands and results, and all checks
   not run with the reason. Mention personal-data decisions when applicable.
5. Present the prepared text and branch mapping to the owner for publishing.

The owner reviews the prepared title, body, branch mapping and evidence, then
publishes from the repository account.
