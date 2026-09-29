"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { DeliveryPackageDraft } from "./create-delivery-package-dialog";
import type { DeliveryPackage } from "../../types/coordination-commercial";

interface DeliveryPackageBlueprintPanelProps {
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
  services: readonly string[],
  deliverables: readonly {
    readonly name: string;
    readonly acceptanceCriteria: string;
  }[],
  tasks: readonly string[],
): Pick<
  DeliveryPackageDraft,
  "budgetPurposes" | "providerServices" | "deliverables" | "tasks"
> {
  return {
    budgetPurposes: [{ label: "Package budget", amount: 0 }],
    providerServices: services.map((name) => ({
      name,
      brief: `Source and coordinate ${name.toLowerCase()} for this package's approved outcome and scope.`,
      estimatedAmount: 0,
    })),
    deliverables,
    tasks: tasks.map((title) => ({ title })),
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
        ["Venue hire", "Security", "Insurance compliance"],
        [
          {
            name: "Signed venue agreement",
            acceptanceCriteria:
              "The venue, dates, spaces, access windows, costs, and cancellation terms are approved.",
          },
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
        ["AV production", "Stage production", "Show calling"],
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
        ["Registration platform", "Badging", "Guest support"],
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
        ["Catering", "Hospitality staffing", "Dietary management"],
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
        ["Branding signage", "Print production", "Content assets"],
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
            Each starting point prefills the outcome, scope, provider needs,
            tasks, outputs, delivery approach, and funding source. Nothing is
            added until you review it.
          </p>
          <MainButton
            icon={<Icon name="Add" size={14} />}
            isLeftIconVisible
            variant="primary"
            onClick={onCreateCustom}
          >
            Create custom package
          </MainButton>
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
                includesMissing(
                  blueprint.draft.providerServices,
                  acceptedPackage.serviceEngagements.map((item) =>
                    templateKey(item.name),
                  ),
                  (item) => item.name,
                ) ||
                includesMissing(
                  blueprint.draft.deliverables,
                  acceptedPackage.deliverables.map((item) =>
                    templateKey(item.name),
                  ),
                  (item) => item.name,
                ) ||
                includesMissing(
                  blueprint.draft.tasks,
                  acceptedPackage.tasks.map((item) => templateKey(item.title)),
                  (item) => item.title,
                ));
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
                    {accepted ? <Badge variant="success">Added</Badge> : null}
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
                </div>
                <MainButton
                  isDisabled={isCompleting || (accepted && !incomplete)}
                  size="sm"
                  variant={accepted ? "outline" : "primaryOutline"}
                  onClick={() => {
                    if (acceptedPackage && incomplete) {
                      onCompleteBlueprint(acceptedPackage.id, blueprint.draft);
                      return;
                    }
                    onSelectBlueprint(blueprint.draft);
                  }}
                >
                  {incomplete
                    ? "Complete setup"
                    : accepted
                      ? "Already in plan"
                      : "Review and add"}
                </MainButton>
              </article>
            );
          })}
        </div>
      </div>
    </AppDialog>
  );
}
