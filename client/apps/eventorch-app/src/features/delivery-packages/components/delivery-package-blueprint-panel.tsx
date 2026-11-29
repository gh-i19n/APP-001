"use client";

import type { DeliveryPackageDraft } from "@/features/delivery-packages/components/create-delivery-package-dialog";
import type {
  DeliveryPackage,
  InitialPackageDeliverable,
} from "@eventorch/api/contracts/coordination-commercial";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { StatusPill } from "@eventorch/ui/components/status-pill";

interface DeliveryPackageBlueprintPanelProps {
  readonly eventId: string;
  readonly open: boolean;
  readonly packages: readonly DeliveryPackage[];
  readonly onSelectBlueprint: (draft: DeliveryPackageDraft) => void;
  readonly onCompleteBlueprint: (
    packageId: string,
    draft: DeliveryPackageDraft,
  ) => void;
  readonly onCreateCustom: () => void;
  readonly onOpenChange: (open: boolean) => void;
  readonly isCompleting?: boolean;
}

const templateKey = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

function includesMissing<T>(
  expected: readonly T[] | undefined,
  present: readonly string[],
  label: (item: T) => string,
): boolean {
  return (
    expected?.some((item) => !present.includes(templateKey(label(item)))) ??
    false
  );
}

function hasMissingServiceOutputs(
  expected: DeliveryPackageDraft["providerServices"],
  deliveryPackage: DeliveryPackage,
): boolean {
  return (
    expected?.some((service) => {
      const existing = deliveryPackage.serviceEngagements.find(
        (item) => templateKey(item.name) === templateKey(service.name),
      );
      if (!existing) return true;
      return (
        service.deliverables?.some(
          (output) =>
            !deliveryPackage.deliverables.some(
              (item) =>
                item.serviceEngagementId === existing.id &&
                templateKey(item.name) === templateKey(output.name),
            ),
        ) ?? false
      );
    }) ?? false
  );
}

interface DeliveryPackageBlueprint {
  readonly id: string;
  readonly name: string;
  readonly outcome: string;
  readonly scope: string;
  readonly reportingCategory: string;
  readonly recommendedServices: readonly string[];
  readonly whyItExists: string;
  readonly draft: DeliveryPackageDraft;
}

/**
 * Builds the practical records a reviewed template should create, keeping each
 * budget purpose and provider need anchored to the named package service.
 */
function templateContents(
  services: readonly {
    readonly name: string;
    readonly deliverables: readonly InitialPackageDeliverable[];
  }[],
  deliverables: readonly InitialPackageDeliverable[],
  tasks: readonly string[],
): Pick<
  DeliveryPackageDraft,
  "budgetPurposes" | "providerServices" | "deliverables" | "tasks"
> {
  return {
    budgetPurposes: [{ label: "Package budget", amount: 0 }],
    providerServices: services.map((service) => ({
      name: service.name,
      brief: `Source and coordinate ${service.name.toLowerCase()} for this package's approved outcome and scope.`,
      estimatedAmount: 0,
      deliverables: service.deliverables,
    })),
    deliverables,
    tasks: tasks.map((title) => ({ title })),
  };
}

function serviceWithOutput(
  name: string,
  outputName: string,
  acceptanceCriteria: string,
) {
  return {
    name,
    deliverables: [{ name: outputName, acceptanceCriteria }],
  };
}

