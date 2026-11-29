import type { PlanningReadinessCheck } from "@/features/event-workspace/types/design-types";

interface NextStepCopy {
  readonly title: string;
  readonly description: string;
  readonly action: string;
}

/** The readiness API names conditions. The overview needs actions people can take. */
const NEXT_STEP_COPY: Readonly<Record<string, NextStepCopy>> = {
  EVENT_BASELINE_DEFINED: {
    title: "Complete the event details",
    description: "Add the event details that are still missing.",
    action: "Review details",
  },
  OBJECTIVES_DEFINED: {
    title: "Set an event goal",
    description: "Record at least one goal for the event.",
    action: "Set goals",
  },
  SCOPE_DEFINED: {
    title: "Define what the event includes",
    description:
      "Record what the team will deliver and what is outside the plan.",
    action: "Review brief",
  },
  COMMERCIAL_GUARDRAIL_CONFIRMED: {
    title: "Confirm the budget limit",
    description: "Agree on the client's target budget or spending limit.",
    action: "Review budget",
  },
  OPEN_QUESTIONS_RESOLVED: {
    title: "Resolve brief contradictions",
    description:
      "Resolve each difference between the uploaded brief and the current event understanding.",
    action: "Review contradictions",
  },
  DELIVERY_PACKAGES_DEFINED: {
    title: "Plan the work to be done",
    description:
      "Break the approved event plan into areas of work the team can own.",
    action: "Open work plan",
  },
  PACKAGE_ACCOUNTABILITY_COMPLETE: {
    title: "Choose an owner for each part of the plan",
    description:
      "Each part of the event plan needs one person responsible for it.",
    action: "Assign owners",
  },
  PACKAGE_DEFINITION_COMPLETE: {
    title: "Finish the work plans",
    description:
      "Add the approach, dates, and budget for the work that is still incomplete.",
    action: "Review plans",
  },
  PACKAGE_OUTPUTS_DEFINED: {
    title: "Define what each team will deliver",
    description:
      "Describe the expected result and what will count as finished.",
    action: "Review outcomes",
  },
  PACKAGE_OUTPUT_DATES_DEFINED: {
    title: "Set dates for the planned work",
    description: "Add a due date for each item the team needs to deliver.",
    action: "Set dates",
  },
  EXTERNAL_ENGAGEMENTS_DEFINED: {
    title: "Plan the work that needs suppliers",
    description: "Add the outside help needed for each part of the event.",
    action: "Review suppliers",
  },
  SERVICE_COORDINATION_OWNED: {
    title: "Choose a contact for supplier work",
    description: "Assign someone on your team to coordinate each supplier.",
    action: "Assign contacts",
  },
  SERVICE_DATES_DEFINED: {
    title: "Set dates for supplier work",
    description: "Add a target date for each supplier service.",
    action: "Set dates",
  },
  PACKAGE_COST_PLAN_FUNDED: {
    title: "Agree on spending limits",
    description: "Set a budget for each part of the event plan.",
    action: "Review budgets",
  },
  SERVICE_COSTS_ESTIMATED: {
    title: "Estimate supplier costs",
    description: "Add an estimated cost for each supplier service.",
    action: "Add estimates",
  },
  PACKAGE_OUTPUTS_OWNED: {
    title: "Assign owners for planned work",
    description: "Choose who will prepare each item the team needs to deliver.",
    action: "Assign owners",
  },
  CRITICAL_DECISIONS_RESOLVED: {
    title: "Resolve open decisions",
    description: "Record a decision for each question holding up the plan.",
    action: "Review decisions",
  },
  COMMERCIAL_BASELINE_WITHIN_AUTHORITY: {
    title: "Review the event budget",
    description:
      "Check the forecast against the approved budget and adjust the plan if needed.",
    action: "Open budget",
  },
  COORDINATION_TASKS_OWNED: {
    title: "Give tasks an owner and due date",
    description: "Make sure each task has someone responsible and a date.",
    action: "Review tasks",
  },
  PACKAGE_SUBMISSIONS_COMPLETE: {
    title: "Complete and submit draft package plans",
    description:
      "Package Leads finish their package plans and submit them for review.",
    action: "Open draft packages",
  },
  PACKAGE_REVIEWS_COMPLETE: {
    title: "Review submitted package plans",
    description:
      "The Lead Planner reviews submitted packages and confirms them for the event plan.",
    action: "Review submitted packages",
  },
  PLANNING_WORKSPACE_INITIALIZED: {
    title: "Set up the event plan",
    description:
      "Finish the brief and event direction, then set up the work to be planned.",
    action: "Open work plan",
  },
  SERVICES_HAVE_CAPABILITIES: {
    title: "Place each service in the plan",
    description: "Make sure every service sits with the right area of work.",
    action: "Review services",
  },
  CRITICAL_SERVICES_READY: {
    title: "Prepare the essential services",
    description: "Review the services needed most and finish their next steps.",
    action: "Review services",
  },
  CRITICAL_SERVICE_DEFINITION: {
    title: "Describe the essential services",
    description:
      "Add what is needed, what will be delivered, and how the work will be accepted.",
    action: "Review services",
  },
  CRITICAL_SERVICES_ASSIGNED: {
    title: "Assign the essential services",
    description:
      "Give each essential service someone on the team to look after it.",
    action: "Assign owners",
  },
  CRITICAL_TASKS_OWNED: {
    title: "Assign the important tasks",
    description: "Give each important task an owner and due date.",
    action: "Review tasks",
  },
  DEPENDENCY_GRAPH_VALID: {
    title: "Check the order of work",
    description:
      "Review work that depends on other work and fix any conflicts.",
    action: "Review linked work",
  },
  DEPENDENCY_REASONS_COMPLETE: {
    title: "Explain what work depends on",
    description:
      "Record why important work depends on other tasks or services.",
    action: "Review linked work",
  },
  CRITICAL_DELIVERABLE_DATES: {
    title: "Set dates for essential work",
    description: "Add a target date for each essential item to be delivered.",
    action: "Set dates",
  },
  HIGH_RISKS_MITIGATED: {
    title: "Plan for the biggest risks",
    description: "Record how the team will reduce each serious risk.",
    action: "Review risks",
  },
  OPEN_BLOCKING_ISSUES_RESOLVED: {
    title: "Resolve urgent issues",
    description:
      "Address the open issues that could prevent the plan from moving forward.",
    action: "Review issues",
  },
  CRITICAL_SERVICES_BUDGETED: {
    title: "Check the budget for essential services",
    description:
      "Set up the event plan, then review how essential services are funded.",
    action: "Open budget",
  },
  REQUIRED_APPROVALS_COMPLETE: {
    title: "Follow up on approvals",
    description: "Check the requests that still need a decision.",
    action: "View approvals",
  },
  VENDOR_DEPENDENCIES_DECIDED: {
    title: "Decide how to find suppliers",
    description:
      "Choose the next step for each essential service that needs a supplier.",
    action: "Review services",
  },
};

