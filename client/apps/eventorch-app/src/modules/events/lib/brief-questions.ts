/** Brief gaps and contradictions that the Open Questions journey can settle. */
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
