import {
  canEventAction,
  type EventAuthorizationSnapshot,
} from "@eventorch/api/access/event-authorization";
import type {
  DeliveryPackage,
  PackageSubmissionCheck,
  PackageTeamMember,
} from "@eventorch/api/contracts/coordination-commercial";
import type { EventTeamMemberResponse } from "@eventorch/api/contracts/corporate-planning";
import type { EventRole } from "@eventorch/api/contracts/orchestration";

export interface EventOverviewNextStep {
  readonly title: string;
  readonly description: string;
  readonly action: string;
  readonly href: string;
}

interface CoordinationNextStepInput {
  readonly eventId: string;
  readonly authorization: EventAuthorizationSnapshot;
  readonly organizationRole: string | null;
  readonly currentUserId: string | null;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly packages: readonly DeliveryPackage[];
}

function packageHref(
  eventId: string,
  deliveryPackage: DeliveryPackage,
  tab: PackageSubmissionCheck["tab"] = "overview",
): string {
  return `/events/${eventId}/coordination/packages/${deliveryPackage.id}?tab=${tab}`;
}

function nextSubmissionCheck(
  deliveryPackage: DeliveryPackage,
): PackageSubmissionCheck | undefined {
  return deliveryPackage.submissionReadiness?.checks.find(
    (check) => !check.complete,
  );
}

function packageLeadName(
  deliveryPackage: DeliveryPackage,
  teamMembers: readonly EventTeamMemberResponse[],
): string {
  const lead = deliveryPackage.packageTeam.find(
    (member) => member.role === "ACCOUNTABLE",
  );
  return (
    teamMembers.find((member) => member.id === lead?.teamMemberId)?.name ??
    "the Package Lead"
  );
}

function currentPackageMember(
  deliveryPackage: DeliveryPackage,
  teamMemberId: string | null,
): PackageTeamMember | undefined {
  if (!teamMemberId) return undefined;
  return deliveryPackage.packageTeam.find(
    (member) => member.teamMemberId === teamMemberId,
  );
}

function eventRoleStep(
  role: EventRole | null,
  eventId: string,
  blockedPackage?: DeliveryPackage,
): EventOverviewNextStep {
  if (role === "DELIVERY_LEAD") {
    return blockedPackage
      ? {
          title: `Unblock ${blockedPackage.name}`,
          description:
            "Review the package blockers and move the delivery work forward.",
          action: "Review package",
          href: packageHref(eventId, blockedPackage),
        }
      : {
          title: "Coordinate delivery work",
          description:
            "Review package progress, dependencies, and open event risks.",
          action: "Open Coordination",
          href: `/events/${eventId}/coordination/master-plan`,
        };
  }

  if (role === "COLLABORATOR") {
    return {
      title: "Continue your assigned work",
      description: "Review the tasks and deliverables assigned to you.",
      action: "Open my work",
      href: `/events/${eventId}/my-work`,
    };
  }

  if (role === "REVIEWER") {
    return {
      title: "Check your review queue",
      description:
        "Open the items assigned for your review and record your decision.",
      action: "Open reviews",
      href: `/events/${eventId}/my-work`,
    };
  }

  if (role === "OBSERVER") {
    return {
      title: "View event progress",
      description:
        "Track the approved plan and current delivery status. Your event role is view-only.",
      action: "View the plan",
      href: `/events/${eventId}/coordination/master-plan`,
    };
  }

  return {
    title: "View event progress",
    description: "Open the event plan and check its current status.",
    action: "View the plan",
    href: `/events/${eventId}/coordination/master-plan`,
  };
}

/**
 * Resolves a coordination next step for the signed-in person's actual scope.
 * Event-wide package approval is handled before package-scoped assignments;
 * org Admin/Member standing alone is not treated as a delivery role.
 */
