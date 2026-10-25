import type { UserNotificationDto } from "@eventorch/api/contracts/collaboration";

/**
 * Only return routes whose identifier is the route's actual resource key.
 * Alerts without a safe, meaningful destination remain informational.
 */
export function getNotificationDestination(
  notification: UserNotificationDto,
): string | null {
  const eventPath = `/events/${encodeURIComponent(notification.eventId)}`;
  const entityId = encodeURIComponent(notification.entityId);

  switch (notification.entityType) {
    case "DELIVERY_PACKAGE":
    case "PACKAGE":
      return `${eventPath}/coordination/packages/${entityId}`;
    case "DELIVERY_PACKAGE_TASK":
      return `${eventPath}/coordination/packages/${entityId}`;
    case "SERVICE_ENGAGEMENT":
      return `${eventPath}/coordination/services/${entityId}`;
    case "PLANNING_ISSUE":
    case "AD_HOC":
      return `${eventPath}/my-work`;
    case "PACKAGE_DELIVERABLE":
      return `${eventPath}/coordination`;
    case "APPROVAL":
      return `${eventPath}/control/approvals`;
    case "EVENT_TEAM_MEMBER":
      return notification.notificationType === "EVENT_TEAM_MEMBER_REMOVED"
        ? null
        : `${eventPath}/people`;
    case "CLIENT_PORTAL_ACCESS":
    case "EVENT":
      return `${eventPath}/overview`;
    case "BRIEF_UNDERSTANDING_REVIEW":
      return `${eventPath}/concept/brief`;
    case "CONCEPT_INTERNAL_REVIEW":
      return `${eventPath}/concept`;
    case "BIG_IDEA_REVIEW":
      return `${eventPath}/concept/big-idea`;
    case "PROVIDER_INVITATION":
    case "PROVIDER_ASSIGNMENT":
      return `${eventPath}/coordination/vendors`;
    default:
      return null;
  }
}
