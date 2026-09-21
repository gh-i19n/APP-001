"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/components/alert";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { feedback } from "@/lib/tools/feedback";
import { useCreateDeliveryPackageMutation } from "../../hooks/use-corporate-plan";
import { useEventAuthorization } from "../../hooks/use-planner-event";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
import type {
  DeliveryStrategy,
  PackageBudgetTreatment,
  PackageScheduleWindow,
} from "../../types/coordination-commercial";
import {
  BUDGET_TREATMENT_LABELS,
  DELIVERY_STRATEGY_LABELS,
} from "./planner-language";
import { MainButton } from "@eventorch/ui/lib/button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { formatEventWindowDate } from "./package-readiness-action";

export interface DeliveryPackageDraft {
  readonly name: string;
  readonly outcome: string;
  readonly scope: string;
  readonly deliveryStrategy?: DeliveryStrategy;
  readonly budgetTreatment?: PackageBudgetTreatment;
  readonly reportingCategory?: string;
  readonly sourceType?: string;
  readonly sourceReference?: string;
  readonly scheduleWindow?: PackageScheduleWindow;
  readonly budgetPurposes?: readonly {
    readonly label: string;
    readonly amount: number;
  }[];
  readonly providerServices?: readonly {
    readonly name: string;
    readonly brief: string;
    readonly estimatedAmount: number;
  }[];
  readonly deliverables?: readonly {
    readonly name: string;
    readonly acceptanceCriteria: string;
  }[];
  readonly tasks?: readonly {
    readonly title: string;
  }[];
}

interface CreateDeliveryPackageDialogProps {
  readonly eventId: string;
  readonly open: boolean;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly initialDraft?: DeliveryPackageDraft | null;
  readonly onOpenChange: (open: boolean) => void;
}

