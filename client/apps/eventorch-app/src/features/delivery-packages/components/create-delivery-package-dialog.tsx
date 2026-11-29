"use client";

import { useCreateDeliveryPackageMutation } from "@/features/delivery-packages/hooks/use-planning";
import { formatEventWindowDate } from "@/features/delivery-packages/utilities/package-readiness-action";
import { latestPackageReadyDate } from "@/features/delivery-packages/utilities/package-schedule-phase";
import {
  BUDGET_TREATMENT_LABELS,
  DELIVERY_STRATEGY_LABELS,
  PACKAGE_SCHEDULE_WINDOW_LABELS,
} from "@/features/delivery-packages/utilities/planner-language";
import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  DeliveryStrategy,
  InitialPackageDeliverable,
  PackageBudgetTreatment,
  PackageScheduleWindow,
} from "@eventorch/api/contracts/coordination-commercial";
import type { EventTeamMemberResponse } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { viewerTodayCalendarDate } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";

import {
  FormControl,
  FormControlGroup,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import {
  WorkspaceTabs,
  WorkspaceTabPanel,
  WorkspaceTabList,
  WorkspaceTab,
} from "@eventorch/ui/components/workspace-tabs";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

export interface DeliveryPackageDraft {
  readonly name: string;
  readonly outcome: string;
  readonly scope: string;
  readonly deliveryStrategy?: DeliveryStrategy;
  readonly budgetTreatment?: PackageBudgetTreatment;
  readonly reportingCategory?: string;
  readonly sourceType?: string;
  readonly sourceReference?: string;
  /** Package budget purposes to create with the reviewed draft. */
  readonly budgetPurposes?: readonly {
    readonly label: string;
    readonly amount: number;
  }[];
  readonly providerServices?: readonly {
    readonly name: string;
    readonly brief: string;
    readonly estimatedAmount: number;
    readonly completionCheck?: string;
    readonly scheduleWindow?: PackageScheduleWindow;
    readonly deliverables?: readonly InitialPackageDeliverable[];
  }[];
  readonly deliverables?: readonly InitialPackageDeliverable[];
  readonly tasks?: readonly {
    readonly title: string;
  }[];
}

interface CreateDeliveryPackageDialogProps {
  readonly eventId: string;
  readonly currency: string;
  readonly open: boolean;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly teamLoading?: boolean;
  readonly teamError?: boolean;
  readonly onRetryTeam?: () => void;
  readonly initialDraft?: DeliveryPackageDraft | null;
  readonly onOpenChange: (open: boolean) => void;
}

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function hasDuplicateNames(
  items: readonly { readonly name: string }[],
): boolean {
  const names = items
    .map((item) => item.name.trim().replace(/\s+/g, " ").toLowerCase())
    .filter(Boolean);
  return new Set(names).size !== names.length;
}

/** Provides the minimum fields needed to create a real outcome boundary. */
export function CreateDeliveryPackageDialog({
  eventId,
  currency,
  open,
  teamMembers,
  teamLoading = false,
  teamError = false,
  onRetryTeam,
  initialDraft,
  onOpenChange,
}: CreateDeliveryPackageDialogProps) {
  const router = useRouter();
  const createPackage = useCreateDeliveryPackageMutation(eventId);
  const authorization = useEventAuthorization(eventId);
  const eventStart = authorization.data?.startDate ?? null;
  const latestReadyDate = latestPackageReadyDate(eventStart);
  const viewerTime = useViewerDateTimeContext();
  const today = viewerTodayCalendarDate(new Date(), viewerTime) ?? undefined;
  const [name, setName] = useState("");
  const [outcome, setOutcome] = useState("");
  const [scope, setScope] = useState("");
  const [strategy, setStrategy] = useState<DeliveryStrategy>("UNDECIDED");
  const [budgetTreatment, setBudgetTreatment] =
    useState<PackageBudgetTreatment>("TO_BE_ESTIMATED");
  const [packageBudget, setPackageBudget] = useState("");
  const [ownerId, setOwnerId] = useState<string | undefined>();
  const [targetStartDate, setTargetStartDate] = useState("");
  const [targetEndDate, setTargetEndDate] = useState("");
  const [providerServices, setProviderServices] = useState<
    {
      name: string;
      brief: string;
      estimatedAmount: number;
      completionCheck: string;
      scheduleWindow: PackageScheduleWindow | "";
      deliverables: InitialPackageDeliverable[];
    }[]
  >([]);
  const [deliverables, setDeliverables] = useState<InitialPackageDeliverable[]>(
    [],
  );
  const [tasks, setTasks] = useState<{ title: string }[]>([]);
  const eligiblePackageLeads = teamMembers.filter(
    (member) => member.eventRole !== "LEAD_PLANNER" && member.userId,
  );
  const duplicateServiceNames = hasDuplicateNames(providerServices);
  const duplicateServiceOutputNames = providerServices.some((service) =>
    hasDuplicateNames(service.deliverables),
  );
  const duplicatePackageOutputNames = hasDuplicateNames(deliverables);
  const hasIncompleteChildren =
    duplicateServiceNames ||
    duplicateServiceOutputNames ||
    duplicatePackageOutputNames ||
    providerServices.some(
      (item) =>
        !item.name.trim() ||
        !item.brief.trim() ||
        !Number.isFinite(item.estimatedAmount) ||
        item.estimatedAmount < 0 ||
        !item.scheduleWindow ||
        (item.deliverables.length === 0 && !item.completionCheck.trim()) ||
        item.deliverables.some(
          (output) => !output.name.trim() || !output.acceptanceCriteria.trim(),
        ),
    ) ||
    deliverables.some(
      (item) => !item.name.trim() || !item.acceptanceCriteria.trim(),
    ) ||
    tasks.some((item) => !item.title.trim());
  const serviceEstimateTotal = providerServices.reduce(
    (total, service) => total + service.estimatedAmount,
    0,
  );
  const packageBudgetAmount = packageBudget.trim()
    ? Number(packageBudget)
    : null;
  const estimateBudgetError = (() => {
    if (
      packageBudgetAmount !== null &&
      (!Number.isFinite(packageBudgetAmount) || packageBudgetAmount < 0)
    ) {
      return "Enter a valid package budget.";
    }
    if (budgetTreatment !== "TO_BE_ESTIMATED" && packageBudgetAmount === null) {
      return "Add a package budget before creating this draft.";
    }
    if (serviceEstimateTotal <= 0) return null;
    if (budgetTreatment === "TO_BE_ESTIMATED") {
      return "Choose a funding source before setting limits for provider estimates.";
    }
    if (packageBudgetAmount === null) {
      return "Add a package budget to validate the provider service estimates.";
    }
    if (
      Math.round(serviceEstimateTotal * 100) >
      Math.round(packageBudgetAmount * 100)
    ) {
      return `Provider service estimates exceed the package budget by ${formatCurrency(serviceEstimateTotal - packageBudgetAmount, currency)}.`;
    }
    return null;
  })();
  const requiresOwner = true;
  const invalidDateRange =
    Boolean(targetStartDate && targetEndDate) &&
    targetEndDate < targetStartDate;
  const readinessWindowCrossesEvent = Boolean(
    eventStart && targetEndDate && targetEndDate >= eventStart,
  );
  /** Loads either a prefilled template or a clean custom package builder. */
  useEffect(() => {
    if (!open) return;
    setName(initialDraft?.name ?? "");
    setOutcome(initialDraft?.outcome ?? "");
    setScope(initialDraft?.scope ?? "");
    setStrategy(initialDraft?.deliveryStrategy ?? "UNDECIDED");
    setBudgetTreatment(initialDraft?.budgetTreatment ?? "TO_BE_ESTIMATED");
    setPackageBudget(
      initialDraft?.budgetPurposes?.length
        ? String(
            initialDraft.budgetPurposes.reduce(
              (total, purpose) => total + purpose.amount,
              0,
            ),
          )
        : "",
    );
    setOwnerId(undefined);
    setTargetStartDate("");
    setTargetEndDate("");
    setProviderServices(
      initialDraft?.providerServices?.map((item) => ({
        ...item,
        scheduleWindow: item.scheduleWindow ?? "",
        estimatedAmount: item.estimatedAmount ?? 0,
        completionCheck: item.deliverables?.length
          ? ""
          : (item.completionCheck ?? ""),
        deliverables: item.deliverables?.map((output) => ({ ...output })) ?? [],
      })) ?? [],
    );
    setDeliverables(
      initialDraft?.deliverables?.map((item) => ({ ...item })) ?? [],
    );
    setTasks(initialDraft?.tasks?.map((item) => ({ ...item })) ?? []);
  }, [initialDraft, open]);

  /** Submits one package, then clears the local draft for the next outcome. */
  function submit() {
    if (hasIncompleteChildren) return;
    createPackage.mutate(
      {
        name,
        outcome,
        scope,
        deliveryStrategy: strategy,
        budgetTreatment,
        budgetPurposes:
          budgetTreatment !== "TO_BE_ESTIMATED" && packageBudgetAmount !== null
            ? [{ label: "Package budget", amount: packageBudgetAmount }]
            : [],
        accountableTeamMemberId: ownerId,
        targetStartDate: targetStartDate || undefined,
        targetEndDate: targetEndDate || undefined,
        providerServices: providerServices.map((item) => ({
          ...item,
          completionCheck: item.completionCheck.trim() || undefined,
          scheduleWindow: item.scheduleWindow as PackageScheduleWindow,
          deliverables: item.deliverables,
        })),
        deliverables,
        tasks: tasks.filter((item) => item.title.trim()),
        reportingCategory: initialDraft?.reportingCategory,
        sourceType: initialDraft?.sourceType ?? "PLANNER_ADDED",
        sourceReference: initialDraft?.sourceReference,
      },
      {
        onSuccess: (createdPackage) => {
          setName("");
          setOutcome("");
          setScope("");
          setStrategy("UNDECIDED");
          setBudgetTreatment("TO_BE_ESTIMATED");
          setPackageBudget("");
          setOwnerId(undefined);
          setTargetStartDate("");
          setTargetEndDate("");
          setProviderServices([]);
          setDeliverables([]);
          setTasks([]);
          onOpenChange(false);
          feedback.success(`${name} created`);
          router.push(
            `/events/${eventId}/coordination/packages/${createdPackage.id}?tab=overview`,
          );
        },
        onError: (requestError) =>
          feedback.error(
            requestError,
            "Unable to create the delivery package.",
          ),
      },
    );
  }

  return (
    <AppDialog
      className="max-h-11/12 sm:max-w-2xl!"
      bodyClassName="flex min-h-0 flex-col overflow-y-hidden"
      footer={
        <div className="flex justify-end gap-2">
          <ActionButton
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            isDisabled={
              createPackage.isPending ||
              !name.trim() ||
              !outcome.trim() ||
              !scope.trim() ||
              strategy === "UNDECIDED" ||
              Boolean(estimateBudgetError) ||
              !ownerId ||
              !targetStartDate ||
              !targetEndDate ||
              hasIncompleteChildren ||
              invalidDateRange ||
              readinessWindowCrossesEvent ||
              !eventStart ||
              (requiresOwner && (!ownerId || !targetEndDate))
            }
            isLoading={createPackage.isPending}
            onClick={submit}
          >
            {createPackage.isPending
              ? "Creating…"
              : initialDraft
                ? "Create package"
                : "Create package workspace"}
          </ActionButton>
        </div>
      }
      open={open}
      description={
        initialDraft
          ? "Review the proposed scope, funding, provider services, linked outputs, and package work before creating this package."
          : "Define the outcome and appoint the Package Lead who will prepare it for review."
      }
      title={initialDraft ? "Review package draft" : "Create planning package"}
      onOpenChange={onOpenChange}
    >
      <WorkspaceTabs
        className="@container flex min-h-0 w-full flex-1 flex-col gap-2"
        defaultValue="overview"
      >
        <WorkspaceTabList
          className={
            initialDraft
              ? "grid h-auto w-full grid-cols-3 gap-1 p-1"
              : "sr-only"
          }
          variant="pill"
        >
          <WorkspaceTab
            className="min-h-9 min-w-0 whitespace-normal px-1 py-2 text-center text-xs leading-tight @sm:text-sm"
            value="overview"
          >
            Overview
          </WorkspaceTab>
          {initialDraft ? (
            <>
              <WorkspaceTab
                className="min-h-9 min-w-0 whitespace-normal px-1 py-2 text-center text-xs leading-tight @sm:text-sm"
                value="budget-delivery"
              >
                Provider services
              </WorkspaceTab>
              <WorkspaceTab
                className="min-h-9 min-w-0 whitespace-normal px-1 py-2 text-center text-xs leading-tight @sm:text-sm"
                value="outputs"
              >
                Work & outputs
              </WorkspaceTab>
            </>
          ) : null}
        </WorkspaceTabList>
        <WorkspaceTabPanel
          className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain pt-4 hide-scrollbar"
          value="overview"
        >
          <div className="flex flex-col gap-7">
            <section
              className="flex flex-col gap-4"
              aria-labelledby="package-essentials-heading"
            >
              <div className="flex flex-col gap-1">
                <h3
                  id="package-essentials-heading"
                  className="m-0 text-sm font-semibold text-foreground"
                >
                  Package essentials
                </h3>
                <p className="m-0 text-xs text-foreground-muted">
                  Define what this package will achieve and the work it covers.
                </p>
              </div>
              <FormControl className="min-w-0">
                <FormControlLabel htmlFor="package-name">
                  Package name
                </FormControlLabel>
                <TextInput
                  id="package-name"
                  placeholder="Main stage production"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </FormControl>
              <FormControl className="min-w-0">
                <FormControlLabel htmlFor="package-outcome">
                  Outcome
                </FormControlLabel>
                <TextAreaInput
                  id="package-outcome"
                  className="min-h-20"
                  placeholder="A safe, rehearsed, fully operational main stage for every plenary session."
                  value={outcome}
                  onChange={(event) => setOutcome(event.target.value)}
                />
              </FormControl>
              <FormControl className="min-w-0">
                <FormControlLabel htmlFor="package-scope">
                  Scope
                </FormControlLabel>
                <TextAreaInput
                  id="package-scope"
                  className="min-h-20"
                  placeholder="Stage, lighting, sound, screens, operator cover, rehearsals, setup, and dismantle."
                  value={scope}
                  onChange={(event) => setScope(event.target.value)}
                />
              </FormControl>
            </section>
            <section
              className="flex flex-col gap-4 rounded-lg bg-surface-subtle p-4"
              aria-labelledby="package-delivery-heading"
            >
              <div className="flex flex-col gap-1">
                <h3
                  id="package-delivery-heading"
                  className="m-0 text-sm font-semibold text-foreground"
                >
                  Delivery setup
                </h3>
                <p className="m-0 text-xs text-foreground-muted">
                  How this package is delivered, funded, and owned.
                </p>
              </div>
              <div className="grid gap-4 @md:grid-cols-2">
                <FormControl
                  className="min-w-0"
                  data-invalid={Boolean(estimateBudgetError)}
                >
                  <FormControlLabel htmlFor="package-budget">
                    Package budget ({currency})
                  </FormControlLabel>
                  <TextInput
                    id="package-budget"
                    aria-describedby="package-budget-guidance"
                    aria-invalid={Boolean(estimateBudgetError)}
                    disabled={budgetTreatment === "TO_BE_ESTIMATED"}
                    min="0"
                    placeholder="Enter amount"
                    step="0.01"
                    type="number"
                    value={packageBudget}
                    onChange={(event) => setPackageBudget(event.target.value)}
                  />
                  <p
                    id="package-budget-guidance"
                    aria-live={estimateBudgetError ? "assertive" : "polite"}
                    className={
                      estimateBudgetError
                        ? "m-0 text-xs text-danger"
                        : "m-0 text-xs text-foreground-muted"
                    }
                  >
                    {estimateBudgetError ??
                      (budgetTreatment === "TO_BE_ESTIMATED"
                        ? "Choose a funding source to set aside a package budget."
                        : packageBudgetAmount === null
                          ? "Enter a package budget to check provider service estimates."
                          : `Provider estimates: ${formatCurrency(serviceEstimateTotal, currency)} of ${formatCurrency(packageBudgetAmount, currency)}.`)}
                  </p>
                </FormControl>
                <FormControl className="min-w-0">
                  <FormControlLabel htmlFor="package-budget-treatment">
                    Funding source
                  </FormControlLabel>
                  <SelectControl
                    value={budgetTreatment}
                    onValueChange={(value) =>
                      setBudgetTreatment(value as PackageBudgetTreatment)
                    }
                  >
                    <SelectControlTrigger
                      id="package-budget-treatment"
                      className="w-full min-w-0"
                    >
                      <SelectControlValue />
                    </SelectControlTrigger>
                    <SelectControlContent>
                      {Object.entries(BUDGET_TREATMENT_LABELS).map(
                        ([value, label]) => (
                          <SelectControlItem key={value} value={value}>
                            {label}
                          </SelectControlItem>
                        ),
                      )}
                    </SelectControlContent>
                  </SelectControl>
                </FormControl>
                <FormControl className="min-w-0 @md:col-span-2">
                  <FormControlLabel htmlFor="package-delivery-strategy">
                    Delivery approach
                  </FormControlLabel>
                  <SelectControl
                    value={strategy}
                    onValueChange={(value) =>
                      setStrategy(value as DeliveryStrategy)
                    }
                  >
                    <SelectControlTrigger
                      id="package-delivery-strategy"
                      className="w-full min-w-0"
                    >
                      <SelectControlValue />
                    </SelectControlTrigger>
                    <SelectControlContent>
                      {Object.entries(DELIVERY_STRATEGY_LABELS).map(
                        ([value, label]) => (
                          <SelectControlItem key={value} value={value}>
                            {label}
                          </SelectControlItem>
                        ),
                      )}
                    </SelectControlContent>
                  </SelectControl>
                </FormControl>
                <FormControl className="min-w-0 @md:col-span-2">
                  <FormControlLabel htmlFor="package-lead">
                    Package Lead
                  </FormControlLabel>
                  <SelectControl
                    disabled={teamLoading || teamError}
                    value={ownerId}
                    onValueChange={setOwnerId}
                  >
                    <SelectControlTrigger
                      id="package-lead"
                      className="w-full min-w-0"
                    >
                      <SelectControlValue
                        placeholder={
                          teamLoading
                            ? "Loading event team…"
                            : teamError
                              ? "Event team unavailable"
                              : requiresOwner
                                ? "Choose the Package Lead"
                                : "Assign later"
                        }
                      />
                    </SelectControlTrigger>
                    <SelectControlContent>
                      {eligiblePackageLeads.map((member) => (
                        <SelectControlItem key={member.id} value={member.id}>
                          {member.name}
                        </SelectControlItem>
                      ))}
                    </SelectControlContent>
                  </SelectControl>
                  {requiresOwner && !ownerId ? (
                    <p
                      aria-live="polite"
                      className="m-0 text-xs text-foreground-muted"
                    >
                      Receives the package assignment and prepares it for
                      review.
                    </p>
                  ) : null}
                  {teamError ? (
                    <InlineNotice tone="warning" role="status">
                      <Icon name="Warning2" size={16} />
                      <InlineNoticeTitle>
                        Event team could not be loaded
                      </InlineNoticeTitle>
                      <InlineNoticeDescription>
                        <p>Try again before assigning the Package Lead.</p>
                        <ActionButton
                          type="button"
                          className="mt-2"
                          onClick={onRetryTeam}
                          size="sm"
                          variant="outline"
                        >
                          Try again
                        </ActionButton>
                      </InlineNoticeDescription>
                    </InlineNotice>
                  ) : !teamLoading && eligiblePackageLeads.length === 0 ? (
                    <InlineNotice tone="info" role="status">
                      <Icon name="Info" size={16} />
                      <InlineNoticeTitle>
                        Add a Package Lead first
                      </InlineNoticeTitle>
                      <InlineNoticeDescription>
                        <p>
                          Add another planner to the event team before creating
                          this package.
                        </p>
                        <ActionButton
                          type="button"
                          className="mt-2"
                          href={`/events/${eventId}/people`}
                          size="sm"
                          variant="outline"
                        >
                          Open event team
                        </ActionButton>
                      </InlineNoticeDescription>
                    </InlineNotice>
                  ) : null}
                </FormControl>
              </div>
            </section>
            <section
              className="flex flex-col gap-4 rounded-lg bg-surface-subtle p-4"
              aria-labelledby="package-schedule-heading"
            >
              <div className="flex flex-col gap-1">
                <h3
                  id="package-schedule-heading"
                  className="m-0 text-sm font-semibold text-foreground"
                >
                  Package readiness window
                </h3>
                <p className="m-0 text-xs text-foreground-muted">
                  This is the preparation window for supplier agreements,
                  ownership, tasks, and outputs. It must end before the event.
                </p>
              </div>
              <div className="grid gap-4 @md:grid-cols-2">
                <FormControl className="min-w-0">
                  <FormControlLabel htmlFor="package-start-date">
                    Preparation starts
                  </FormControlLabel>
                  <DatePicker
                    id="package-start-date"
                    minDate={today}
                    maxDate={latestReadyDate}
                    disabled={!eventStart}
                    value={targetStartDate}
                    onChange={setTargetStartDate}
                    placeholder="Choose date"
                  />
                </FormControl>
                <FormControl className="min-w-0">
                  <FormControlLabel htmlFor="package-end-date">
                    Ready by
                  </FormControlLabel>
                  <DatePicker
                    id="package-end-date"
                    minDate={today}
                    maxDate={latestReadyDate}
                    disabled={!eventStart}
                    value={targetEndDate}
                    onChange={setTargetEndDate}
                    placeholder="Choose date"
                  />
                </FormControl>
                {!eventStart ? (
                  <InlineNotice
                    className="@md:col-span-2"
                    title="Add the event start date first"
                    tone="warning"
                  >
                    Package and service arrangements need a readiness deadline
                    before the event begins.
                  </InlineNotice>
                ) : invalidDateRange ? (
                  <InlineNotice
                    className="@md:col-span-2"
                    title="Invalid date range"
                    tone="warning"
                  >
                    The ready-by date must be on or after preparation starts.
                  </InlineNotice>
                ) : readinessWindowCrossesEvent ? (
                  <InlineNotice
                    className="@md:col-span-2"
                    title="This package must be ready before the event"
                    tone="warning"
                  >
                    Choose a ready-by date before{" "}
                    {formatEventWindowDate(eventStart)}. The package and its
                    services share this deadline.
                  </InlineNotice>
                ) : providerServices.length > 0 ? (
                  <p
                    className="m-0 text-xs text-foreground-muted @md:col-span-2"
                    role="status"
                  >
                    Package event coverage is derived from the phases selected
                    for these services.
                  </p>
                ) : null}
              </div>
            </section>
          </div>
        </WorkspaceTabPanel>
        <WorkspaceTabPanel
          className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain pt-4 hide-scrollbar"
          value="budget-delivery"
        >
          <BuilderSection
            actionLabel="Add provider service"
            title="Provider services"
            onAdd={() =>
              setProviderServices((current) => [
                ...current,
                {
                  name: "",
                  brief: "",
                  estimatedAmount: 0,
                  completionCheck: "",
                  scheduleWindow: "",
                  deliverables: [],
                },
              ])
            }
          >
            {duplicateServiceNames || duplicateServiceOutputNames ? (
              <p className="m-0 text-sm text-danger" role="alert">
                Use a different name for each provider service and each of its
                deliverables.
              </p>
            ) : null}
            {providerServices.some((service) => !service.scheduleWindow) ? (
              <p className="m-0 text-sm text-danger" role="alert">
                Choose event coverage for each provider service.
              </p>
            ) : null}
            {providerServices.map((service, index) => (
              <section
                aria-label={service.name || `Provider service ${index + 1}`}
                className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface-subtle p-4"
                key={index}
              >
                <div className="flex justify-end">
                  <RemoveButton
                    iconName="CloseCircle"
                    label={`Remove ${service.name || "provider service"}`}
                    onClick={() =>
                      setProviderServices((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                  />
                </div>
                <div className="grid min-w-0 gap-3 @md:grid-cols-[minmax(0,1fr)_minmax(9rem,0.4fr)]">
                  <FormControl className="min-w-0">
                    <FormControlLabel
                      htmlFor={`provider-service-name-${index}`}
                    >
                      Service
                    </FormControlLabel>
                    <TextInput
                      id={`provider-service-name-${index}`}
                      placeholder="Service name"
                      value={service.name}
                      onChange={(event) =>
                        setProviderServices((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, name: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </FormControl>
                </div>
                <div className="grid gap-3 @md:grid-cols-2">
                  <FormControl className="min-w-0">
                    <FormControlLabel
                      htmlFor={`provider-service-estimate-${index}`}
                    >
                      Estimate
                    </FormControlLabel>
                    <TextInput
                      id={`provider-service-estimate-${index}`}
                      min="0"
                      placeholder="Amount"
                      type="number"
                      value={service.estimatedAmount}
                      onChange={(event) =>
                        setProviderServices((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? {
                                  ...item,
                                  estimatedAmount: Number(event.target.value),
                                }
                              : item,
                          ),
                        )
                      }
                    />
                  </FormControl>
                  <FormControl className="min-w-0">
                    <FormControlLabel
                      htmlFor={`provider-service-coverage-${index}`}
                    >
                      Event coverage
                    </FormControlLabel>
                    <SelectControl
                      value={service.scheduleWindow}
                      onValueChange={(value) =>
                        setProviderServices((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? {
                                  ...item,
                                  scheduleWindow:
                                    value as PackageScheduleWindow,
                                }
                              : item,
                          ),
                        )
                      }
                    >
                      <SelectControlTrigger
                        id={`provider-service-coverage-${index}`}
                      >
                        <SelectControlValue placeholder="Choose service phase" />
                      </SelectControlTrigger>
                      <SelectControlContent>
                        {Object.entries(PACKAGE_SCHEDULE_WINDOW_LABELS).map(
                          ([value, label]) => (
                            <SelectControlItem key={value} value={value}>
                              {label}
                            </SelectControlItem>
                          ),
                        )}
                      </SelectControlContent>
                    </SelectControl>
                  </FormControl>
                </div>
                <div className="rounded-md bg-surface-subtle p-3 text-xs text-foreground-muted">
                  This service shares the package readiness window. Supplier
                  choice, terms, service scope, and handoff arrangements must be
                  agreed by{" "}
                  {targetEndDate
                    ? formatEventWindowDate(targetEndDate)
                    : "the package ready-by date"}
                  .
                </div>
                <FormControl className="min-w-0 mt-2">
                  <FormControlLabel htmlFor={`provider-service-brief-${index}`}>
                    Service brief
                  </FormControlLabel>
                  <TextAreaInput
                    id={`provider-service-brief-${index}`}
                    className="min-h-24"
                    placeholder="What the provider must deliver"
                    value={service.brief}
                    onChange={(event) =>
                      setProviderServices((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, brief: event.target.value }
                            : item,
                        ),
                      )
                    }
                  />
                </FormControl>
                <div className="flex flex-col gap-3 pt-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="m-0 text-sm font-semibold text-foreground">
                        Service deliverables
                      </h4>
                      <p className="m-0 mt-1 text-xs text-foreground-muted">
                        Outputs linked to this service. The Package Lead owns
                        them initially, and they use the package’s expected end
                        date.
                      </p>
                    </div>
                    <ActionButton
                      aria-label={`Add a deliverable for ${service.name || `provider service ${index + 1}`}`}
                      icon={<Icon name="Add" size={14} />}
                      isLeftIconVisible
                      size="sm"
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setProviderServices((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? {
                                  ...item,
                                  completionCheck: "",
                                  deliverables: [
                                    ...item.deliverables,
                                    {
                                      name: "",
                                      description: "",
                                      acceptanceCriteria: "",
                                    },
                                  ],
                                }
                              : item,
                          ),
                        )
                      }
                    >
                      Add service deliverable
                    </ActionButton>
                  </div>
                  {service.deliverables.map((output, outputIndex) => (
                    <section
                      aria-label={
                        output.name || `Service deliverable ${outputIndex + 1}`
                      }
                      className="flex flex-col gap-3"
                      key={outputIndex}
                    >
                      <div className="flex justify-end">
                        <RemoveButton
                          iconName="CloseCircle"
                          label={`Remove ${output.name || `service deliverable ${outputIndex + 1}`} from ${service.name || `provider service ${index + 1}`}`}
                          onClick={() =>
                            setProviderServices((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? {
                                      ...item,
                                      deliverables: item.deliverables.filter(
                                        (_, deliverableIndex) =>
                                          deliverableIndex !== outputIndex,
                                      ),
                                    }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <TemplateDeliverableFields
                        idPrefix={`service-${index}-deliverable-${outputIndex}`}
                        value={output}
                        onChange={(next) =>
                          setProviderServices((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? {
                                    ...item,
                                    deliverables: item.deliverables.map(
                                      (entry, deliverableIndex) =>
                                        deliverableIndex === outputIndex
                                          ? next
                                          : entry,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                    </section>
                  ))}
                  {service.deliverables.length === 0 ? (
                    <FormControl>
                      <FormControlLabel
                        htmlFor={`service-completion-check-${index}`}
                      >
                        Service-level completion check
                      </FormControlLabel>
                      <TextAreaInput
                        aria-describedby={`service-completion-check-help-${index}`}
                        id={`service-completion-check-${index}`}
                        className="min-h-20"
                        placeholder="How will completion be confirmed without a separate output?"
                        value={service.completionCheck}
                        onChange={(event) =>
                          setProviderServices((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? {
                                    ...item,
                                    completionCheck: event.target.value,
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                      <p
                        id={`service-completion-check-help-${index}`}
                        className="m-0 text-xs text-foreground-muted"
                      >
                        Use this only when there is no output to hand over.
                      </p>
                    </FormControl>
                  ) : null}
                </div>
              </section>
            ))}
          </BuilderSection>
        </WorkspaceTabPanel>
        <WorkspaceTabPanel
          className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain pt-4 hide-scrollbar"
          value="outputs"
        >
          <div className="flex flex-col gap-7">
            <BuilderSection
              actionLabel="Add package-level deliverable"
              title="Package-level deliverables"
              onAdd={() =>
                setDeliverables((current) => [
                  ...current,
                  { name: "", description: "", acceptanceCriteria: "" },
                ])
              }
            >
              <p className="m-0 text-xs text-foreground-muted">
                These outputs span services or internal work. They are not
                linked to one provider service. The Package Lead owns them
                initially, and they use the package’s expected end date.
              </p>
              {duplicatePackageOutputNames ? (
                <p className="m-0 text-sm text-danger" role="alert">
                  Use a different name for each package-level deliverable.
                </p>
              ) : null}
              {deliverables.map((deliverable, index) => (
                <div
                  className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface-subtle p-4"
                  key={index}
                >
                  <div className="flex justify-end">
                    <RemoveButton
                      iconName="CloseCircle"
                      label={`Remove ${deliverable.name || "deliverable"}`}
                      onClick={() =>
                        setDeliverables((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    />
                  </div>
                  <TemplateDeliverableFields
                    idPrefix={`package-deliverable-${index}`}
                    value={deliverable}
                    onChange={(next) =>
                      setDeliverables((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index ? next : item,
                        ),
                      )
                    }
                  />
                </div>
              ))}
            </BuilderSection>
            <BuilderSection
              actionLabel="Add task"
              title="Tasks"
              onAdd={() => setTasks((current) => [...current, { title: "" }])}
            >
              {tasks.length > 0 ? (
                <div className="flex flex-col gap-3 rounded-lg bg-surface-subtle p-4">
                  {tasks.map((task, index) => (
                    <div className="flex min-w-0 items-end gap-3" key={index}>
                      <FormControl className="min-w-0 flex-1">
                        <TextInput
                          aria-label={`Task ${index + 1}`}
                          id={`starting-task-${index}`}
                          placeholder="Task"
                          value={task.title}
                          onChange={(event) =>
                            setTasks((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, title: event.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </FormControl>
                      <RemoveButton
                        label={`Remove ${task.title || "task"}`}
                        onClick={() =>
                          setTasks((current) =>
                            current.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
              ) : null}
            </BuilderSection>
          </div>
        </WorkspaceTabPanel>
      </WorkspaceTabs>
    </AppDialog>
  );
}

interface BuilderSectionProps {
  readonly title: string;
  readonly actionLabel: string;
  readonly canAdd?: boolean;
  readonly showAction?: boolean;
  readonly children: ReactNode;
  readonly onAdd: () => void;
}

function TemplateDeliverableFields({
  idPrefix,
  value,
  onChange,
}: {
  readonly idPrefix: string;
  readonly value: InitialPackageDeliverable;
  readonly onChange: (value: InitialPackageDeliverable) => void;
}) {
  return (
    <FormControlGroup className="gap-3">
      <FormControl>
        <FormControlLabel htmlFor={`${idPrefix}-name`}>
          Deliverable name
        </FormControlLabel>
        <TextInput
          id={`${idPrefix}-name`}
          value={value.name}
          onChange={(event) => onChange({ ...value, name: event.target.value })}
        />
      </FormControl>
      <FormControl>
        <FormControlLabel htmlFor={`${idPrefix}-description`}>
          Description (optional)
        </FormControlLabel>
        <TextAreaInput
          id={`${idPrefix}-description`}
          className="min-h-20"
          value={value.description ?? ""}
          onChange={(event) =>
            onChange({ ...value, description: event.target.value })
          }
        />
      </FormControl>
      <FormControl>
        <FormControlLabel htmlFor={`${idPrefix}-criteria`}>
          Acceptance criteria
        </FormControlLabel>
        <TextAreaInput
          id={`${idPrefix}-criteria`}
          className="min-h-20"
          value={value.acceptanceCriteria}
          onChange={(event) =>
            onChange({ ...value, acceptanceCriteria: event.target.value })
          }
        />
      </FormControl>
    </FormControlGroup>
  );
}

/** Provides one consistent editable child-record section for every package source. */
function BuilderSection({
  title,
  actionLabel,
  canAdd = true,
  showAction = true,
  children,
  onAdd,
}: BuilderSectionProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-3 @sm:flex-row @sm:items-center @sm:justify-between">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {showAction ? (
          <ActionButton
            icon={<Icon name="Add" size={14} />}
            isDisabled={!canAdd}
            isLeftIconVisible
            size="sm"
            type="button"
            variant="primary"
            onClick={onAdd}
          >
            {actionLabel}
          </ActionButton>
        ) : null}
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

/** Removes one draft child record without affecting the rest of the package. */
function RemoveButton({
  label,
  iconName = "Trash",
  onClick,
}: {
  readonly label: string;
  readonly iconName?: "CloseCircle" | "Trash";
  readonly onClick: () => void;
}) {
  return (
    <ActionButton
      aria-label={label}
      className="justify-self-end"
      size="icon"
      title={label}
      type="button"
      variant="ghost"
      icon={<Icon name={iconName} size={16} />}
      isIconOnly
      onClick={onClick}
    />
  );
}
