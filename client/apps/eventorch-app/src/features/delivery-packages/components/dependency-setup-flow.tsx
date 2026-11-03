"use client";

import {
  useApplyCoordinationDependencySuggestionsMutation,
  useCreatePackageDependencyMutation,
  useCreateServiceDependencyMutation,
  useGenerateCoordinationDependencySuggestionsMutation,
  useGetCoordinationDependencySuggestionsMutation,
  useSetCoordinationDependencySetupStatusMutation,
  useSetPackageDependencyStatusMutation,
  useSetServiceDependencyStatusMutation,
} from "@/features/delivery-packages/hooks/use-planning";
import {
  useEventAuthorization,
  useEventRiskActions,
} from "@/features/event-workspace/hooks/use-planner-event";
import { startRiskSuggestionsAfterDependenciesApplied } from "@/features/risk-management/utilities/event-risk-workflows";
import { feedback } from "@/infrastructure/services/feedback";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type {
  CoordinationDependencySuggestion,
  CoordinationDependencySuggestionSet,
  DeliveryPackage,
  PackageDependency,
  ServiceDependency,
} from "@eventorch/api/contracts/coordination-commercial";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import {
  DisclosureGroup,
  DisclosureContent,
  DisclosureItem,
  DisclosureTrigger,
} from "@eventorch/ui/components/disclosure-group";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { CheckboxControl } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { FormControlLabel } from "@eventorch/ui/components/form-controls";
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
import { useCallback, useEffect, useMemo, useState } from "react";

interface DependencySetupFlowProps {
  readonly eventId: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly status: string;
  readonly packages: readonly DeliveryPackage[];
  readonly dependencies?: readonly PackageDependency[];
  readonly serviceDependencies?: readonly ServiceDependency[];
  readonly manualOnly?: boolean;
  readonly allowedServicePackageIds?: readonly string[];
}

type SuggestionKind = CoordinationDependencySuggestion["kind"];
type SuggestionFilter = "ALL" | "SELECTED" | "UNSELECTED";
const SUGGESTION_PAGE_SIZE = 20;

