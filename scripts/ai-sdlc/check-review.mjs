// Public stdin gate for current-commit human review evidence. No API writes.
import { readFileSync } from "node:fs";

/**
 * Removes HTML comments (template guidance) from a pull request body, so a
 * checkbox hidden in a comment never counts as an attestation. It cuts out
 * one comment at a time and stops only when no "<!--" is left, because
 * removing one comment can join pieces into a new opener (for example
 * "<!<!---->--"). An unclosed comment hides the rest of the body, as it does
 * when GitHub renders it. Each step removes at least four characters, so the
 * loop always ends.
 */
function withoutHtmlComments(text) {
  let remaining = text;
  for (;;) {
    const start = remaining.indexOf("<!--");
    if (start === -1) return remaining;
    const end = remaining.indexOf("-->", start + 4);
    remaining =
      end === -1
        ? remaining.slice(0, start)
        : remaining.slice(0, start) + remaining.slice(end + 3);
  }
}

/** Evaluates latest actionable reviews and explicit author attestation. */
function reviewEvidence({ pullRequest, reviews }) {
  const head = pullRequest?.head?.sha;
  const author = pullRequest?.user?.login;
  if (
    !/^[a-f0-9]{40}$/i.test(head ?? "") ||
    typeof author !== "string" ||
    !Array.isArray(reviews)
  ) {
    throw new Error("Invalid review metadata");
  }
  const latest = new Map();
  const ordered = [...reviews].sort(
    (a, b) =>
      String(a.submitted_at ?? "").localeCompare(
        String(b.submitted_at ?? ""),
      ) || Number(a.id ?? 0) - Number(b.id ?? 0),
  );
  for (const review of ordered) {
    if (
      review.user?.login &&
      ["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(review.state)
    ) {
      latest.set(review.user.login, review);
    }
  }
  const independent = [...latest.values()].filter(
    (review) =>
      review.user.login !== author &&
      review.user.type !== "Bot" &&
      review.commit_id === head,
  );
  if (independent.some((review) => review.state === "CHANGES_REQUESTED")) {
    throw new Error(
      "Manual review needed: current-commit changes are still requested.",
    );
  }
  if (independent.some((review) => review.state === "APPROVED"))
    return "Independent approval of the current commit recorded.";

  // GitHub does not allow a PR author to approve their own PR. A submitted
  // COMMENTED review is therefore the author's available GitHub review
  // action. Accept it only when its statement is explicit and it targets the
  // exact current commit; ordinary comments and stale reviews do not qualify.
  const latestAuthorReview = ordered
    .filter(
      (review) =>
        review.user?.login === author &&
        review.user.type !== "Bot" &&
        ["APPROVED", "CHANGES_REQUESTED", "COMMENTED", "DISMISSED"].includes(
          review.state,
        ),
    )
    .at(-1);
  const authorReviewBody = withoutHtmlComments(
    String(latestAuthorReview?.body ?? ""),
  ).trim();
  if (
    latestAuthorReview?.state === "COMMENTED" &&
    latestAuthorReview.commit_id === head &&
    /\b(?:(?:i|we) (?:have )?reviewed (?:this|the) (?:pr|pull request)|(?:this|the) (?:pr|pull request) (?:has|was) been reviewed)\b/i.test(
      authorReviewBody,
    )
  ) {
    return "Author's explicit GitHub review of the current commit recorded.";
  }

  const body = withoutHtmlComments(String(pullRequest.body ?? ""));
  const section =
    body.match(
      /^##\s+Manual review\s*\r?\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/im,
    )?.[1] ?? "";
  const attested = /^\s*[-*]\s+\[[xX]\]\s+I reviewed this change\b/m.test(
    section,
  );
  const reviewedCommit = section.match(
    /^Reviewed commit:\s*([a-f0-9]{40})\s*$/im,
  )?.[1];
  const findings =
    section
      .match(/^Findings:\s*([\s\S]*?)(?=^Reviewed commit:|$(?![\s\S]))/im)?.[1]
      ?.trim() ?? "";
  if (
    !attested ||
    reviewedCommit !== head ||
    findings.length < 10 ||
    /^(?:\.\.\.|<.*>|todo|pending)$/i.test(findings)
  ) {
    throw new Error(
      "Manual review needed: record human findings and the current reviewed commit, then attest.",
    );
  }
  return "Author attestation and findings for the current commit recorded.";
}

try {
  console.log(reviewEvidence(JSON.parse(readFileSync(0, "utf8"))));
} catch (error) {
  console.error(
    error instanceof SyntaxError
      ? "Manual review needed: invalid review input."
      : error.message,
  );
  process.exitCode = 1;
}