const BLUEPRINTS: readonly DeliveryPackageBlueprint[] = [
  {
    id: "venue-site-readiness",
    name: "Venue & site readiness",
    outcome:
      "A confirmed, accessible, safe venue that is ready for build-in, guest movement, and event-day operations.",
    scope:
      "Venue booking, room allocations, site access, floor plans, house rules, safety walk-throughs, load-in windows, and venue handover checks.",
    reportingCategory: "Venue & Production",
    recommendedServices: ["Venue hire", "Security", "Insurance compliance"],
    whyItExists:
      "Most corporate events need one clear owner for the physical event environment before vendors can plan around it.",
    draft: {
      name: "Venue & site readiness",
      outcome:
        "A confirmed, accessible, safe venue that is ready for build-in, guest movement, and event-day operations.",
      scope:
        "Venue booking, room allocations, site access, floor plans, house rules, safety walk-throughs, load-in windows, and venue handover checks.",
      deliveryStrategy: "HYBRID",
      budgetTreatment: "CONTROLLED_BUDGET",
      reportingCategory: "Venue & Production",
      sourceType: "BLUEPRINT",
      sourceReference: "venue-site-readiness",
      ...templateContents(
        [
          serviceWithOutput(
            "Venue hire",
            "Signed venue agreement",
            "The venue, dates, spaces, access windows, costs, and cancellation terms are approved.",
          ),
          serviceWithOutput(
            "Security",
            "Approved event security plan",
            "Site access, staffing, incident response, and event-day coverage are confirmed.",
          ),
          serviceWithOutput(
            "Insurance compliance",
            "Insurance compliance evidence",
            "The required coverage and evidence for this venue and event are confirmed.",
          ),
        ],
        [
          {
            name: "Approved site readiness plan",
            acceptanceCriteria:
              "Access, safety, guest movement, room use, and handover arrangements are confirmed.",
          },
        ],
        [
          "Confirm venue availability and commercial terms",
          "Complete site inspection and readiness review",
        ],
      ),
    },
  },
  {
    id: "production-av",
    name: "Production & AV",
    outcome:
      "A rehearsed technical show environment that supports speakers, content, livestreams, and audience experience without avoidable show risk.",
    scope:
      "Sound, lighting, screens, staging, show calling, technical crew, rehearsals, speaker checks, cueing, recording, and post-event strike.",
    reportingCategory: "Venue & Production",
    recommendedServices: ["AV production", "Stage production", "Show calling"],
    whyItExists:
      "This brings the stage outcome, specialist vendors, risks, and approval of finished work into one plan.",
    draft: {
      name: "Production & AV",
      outcome:
        "A rehearsed technical show environment that supports speakers, content, livestreams, and audience experience without avoidable show risk.",
      scope:
        "Sound, lighting, screens, staging, show calling, technical crew, rehearsals, speaker checks, cueing, recording, and post-event strike.",
      deliveryStrategy: "EXTERNAL",
      budgetTreatment: "CONTROLLED_BUDGET",
      reportingCategory: "Venue & Production",
      sourceType: "BLUEPRINT",
      sourceReference: "production-av",
      ...templateContents(
        [
          serviceWithOutput(
            "AV production",
            "Approved AV specification",
            "Sound, lighting, screens, recording, and crew requirements are confirmed.",
          ),
          serviceWithOutput(
            "Stage production",
            "Approved staging plan",
            "Stage layout, build requirements, safety, and access are confirmed.",
          ),
          serviceWithOutput(
            "Show calling",
            "Approved show cue sheet",
            "Cues, speakers, transitions, and show-control responsibilities are agreed.",
          ),
        ],
        [
          {
            name: "Approved technical production plan",
            acceptanceCriteria:
              "Sound, lighting, screens, staging, crew, and show-control requirements are approved.",
          },
          {
            name: "Completed technical rehearsal",
            acceptanceCriteria:
              "Every critical cue and speaker setup has been rehearsed without unresolved blockers.",
          },
        ],
        [
          "Confirm production requirements with programme owners",
          "Schedule technical rehearsal and speaker checks",
        ],
      ),
    },
  },
  {
    id: "guest-registration-access",
    name: "Guest registration & access",
    outcome:
      "Guests, speakers, and VIPs can register, arrive, check in, and move through the event with clear access control.",
    scope:
      "Registration setup, guest list governance, check-in tooling, badging, access rules, arrival staffing, VIP handling, and issue escalation.",
    reportingCategory: "Guest Experience",
    recommendedServices: ["Registration platform", "Badging", "Guest support"],
    whyItExists:
      "A planner should not discover registration risk on event day; this creates one owned path from guest data to arrival.",
    draft: {
      name: "Guest registration & access",
      outcome:
        "Guests, speakers, and VIPs can register, arrive, check in, and move through the event with clear access control.",
      scope:
        "Registration setup, guest list governance, check-in tooling, badging, access rules, arrival staffing, VIP handling, and issue escalation.",
      deliveryStrategy: "HYBRID",
      budgetTreatment: "CONTROLLED_BUDGET",
      reportingCategory: "Guest Experience",
      sourceType: "BLUEPRINT",
      sourceReference: "guest-registration-access",
      ...templateContents(
        [
          serviceWithOutput(
            "Registration platform",
            "Tested registration platform",
            "Registration, confirmations, check-in, and exception handling pass an end-to-end test.",
          ),
          serviceWithOutput(
            "Badging",
            "Approved badge proof",
            "Badge content, access categories, print quality, and production quantities are approved.",
          ),
          serviceWithOutput(
            "Guest support",
            "Guest support coverage plan",
            "Arrival staffing, help points, VIP handling, and escalation contacts are confirmed.",
          ),
        ],
        [
          {
            name: "Tested registration and check-in journey",
            acceptanceCriteria:
              "Registration, confirmation, badging, check-in, and exception handling pass an end-to-end test.",
          },
          {
            name: "Approved guest access plan",
            acceptanceCriteria:
              "Access rules, staffing, VIP handling, and escalation routes are confirmed.",
          },
        ],
        [
          "Confirm guest data and access requirements",
          "Run an end-to-end registration and arrival test",
        ],
      ),
    },
  },
  {
    id: "catering-hospitality",
    name: "Catering & hospitality",
    outcome:
      "Guests are fed and hosted in a way that matches the event promise, timing, dietary needs, and venue constraints.",
    scope:
      "Menu planning, service timings, dietary capture, tastings, staffing, water/coffee points, VIP hospitality, and catering readiness checks.",
    reportingCategory: "Guest Experience",
    recommendedServices: [
      "Catering",
      "Hospitality staffing",
      "Dietary management",
    ],
    whyItExists:
      "Food and hospitality carry budget, supplier, timing, and guest-experience risk, so they deserve package-level ownership.",
    draft: {
      name: "Catering & hospitality",
      outcome:
        "Guests are fed and hosted in a way that matches the event promise, timing, dietary needs, and venue constraints.",
      scope:
        "Menu planning, service timings, dietary capture, tastings, staffing, water/coffee points, VIP hospitality, and catering readiness checks.",
      deliveryStrategy: "EXTERNAL",
      budgetTreatment: "CONTROLLED_BUDGET",
      reportingCategory: "Guest Experience",
      sourceType: "BLUEPRINT",
      sourceReference: "catering-hospitality",
      ...templateContents(
        [
          serviceWithOutput(
            "Catering",
            "Approved catering menu",
            "Menus, quantities, service times, and venue constraints are approved.",
          ),
          serviceWithOutput(
            "Hospitality staffing",
            "Confirmed hospitality staffing plan",
            "Roles, shift times, service points, and supervisor contacts are confirmed.",
          ),
          serviceWithOutput(
            "Dietary management",
            "Dietary requirements register",
            "Guest dietary needs and the matching meal arrangements are checked and confirmed.",
          ),
        ],
        [
          {
            name: "Approved menu and service plan",
            acceptanceCriteria:
              "Menus, quantities, dietary needs, timings, staffing, and service points are approved.",
          },
          {
            name: "Completed catering readiness check",
            acceptanceCriteria:
              "The venue, caterer, service team, and planner confirm event-day readiness.",
          },
        ],
        [
          "Confirm guest numbers and dietary requirements",
          "Complete tasting and service-readiness review",
        ],
      ),
    },
  },
  {
    id: "brand-environment-content",
    name: "Brand environment & content",
    outcome:
      "The approved event idea is made visible through signage, digital assets, printed materials, content moments, and branded spaces.",
    scope:
      "Wayfinding, signage, scenic branding, holding screens, print assets, sponsor visibility, content handoff, and production-ready artwork approvals.",
    reportingCategory: "Creative & Content",
    recommendedServices: [
      "Branding signage",
      "Print production",
      "Content assets",
    ],
    whyItExists:
      "This links the Big Idea to tangible delivery work, so creative intent does not get lost after Concept approval.",
    draft: {
      name: "Brand environment & content",
      outcome:
        "The approved event idea is made visible through signage, digital assets, printed materials, content moments, and branded spaces.",
      scope:
        "Wayfinding, signage, scenic branding, holding screens, print assets, sponsor visibility, content handoff, and production-ready artwork approvals.",
      deliveryStrategy: "HYBRID",
      budgetTreatment: "CONTROLLED_BUDGET",
      reportingCategory: "Creative & Content",
      sourceType: "BLUEPRINT",
      sourceReference: "brand-environment-content",
      ...templateContents(
        [
          serviceWithOutput(
            "Branding signage",
            "Approved signage artwork",
            "Signage artwork, sizes, placement, and sponsor visibility are approved.",
          ),
          serviceWithOutput(
            "Print production",
            "Final print proofs",
            "Printed materials match approved artwork, quantities, and production specifications.",
          ),
          serviceWithOutput(
            "Content assets",
            "Approved content asset set",
            "Required screen, digital, and event content assets are approved for use.",
          ),
        ],
        [
          {
            name: "Approved event artwork set",
            acceptanceCriteria:
              "Every required digital, print, wayfinding, and sponsor asset has final approval.",
          },
          {
            name: "Installed brand environment",
            acceptanceCriteria:
              "All physical and digital brand touchpoints match approved artwork and placement plans.",
          },
        ],
        [
          "Confirm the complete asset and signage list",
          "Approve production artwork before supplier release",
        ],
      ),
    },
  },
];

