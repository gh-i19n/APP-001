"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Button } from "@eventorch/ui/components/button";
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
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { useCreateDeliveryPackageMutation } from "../../hooks/use-corporate-plan";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
import type {
  DeliveryStrategy,
  PackageBudgetTreatment,
  PackageScheduleWindow,
} from "../../types/coordination-commercial";
import {
  BUDGET_TREATMENT_LABELS,
  DELIVERY_STRATEGY_LABELS,
  PACKAGE_SCHEDULE_WINDOW_LABELS,
} from "./planner-language";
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

/** Provides the minimum fields needed to create a real outcome boundary. */
export function CreateDeliveryPackageDialog({
  eventId,
  open,
  teamMembers,
  initialDraft,
  onOpenChange,
}: CreateDeliveryPackageDialogProps) {
  const createPackage = useCreateDeliveryPackageMutation(eventId);
  const [name, setName] = useState("");
  const [outcome, setOutcome] = useState("");
  const [scope, setScope] = useState("");
  const [strategy, setStrategy] = useState<DeliveryStrategy>("UNDECIDED");
  const [budgetTreatment, setBudgetTreatment] =
    useState<PackageBudgetTreatment>("TO_BE_ESTIMATED");
  const [ownerId, setOwnerId] = useState<string | undefined>();
  const [targetEndDate, setTargetEndDate] = useState("");
  const [scheduleWindow, setScheduleWindow] =
    useState<PackageScheduleWindow>("PRE_EVENT");
  const [budgetPurposes, setBudgetPurposes] = useState<
    { label: string; amount: number }[]
  >([]);
  const [providerServices, setProviderServices] = useState<
    { name: string; brief: string }[]
  >([]);
  const [deliverables, setDeliverables] = useState<
    { name: string; acceptanceCriteria: string }[]
  >([]);
  const [tasks, setTasks] = useState<{ title: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const hasIncompleteChildren =
    budgetPurposes.some((item) => !item.label.trim() || item.amount < 0) ||
    providerServices.some((item) => !item.name.trim() || !item.brief.trim()) ||
    deliverables.some(
      (item) => !item.name.trim() || !item.acceptanceCriteria.trim(),
    ) ||
    tasks.some((item) => !item.title.trim());

  /** Loads either a prefilled template or a clean custom package builder. */
  useEffect(() => {
    if (!open) return;
    setName(initialDraft?.name ?? "");
    setOutcome(initialDraft?.outcome ?? "");
    setScope(initialDraft?.scope ?? "");
    setStrategy(initialDraft?.deliveryStrategy ?? "UNDECIDED");
    setBudgetTreatment(initialDraft?.budgetTreatment ?? "TO_BE_ESTIMATED");
    setOwnerId(undefined);
    setTargetEndDate("");
    setScheduleWindow(initialDraft?.scheduleWindow ?? "PRE_EVENT");
    setBudgetPurposes(
      initialDraft?.budgetPurposes?.map((item) => ({ ...item })) ?? [],
    );
    setProviderServices(
      initialDraft?.providerServices?.map((item) => ({ ...item })) ?? [],
    );
    setDeliverables(
      initialDraft?.deliverables?.map((item) => ({ ...item })) ?? [],
    );
    setTasks(initialDraft?.tasks?.map((item) => ({ ...item })) ?? []);
    setError(null);
  }, [initialDraft, open]);

  /** Submits one package, then clears the local draft for the next outcome. */
  function submit() {
    setError(null);
    createPackage.mutate(
      {
        name,
        outcome,
        scope,
        deliveryStrategy: strategy,
        budgetTreatment,
        targetEndDate: targetEndDate || undefined,
        scheduleWindow,
        accountableTeamMemberId: ownerId,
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
        onSuccess: () => {
          setName("");
          setOutcome("");
          setScope("");
          setStrategy("UNDECIDED");
          setBudgetTreatment("TO_BE_ESTIMATED");
          setOwnerId(undefined);
          setTargetEndDate("");
          setScheduleWindow("PRE_EVENT");
          setBudgetPurposes([]);
          setProviderServices([]);
          setDeliverables([]);
          setTasks([]);
          onOpenChange(false);
        },
        onError: (requestError) =>
          setError(
            getApiErrorMessage(
              requestError,
              "Unable to create the delivery package.",
            ),
          ),
      },
    );
  }

  return (
    <AppDialog
      className="sm:max-w-3xl"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={
              createPackage.isPending ||
              !name.trim() ||
              !outcome.trim() ||
              !scope.trim() ||
              hasIncompleteChildren
            }
            onClick={submit}
          >
            {createPackage.isPending
              ? "Creating…"
              : initialDraft
                ? "Accept blueprint"
                : "Create package"}
          </Button>
        </div>
      }
      open={open}
      title={
        initialDraft ? "Review package blueprint" : "Create delivery package"
      }
      onOpenChange={onOpenChange}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="package-name">Package name</Label>
          <Input
            id="package-name"
            placeholder="Main stage production"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="package-outcome">Outcome</Label>
          <Textarea
            id="package-outcome"
            placeholder="A safe, rehearsed, fully operational main stage for every plenary session."
            value={outcome}
            onChange={(event) => setOutcome(event.target.value)}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="package-scope">Scope</Label>
          <Textarea
            id="package-scope"
            placeholder="Stage, lighting, sound, screens, operator cover, rehearsals, setup, and dismantle."
            value={scope}
            onChange={(event) => setScope(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Who will deliver this?</Label>
          <Select
            value={strategy}
            onValueChange={(value) => setStrategy(value as DeliveryStrategy)}
          >
            <SelectTrigger>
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
        <div className="space-y-2">
          <Label>How will this be paid for?</Label>
          <Select
            value={budgetTreatment}
            onValueChange={(value) =>
              setBudgetTreatment(value as PackageBudgetTreatment)
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(BUDGET_TREATMENT_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Package owner</Label>
          <Select value={ownerId} onValueChange={setOwnerId}>
            <SelectTrigger>
              <SelectValue placeholder="Assign later" />
            </SelectTrigger>
            <SelectContent>
              {teamMembers.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.name}
                  {member.role ? ` · ${member.role}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="package-target-date">Target delivery date</Label>
          <Input
            id="package-target-date"
            type="date"
            value={targetEndDate}
            onChange={(event) => setTargetEndDate(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Timeline window</Label>
          <Select
            value={scheduleWindow}
            onValueChange={(value) =>
              setScheduleWindow(value as PackageScheduleWindow)
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PACKAGE_SCHEDULE_WINDOW_LABELS).map(
                ([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </div>
        <BuilderSection
          actionLabel="Add budget purpose"
          title="Package budget"
          onAdd={() =>
            setBudgetPurposes((current) => [
              ...current,
              { label: "", amount: 0 },
            ])
          }
        >
          {budgetPurposes.map((purpose, index) => (
            <div className="grid gap-2 sm:grid-cols-3" key={index}>
              <Input
                aria-label={`Budget purpose ${index + 1}`}
                placeholder="Purpose"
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
              <RemoveButton
                label={`Remove ${purpose.label || "budget purpose"}`}
                onClick={() =>
                  setBudgetPurposes((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              />
            </div>
          ))}
        </BuilderSection>
        <BuilderSection
          actionLabel="Add provider service"
          title="Provider services"
          onAdd={() =>
            setProviderServices((current) => [
              ...current,
              { name: "", brief: "" },
            ])
          }
        >
          {providerServices.map((service, index) => (
            <div className="grid gap-2 sm:grid-cols-3" key={index}>
              <Input
                aria-label={`Provider service ${index + 1}`}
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
              <RemoveButton
                label={`Remove ${service.name || "provider service"}`}
                onClick={() =>
                  setProviderServices((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              />
            </div>
          ))}
        </BuilderSection>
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
            <div className="grid gap-2 sm:grid-cols-3" key={index}>
              <Input
                aria-label={`Expected deliverable ${index + 1}`}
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
              <RemoveButton
                label={`Remove ${deliverable.name || "deliverable"}`}
                onClick={() =>
                  setDeliverables((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              />
            </div>
          ))}
        </BuilderSection>
        <BuilderSection
          actionLabel="Add task"
          title="Starting tasks"
          onAdd={() => setTasks((current) => [...current, { title: "" }])}
        >
          {tasks.map((task, index) => (
            <div className="grid gap-2 sm:grid-cols-2" key={index}>
              <Input
                aria-label={`Starting task ${index + 1}`}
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
              <RemoveButton
                label={`Remove ${task.title || "task"}`}
                onClick={() =>
                  setTasks((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              />
            </div>
          ))}
        </BuilderSection>
      </div>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
    </AppDialog>
  );
}

interface BuilderSectionProps {
  readonly title: string;
  readonly actionLabel: string;
  readonly children: ReactNode;
  readonly onAdd: () => void;
}

/** Provides one consistent editable child-record section for every package source. */
function BuilderSection({
  title,
  actionLabel,
  children,
  onAdd,
}: BuilderSectionProps) {
  return (
    <section className="space-y-3 border-t border-rule pt-4 sm:col-span-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <Button size="sm" type="button" variant="outline" onClick={onAdd}>
          <Icon name="Plus" size={14} />
          {actionLabel}
        </Button>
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
    <Button
      aria-label={label}
      size="icon"
      title={label}
      type="button"
      variant="ghost"
      onClick={onClick}
    >
      <Icon name="Trash2" size={14} />
    </Button>
  );
}
