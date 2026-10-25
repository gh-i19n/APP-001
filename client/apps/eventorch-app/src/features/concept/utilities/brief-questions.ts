/** Brief contradictions that the Brief contradictions journey can settle. */
export function isBriefQuestion(issue: {
  readonly briefVersionContradiction?: boolean;
}) {
  return issue.briefVersionContradiction === true;
}

export function isUnsettledQuestion(status: string) {
  return status !== "RESOLVED" && status !== "DISMISSED";
}

/** One canonical count for every badge and workflow gate tracking open brief contradictions. */
export function countUnsettledBriefQuestions(
  issues: readonly (Parameters<typeof isBriefQuestion>[0] & {
    readonly status: string;
  })[],
) {
  return issues.filter(
    (issue) => isBriefQuestion(issue) && isUnsettledQuestion(issue.status),
  ).length;
}