function currentLocalDate(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Provides the minimum fields needed to create a real outcome boundary. */
export function CreateDeliveryPackageDialog({
  eventId,
  open,
  teamMembers,
  initialDraft,
  onOpenChange,
}: CreateDeliveryPackageDialogProps) {
  const router = useRouter();
  const createPackage = useCreateDeliveryPackageMutation(eventId);
  const authorization = useEventAuthorization(eventId);
  const eventStart = authorization.data?.startDate ?? null;
  const eventEnd = authorization.data?.endDate ?? null;
  const today = currentLocalDate();
  const [name, setName] = useState("");
  const [outcome, setOutcome] = useState("");
  const [scope, setScope] = useState("");
  const [strategy, setStrategy] = useState<DeliveryStrategy>("UNDECIDED");
  const [budgetTreatment, setBudgetTreatment] =
    useState<PackageBudgetTreatment>("TO_BE_ESTIMATED");
  const [ownerId, setOwnerId] = useState<string | undefined>();
  const [targetStartDate, setTargetStartDate] = useState("");
  const [targetEndDate, setTargetEndDate] = useState("");
  const [budgetPurposes, setBudgetPurposes] = useState<
    { label: string; amount: number }[]
  >([]);
  const [providerServices, setProviderServices] = useState<
    { name: string; brief: string; estimatedAmount: number }[]
  >([]);
  const [deliverables, setDeliverables] = useState<
    { name: string; acceptanceCriteria: string }[]
  >([]);
  const [tasks, setTasks] = useState<{ title: string }[]>([]);
  const eligiblePackageLeads = teamMembers.filter(
    (member) => member.eventRole !== "LEAD_PLANNER" && member.userId,
  );
  const hasIncompleteChildren =
    budgetPurposes.some((item) => !item.label.trim() || item.amount < 0) ||
    providerServices.some(
      (item) =>
        !item.name.trim() || !item.brief.trim() || item.estimatedAmount < 0,
    ) ||
    deliverables.some(
      (item) => !item.name.trim() || !item.acceptanceCriteria.trim(),
    ) ||
    tasks.some((item) => !item.title.trim());
  const requiresOwner = true;
  const hasUnresolvedBudgetPurpose =
    budgetPurposes.length > 0 && budgetTreatment === "TO_BE_ESTIMATED";
  const invalidDateRange =
    Boolean(targetStartDate && targetEndDate) &&
    targetEndDate < targetStartDate;
  const preparationStartsDuringOrAfterEvent =
    eventStart !== null &&
    targetStartDate !== "" &&
    targetStartDate >= eventStart;
  const readinessFallsDuringEvent =
    eventStart !== null &&
    eventEnd !== null &&
    targetEndDate !== "" &&
    targetEndDate >= eventStart &&
    targetEndDate <= eventEnd;
  const eventDateRanges =
    eventStart !== null && eventEnd !== null
      ? [{ from: eventStart, to: eventEnd }]
      : [];

  /** Loads either a prefilled template or a clean custom package builder. */
  useEffect(() => {
    if (!open) return;
    setName(initialDraft?.name ?? "");
    setOutcome(initialDraft?.outcome ?? "");
    setScope(initialDraft?.scope ?? "");
    setStrategy(initialDraft?.deliveryStrategy ?? "UNDECIDED");
    setBudgetTreatment(initialDraft?.budgetTreatment ?? "TO_BE_ESTIMATED");
    setOwnerId(undefined);
    setTargetStartDate("");
    setTargetEndDate("");
    setBudgetPurposes(
      initialDraft?.budgetPurposes?.length
        ? [
            {
              label: initialDraft.budgetPurposes[0].label,
              amount: initialDraft.budgetPurposes.reduce(
                (total, item) => total + item.amount,
                0,
              ),
            },
          ]
        : [],
    );
    setProviderServices(
      initialDraft?.providerServices?.map((item) => ({
        ...item,
        estimatedAmount: item.estimatedAmount ?? 0,
      })) ?? [],
    );
    setDeliverables(
      initialDraft?.deliverables?.map((item) => ({ ...item })) ?? [],
    );
    setTasks(initialDraft?.tasks?.map((item) => ({ ...item })) ?? []);
  }, [initialDraft, open]);

  /** Submits one package, then clears the local draft for the next outcome. */
  function submit() {
    createPackage.mutate(
      {
        name,
        outcome,
        scope,
        deliveryStrategy: strategy,
        budgetTreatment,
        accountableTeamMemberId: ownerId,
        targetStartDate: targetStartDate || undefined,
        targetEndDate: targetEndDate || undefined,
        budgetPurposes: budgetPurposes.filter((item) => item.label.trim()),
        providerServices: providerServices.filter(
          (item) => item.name.trim() && item.brief.trim(),
        ),
        deliverables: deliverables.filter(
          (item) => item.name.trim() && item.acceptanceCriteria.trim(),
        ),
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
          setOwnerId(undefined);
          setTargetStartDate("");
          setTargetEndDate("");
          setBudgetPurposes([]);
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
      className="max-h-11/12 sm:max-w-3xl"
      footer={
        <div className="flex justify-end gap-2">
          <MainButton variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </MainButton>
          <MainButton
            isDisabled={
              createPackage.isPending ||
              !name.trim() ||
              !outcome.trim() ||
              !scope.trim() ||
              strategy === "UNDECIDED" ||
              !ownerId ||
              !targetStartDate ||
              !targetEndDate ||
              hasIncompleteChildren ||
              hasUnresolvedBudgetPurpose ||
              invalidDateRange ||
              preparationStartsDuringOrAfterEvent ||
              readinessFallsDuringEvent ||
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
          </MainButton>
        </div>
      }
      open={open}
      description={
        initialDraft
          ? "Review the proposed scope, ownership, funding, supplier needs, and work before creating this package."
          : "Define the outcome and appoint the Package Lead who will prepare it for review."
      }
      title={initialDraft ? "Review package draft" : "Create planning package"}
      onOpenChange={onOpenChange}
    >
      <Tabs className="w-full" defaultValue="overview">
        <TabsList className={initialDraft ? "mb-4" : "sr-only"} variant="pill">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {initialDraft ? (
            <>
              <TabsTrigger value="budget-delivery">
                Costs & suppliers
              </TabsTrigger>
              <TabsTrigger value="outputs">Work & outputs</TabsTrigger>
            </>
          ) : null}
        </TabsList>
        <TabsContent className="mt-0" value="overview">
          <div className="grid gap-3 lg:grid-cols-12">
            <div className="min-w-0 space-y-1.5 lg:col-span-12">
              <Label htmlFor="package-name">Package name</Label>
              <Input
                id="package-name"
                placeholder="Main stage production"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5 lg:col-span-12">
              <Label htmlFor="package-outcome">Outcome</Label>
              <Textarea
                id="package-outcome"
                className="min-h-24"
                placeholder="A safe, rehearsed, fully operational main stage for every plenary session."
                value={outcome}
                onChange={(event) => setOutcome(event.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5 lg:col-span-12">
              <Label htmlFor="package-scope">Scope</Label>
              <Textarea
                id="package-scope"
                className="min-h-24"
                placeholder="Stage, lighting, sound, screens, operator cover, rehearsals, setup, and dismantle."
                value={scope}
                onChange={(event) => setScope(event.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5 lg:col-span-5">
              <Label htmlFor="package-delivery-strategy">
                Delivery approach
              </Label>
              <Select
                value={strategy}
                onValueChange={(value) =>
                  setStrategy(value as DeliveryStrategy)
                }
              >
                <SelectTrigger
                  id="package-delivery-strategy"
                  className="w-full min-w-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(DELIVERY_STRATEGY_LABELS).map(
                    ([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5 lg:col-span-4">
              <Label htmlFor="package-budget-treatment">Funding source</Label>
              <Select
                value={budgetTreatment}
                onValueChange={(value) =>
                  setBudgetTreatment(value as PackageBudgetTreatment)
                }
              >
                <SelectTrigger
                  id="package-budget-treatment"
                  className="w-full min-w-0"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(BUDGET_TREATMENT_LABELS).map(
                    ([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5 lg:col-span-3">
              <Label htmlFor="package-lead">
                {requiresOwner ? "Package Lead required" : "Package Lead"}
              </Label>
              <Select value={ownerId} onValueChange={setOwnerId}>
                <SelectTrigger id="package-lead" className="w-full min-w-0">
                  <SelectValue
                    placeholder={
                      requiresOwner ? "Choose the Package Lead" : "Assign later"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {eligiblePackageLeads.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.name}
                      {member.role ? ` · ${member.role}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {requiresOwner && !ownerId ? (
                <p
                  aria-live="polite"
                  className="m-0 text-xs text-foreground-muted"
                >
                  The Package Lead receives an immediate assignment and owns
                  this package through review readiness.
                </p>
              ) : null}
              {eligiblePackageLeads.length === 0 ? (
                <Alert>
                  <Icon name="People" size={16} />
                  <AlertTitle>Add a Package Lead first</AlertTitle>
                  <AlertDescription>
                    <p>
                      Add another planner to the event team before creating this
                      package.
                    </p>
                    <MainButton
                      className="mt-2"
                      href={`/events/${eventId}/people`}
                      size="sm"
                      variant="outline"
                    >
                      Open event team
                    </MainButton>
                  </AlertDescription>
                </Alert>
              ) : null}
            </div>
            <div className="min-w-0 space-y-1.5 lg:col-span-3">
              <Label htmlFor="package-start-date">Preparation starts</Label>
              <DatePicker
                id="package-start-date"
                disabledDateRanges={eventDateRanges}
                minDate={today}
                value={targetStartDate}
                onChange={setTargetStartDate}
                placeholder="Choose start date"
              />
            </div>
            <div className="min-w-0 space-y-1.5 lg:col-span-3">
              <Label htmlFor="package-end-date">Ready by</Label>
              <DatePicker
                id="package-end-date"
                disabledDateRanges={eventDateRanges}
                minDate={today}
                value={targetEndDate}
                onChange={setTargetEndDate}
                placeholder="Choose the package deadline"
              />
              <p className="text-xs text-foreground-muted">
                Template work inherits this date and can be refined in the
                package workspace.
              </p>
            </div>
            {preparationStartsDuringOrAfterEvent ? (
              <InlineNotice
                className="lg:col-span-12"
                title="Preparation must start before the event"
                tone="warn"
              >
                This package starts during or after the event. Choose a
                preparation start date before{" "}
                {formatEventWindowDate(eventStart!)}.
              </InlineNotice>
            ) : readinessFallsDuringEvent ? (
              <InlineNotice
                className="lg:col-span-12"
                title="Readiness cannot fall during the event"
                tone="warn"
              >
                Choose a “Ready by” date before{" "}
                {formatEventWindowDate(eventStart!)}
                or after {formatEventWindowDate(eventEnd!)}.
              </InlineNotice>
            ) : invalidDateRange ? (
              <InlineNotice
                className="lg:col-span-12"
                title="Invalid date range"
                tone="warn"
              >
                The “Ready by” date must be on or after the “Preparation starts”
                date.
              </InlineNotice>
            ) : null}
          </div>
        </TabsContent>
        <TabsContent className="mt-0" value="budget-delivery">
          <BuilderSection
            actionLabel="Add budget purpose"
            showAction
            title="Package budget"
            onAdd={() =>
              setBudgetPurposes((current) =>
                current.length === 0 ? [{ label: "", amount: 0 }] : current,
              )
            }
          >
            {budgetPurposes.map((purpose, index) => (
              <div className="grid gap-2 lg:grid-cols-12" key={index}>
                <Input
                  aria-label="Package budget name"
                  className="lg:col-span-9"
                  placeholder="Package budget name"
                  value={purpose.label}
                  onChange={(event) =>
                    setBudgetPurposes((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, label: event.target.value }
                          : item,
                      ),
                    )
                  }
                />
                <Input
                  aria-label={`Budget amount ${index + 1}`}
                  className="lg:col-span-3"
                  min="0"
                  type="number"
                  value={purpose.amount}
                  onChange={(event) =>
                    setBudgetPurposes((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, amount: Number(event.target.value) }
                          : item,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </BuilderSection>
          {hasUnresolvedBudgetPurpose ? (
            <p aria-live="polite" className="m-0 text-xs text-foreground-muted">
              Choose how this package will be paid for before adding a budget
              purpose.
            </p>
          ) : null}
          <div className="grid gap-3 lg:grid-cols-2">
            <BuilderSection
              actionLabel="Add provider service"
              title="Provider services"
              onAdd={() =>
                setProviderServices((current) => [
                  ...current,
                  { name: "", brief: "", estimatedAmount: 0 },
                ])
              }
            >
              {providerServices.map((service, index) => (
                <div
                  className="grid min-w-0 gap-2 rounded-lg bg-surface-subtle p-3 lg:grid-cols-12"
                  key={index}
                >
                  <Input
                    aria-label={`Provider service ${index + 1}`}
                    className="lg:col-span-3"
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
                  <Input
                    aria-label={`Provider service brief ${index + 1}`}
                    className="lg:col-span-6"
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
                  <Input
                    aria-label={`Provider service estimate ${index + 1}`}
                    className="lg:col-span-2"
                    min="0"
                    placeholder="Estimated amount"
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
                  <div className="lg:col-span-1 lg:flex lg:justify-end">
                    <RemoveButton
                      label={`Remove ${service.name || "provider service"}`}
                      onClick={() =>
                        setProviderServices((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    />
                  </div>
                </div>
              ))}
            </BuilderSection>
          </div>
        </TabsContent>
        <TabsContent className="mt-0" value="outputs">
          <div className="grid gap-3 lg:grid-cols-2">
            <BuilderSection
              actionLabel="Add deliverable"
              title="Expected deliverables"
              onAdd={() =>
                setDeliverables((current) => [
                  ...current,
                  { name: "", acceptanceCriteria: "" },
                ])
              }
            >
              {deliverables.map((deliverable, index) => (
                <div
                  className="grid min-w-0 gap-2 rounded-lg bg-surface-subtle p-3 lg:grid-cols-12"
                  key={index}
                >
                  <Input
                    aria-label={`Expected deliverable ${index + 1}`}
                    className="lg:col-span-4"
                    placeholder="Deliverable"
                    value={deliverable.name}
                    onChange={(event) =>
                      setDeliverables((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, name: event.target.value }
                            : item,
                        ),
                      )
                    }
                  />
                  <Input
                    aria-label={`Approval requirement ${index + 1}`}
                    className="lg:col-span-7"
                    placeholder="What approval requires"
                    value={deliverable.acceptanceCriteria}
                    onChange={(event) =>
                      setDeliverables((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? {
                                ...item,
                                acceptanceCriteria: event.target.value,
                              }
                            : item,
                        ),
                      )
                    }
                  />
                  <div className="lg:col-span-1 lg:flex lg:justify-end">
                    <RemoveButton
                      label={`Remove ${deliverable.name || "deliverable"}`}
                      onClick={() =>
                        setDeliverables((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    />
                  </div>
                </div>
              ))}
            </BuilderSection>
            <BuilderSection
              actionLabel="Add task"
              title="Starting tasks"
              onAdd={() => setTasks((current) => [...current, { title: "" }])}
            >
              {tasks.map((task, index) => (
                <div
                  className="grid min-w-0 gap-2 rounded-lg bg-surface-subtle p-3 lg:grid-cols-12"
                  key={index}
                >
                  <Input
                    aria-label={`Starting task ${index + 1}`}
                    className="lg:col-span-11"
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
                  <div className="lg:col-span-1 lg:flex lg:justify-end">
                    <RemoveButton
                      label={`Remove ${task.title || "task"}`}
                      onClick={() =>
                        setTasks((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    />
                  </div>
                </div>
              ))}
            </BuilderSection>
          </div>
        </TabsContent>
      </Tabs>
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
    <section className="space-y-3 border-t border-border pt-4 sm:col-span-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {showAction ? (
          <MainButton
            icon={<Icon name="Add" size={14} />}
            isDisabled={!canAdd}
            isLeftIconVisible
            size="sm"
            type="button"
            variant="primary"
            onClick={onAdd}
          >
            {actionLabel}
          </MainButton>
        ) : null}
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

/** Removes one draft child record without affecting the rest of the package. */
function RemoveButton({
  label,
  onClick,
}: {
  readonly label: string;
  readonly onClick: () => void;
}) {
  return (
    <MainButton
      aria-label={label}
      className="justify-self-end"
      size="icon"
      title={label}
      type="button"
      variant="ghost"
      icon={<Icon name="Trash" size={16} />}
      isIconOnly
      onClick={onClick}
    />
  );
}