export function coordinationRoleNextStep({
  eventId,
  authorization,
  organizationRole,
  currentUserId,
  teamMembers,
  packages,
}: CoordinationNextStepInput): EventOverviewNextStep | null {
  const activePackages = packages.filter(
    (deliveryPackage) =>
      deliveryPackage.lifecycleStatus !== "CANCELLED" &&
      deliveryPackage.lifecycleStatus !== "CLOSED",
  );
  const role = authorization.role;
  const isLeadPlanner = role === "LEAD_PLANNER";
  const isOrganizationAdminWithoutEventRole =
    role === null &&
    organizationRole === "ORG_ADMIN" &&
    authorization.permissions.includes("APPROVE_PLAN");

  if (isLeadPlanner) {
    const awaitingReview = activePackages.filter(
      (deliveryPackage) => deliveryPackage.lifecycleStatus === "PLANNED",
    );
    const nextPackage = awaitingReview[0];
    if (nextPackage) {
      return {
        title: "Review submitted package plans",
        description:
          awaitingReview.length === 1
            ? `${nextPackage.name} is waiting for your approval.`
            : `${awaitingReview.length} packages are waiting for your approval. Start with ${nextPackage.name}.`,
        action: "Review package",
        href: packageHref(eventId, nextPackage),
      };
    }

    const budgetToAgree = activePackages.find(
      (deliveryPackage) =>
        deliveryPackage.lifecycleStatus === "DRAFT" &&
        nextSubmissionCheck(deliveryPackage)?.code === "ALLOCATION",
    );
    if (budgetToAgree) {
      return {
        title: `Agree the budget for ${budgetToAgree.name}`,
        description:
          "The Package Lead cannot submit this plan until its service estimates are covered by an agreed package budget.",
        action: "Review package budget",
        href: packageHref(eventId, budgetToAgree, "budget"),
      };
    }

    const beingPrepared = activePackages.find(
      (deliveryPackage) => deliveryPackage.lifecycleStatus === "DRAFT",
    );
    if (beingPrepared) {
      const nextCheck = nextSubmissionCheck(beingPrepared);
      if (beingPrepared.reviewFeedback?.trim()) {
        const leadName = packageLeadName(beingPrepared, teamMembers);
        return {
          title: `Waiting for ${leadName} to update ${beingPrepared.name}`,
          description:
            "The Lead Planner requested changes. The Package Lead needs to address the feedback and submit the plan again.",
          action: "View requested changes",
          href: packageHref(eventId, beingPrepared),
        };
      }
      if (beingPrepared.submissionReadiness?.readyToSubmit) {
        const leadName = packageLeadName(beingPrepared, teamMembers);
        return {
          title: `${beingPrepared.name} is ready for submission`,
          description: `${leadName} needs to submit the package before you can review it.`,
          action: "View package",
          href: packageHref(eventId, beingPrepared),
        };
      }
      if (nextCheck) {
        const leadName = packageLeadName(beingPrepared, teamMembers);
        return {
          title: `Waiting for ${leadName}`,
          description: `${leadName} needs to complete “${nextCheck.label}” before ${beingPrepared.name} can be submitted for review.`,
          action: "View package",
          href: packageHref(eventId, beingPrepared, nextCheck.tab),
        };
      }
      return {
        title: "Track package preparation",
        description:
          `${beingPrepared.name} is still being prepared by its Package Lead. ` +
          "The submission readiness details are unavailable; reload the package before following up.",
        action: "View package",
        href: packageHref(eventId, beingPrepared),
      };
    }
  }

  const currentTeamMember = teamMembers.find(
    (member) => member.userId === currentUserId,
  );
  const teamMemberId = currentTeamMember?.id ?? null;
  const scopedPackages = activePackages.flatMap((deliveryPackage) => {
    const packageMember = currentPackageMember(deliveryPackage, teamMemberId);
    return packageMember ? [{ deliveryPackage, packageMember }] : [];
  });

  const pendingReview = scopedPackages.find(
    ({ deliveryPackage, packageMember }) =>
      packageMember.role === "REVIEWER" &&
      deliveryPackage.deliverables.some(
        (deliverable) => deliverable.status === "SUBMITTED",
      ),
  );
  if (pendingReview) {
    return {
      title: "Review a submitted deliverable",
      description: `${pendingReview.deliveryPackage.name} has work waiting for your review.`,
      action: "Review deliverable",
      href: `/events/${eventId}/coordination/packages/${pendingReview.deliveryPackage.id}?tab=outputs`,
    };
  }

  const accountableDraft = scopedPackages.find(
    ({ deliveryPackage, packageMember }) =>
      packageMember.role === "ACCOUNTABLE" &&
      deliveryPackage.lifecycleStatus === "DRAFT",
  );
  if (accountableDraft) {
    const { deliveryPackage } = accountableDraft;
    const nextCheck = nextSubmissionCheck(deliveryPackage);
    if (deliveryPackage.reviewFeedback?.trim()) {
      return {
        title: `Update ${deliveryPackage.name}`,
        description: deliveryPackage.reviewFeedback,
        action: "Address requested changes",
        href: packageHref(eventId, deliveryPackage),
      };
    }
    if (deliveryPackage.submissionReadiness?.readyToSubmit) {
      return {
        title: `Submit ${deliveryPackage.name} for review`,
        description:
          "The package plan meets its submission checks. Send it to the Lead Planner for review.",
        action: "Open package to submit",
        href: packageHref(eventId, deliveryPackage),
      };
    }
    if (
      nextCheck?.code === "ALLOCATION" &&
      !canEventAction(authorization, "MANAGE_COMMERCIALS")
    ) {
      return {
        title: "Waiting for the package budget",
        description:
          "A Lead Planner or financial owner must agree a budget that covers the service estimates before this package can be submitted.",
        action: "View package budget",
        href: packageHref(eventId, deliveryPackage, "budget"),
      };
    }
    if (nextCheck) {
      return {
        title: nextCheck.label,
        description: nextCheck.detail,
        action: "Continue package plan",
        href: packageHref(eventId, deliveryPackage, nextCheck.tab),
      };
    }
    return {
      title: `Continue ${deliveryPackage.name}`,
      description:
        "Submission readiness details are unavailable. Reload the package before deciding what it needs.",
      action: "Open your package",
      href: packageHref(eventId, deliveryPackage),
    };
  }

  const accountableSubmitted = scopedPackages.find(
    ({ deliveryPackage, packageMember }) =>
      packageMember.role === "ACCOUNTABLE" &&
      deliveryPackage.lifecycleStatus === "PLANNED",
  );
  if (accountableSubmitted) {
    return {
      title: "Your package is awaiting review",
      description:
        `${accountableSubmitted.deliveryPackage.name} has been submitted to the Lead Planner. ` +
        "You can check its status while the review is in progress.",
      action: "View your package",
      href: packageHref(eventId, accountableSubmitted.deliveryPackage),
    };
  }

  const assignedWork = scopedPackages.find(
    ({ deliveryPackage, packageMember }) => {
      const hasOpenTask = deliveryPackage.tasks.some(
        (task) =>
          task.assignedPackageMemberId === packageMember.id &&
          task.status !== "DONE",
      );
      const hasOpenDeliverable = deliveryPackage.deliverables.some(
        (deliverable) =>
          deliverable.ownerPackageMemberId === packageMember.id &&
          deliverable.status !== "ACCEPTED" &&
          deliverable.status !== "WAIVED",
      );
      return hasOpenTask || hasOpenDeliverable;
    },
  );
  if (assignedWork) {
    return {
      title: `Continue work for ${assignedWork.deliveryPackage.name}`,
      description:
        "Review the tasks and deliverables assigned to you and update their progress.",
      action: "Open package work",
      href: `/events/${eventId}/coordination/packages/${assignedWork.deliveryPackage.id}?tab=outputs`,
    };
  }

  const accountableActive = scopedPackages.find(
    ({ deliveryPackage, packageMember }) =>
      packageMember.role === "ACCOUNTABLE" &&
      deliveryPackage.lifecycleStatus !== "DRAFT" &&
      deliveryPackage.lifecycleStatus !== "PLANNED",
  );
  if (accountableActive) {
    return {
      title: `Track ${accountableActive.deliveryPackage.name}`,
      description:
        "Review the approved package and keep its delivery work moving.",
      action: "Open package work",
      href: `/events/${eventId}/coordination/packages/${accountableActive.deliveryPackage.id}?tab=outputs`,
    };
  }

  const scopedMembership = scopedPackages[0];
  if (scopedMembership) {
    const { deliveryPackage, packageMember } = scopedMembership;
    const href = packageHref(eventId, deliveryPackage);
    if (packageMember.role === "REVIEWER") {
      return {
        title: `Check ${deliveryPackage.name} for review work`,
        description:
          "Review the package outputs and record a decision when an item is submitted.",
        action: "Open package outputs",
        href: `/events/${eventId}/coordination/packages/${deliveryPackage.id}?tab=outputs`,
      };
    }
    if (packageMember.role === "OBSERVER") {
      return {
        title: `View ${deliveryPackage.name}`,
        description:
          "Track this package’s progress. Your package role is view-only.",
        action: "View package",
        href,
      };
    }
    return {
      title: `Coordinate ${deliveryPackage.name}`,
      description:
        "Review the package work and follow up on the responsibilities assigned to you.",
      action: "Open package work",
      href: `/events/${eventId}/coordination/packages/${deliveryPackage.id}?tab=outputs`,
    };
  }

  if (isOrganizationAdminWithoutEventRole) {
    const awaitingReview = activePackages.find(
      (deliveryPackage) => deliveryPackage.lifecycleStatus === "PLANNED",
    );
    if (awaitingReview) {
      return {
        title: "Check pending package approvals",
        description: `${awaitingReview.name} is waiting for an approval decision.`,
        action: "Open approval",
        href: packageHref(eventId, awaitingReview),
      };
    }

    const beingPrepared = activePackages.find(
      (deliveryPackage) => deliveryPackage.lifecycleStatus === "DRAFT",
    );
    if (beingPrepared) {
      const nextCheck = nextSubmissionCheck(beingPrepared);
      const leadName = packageLeadName(beingPrepared, teamMembers);
      if (beingPrepared.reviewFeedback?.trim()) {
        return {
          title: `Waiting for ${leadName} to update ${beingPrepared.name}`,
          description:
            "The Lead Planner requested changes. The Package Lead needs to address the feedback and submit the plan again.",
          action: "View requested changes",
          href: packageHref(eventId, beingPrepared),
        };
      }
      if (beingPrepared.submissionReadiness?.readyToSubmit) {
        return {
          title: `${beingPrepared.name} is ready for submission`,
          description: `${leadName} needs to submit the package before it can be reviewed.`,
          action: "View package",
          href: packageHref(eventId, beingPrepared),
        };
      }
      if (nextCheck) {
        return {
          title: "Check package preparation",
          description: `${leadName} needs to complete “${nextCheck.label}” before ${beingPrepared.name} can be submitted for review.`,
          action: "View package",
          href: packageHref(eventId, beingPrepared, nextCheck.tab),
        };
      }
      return {
        title: "Check package preparation",
        description:
          "Submission readiness details are unavailable. Reload the package before deciding what it needs.",
        action: "View package",
        href: packageHref(eventId, beingPrepared),
      };
    }
    return {
      title: "Monitor package delivery",
      description:
        "No package plan is waiting for approval. Review package progress and open event risks.",
      action: "Open Coordination",
      href: `/events/${eventId}/coordination/master-plan`,
    };
  }

  const blockedPackage = activePackages.find(
    (deliveryPackage) => deliveryPackage.health === "BLOCKED",
  );
  if (role === "LEAD_PLANNER") {
    return eventRoleStep(role, eventId);
  }

  if (role === "DELIVERY_LEAD") {
    return eventRoleStep(role, eventId, blockedPackage);
  }

  if (role === "COLLABORATOR" || role === "REVIEWER" || role === "OBSERVER") {
    return eventRoleStep(role, eventId);
  }

  if (authorization.permissions.includes("READ")) {
    return {
      title: "View event progress",
      description:
        "Review the current plan and delivery status for this event.",
      action: "View the plan",
      href: `/events/${eventId}/coordination/master-plan`,
    };
  }

  return null;
}