export function overviewNextStepCopy(
  check: PlanningReadinessCheck,
): NextStepCopy {
  if (check.code === "BRIEF_CONFIRMED") {
    return check.detail.startsWith("Confirm")
      ? {
          title: "Review and confirm the event brief",
          description:
            "Check that the brief reflects the client's request, then confirm it.",
          action: "Review brief",
        }
      : {
          title: "Create the event brief",
          description: "Prepare the brief, then review and confirm it.",
          action: "Create brief",
        };
  }

  if (check.code === "BIG_IDEA_APPROVED") {
    return check.detail.startsWith("Approve")
      ? {
          title: "Review the event idea",
          description:
            "Check the proposed direction for the event, then approve it.",
          action: "Review idea",
        }
      : {
          title: "Shape the event idea",
          description:
            "Develop the idea that will guide the event, then review it.",
          action: "Open event idea",
        };
  }

  if (check.code === "EVENT_PLAN_APPROVED") {
    if (check.detail.startsWith("Awaiting")) {
      return {
        title: "Waiting for client approval",
        description:
          "The plan is with the client. You can check its status here.",
        action: "View approval",
      };
    }
    if (check.detail.includes("reopened")) {
      return {
        title: "Request client approval again",
        description:
          "The plan changed after approval. Review the changes before sending it again.",
        action: "Review approval",
      };
    }
    return {
      title: "Client approval needed",
      description:
        "The client needs to approve the event plan before this stage can finish.",
      action: "Review approval",
    };
  }

  const copy = NEXT_STEP_COPY[check.code];
  if (check.code === "EVENT_BASELINE_DEFINED" && copy) {
    const missing = /^Missing core event detail\(s\): (.+)\.$/.exec(
      check.detail,
    )?.[1];
    if (missing) {
      return {
        ...copy,
        description: `Still needed: ${missing
          .replaceAll("event summary", "event description")
          .replaceAll("attendee count", "guest count")}.`,
      };
    }
  }

  return (
    copy ?? {
      title: "Review the next part of the plan",
      description: "Open this step to see what still needs attention.",
      action: "Open plan",
    }
  );
}
