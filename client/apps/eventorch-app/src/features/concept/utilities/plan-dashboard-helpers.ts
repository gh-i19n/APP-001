export function isApprovedPlanStatus(status: string): boolean {
  return status === "PLANNING_APPROVED";
}

export function buildPlanningIssueAnswer(
  answer: Record<string, unknown>,
): Record<string, unknown> {
  if (!("response" in answer)) {
    return answer;
  }
  const response =
    typeof answer.response === "string" ? answer.response.trim() : "";
  return { required: true, details: response };
}