/** Presents optional package starting points without obstructing the working plan. */
export function DeliveryPackageBlueprintPanel({
  eventId,
  open,
  packages,
  onSelectBlueprint,
  onCompleteBlueprint,
  onCreateCustom,
  onOpenChange,
  isCompleting = false,
}: DeliveryPackageBlueprintPanelProps) {
  const packageByBlueprint = new Map(
    packages
      .filter((item) => Boolean(item.sourceReference))
      .map((item) => [item.sourceReference!, item] as const),
  );

  return (
    <AppDialog
      className="sm:max-w-4xl"
      description="Start from a proven event outcome or define a package from scratch."
      open={open}
      title="Choose a package starting point"
      onOpenChange={onOpenChange}
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <p className="max-w-xl text-sm leading-relaxed">
            Each starting point prefills the outcome, scope, provider services
            and their deliverables, package-level outputs, tasks, delivery
            approach, and funding source. Nothing is added until you review it.
          </p>
          <ActionButton
            type="button"
            icon={<Icon name="Add" size={14} />}
            isLeftIconVisible
            variant="primary"
            onClick={onCreateCustom}
          >
            Create custom package
          </ActionButton>
        </div>
        <div className="flex flex-col gap-2 rounded-xl bg-surface p-2">
          {BLUEPRINTS.map((blueprint) => {
            const acceptedPackage = packageByBlueprint.get(blueprint.id);
            const accepted = Boolean(acceptedPackage);
            const incomplete =
              acceptedPackage !== undefined &&
              (includesMissing(
                blueprint.draft.budgetPurposes,
                acceptedPackage.allocations.map((item) =>
                  templateKey(item.label),
                ),
                (item) => item.label,
              ) ||
                hasMissingServiceOutputs(
                  blueprint.draft.providerServices,
                  acceptedPackage,
                ) ||
                includesMissing(
                  blueprint.draft.deliverables,
                  acceptedPackage.deliverables
                    .filter((item) => item.serviceEngagementId === null)
                    .map((item) => templateKey(item.name)),
                  (item) => item.name,
                ) ||
                includesMissing(
                  blueprint.draft.tasks,
                  acceptedPackage.tasks.map((item) => templateKey(item.title)),
                  (item) => item.title,
                ));
            const canComplete =
              incomplete && acceptedPackage?.lifecycleStatus === "DRAFT";
            return (
              <article
                className="grid gap-4 rounded-lg px-3 py-4 hover:bg-surface-subtle sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                key={blueprint.id}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="m-0 text-sm font-semibold text-foreground">
                      {blueprint.name}
                    </h3>
                    {accepted ? (
                      <StatusPill variant="success">Added</StatusPill>
                    ) : null}
                  </div>
                  <p className="m-0 mt-1 text-xs font-medium text-primary">
                    {blueprint.reportingCategory}
                  </p>
                  <p className="m-0 mt-2 text-sm leading-relaxed text-foreground-muted">
                    {blueprint.whyItExists}
                  </p>
                  <p className="m-0 mt-2 text-xs text-foreground-muted">
                    <span className="font-medium text-foreground">
                      Includes:
                    </span>{" "}
                    {blueprint.recommendedServices.join(" · ")}
                  </p>
                  {incomplete && !canComplete ? (
                    <p className="m-0 mt-2 text-xs text-foreground-muted">
                      Reopen this package for changes before adding its template
                      outputs.
                    </p>
                  ) : null}
                </div>
                {incomplete && acceptedPackage && !canComplete ? (
                  <ActionButton
                    type="button"
                    href={`/events/${eventId}/coordination/packages/${acceptedPackage.id}?tab=overview`}
                    size="sm"
                    variant="outline"
                  >
                    View package
                  </ActionButton>
                ) : (
                  <ActionButton
                    type="button"
                    isDisabled={isCompleting || (accepted && !incomplete)}
                    size="sm"
                    variant={accepted ? "outline" : "primaryOutline"}
                    onClick={() => {
                      if (acceptedPackage && canComplete) {
                        onCompleteBlueprint(
                          acceptedPackage.id,
                          blueprint.draft,
                        );
                        return;
                      }
                      onSelectBlueprint(blueprint.draft);
                    }}
                  >
                    {canComplete
                      ? "Complete setup"
                      : accepted
                        ? "Already in plan"
                        : "Review and add"}
                  </ActionButton>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </AppDialog>
  );
}
