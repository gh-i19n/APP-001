/** Brief contradictions that the Brief contradictions journey can settle. */
export function isBriefQuestion(issue: {
  readonly source: string;
  readonly resolutionItemType: string | null;
  readonly briefClarification?: boolean;
}) {
  return issue.briefClarification ?? (issue.source === 'SYSTEM_RULE' ||
    (issue.source === 'AI_INFERRED' &&
      issue.resolutionItemType === 'CONFLICTING_INFORMATION'))
}

export function isUnsettledQuestion(status: string) {
  return status !== 'RESOLVED' && status !== 'DISMISSED'
}

/** One canonical count for every badge and workflow gate tracking open brief contradictions. */
export function countUnsettledBriefQuestions(
  issues: readonly (Parameters<typeof isBriefQuestion>[0] & {
    readonly status: string
  })[],
) {
  return issues.filter(
    (issue) => isBriefQuestion(issue) && isUnsettledQuestion(issue.status),
  ).length
}
