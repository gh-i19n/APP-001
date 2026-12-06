// Public stdin gate for current-commit human review evidence. No API writes.
import { readFileSync } from "node:fs";

/**
 * Removes HTML comments (template guidance) from a pull request body. One
 * regex pass can leave a new "<!--" behind (for example "<!<!---->--"), so
 * strip until nothing changes, then drop any opener that was never closed.
 */
function withoutHtmlComments(text) {
  let previous;
  do {
    previous = text;
    text = text.replace(/<!--[\s\S]*?-->/g, "");
  } while (text !== previous);
  return text.replace(/<!--/g, "");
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