/** Planner-owned editor for event-wide package and service links. */
export function DependencySetupFlow({
  eventId,
  open,
  onOpenChange,
  status,
  packages,
  dependencies = [],
  serviceDependencies = [],
  manualOnly = false,
  allowedServicePackageIds,
}: DependencySetupFlowProps) {
  const [suggestions, setSuggestions] = useState<
    readonly CoordinationDependencySuggestion[]
  >([]);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [showPreparedLinks, setShowPreparedLinks] = useState(false);
  const [preparedLinksLoaded, setPreparedLinksLoaded] = useState(false);
  const [loadAttempted, setLoadAttempted] = useState(false);
  const [manualStarted, setManualStarted] = useState(false);
  const [manualKind, setManualKind] = useState<SuggestionKind>("PACKAGE");
  const [manualPredecessorId, setManualPredecessorId] = useState("");
  const [manualSuccessorId, setManualSuccessorId] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [manualLinkResult, setManualLinkResult] = useState<{
    readonly kind: SuggestionKind;
    readonly from: string;
    readonly to: string;
    readonly reason: string;
    readonly blocking: boolean;
  } | null>(null);
  const [manualAddedCount, setManualAddedCount] = useState(0);
  const [suggestionKind, setSuggestionKind] =
    useState<SuggestionKind>("PACKAGE");
  const [managedKind, setManagedKind] = useState<SuggestionKind>("PACKAGE");
  const [suggestionFilter, setSuggestionFilter] =
    useState<SuggestionFilter>("ALL");
  const [packageScope, setPackageScope] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(SUGGESTION_PAGE_SIZE);
  const load = useGetCoordinationDependencySuggestionsMutation(eventId);
  const generate =
    useGenerateCoordinationDependencySuggestionsMutation(eventId);
  const riskActions = useEventRiskActions(eventId);
  const authorization = useEventAuthorization(eventId);
  const canManageRisks = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "MANAGE_RISKS",
  );
  const apply = useApplyCoordinationDependencySuggestionsMutation(eventId);
  const setStatus = useSetCoordinationDependencySetupStatusMutation(eventId);
  const createPackageDependency = useCreatePackageDependencyMutation(eventId);
  const createServiceDependency = useCreateServiceDependencyMutation(eventId);
  const setPackageDependencyStatus =
    useSetPackageDependencyStatusMutation(eventId);
  const setServiceDependencyStatus =
    useSetServiceDependencyStatusMutation(eventId);
  const currentLinkCount =
    dependencies.filter((item) => item.status !== "WAIVED").length +
    serviceDependencies.filter((item) => item.status !== "WAIVED").length;
  const hasDependencyRecords =
    dependencies.length > 0 || serviceDependencies.length > 0;

  const packageNames = useMemo(
    () => new Map(packages.map((item) => [item.id, item.name])),
    [packages],
  );
  const serviceDetails = useMemo(() => {
    const items = packages.flatMap((item) =>
      item.serviceEngagements.map(
        (service) =>
          [service.id, { name: service.name, packageId: item.id }] as const,
      ),
    );
    return new Map(items);
  }, [packages]);

  const displayPreparedLinks = useCallback(
    (result: CoordinationDependencySuggestionSet) => {
      const availableSuggestions = result.suggestions.filter((item) =>
        item.kind === "PACKAGE"
          ? !dependencies.some(
              (link) =>
                link.status !== "WAIVED" &&
                Boolean(link.handoff) &&
                link.predecessorPackageId === item.predecessorId &&
                link.successorPackageId === item.successorId,
            )
          : !serviceDependencies.some(
              (link) =>
                link.status !== "WAIVED" &&
                Boolean(link.handoff) &&
                link.predecessorServiceId === item.predecessorId &&
                link.successorServiceId === item.successorId,
            ),
      );
      setSuggestions(availableSuggestions);
      setSelectedIds(new Set());
      setSuggestionKind(
        availableSuggestions.some((item) => item.kind === "PACKAGE")
          ? "PACKAGE"
          : "SERVICE",
      );
      setSuggestionFilter("ALL");
      setPackageScope("ALL");
      setSearchTerm("");
      setVisibleLimit(SUGGESTION_PAGE_SIZE);
      setPreparedLinksLoaded(true);
      setShowPreparedLinks(true);
    },
    [dependencies, serviceDependencies],
  );

  useEffect(() => {
    if (manualOnly || !open || status !== "AI_REVIEW") {
      setLoadAttempted(false);
      return;
    }
    if (showPreparedLinks || load.isPending || loadAttempted) return;
    setLoadAttempted(true);
    load.mutate(undefined, {
      onSuccess: (result) => displayPreparedLinks(result),
      onError: (error) =>
        feedback.error(error, "Unable to reopen the saved suggestions."),
    });
  }, [
    load,
    loadAttempted,
    manualOnly,
    open,
    displayPreparedLinks,
    showPreparedLinks,
    status,
  ]);

  useEffect(() => {
    if (!open) {
      setShowPreparedLinks(false);
      setPreparedLinksLoaded(false);
      setManualStarted(false);
      setManualKind("PACKAGE");
      setManualPredecessorId("");
      setManualSuccessorId("");
      setManualReason("");
      setManualLinkResult(null);
      setManualAddedCount(0);
    }
  }, [open]);

  useEffect(() => {
    if (manualOnly) setManualKind("SERVICE");
  }, [manualOnly]);

  /** Switches to manual entry without discarding a saved AI review. */
  const startManual = useCallback(() => {
    const beginManualEntry = () => {
      setShowPreparedLinks(false);
      if (!manualStarted) {
        setManualKind("PACKAGE");
        setManualPredecessorId("");
        setManualSuccessorId("");
        setManualReason("");
        setManualLinkResult(null);
        setManualAddedCount(0);
      }
      setManualStarted(true);
    };
    // Keep the saved AI draft available when the planner switches to manual entry.
    if (status === "AI_REVIEW" || hasDependencyRecords) {
      beginManualEntry();
      return;
    }
    setStatus.mutate("IN_PROGRESS", {
      onSuccess: beginManualEntry,
      onError: (error) =>
        feedback.error(error, "Could not open manual link setup. Try again."),
    });
  }, [hasDependencyRecords, manualStarted, setStatus, status]);

  /** Returns to the saved draft; a new draft can only be prepared before manual editing starts. */
  const reviewAiSuggestions = async (regenerate = false) => {
    apply.reset();
    if (!regenerate && status === "AI_REVIEW") {
      if (preparedLinksLoaded) {
        const availableSuggestions = suggestions.filter((item) =>
          item.kind === "PACKAGE"
            ? !dependencies.some(
                (link) =>
                  link.status !== "WAIVED" &&
                  Boolean(link.handoff) &&
                  link.predecessorPackageId === item.predecessorId &&
                  link.successorPackageId === item.successorId,
              )
            : !serviceDependencies.some(
                (link) =>
                  link.status !== "WAIVED" &&
                  Boolean(link.handoff) &&
                  link.predecessorServiceId === item.predecessorId &&
                  link.successorServiceId === item.successorId,
              ),
        );
        const availableIds = new Set(
          availableSuggestions.map((item) => item.id),
        );
        setSuggestions(availableSuggestions);
        setSelectedIds(
          (current) =>
            new Set([...current].filter((id) => availableIds.has(id))),
        );
        setSuggestionKind((current) =>
          availableSuggestions.some((item) => item.kind === current) ||
          availableSuggestions.length === 0
            ? current
            : availableSuggestions[0].kind,
        );
        setShowPreparedLinks(true);
        return;
      }
      load.mutate(undefined, {
        onSuccess: (result) => displayPreparedLinks(result),
        onError: (error) =>
          feedback.error(
            error,
            "Could not load AI suggestions. Your manual entry is still available.",
          ),
      });
      return;
    }

    try {
      const result = await generate.mutateAsync(undefined);
      displayPreparedLinks(result);
    } catch (error) {
      feedback.error(
        error,
        "Could not prepare AI suggestions. Your manual entry is still available.",
      );
    }
  };

  /** Remembers that setup was postponed without changing dependency records. */
  const defer = () =>
    setStatus.mutate("DEFERRED", {
      onSuccess: () => onOpenChange(false),
      onError: (error) =>
        feedback.error(error, "Unable to save this for later."),
    });

  /** Ends manual review, including when no prerequisites were necessary. */
  const finishManual = () => {
    if (status === "COMPLETED") {
      onOpenChange(false);
      return;
    }
    if (status === "AI_REVIEW") {
      onOpenChange(false);
      return;
    }
    setStatus.mutate("COMPLETED", {
      onSuccess: () => {
        onOpenChange(false);
        feedback.success("Dependency setup marked complete.");
      },
      onError: (error) =>
        feedback.error(error, "Could not complete link setup. Try again."),
    });
  };

  const finishManualSetup = () => {
    if (manualOnly) {
      onOpenChange(false);
      return;
    }
    finishManual();
  };

  /** Accepts prepared dependencies without asking the planner to rewrite them. */
  const applySelected = () => {
    const selected = suggestions
      .filter((item) => selectedIds.has(item.id) && item.handoff)
      .map((item) => ({
        kind: item.kind,
        predecessorId: item.predecessorId,
        successorId: item.successorId,
        blocking: item.blocking,
        reason: item.reason.trim(),
      }));
    apply.mutate(selected, {
      onSuccess: () => {
        if (selected.length > 0) {
          startRiskSuggestionsAfterDependenciesApplied(
            canManageRisks,
            riskActions.suggestWithAi,
          );
        }
        onOpenChange(false);
        feedback.success("Selected dependencies saved.");
      },
      onError: (error) =>
        feedback.error(
          error,
          "Could not add these links. Review and try again.",
        ),
    });
  };

  /** Tracks which saved AI suggestions the planner chose to apply. */
  const updateSelection = (
    item: CoordinationDependencySuggestion,
    checked: boolean | "indeterminate",
  ) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked === true) next.add(item.id);
      else next.delete(item.id);
      return next;
    });
  };

  const isBusy =
    load.isPending ||
    generate.isPending ||
    apply.isPending ||
    setStatus.isPending ||
    createPackageDependency.isPending ||
    createServiceDependency.isPending ||
    setPackageDependencyStatus.isPending ||
    setServiceDependencyStatus.isPending;
  /** Resolves a suggested endpoint without losing its owning package. */
  const nameFor = (item: CoordinationDependencySuggestion, id: string) =>
    item.kind === "PACKAGE"
      ? (packageNames.get(id) ?? "Unavailable package")
      : (serviceDetails.get(id)?.name ?? "Unavailable service");
  const packageIdFor = (item: CoordinationDependencySuggestion, id: string) =>
    item.kind === "PACKAGE" ? id : serviceDetails.get(id)?.packageId;
  const packageNameFor = (item: CoordinationDependencySuggestion, id: string) =>
    packageNames.get(packageIdFor(item, id) ?? "") ?? "Unavailable package";
  const matchLabel = (item: CoordinationDependencySuggestion) => {
    if (item.confidence === "HIGH") return "Strong match";
    if (item.confidence === "MEDIUM") return "Possible match";
    return "Needs a closer look";
  };
  const selectedPackageCount = suggestions.filter(
    (item) => item.kind === "PACKAGE" && selectedIds.has(item.id),
  ).length;
  const selectedServiceCount = suggestions.filter(
    (item) => item.kind === "SERVICE" && selectedIds.has(item.id),
  ).length;
  const packageSuggestionCount = suggestions.filter(
    (item) => item.kind === "PACKAGE",
  ).length;
  const serviceSuggestionCount = suggestions.length - packageSuggestionCount;
  const manualServices = packages
    .filter(
      (item) =>
        !allowedServicePackageIds || allowedServicePackageIds.includes(item.id),
    )
    .flatMap((item) =>
      item.serviceEngagements.map((service) => ({
        id: service.id,
        name: service.name,
        packageId: item.id,
        packageName: item.name,
      })),
    )
    .sort(
      (left, right) =>
        left.packageName.localeCompare(right.packageName) ||
        left.name.localeCompare(right.name),
    );
  const isServiceManual =
    manualOnly || Boolean(allowedServicePackageIds) || manualKind === "SERVICE";
  const manualDuplicate = !isServiceManual
    ? dependencies.some(
        (item) =>
          item.status !== "WAIVED" &&
          item.predecessorPackageId === manualPredecessorId &&
          item.successorPackageId === manualSuccessorId,
      )
    : serviceDependencies.some(
        (item) =>
          item.status !== "WAIVED" &&
          item.predecessorServiceId === manualPredecessorId &&
          item.successorServiceId === manualSuccessorId,
      );

  const resetManualFields = () => {
    setManualPredecessorId("");
    setManualSuccessorId("");
    setManualReason("");
  };

  const addManualLink = () => {
    if (!manualPredecessorId || !manualSuccessorId || manualDuplicate) return;
    const kind: SuggestionKind = isServiceManual ? "SERVICE" : manualKind;
    const endpointName = (id: string) =>
      kind === "PACKAGE"
        ? (packageNames.get(id) ?? "Unavailable package")
        : (manualServices.find((item) => item.id === id)?.name ??
          "Unavailable service");
    const from = endpointName(manualPredecessorId);
    const to = endpointName(manualSuccessorId);
    const reason =
      manualReason.trim() || `${from} coordinates with ${to}.`.slice(0, 1000);
    const recordSuccess = () => {
      setManualLinkResult({ kind, from, to, reason, blocking: false });
      setManualAddedCount((count) => count + 1);
      resetManualFields();
      feedback.success("Coordination link added.");
    };
    if (kind === "PACKAGE") {
      createPackageDependency.mutate(
        {
          predecessorPackageId: manualPredecessorId,
          successorPackageId: manualSuccessorId,
          dependencyType: "FS",
          blocking: false,
          criticality: "MEDIUM",
          reason,
        },
        {
          onSuccess: recordSuccess,
          onError: (error) =>
            feedback.error(error, "Unable to add this package link."),
        },
      );
    } else {
      createServiceDependency.mutate(
        {
          predecessorServiceId: manualPredecessorId,
          successorServiceId: manualSuccessorId,
          blocking: false,
          reason,
        },
        {
          onSuccess: recordSuccess,
          onError: (error) =>
            feedback.error(error, "Unable to add this service link."),
        },
      );
    }
  };

  const renderAddConnectionButton = () => (
    <ActionButton
      type="button"
      isDisabled={
        isBusy || !manualPredecessorId || !manualSuccessorId || manualDuplicate
      }
      isLoading={
        createPackageDependency.isPending || createServiceDependency.isPending
      }
      onClick={addManualLink}
    >
      Add link
    </ActionButton>
  );

  const renderManualSuccess = () => (
    <div className="space-y-5">
      <InlineNotice
        title={`${manualLinkResult?.kind === "PACKAGE" ? "Package" : "Service"} link added`}
        tone="success"
        role="status"
      >
        {manualLinkResult?.blocking
          ? `${manualLinkResult.from} must be ready before ${manualLinkResult.to} can proceed.`
          : `${manualLinkResult?.from} and ${manualLinkResult?.to} are now linked for coordination.`}
      </InlineNotice>
      <div className="rounded-lg border border-border bg-surface-subtle p-4">
        <p className="m-0 text-sm font-medium text-foreground">
          {manualLinkResult?.from} <span aria-hidden="true">→</span>{" "}
          {manualLinkResult?.to}
        </p>
        <p className="m-0 mt-2 text-sm text-foreground-muted">
          {manualLinkResult?.reason}
        </p>
        <p className="m-0 mt-3 text-xs text-foreground-muted">
          {manualAddedCount} {manualAddedCount === 1 ? "link" : "links"} added
          during this setup.
        </p>
      </div>
      <p className="m-0 text-sm text-foreground-muted">
        Add another connection or close when you are done.
      </p>
    </div>
  );

  const visibleSuggestionsFor = (kind: SuggestionKind) => {
    const query = searchTerm.trim().toLocaleLowerCase();
    return suggestions
      .filter((item) => {
        if (item.kind !== kind) return false;
        if (suggestionFilter === "SELECTED" && !selectedIds.has(item.id))
          return false;
        if (suggestionFilter === "UNSELECTED" && selectedIds.has(item.id))
          return false;
        if (
          packageScope !== "ALL" &&
          packageIdFor(item, item.predecessorId) !== packageScope &&
          packageIdFor(item, item.successorId) !== packageScope
        )
          return false;
        if (!query) return true;
        return [
          nameFor(item, item.predecessorId),
          nameFor(item, item.successorId),
          packageNameFor(item, item.predecessorId),
          packageNameFor(item, item.successorId),
          item.reason,
        ].some((value) => value.toLocaleLowerCase().includes(query));
      })
      .sort(
        (left, right) =>
          packageNameFor(left, left.predecessorId).localeCompare(
            packageNameFor(right, right.predecessorId),
          ) ||
          (packageIdFor(left, left.predecessorId) ?? "").localeCompare(
            packageIdFor(right, right.predecessorId) ?? "",
          ) ||
          nameFor(left, left.predecessorId).localeCompare(
            nameFor(right, right.predecessorId),
          ),
      );
  };

  const renderSuggestion = (item: CoordinationDependencySuggestion) => {
    const updatesSavedLink =
      item.kind === "PACKAGE"
        ? dependencies.some(
            (link) =>
              link.status !== "WAIVED" &&
              link.predecessorPackageId === item.predecessorId &&
              link.successorPackageId === item.successorId,
          )
        : serviceDependencies.some(
            (link) =>
              link.status !== "WAIVED" &&
              link.predecessorServiceId === item.predecessorId &&
              link.successorServiceId === item.successorId,
          );
    return (
      <article className="rounded-lg bg-surface-subtle p-4" key={item.id}>
        <div className="flex items-start gap-3">
          <CheckboxControl
            aria-label={`Keep dependency from ${nameFor(item, item.predecessorId)} to ${nameFor(item, item.successorId)}`}
            checked={selectedIds.has(item.id)}
            disabled={isBusy || !item.handoff}
            onCheckedChange={(checked) => updateSelection(item, checked)}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <p className="m-0 text-xs text-foreground-muted">
              {updatesSavedLink
                ? "Confirm saved dependency"
                : item.blocking
                  ? "Suggested dependency"
                  : "Suggested coordination link"}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
              <span className="min-w-0 break-words">
                {nameFor(item, item.predecessorId)}
              </span>
              <Icon aria-hidden="true" name="ChevronRightCircle" size={16} />
              <span className="min-w-0 break-words">
                {nameFor(item, item.successorId)}
              </span>
            </div>
            <p className="m-0 text-sm leading-relaxed text-foreground-muted">
              {item.reason}
            </p>
            {!item.handoff ? (
              <p className="m-0 text-xs text-foreground-muted">
                Check dependencies again to update this older suggestion.
              </p>
            ) : null}
            <DisclosureGroup collapsible type="single">
              <DisclosureItem className="border-0" value={item.id}>
                <DisclosureTrigger className="py-1 text-xs">
                  Why this suggestion?
                </DisclosureTrigger>
                <DisclosureContent className="pb-0 pt-2">
                  <div className="flex flex-col gap-3 text-xs text-foreground-muted">
                    <p className="m-0">{item.rationale}</p>
                    {item.handoff ? (
                      <p className="m-0">
                        <span className="font-medium text-foreground">
                          Required item:{" "}
                        </span>
                        {item.handoff.prerequisite}
                        <br />
                        <span className="font-medium text-foreground">
                          Needed for:{" "}
                        </span>
                        {item.handoff.waitingWork}
                      </p>
                    ) : null}
                    {item.handoff?.predecessorEvidence ? (
                      <p className="m-0">
                        From {nameFor(item, item.predecessorId)}: “
                        {item.handoff.predecessorEvidence}”
                      </p>
                    ) : null}
                    {item.handoff?.successorEvidence ? (
                      <p className="m-0">
                        From {nameFor(item, item.successorId)}: “
                        {item.handoff.successorEvidence}”
                      </p>
                    ) : null}
                    <p className="m-0">
                      {matchLabel(item)}.{" "}
                      {item.handoff?.scope === "PACKAGE_SEQUENCE"
                        ? "This sequences the complete packages."
                        : "Other preparation can continue."}
                    </p>
                  </div>
                </DisclosureContent>
              </DisclosureItem>
            </DisclosureGroup>
          </div>
        </div>
      </article>
    );
  };

  const renderManualForm = () => {
    const serviceOnly = manualOnly || Boolean(allowedServicePackageIds);
    const kind = serviceOnly ? "SERVICE" : manualKind;
    const predecessorLabel = kind === "PACKAGE" ? "Package" : "Service";
    const successorLabel = "Connect with";
    const options = kind === "PACKAGE" ? packages : manualServices;
    const duplicate =
      kind === "PACKAGE"
        ? dependencies.some(
            (item) =>
              item.status !== "WAIVED" &&
              item.predecessorPackageId === manualPredecessorId &&
              item.successorPackageId === manualSuccessorId,
          )
        : serviceDependencies.some(
            (item) =>
              item.status !== "WAIVED" &&
              item.predecessorServiceId === manualPredecessorId &&
              item.successorServiceId === manualSuccessorId,
          );
    const exists = manualPredecessorId && manualSuccessorId && duplicate;

    const fields = (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] sm:items-end">
          <div className="space-y-2">
            <FormControlLabel htmlFor="manual-dependency-predecessor">
              {predecessorLabel}
            </FormControlLabel>
            <SelectControl
              value={manualPredecessorId}
              onValueChange={(value) => setManualPredecessorId(value)}
            >
              <SelectControlTrigger
                className="w-full"
                id="manual-dependency-predecessor"
              >
                <SelectControlValue
                  placeholder={
                    kind === "PACKAGE" ? "Choose a package" : "Choose a service"
                  }
                />
              </SelectControlTrigger>
              <SelectControlContent>
                {options
                  .filter((item) => item.id !== manualSuccessorId)
                  .map((item) => (
                    <SelectControlItem key={item.id} value={item.id}>
                      {kind === "SERVICE" && "packageName" in item
                        ? `${item.name} · ${item.packageName}`
                        : item.name}
                    </SelectControlItem>
                  ))}
              </SelectControlContent>
            </SelectControl>
          </div>
          <span className="hidden justify-center pb-2 text-foreground-muted sm:flex">
            <Icon aria-hidden="true" name="ChevronRightCircle" size={20} />
          </span>
          <div className="space-y-2">
            <FormControlLabel htmlFor="manual-dependency-successor">
              {successorLabel}
            </FormControlLabel>
            <SelectControl
              value={manualSuccessorId}
              onValueChange={(value) => setManualSuccessorId(value)}
            >
              <SelectControlTrigger
                className="w-full"
                id="manual-dependency-successor"
              >
                <SelectControlValue
                  placeholder={
                    kind === "PACKAGE" ? "Choose a package" : "Choose a service"
                  }
                />
              </SelectControlTrigger>
              <SelectControlContent>
                {options
                  .filter((item) => item.id !== manualPredecessorId)
                  .map((item) => (
                    <SelectControlItem key={item.id} value={item.id}>
                      {kind === "SERVICE" && "packageName" in item
                        ? `${item.name} · ${item.packageName}`
                        : item.name}
                    </SelectControlItem>
                  ))}
              </SelectControlContent>
            </SelectControl>
          </div>
        </div>
        <div className="space-y-2">
          <FormControlLabel htmlFor="manual-dependency-reason">
            Note (optional)
          </FormControlLabel>
          <TextAreaInput
            id="manual-dependency-reason"
            className="min-h-20"
            disabled={isBusy}
            placeholder="Anything the teams need to know"
            maxLength={1000}
            value={manualReason}
            onChange={(event) => setManualReason(event.target.value)}
          />
        </div>
        {exists ? (
          <InlineNotice title="This link already exists" tone="info">
            Choose a different pair of packages or services, or review the
            existing connection in the timeline.
          </InlineNotice>
        ) : null}
      </div>
    );

    return (
      <div className="flex flex-col gap-5">
        <p className="m-0 text-sm text-foreground-muted">
          Connect two teams that need to coordinate. Eventorch checks for timing
          dependencies separately using the approved plan.
        </p>
        {serviceOnly ? (
          fields
        ) : (
          <WorkspaceTabs
            className="gap-4"
            value={kind}
            onValueChange={(value) => {
              setManualKind(value as SuggestionKind);
              resetManualFields();
            }}
          >
            <WorkspaceTabList aria-label="Connection type" variant="pill">
              <WorkspaceTab value="PACKAGE">
                <Icon aria-hidden="true" name="Briefcase" size={16} />
                Package to package
              </WorkspaceTab>
              <WorkspaceTab value="SERVICE">
                <Icon aria-hidden="true" name="TaskSquare" size={16} />
                Service to service
              </WorkspaceTab>
            </WorkspaceTabList>
            <WorkspaceTabPanel value={kind}>{fields}</WorkspaceTabPanel>
          </WorkspaceTabs>
        )}
      </div>
    );
  };

  const renderManagedLink = (
    kind: SuggestionKind,
    dependency: PackageDependency | ServiceDependency,
  ) => {
    const isPackageLink = kind === "PACKAGE";
    const predecessorId = isPackageLink
      ? (dependency as PackageDependency).predecessorPackageId
      : (dependency as ServiceDependency).predecessorServiceId;
    const successorId = isPackageLink
      ? (dependency as PackageDependency).successorPackageId
      : (dependency as ServiceDependency).successorServiceId;
    const from = isPackageLink
      ? (packageNames.get(predecessorId) ?? "Unavailable package")
      : (serviceDetails.get(predecessorId)?.name ?? "Unavailable service");
    const to = isPackageLink
      ? (packageNames.get(successorId) ?? "Unavailable package")
      : (serviceDetails.get(successorId)?.name ?? "Unavailable service");
    const packageForService = (id: string) => {
      const packageId = serviceDetails.get(id)?.packageId;
      return packageNames.get(packageId ?? "") ?? "Unavailable package";
    };
    const status = dependency.status;
    const isActive = status !== "WAIVED";
    const updateStatus = () => {
      const nextStatus = isActive ? "WAIVED" : "ACTIVE";
      const onSuccess = () =>
        feedback.success(
          isActive ? "Link marked no longer needed." : "Link restored.",
        );
      const onError = (error: unknown) =>
        feedback.error(error, "Unable to update this link.");
      if (isPackageLink) {
        setPackageDependencyStatus.mutate(
          { dependencyId: dependency.id, status: nextStatus },
          { onSuccess, onError },
        );
      } else {
        setServiceDependencyStatus.mutate(
          { dependencyId: dependency.id, status: nextStatus },
          { onSuccess, onError },
        );
      }
    };

    return (
      <article
        className="rounded-lg border border-border bg-surface p-4"
        key={`${kind}-${dependency.id}`}
      >
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill
              variant={status === "SATISFIED" ? "success" : "secondary"}
            >
              {status === "WAIVED"
                ? "Removed"
                : status === "SATISFIED"
                  ? "Ready"
                  : !dependency.blocking
                    ? "Coordination"
                    : !dependency.handoff
                      ? "Unconfirmed"
                      : "Waiting"}
            </StatusPill>
            <ActionButton
              type="button"
              className="ml-auto shrink-0"
              isDisabled={isBusy}
              isLoading={
                isPackageLink
                  ? setPackageDependencyStatus.isPending
                  : setServiceDependencyStatus.isPending
              }
              size="sm"
              variant="outline"
              onClick={updateStatus}
            >
              {isActive ? "Remove" : "Restore"}
            </ActionButton>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] sm:items-center">
            <div className="min-w-0">
              <p className="m-0 break-words text-sm font-medium text-foreground">
                {from}
              </p>
              {!isPackageLink ? (
                <StatusPill
                  className="mt-1 h-auto max-w-full whitespace-normal break-words px-2 py-1 text-xs leading-tight"
                  variant="info"
                >
                  Package: {packageForService(predecessorId)}
                </StatusPill>
              ) : null}
            </div>
            <span className="hidden justify-center sm:flex">
              <Icon
                aria-hidden="true"
                className="text-foreground-muted"
                name="ChevronRightCircle"
                size={20}
              />
            </span>
            <div className="min-w-0 sm:text-right">
              <p className="m-0 break-words text-sm font-medium text-foreground">
                {to}
              </p>
              {!isPackageLink ? (
                <StatusPill
                  className="mt-1 h-auto max-w-full whitespace-normal break-words px-2 py-1 text-xs leading-tight"
                  variant="info"
                >
                  Package: {packageForService(successorId)}
                </StatusPill>
              ) : null}
            </div>
          </div>
          <p className="m-0 text-sm text-foreground-muted">
            {dependency.reason ?? "These teams are connected for coordination."}
          </p>
          {dependency.handoff ? (
            <DisclosureGroup collapsible type="single">
              <DisclosureItem className="border-0" value={dependency.id}>
                <DisclosureTrigger className="py-1 text-xs">
                  View details
                </DisclosureTrigger>
                <DisclosureContent className="pb-0 pt-2">
                  <div className="flex flex-col gap-2 text-xs text-foreground-muted">
                    <p className="m-0">
                      <span className="font-medium text-foreground">
                        Required item:{" "}
                      </span>
                      {dependency.handoff.prerequisite}
                    </p>
                    <p className="m-0">
                      <span className="font-medium text-foreground">
                        Needed for:{" "}
                      </span>
                      {dependency.handoff.waitingWork}
                    </p>
                    {dependency.handoff.rationale ? (
                      <p className="m-0">{dependency.handoff.rationale}</p>
                    ) : null}
                  </div>
                </DisclosureContent>
              </DisclosureItem>
            </DisclosureGroup>
          ) : null}
        </div>
      </article>
    );
  };

  const renderManagedLinks = (kind: SuggestionKind) => {
    const items = kind === "PACKAGE" ? dependencies : serviceDependencies;
    const shown = items.slice(0, visibleLimit);
    return items.length ? (
      <div className="space-y-3">
        {shown.map((item) => renderManagedLink(kind, item))}
        {shown.length < items.length ? (
          <ActionButton
            type="button"
            variant="outline"
            onClick={() =>
              setVisibleLimit((current) => current + SUGGESTION_PAGE_SIZE)
            }
          >
            Show more ({items.length - shown.length} remaining)
          </ActionButton>
        ) : null}
      </div>
    ) : (
      <div className="rounded-lg bg-surface-subtle p-5 text-sm text-foreground-muted">
        No {kind === "PACKAGE" ? "package" : "service"} links yet. Add one when
        the teams need to coordinate.
      </div>
    );
  };

  const renderDependencyManager = () => (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="m-0 text-sm font-medium">
            {currentLinkCount} saved {currentLinkCount === 1 ? "link" : "links"}
          </p>
          <p className="m-0 text-sm text-foreground-muted">
            Eventorch can check your plan and prepare dependency suggestions for
            you.
          </p>
        </div>
        <ActionButton
          size="sm"
          isDisabled={isBusy}
          isLoading={generate.isPending}
          icon={<Icon name="MagicStar" size={16} />}
          isLeftIconVisible
          onClick={() => void reviewAiSuggestions(true)}
        >
          Check dependencies
        </ActionButton>
      </div>
      {generate.isPending ? (
        <p role="status" className="m-0 text-sm text-foreground-muted">
          Checking the approved plans. Existing links stay in place.
        </p>
      ) : null}
      {generate.isError ? (
        <InlineNotice title="Dependencies could not be checked" tone="warning">
          {generate.error instanceof Error
            ? generate.error.message
            : "Try again shortly. Your saved links are unchanged."}
        </InlineNotice>
      ) : null}
      <WorkspaceTabs
        className="gap-4"
        value={managedKind}
        onValueChange={(value) => setManagedKind(value as SuggestionKind)}
      >
        <WorkspaceTabList aria-label="Dependency type" variant="pill">
          <WorkspaceTab value="PACKAGE">
            <Icon aria-hidden="true" name="Briefcase" size={16} />
            Packages ({dependencies.length})
          </WorkspaceTab>
          <WorkspaceTab value="SERVICE">
            <Icon aria-hidden="true" name="TaskSquare" size={16} />
            Services ({serviceDependencies.length})
          </WorkspaceTab>
        </WorkspaceTabList>
        <WorkspaceTabPanel value="PACKAGE">
          {renderManagedLinks("PACKAGE")}
        </WorkspaceTabPanel>
        <WorkspaceTabPanel value="SERVICE">
          {renderManagedLinks("SERVICE")}
        </WorkspaceTabPanel>
      </WorkspaceTabs>
    </div>
  );

  const renderSuggestionGroup = (kind: SuggestionKind) => {
    const matching = visibleSuggestionsFor(kind);
    const shown = matching.slice(0, visibleLimit);
    const groups = new Map<string, CoordinationDependencySuggestion[]>();
    shown.forEach((item) => {
      const packageId =
        packageIdFor(item, item.predecessorId) ?? item.predecessorId;
      groups.set(packageId, [...(groups.get(packageId) ?? []), item]);
    });
    const typeCount =
      kind === "PACKAGE" ? packageSuggestionCount : serviceSuggestionCount;
    const hasFilters =
      searchTerm.trim().length > 0 ||
      packageScope !== "ALL" ||
      suggestionFilter !== "ALL";

    return (
      <div className="space-y-9">
        <div className="space-y-4">
          <p className="m-0 text-sm text-foreground-muted">
            {kind === "PACKAGE"
              ? "Dependencies between packages."
              : "Dependencies between services."}
          </p>
          {suggestions.length > 8 || hasFilters ? (
            <DisclosureGroup collapsible type="single">
              <DisclosureItem className="border-0" value="filters">
                <DisclosureTrigger className="py-1 text-xs">
                  Filter suggestions
                </DisclosureTrigger>
                <DisclosureContent className="pt-3">
                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
                    <div className="space-y-2">
                      <FormControlLabel htmlFor="dependency-editor-search">
                        Find a link
                      </FormControlLabel>
                      <div className="relative">
                        <Icon
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3 top-3 text-foreground-muted"
                          name="SearchNormal"
                          size={16}
                        />
                        <TextInput
                          id="dependency-editor-search"
                          className="pl-9"
                          placeholder="Search work or reason"
                          value={searchTerm}
                          onChange={(event) => {
                            setSearchTerm(event.target.value);
                            setVisibleLimit(SUGGESTION_PAGE_SIZE);
                          }}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <FormControlLabel htmlFor="dependency-editor-package">
                        Package involved
                      </FormControlLabel>
                      <SelectControl
                        value={packageScope}
                        onValueChange={(value) => {
                          setPackageScope(value);
                          setVisibleLimit(SUGGESTION_PAGE_SIZE);
                        }}
                      >
                        <SelectControlTrigger
                          className="w-full"
                          id="dependency-editor-package"
                        >
                          <SelectControlValue />
                        </SelectControlTrigger>
                        <SelectControlContent>
                          <SelectControlItem value="ALL">
                            All packages
                          </SelectControlItem>
                          {[...packages]
                            .sort((left, right) =>
                              left.name.localeCompare(right.name),
                            )
                            .map((item) => (
                              <SelectControlItem key={item.id} value={item.id}>
                                {item.name}
                              </SelectControlItem>
                            ))}
                        </SelectControlContent>
                      </SelectControl>
                    </div>
                    <div className="space-y-2">
                      <FormControlLabel htmlFor="dependency-editor-filter">
                        Show
                      </FormControlLabel>
                      <SelectControl
                        value={suggestionFilter}
                        onValueChange={(value) => {
                          setSuggestionFilter(value as SuggestionFilter);
                          setVisibleLimit(SUGGESTION_PAGE_SIZE);
                        }}
                      >
                        <SelectControlTrigger
                          className="w-full"
                          id="dependency-editor-filter"
                        >
                          <SelectControlValue />
                        </SelectControlTrigger>
                        <SelectControlContent>
                          <SelectControlItem value="ALL">
                            All suggestions
                          </SelectControlItem>
                          <SelectControlItem value="SELECTED">
                            Selected
                          </SelectControlItem>
                          <SelectControlItem value="UNSELECTED">
                            Not selected
                          </SelectControlItem>
                        </SelectControlContent>
                      </SelectControl>
                    </div>
                  </div>
                </DisclosureContent>
              </DisclosureItem>
            </DisclosureGroup>
          ) : null}
        </div>
        {hasFilters && (
          <div className="flex justify-end">
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => {
                setSearchTerm("");
                setPackageScope("ALL");
                setSuggestionFilter("ALL");
                setVisibleLimit(SUGGESTION_PAGE_SIZE);
              }}
            >
              Clear filters
            </ActionButton>
          </div>
        )}
        {matching.length === 0 ? (
          <div className="rounded-lg bg-surface-subtle p-5 text-sm text-foreground-muted">
            {typeCount === 0
              ? `No ${kind === "PACKAGE" ? "package" : "service"} links were suggested. Check the other tab or add one yourself.`
              : "No links match these filters. Clear the filters to see all suggestions."}
          </div>
        ) : (
          <div className="space-y-6">
            {[...groups.entries()].map(([packageId, items]) => (
              <section className="flex flex-col gap-3" key={packageId}>
                {kind === "SERVICE" ? (
                  <h3 className="mb-px mt-0 flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Icon aria-hidden="true" name="TaskSquare" size={16} />
                    From {packageNames.get(packageId) ?? "Unavailable package"}
                  </h3>
                ) : null}
                {items.map(renderSuggestion)}
              </section>
            ))}
            {shown.length < matching.length && (
              <ActionButton
                type="button"
                variant="outline"
                onClick={() =>
                  setVisibleLimit((current) => current + SUGGESTION_PAGE_SIZE)
                }
              >
                Show more ({matching.length - shown.length} remaining)
              </ActionButton>
            )}
          </div>
        )}
      </div>
    );
  };

  const isManagingDependencies =
    !manualOnly && hasDependencyRecords && !showPreparedLinks && !manualStarted;

  return (
    <AppDialog
      className={
        showPreparedLinks
          ? "sm:max-w-5xl"
          : isManagingDependencies
            ? "sm:max-w-4xl"
            : "sm:max-w-3xl"
      }
      showSeparators={false}
      description={
        manualOnly
          ? manualLinkResult
            ? "This service connection is now part of the event plan."
            : "Connect services across the packages you manage."
          : showPreparedLinks
            ? "Review the suggestions and select the ones to keep. Eventorch prepares the details for you."
            : isManagingDependencies
              ? "Update the package and service links that shape this plan."
              : manualLinkResult
                ? "This connection is now part of the event plan."
                : manualStarted || status === "IN_PROGRESS"
                  ? "Choose two items to connect. A note is optional."
                  : "Eventorch finds dependencies in your approved plans. You choose which suggestions to keep."
      }
      open={open}
      title={
        manualOnly
          ? manualLinkResult
            ? "Service link added"
            : "Add service links"
          : manualLinkResult
            ? "Connection added"
            : showPreparedLinks
              ? hasDependencyRecords
                ? "Dependencies"
                : "Set up dependencies"
              : isManagingDependencies
                ? "Dependencies"
                : manualStarted || status === "IN_PROGRESS"
                  ? "Connect work"
                  : "Find dependencies"
      }
      onOpenChange={(next) => {
        if (
          !next &&
          !manualOnly &&
          status === "NOT_STARTED" &&
          !hasDependencyRecords &&
          !generate.isPending
        ) {
          defer();
          return;
        }
        onOpenChange(next);
      }}
      footer={
        manualOnly ? (
          <div className="flex justify-end gap-2">
            {manualLinkResult ? (
              <>
                <ActionButton
                  type="button"
                  variant="outline"
                  onClick={() => setManualLinkResult(null)}
                >
                  Add another link
                </ActionButton>
                <ActionButton type="button" onClick={() => onOpenChange(false)}>
                  Done
                </ActionButton>
              </>
            ) : (
              <>
                <ActionButton
                  type="button"
                  variant="ghost"
                  isDisabled={isBusy}
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </ActionButton>
                {renderAddConnectionButton()}
              </>
            )}
          </div>
        ) : isManagingDependencies ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ActionButton
              type="button"
              isDisabled={isBusy}
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Done
            </ActionButton>
            <div className="flex flex-wrap justify-end gap-2">
              <ActionButton
                type="button"
                isDisabled={isBusy}
                variant="outline"
                onClick={startManual}
              >
                Add a link
              </ActionButton>
            </div>
          </div>
        ) : showPreparedLinks ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p
                aria-live="polite"
                className="m-0 text-xs text-foreground-muted"
              >
                {selectedPackageCount} package · {selectedServiceCount} service
                links selected
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {hasDependencyRecords ? (
                <ActionButton
                  type="button"
                  isDisabled={isBusy}
                  variant="outline"
                  onClick={() => setShowPreparedLinks(false)}
                >
                  View saved links
                </ActionButton>
              ) : null}
              <ActionButton
                type="button"
                isDisabled={isBusy}
                variant="outline"
                onClick={() => {
                  if (manualStarted) setShowPreparedLinks(false);
                  else startManual();
                }}
              >
                {manualStarted ? "Return to manual entry" : "Add a link"}
              </ActionButton>
              <ActionButton
                type="button"
                isDisabled={isBusy}
                isLoading={apply.isPending}
                onClick={applySelected}
              >
                {selectedIds.size > 0
                  ? `Keep ${selectedIds.size} selected`
                  : "Keep existing plan"}
              </ActionButton>
            </div>
          </div>
        ) : status === "IN_PROGRESS" || manualStarted ? (
          manualLinkResult ? (
            <div className="flex justify-end gap-2">
              <ActionButton
                type="button"
                isDisabled={isBusy}
                variant="outline"
                onClick={() => setManualLinkResult(null)}
              >
                Add another link
              </ActionButton>
              <ActionButton
                type="button"
                isDisabled={isBusy}
                onClick={finishManualSetup}
              >
                Done
              </ActionButton>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ActionButton
                type="button"
                isDisabled={isBusy}
                variant="ghost"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </ActionButton>
              {renderAddConnectionButton()}
            </div>
          )
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ActionButton
              type="button"
              isDisabled={isBusy}
              variant="ghost"
              onClick={defer}
            >
              Do this later
            </ActionButton>
            <div className="flex flex-wrap justify-end gap-2">
              <ActionButton
                type="button"
                isDisabled={isBusy}
                variant="outline"
                onClick={startManual}
              >
                Connect work manually
              </ActionButton>
              <ActionButton
                type="button"
                icon={<Icon name="MagicStar" size={16} />}
                isDisabled={isBusy}
                isLeftIconVisible
                isLoading={generate.isPending}
                onClick={() => void reviewAiSuggestions()}
              >
                {status === "AI_REVIEW"
                  ? "Review suggestions"
                  : "Find dependencies"}
              </ActionButton>
            </div>
          </div>
        )
      }
    >
      {manualOnly ? (
        manualLinkResult ? (
          renderManualSuccess()
        ) : (
          renderManualForm()
        )
      ) : showPreparedLinks ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm text-foreground-muted">
              Select the suggestions to keep. Unselected suggestions will not
              change your plan.
            </p>
            <ActionButton
              size="sm"
              variant="ghost"
              isDisabled={isBusy}
              isLoading={generate.isPending}
              onClick={() => void reviewAiSuggestions(true)}
            >
              Check again
            </ActionButton>
          </div>
          {generate.isError ? (
            <InlineNotice title="Could not refresh suggestions" tone="warning">
              {generate.error instanceof Error
                ? generate.error.message
                : "Try checking again. Your current plan is unchanged."}
            </InlineNotice>
          ) : null}
          {apply.isError ? (
            <InlineNotice title="Changes were not saved" tone="warning">
              {apply.error instanceof Error
                ? apply.error.message
                : "Your selection is kept. Try again."}
            </InlineNotice>
          ) : null}
          {suggestions.some((item) =>
            item.source?.startsWith("RULES_FALLBACK_"),
          ) && (
            <p className="m-0 text-xs text-foreground-muted">
              Some links were identified from approved plan details. They are
              marked on their cards and start unselected.
            </p>
          )}
          {suggestions.length === 0 ? (
            <InlineNotice title="No new links were suggested" tone="info">
              Your current plan stays in place. You can connect related work
              manually or check again after updating the plan.
            </InlineNotice>
          ) : (
            <WorkspaceTabs
              className="gap-5"
              value={suggestionKind}
              onValueChange={(value) => {
                setSuggestionKind(value as SuggestionKind);
                setVisibleLimit(SUGGESTION_PAGE_SIZE);
              }}
            >
              <WorkspaceTabList
                aria-label="Suggestion type"
                className="w-fit max-w-full"
                variant="pill"
              >
                <WorkspaceTab value="PACKAGE">
                  <Icon aria-hidden="true" name="Briefcase" size={16} />
                  Packages ({packageSuggestionCount})
                </WorkspaceTab>
                <WorkspaceTab value="SERVICE">
                  <Icon aria-hidden="true" name="TaskSquare" size={16} />
                  Services ({serviceSuggestionCount})
                </WorkspaceTab>
              </WorkspaceTabList>
              <WorkspaceTabPanel value="PACKAGE">
                {renderSuggestionGroup("PACKAGE")}
              </WorkspaceTabPanel>
              <WorkspaceTabPanel value="SERVICE">
                {renderSuggestionGroup("SERVICE")}
              </WorkspaceTabPanel>
            </WorkspaceTabs>
          )}
        </div>
      ) : isManagingDependencies ? (
        renderDependencyManager()
      ) : status === "IN_PROGRESS" || manualStarted ? (
        manualLinkResult ? (
          renderManualSuccess()
        ) : (
          renderManualForm()
        )
      ) : (
        <div className="flex flex-col gap-3 text-sm text-foreground-muted">
          {status === "AI_REVIEW" && load.isPending ? (
            <InlineNotice title="Loading the prepared links" tone="info">
              Your dependency links have not been changed.
            </InlineNotice>
          ) : null}
          {status === "AI_REVIEW" && load.isError ? (
            <InlineNotice
              title="Prepared links could not be loaded"
              tone="warning"
              actions={
                <ActionButton
                  size="sm"
                  variant="outline"
                  isLoading={generate.isPending}
                  onClick={() =>
                    generate.mutate(undefined, {
                      onSuccess: displayPreparedLinks,
                      onError: (error) =>
                        feedback.error(
                          error,
                          "Could not prepare a new evidence review.",
                        ),
                    })
                  }
                >
                  Generate a new review
                </ActionButton>
              }
            >
              No dependency links were changed. Older drafts need a new review
              of the current plan. Check dependencies again to prepare updated
              suggestions.
            </InlineNotice>
          ) : null}
          {generate.isPending ? (
            <InlineNotice title="Getting AI suggestions" tone="info">
              The approved plans are being reviewed. You will choose which
              suggested links to add.
            </InlineNotice>
          ) : null}
          {generate.isError && !generate.isPending ? (
            <InlineNotice title="AI suggestions are unavailable" tone="warning">
              No links were added. Try again, or add the links yourself.
            </InlineNotice>
          ) : null}
          <p className="m-0">
            AI can suggest links from the approved plans. Review each one before
            it is added.
          </p>
          <ul className="m-0 list-disc pl-5">
            <li>Link packages when one package&apos;s work affects another.</li>
            <li>Connect services when their teams need to coordinate.</li>
          </ul>
        </div>
      )}
    </AppDialog>
  );
}
