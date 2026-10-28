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
import { PACKAGE_DEPENDENCY_STATUS_LABELS } from "@/features/delivery-packages/utilities/planner-language";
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
  const [reasons, setReasons] = useState<Readonly<Record<string, string>>>({});
  const [blockingChoices, setBlockingChoices] = useState<
    Readonly<Record<string, boolean>>
  >({});
  const [showPreparedLinks, setShowPreparedLinks] = useState(false);
  const [preparedLinksLoaded, setPreparedLinksLoaded] = useState(false);
  const [loadAttempted, setLoadAttempted] = useState(false);
  const [manualStarted, setManualStarted] = useState(false);
  const [manualKind, setManualKind] = useState<SuggestionKind>("PACKAGE");
  const [manualPredecessorId, setManualPredecessorId] = useState("");
  const [manualSuccessorId, setManualSuccessorId] = useState("");
  const [manualBlocking, setManualBlocking] = useState(true);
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
                link.predecessorPackageId === item.predecessorId &&
                link.successorPackageId === item.successorId,
            )
          : !serviceDependencies.some(
              (link) =>
                link.status !== "WAIVED" &&
                link.predecessorServiceId === item.predecessorId &&
                link.successorServiceId === item.successorId,
            ),
      );
      setSuggestions(availableSuggestions);
      setSelectedIds(
        new Set(
          availableSuggestions
            .filter((item) => item.confidence !== "LOW")
            .map((item) => item.id),
        ),
      );
      setReasons(
        Object.fromEntries(
          availableSuggestions.map((item) => [item.id, item.reason]),
        ),
      );
      setBlockingChoices(
        Object.fromEntries(
          availableSuggestions.map((item) => [item.id, item.blocking]),
        ),
      );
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
    if (!open || status !== "AI_REVIEW") {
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
      setManualBlocking(true);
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
        setManualBlocking(true);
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
  const reviewAiSuggestions = async () => {
    if (status === "AI_REVIEW") {
      if (preparedLinksLoaded) {
        const availableSuggestions = suggestions.filter((item) =>
          item.kind === "PACKAGE"
            ? !dependencies.some(
                (link) =>
                  link.status !== "WAIVED" &&
                  link.predecessorPackageId === item.predecessorId &&
                  link.successorPackageId === item.successorId,
              )
            : !serviceDependencies.some(
                (link) =>
                  link.status !== "WAIVED" &&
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
        setReasons((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([id]) => availableIds.has(id)),
          ),
        );
        setBlockingChoices((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([id]) => availableIds.has(id)),
          ),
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
      apply.mutate([], {
        onSuccess: () => {
          onOpenChange(false);
          feedback.success("Saved dependency links were kept.");
        },
        onError: (error) =>
          feedback.error(
            error,
            "Could not finish dependency setup. Try again.",
          ),
      });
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

  /** Applies only the reviewed suggestions and their edited handoff details. */
  const applySelected = () => {
    const selected = suggestions
      .filter((item) => selectedIds.has(item.id))
      .map((item) => ({
        kind: item.kind,
        predecessorId: item.predecessorId,
        successorId: item.successorId,
        blocking: blockingChoices[item.id] ?? item.blocking,
        reason: (reasons[item.id] ?? item.reason).trim(),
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
        feedback.success("Selected links added to the event plan.");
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
  const isBlocking = (item: CoordinationDependencySuggestion) =>
    blockingChoices[item.id] ?? item.blocking;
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
  const packageCoverageMissing =
    showPreparedLinks &&
    suggestions.length > 0 &&
    packageSuggestionCount === 0 &&
    packages.filter(
      (item) => !["CANCELLED", "CLOSED"].includes(item.lifecycleStatus),
    ).length > 1 &&
    !dependencies.some((item) => item.status !== "WAIVED");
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
    setManualBlocking(true);
    setManualReason("");
  };

  const addManualLink = () => {
    const reason = manualReason.trim();
    if (
      !manualPredecessorId ||
      !manualSuccessorId ||
      !reason ||
      manualDuplicate
    )
      return;
    const kind: SuggestionKind = isServiceManual ? "SERVICE" : manualKind;
    const endpointName = (id: string) =>
      kind === "PACKAGE"
        ? (packageNames.get(id) ?? "Unavailable package")
        : (manualServices.find((item) => item.id === id)?.name ??
          "Unavailable service");
    const result = {
      kind,
      from: endpointName(manualPredecessorId),
      to: endpointName(manualSuccessorId),
      reason,
      blocking: manualBlocking,
    };
    const recordSuccess = () => {
      setManualLinkResult(result);
      setManualAddedCount((count) => count + 1);
      resetManualFields();
      feedback.success(
        `${kind === "PACKAGE" ? "Package" : "Service"} link added.`,
      );
    };
    if (kind === "PACKAGE") {
      createPackageDependency.mutate(
        {
          predecessorPackageId: manualPredecessorId,
          successorPackageId: manualSuccessorId,
          dependencyType: "FS",
          blocking: manualBlocking,
          criticality: manualBlocking ? "HIGH" : "MEDIUM",
          reason,
        },
        {
          onSuccess: recordSuccess,
          onError: (error) =>
            feedback.error(error, "Unable to add this package link."),
        },
      );
      return;
    }
    createServiceDependency.mutate(
      {
        predecessorServiceId: manualPredecessorId,
        successorServiceId: manualSuccessorId,
        blocking: manualBlocking,
        reason,
      },
      {
        onSuccess: recordSuccess,
        onError: (error) =>
          feedback.error(error, "Unable to add this service link."),
      },
    );
  };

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

  const renderSuggestion = (item: CoordinationDependencySuggestion) => (
    <article
      className="rounded-lg border border-border bg-surface p-4"
      key={item.id}
    >
      <div className="flex items-start gap-3">
        <CheckboxControl
          aria-label={`Include ${item.kind === "PACKAGE" ? "package" : "service"} link from ${nameFor(item, item.predecessorId)} to ${nameFor(item, item.successorId)}`}
          checked={selectedIds.has(item.id)}
          disabled={isBusy}
          onCheckedChange={(checked) => updateSelection(item, checked)}
        />
        <div className="min-w-0 flex-1 space-y-4">
          <StatusPill className="h-5 px-2" variant="secondary">
            {item.source?.startsWith("RULES_FALLBACK_")
              ? "Found from approved plans"
              : "AI suggestion"}
            {` · ${matchLabel(item)}`}
          </StatusPill>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_2.5rem_minmax(0,1fr)] sm:items-center">
            <div className="min-w-0">
              <p className="m-0 text-xs text-info-blue/80">
                {isBlocking(item)
                  ? "Must be ready first"
                  : "Shares information"}
              </p>
              <p className="m-0 text-sm font-medium text-foreground break-words">
                {nameFor(item, item.predecessorId)}
              </p>
              {item.kind === "SERVICE" && (
                <StatusPill
                  className="mt-1 h-auto max-w-full whitespace-normal break-words border-transparent bg-info-blue-subtle px-2 py-1 text-xs leading-tight text-info-blue"
                  variant="info"
                >
                  Package: {packageNameFor(item, item.predecessorId)}
                </StatusPill>
              )}
            </div>
            <span className="hidden justify-center sm:flex">
              <Icon
                aria-hidden="true"
                className="text-foreground-muted"
                name="ChevronRightCircle"
                size={20}
              />
            </span>
            <div className="min-w-0 text-right">
              <p className="m-0 text-xs text-info-blue/80">
                {isBlocking(item) ? "Can proceed after" : "Coordinates with"}
              </p>
              <p className="m-0 text-sm font-medium text-foreground break-words">
                {nameFor(item, item.successorId)}
              </p>
              {item.kind === "SERVICE" && (
                <StatusPill
                  className="mt-1 h-auto max-w-full whitespace-normal break-words border-transparent bg-info-blue-subtle px-2 py-1 text-xs leading-tight text-info-blue"
                  variant="info"
                >
                  Package: {packageNameFor(item, item.successorId)}
                </StatusPill>
              )}
            </div>
          </div>
          <p className="m-0 text-sm text-foreground-muted">{item.reason}</p>
          <div className="pt-[26px]">
            <DisclosureGroup collapsible defaultValue="closed" type="single">
              <DisclosureItem className="border-0" value={item.id}>
                <DisclosureTrigger className="gap-2 py-1 text-xs text-foreground-muted hover:no-underline [&>svg]:size-4">
                  Why this link? Edit details
                </DisclosureTrigger>
                <DisclosureContent className="pb-0 pt-2">
                  <div className="space-y-3">
                    <div>
                      <p className="m-0 text-xs font-medium text-foreground">
                        Why this was suggested
                      </p>
                      <p className="mb-0 mt-1 text-xs leading-relaxed text-foreground-muted">
                        {item.rationale}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <FormControlLabel htmlFor={`handoff-note-${item.id}`}>
                        Note for the teams
                      </FormControlLabel>
                      <TextAreaInput
                        id={`handoff-note-${item.id}`}
                        className="min-h-16"
                        disabled={isBusy}
                        value={reasons[item.id] ?? item.reason}
                        onChange={(event) =>
                          setReasons((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <label className="flex cursor-pointer items-start gap-2 text-xs text-foreground-muted">
                      <CheckboxControl
                        checked={isBlocking(item)}
                        disabled={isBusy}
                        onCheckedChange={(checked) =>
                          setBlockingChoices((current) => ({
                            ...current,
                            [item.id]: checked === true,
                          }))
                        }
                      />
                      <span>
                        Make this a prerequisite. The second team must wait for
                        the first team’s work to be ready.
                      </span>
                    </label>
                  </div>
                </DisclosureContent>
              </DisclosureItem>
            </DisclosureGroup>
          </div>
        </div>
      </div>
    </article>
  );

  const renderManualForm = () => {
    const serviceOnly = manualOnly || Boolean(allowedServicePackageIds);
    const kind = serviceOnly ? "SERVICE" : manualKind;
    const predecessorLabel =
      kind === "PACKAGE"
        ? manualBlocking
          ? "Ready first"
          : "Coordinates with"
        : manualBlocking
          ? "Ready first"
          : "Coordinates with";
    const successorLabel = manualBlocking
      ? "Depends on it"
      : "Also coordinating";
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

    return (
      <div className="flex flex-col gap-5">
        <InlineNotice
          actions={
            !manualOnly &&
            (status === "AI_REVIEW" ||
              status === "NOT_STARTED" ||
              status === "DEFERRED") ? (
              <ActionButton
                type="button"
                icon={<Icon name="MagicStar" size={16} />}
                isDisabled={isBusy}
                isLeftIconVisible
                isLoading={load.isPending || generate.isPending}
                size="sm"
                variant="outline"
                onClick={reviewAiSuggestions}
              >
                {status === "AI_REVIEW"
                  ? "Review saved AI suggestions"
                  : "Get AI suggestions"}
              </ActionButton>
            ) : undefined
          }
          title="Add package and service links"
          tone="info"
        >
          {currentLinkCount > 0
            ? `${currentLinkCount} existing link${currentLinkCount === 1 ? " is" : "s are"} already recorded and will be kept. Add another link below.`
            : "Choose the work that enables the next team, then describe the handoff."}
        </InlineNotice>
        {!serviceOnly ? (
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
          </WorkspaceTabs>
        ) : null}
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
                      kind === "PACKAGE"
                        ? "Choose a package"
                        : "Choose a service"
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
                      kind === "PACKAGE"
                        ? "Choose a package"
                        : "Choose a service"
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
          <label className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
            <CheckboxControl
              checked={manualBlocking}
              disabled={isBusy}
              onCheckedChange={(checked) => setManualBlocking(checked === true)}
            />
            <span>
              The first team must finish this handoff before the second team can
              proceed.
            </span>
          </label>
          <div className="space-y-2">
            <FormControlLabel htmlFor="manual-dependency-reason">
              What do these teams need to hand off or coordinate?
            </FormControlLabel>
            <TextAreaInput
              id="manual-dependency-reason"
              className="min-h-20"
              disabled={isBusy}
              placeholder={
                manualBlocking
                  ? "Describe what must be ready first."
                  : "Describe what the teams need to coordinate."
              }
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
          <div className="flex justify-end">
            <ActionButton
              type="button"
              isDisabled={
                isBusy ||
                !manualPredecessorId ||
                !manualSuccessorId ||
                !manualReason.trim() ||
                Boolean(duplicate)
              }
              isLoading={
                createPackageDependency.isPending ||
                createServiceDependency.isPending
              }
              onClick={addManualLink}
            >
              Add link
            </ActionButton>
          </div>
        </div>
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
            <StatusPill className="font-normal" variant="outline">
              {dependency.blocking ? "Must happen first" : "Coordination"}
            </StatusPill>
            <StatusPill
              className="font-normal"
              variant={
                status === "ACTIVE"
                  ? "warning"
                  : status === "SATISFIED"
                    ? "success"
                    : "secondary"
              }
            >
              {PACKAGE_DEPENDENCY_STATUS_LABELS[status]}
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
              {isActive ? "Mark no longer needed" : "Restore link"}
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
            {dependency.reason ?? "No handoff note added."}
          </p>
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
      <InlineNotice
        title={
          currentLinkCount
            ? `${currentLinkCount} current link${currentLinkCount === 1 ? "" : "s"}`
            : "No current links"
        }
        tone="info"
      >
        {currentLinkCount
          ? "Manage package and service links. You can mark a link no longer needed without deleting its history, restore it later, or add a corrected link."
          : "All recorded links are marked no longer needed. Restore one or add a new link to the plan."}
      </InlineNotice>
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
          <p className="text-sm text-foreground-muted">
            {kind === "PACKAGE"
              ? "These links connect whole delivery packages."
              : "These links connect individual services, including services in different packages."}
          </p>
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
                    .sort((left, right) => left.name.localeCompare(right.name))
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
                <h3 className="mb-px mt-0 flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Icon
                    aria-hidden="true"
                    name={kind === "SERVICE" ? "TaskSquare" : "Briefcase"}
                    size={16}
                  />
                  From {packageNames.get(packageId) ?? "Unavailable package"}
                </h3>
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
            ? "This service handoff is now part of the event plan."
            : "Add service handoffs across the packages you manage."
          : showPreparedLinks
            ? "Choose the suggested package and service links to add. Only your selected links become part of the plan."
            : isManagingDependencies
              ? "Update the package and service links that shape this plan."
              : manualLinkResult
                ? "This connection is now part of the event plan."
                : "Add package and service links to show what must happen first and where teams need to coordinate."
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
                ? "Edit dependencies"
                : "Set up dependencies"
              : isManagingDependencies
                ? "Edit dependencies"
                : "Set up package and service dependencies"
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
              <ActionButton
                type="button"
                variant="outline"
                onClick={() => setManualLinkResult(null)}
              >
                Add another link
              </ActionButton>
            ) : null}
            <ActionButton type="button" onClick={() => onOpenChange(false)}>
              {manualLinkResult ? "Done" : "Close"}
            </ActionButton>
          </div>
        ) : isManagingDependencies ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ActionButton
              type="button"
              isDisabled={isBusy}
              variant="ghost"
              onClick={finishManual}
            >
              Done
            </ActionButton>
            <div className="flex flex-wrap justify-end gap-2">
              <ActionButton
                type="button"
                isDisabled={isBusy}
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
                  ? `Add ${selectedIds.size} selected link${selectedIds.size === 1 ? "" : "s"}`
                  : "Finish without adding links"}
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
              <ActionButton
                type="button"
                isDisabled={isBusy}
                onClick={finishManualSetup}
              >
                Done
              </ActionButton>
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
                Add links yourself
              </ActionButton>
              <ActionButton
                type="button"
                icon={<Icon name="MagicStar" size={16} />}
                isDisabled={isBusy}
                isLeftIconVisible
                isLoading={generate.isPending}
                onClick={reviewAiSuggestions}
              >
                {status === "AI_REVIEW"
                  ? "Review saved AI suggestions"
                  : "Get AI suggestions"}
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
          <InlineNotice title="Suggested package and service links" tone="info">
            Select the links that belong in the plan. A prerequisite means the
            second team waits until the first work is ready.
          </InlineNotice>
          {suggestions.some((item) =>
            item.source?.startsWith("RULES_FALLBACK_"),
          ) && (
            <p className="m-0 text-xs text-foreground-muted">
              Some links were identified from approved plan details. They are
              marked on their cards and start unselected.
            </p>
          )}
          {packageCoverageMissing ? (
            <InlineNotice title="No package links are suggested" tone="warning">
              The draft contains service links only. Add a package link yourself
              if the approved work needs one. Nothing is added until you choose
              it.
            </InlineNotice>
          ) : null}
          {suggestions.length === 0 ? (
            <InlineNotice title="No new links were suggested" tone="info">
              You can add links yourself or finish without adding any.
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
            >
              No dependency links were changed. Add links manually, or close and
              reopen this editor to try loading the saved set again.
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
            <li>Link services when a specific team handoff matters.</li>
          </ul>
        </div>
      )}
    </AppDialog>
  );
}
