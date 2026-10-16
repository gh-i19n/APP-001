"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Badge } from "@eventorch/ui/components/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@eventorch/ui/components/accordion";
import { Checkbox } from "@eventorch/ui/components/checkbox";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import { Textarea } from "@eventorch/ui/components/textarea";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { feedback } from "@/lib/tools/feedback";
import {
  useApplyCoordinationDependencySuggestionsMutation,
  useGenerateCoordinationDependencySuggestionsMutation,
  useGetCoordinationDependencySuggestionsMutation,
  useSetCoordinationDependencySetupStatusMutation,
} from "../../hooks/use-corporate-plan";
import type {
  CoordinationDependencySuggestion,
  CoordinationDependencySuggestionSet,
  DeliveryPackage,
} from "../../types/coordination-commercial";

interface DependencySetupFlowProps {
  readonly eventId: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly status: string;
  readonly packages: readonly DeliveryPackage[];
}

type SuggestionKind = CoordinationDependencySuggestion["kind"];
type ReviewFilter = "ALL" | "SELECTED" | "UNSELECTED";
const REVIEW_PAGE_SIZE = 20;

/** Planner-owned setup and review flow for event-wide package and service links. */
export function DependencySetupFlow({
  eventId,
  open,
  onOpenChange,
  status,
  packages,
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
  const [showReview, setShowReview] = useState(false);
  const [loadAttempted, setLoadAttempted] = useState(false);
  const [manualStarted, setManualStarted] = useState(false);
  const [manualSearchTerm, setManualSearchTerm] = useState("");
  const [reviewKind, setReviewKind] = useState<SuggestionKind>("PACKAGE");
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("ALL");
  const [packageScope, setPackageScope] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(REVIEW_PAGE_SIZE);
  const generate =
    useGenerateCoordinationDependencySuggestionsMutation(eventId);
  const load = useGetCoordinationDependencySuggestionsMutation(eventId);
  const apply = useApplyCoordinationDependencySuggestionsMutation(eventId);
  const setStatus = useSetCoordinationDependencySetupStatusMutation(eventId);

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

  const openReview = useCallback(
    (result: CoordinationDependencySuggestionSet) => {
      setSuggestions(result.suggestions);
      setSelectedIds(
        new Set(
          result.suggestions
            .filter((item) => item.confidence !== "LOW")
            .map((item) => item.id),
        ),
      );
      setReasons(
        Object.fromEntries(
          result.suggestions.map((item) => [item.id, item.reason]),
        ),
      );
      setBlockingChoices(
        Object.fromEntries(
          result.suggestions.map((item) => [item.id, item.blocking]),
        ),
      );
      setReviewKind(
        result.suggestions.some((item) => item.kind === "PACKAGE")
          ? "PACKAGE"
          : "SERVICE",
      );
      setReviewFilter("ALL");
      setPackageScope("ALL");
      setSearchTerm("");
      setVisibleLimit(REVIEW_PAGE_SIZE);
      setShowReview(true);
    },
    [],
  );

  useEffect(() => {
    if (!open || status !== "AI_REVIEW") {
      setLoadAttempted(false);
      return;
    }
    if (showReview || load.isPending || loadAttempted) return;
    setLoadAttempted(true);
    load.mutate(undefined, {
      onSuccess: openReview,
      onError: (error) =>
        feedback.error(error, "Unable to reopen the saved suggestions."),
    });
  }, [load, loadAttempted, open, openReview, showReview, status]);

  useEffect(() => {
    if (!open) {
      setShowReview(false);
      setManualStarted(false);
      setManualSearchTerm("");
    }
  }, [open]);

  /** Saves a new AI draft for the planner to inspect before any graph write. */
  const startAi = () =>
    generate.mutate(undefined, {
      onSuccess: openReview,
      onError: (error) =>
        feedback.error(error, "Unable to prepare AI suggestions."),
    });

  /** Keeps the dialog open so the planner can choose an editable package. */
  const startManual = () =>
    setStatus.mutate("IN_PROGRESS", {
      onSuccess: () => {
        setShowReview(false);
        setManualSearchTerm("");
        setManualStarted(true);
      },
      onError: (error) =>
        feedback.error(error, "Could not open manual link setup. Try again."),
    });

  /** Remembers that setup was postponed without changing dependency records. */
  const defer = () =>
    setStatus.mutate("DEFERRED", {
      onSuccess: () => onOpenChange(false),
      onError: (error) =>
        feedback.error(error, "Unable to save this for later."),
    });

  /** Ends manual review, including when no prerequisites were necessary. */
  const finishManual = () =>
    setStatus.mutate("COMPLETED", {
      onSuccess: () => {
        onOpenChange(false);
        feedback.success("Dependency setup marked complete.");
      },
      onError: (error) =>
        feedback.error(error, "Could not complete link setup. Try again."),
    });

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
    generate.isPending ||
    load.isPending ||
    apply.isPending ||
    setStatus.isPending;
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
  const manualPackages = packages
    .filter((item) =>
      item.name
        .toLocaleLowerCase()
        .includes(manualSearchTerm.trim().toLocaleLowerCase()),
    )
    .sort((left, right) => left.name.localeCompare(right.name));

  const visibleSuggestionsFor = (kind: SuggestionKind) => {
    const query = searchTerm.trim().toLocaleLowerCase();
    return suggestions
      .filter((item) => {
        if (item.kind !== kind) return false;
        if (reviewFilter === "SELECTED" && !selectedIds.has(item.id))
          return false;
        if (reviewFilter === "UNSELECTED" && selectedIds.has(item.id))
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
        <Checkbox
          aria-label={`Include ${item.kind === "PACKAGE" ? "package" : "service"} link from ${nameFor(item, item.predecessorId)} to ${nameFor(item, item.successorId)}`}
          checked={selectedIds.has(item.id)}
          disabled={isBusy}
          onCheckedChange={(checked) => updateSelection(item, checked)}
        />
        <div className="min-w-0 flex-1 space-y-4">
          <Badge className="h-5 px-2 font-normal" variant="secondary">
            {item.source?.startsWith("RULES_FALLBACK_")
              ? "Found from approved plans"
              : "AI suggestion"}
            {` · ${matchLabel(item)}`}
          </Badge>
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
                <Badge
                  className="mt-1 h-auto max-w-full whitespace-normal break-words border-transparent bg-info-blue-subtle px-2 py-1 text-xs font-normal leading-tight text-info-blue"
                  variant="info"
                >
                  Package: {packageNameFor(item, item.predecessorId)}
                </Badge>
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
                <Badge
                  className="mt-1 h-auto max-w-full whitespace-normal break-words border-transparent bg-info-blue-subtle px-2 py-1 text-xs font-normal leading-tight text-info-blue"
                  variant="info"
                >
                  Package: {packageNameFor(item, item.successorId)}
                </Badge>
              )}
            </div>
          </div>
          <p className="m-0 text-sm text-foreground-muted">{item.reason}</p>
          <div className="pt-[26px]">
            <Accordion collapsible defaultValue="closed" type="single">
              <AccordionItem className="border-0" value={item.id}>
                <AccordionTrigger className="gap-2 py-1 text-xs text-foreground-muted hover:no-underline [&>svg]:size-4">
                  Why this link? Edit details
                </AccordionTrigger>
                <AccordionContent className="pb-0 pt-2">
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
                      <Label htmlFor={`handoff-note-${item.id}`}>
                        Note for the teams
                      </Label>
                      <Textarea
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
                      <Checkbox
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
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </div>
    </article>
  );

  const renderReviewGroup = (kind: SuggestionKind) => {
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
      reviewFilter !== "ALL";

    return (
      <div className="space-y-5">
        <div className="space-y-4">
          <p className="text-sm text-foreground-muted">
            {kind === "PACKAGE"
              ? "These links connect whole delivery packages."
              : "These links connect individual services, including services in different packages."}
          </p>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
            <div className="space-y-2">
              <Label htmlFor="dependency-review-search">Find a link</Label>
              <div className="relative">
                <Icon
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-3 text-foreground-muted"
                  name="SearchNormal"
                  size={16}
                />
                <Input
                  id="dependency-review-search"
                  className="pl-9"
                  placeholder="Search work or reason"
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value);
                    setVisibleLimit(REVIEW_PAGE_SIZE);
                  }}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dependency-review-package">
                Package involved
              </Label>
              <Select
                value={packageScope}
                onValueChange={(value) => {
                  setPackageScope(value);
                  setVisibleLimit(REVIEW_PAGE_SIZE);
                }}
              >
                <SelectTrigger
                  className="w-full"
                  id="dependency-review-package"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All packages</SelectItem>
                  {[...packages]
                    .sort((left, right) => left.name.localeCompare(right.name))
                    .map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dependency-review-filter">Show</Label>
              <Select
                value={reviewFilter}
                onValueChange={(value) => {
                  setReviewFilter(value as ReviewFilter);
                  setVisibleLimit(REVIEW_PAGE_SIZE);
                }}
              >
                <SelectTrigger className="w-full" id="dependency-review-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All suggestions</SelectItem>
                  <SelectItem value="SELECTED">Selected</SelectItem>
                  <SelectItem value="UNSELECTED">Not selected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground-muted">
          <span>
            Showing {shown.length} of {matching.length} matching{" "}
            {kind === "PACKAGE" ? "package" : "service"} links
          </span>
          {hasFilters && (
            <MainButton
              variant="ghost"
              onClick={() => {
                setSearchTerm("");
                setPackageScope("ALL");
                setReviewFilter("ALL");
                setVisibleLimit(REVIEW_PAGE_SIZE);
              }}
            >
              Clear filters
            </MainButton>
          )}
        </div>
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
              <MainButton
                variant="outline"
                onClick={() =>
                  setVisibleLimit((current) => current + REVIEW_PAGE_SIZE)
                }
              >
                Show more ({matching.length - shown.length} remaining)
              </MainButton>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <AppDialog
      className={showReview ? "sm:max-w-5xl" : "sm:max-w-3xl"}
      showSeparators={false}
      description={
        showReview
          ? "Review package and service links. Only selected links are added when you confirm."
          : "Choose suggested links or add them yourself from a package."
      }
      open={open}
      title={showReview ? "Review suggested connections" : "Set up connections"}
      onOpenChange={(next) => {
        if (!next && status === "NOT_STARTED") {
          defer();
          return;
        }
        onOpenChange(next);
      }}
      footer={
        showReview ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <MainButton
                isDisabled={isBusy}
                variant="ghost"
                onClick={() => setShowReview(false)}
              >
                Back
              </MainButton>
              <p
                aria-live="polite"
                className="m-0 text-xs text-foreground-muted"
              >
                {selectedPackageCount} package · {selectedServiceCount} service
                links selected
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {suggestions.length === 0 && (
                <MainButton
                  isDisabled={isBusy}
                  isLoading={generate.isPending}
                  variant="outline"
                  onClick={startAi}
                >
                  Try again
                </MainButton>
              )}
              <MainButton
                isDisabled={isBusy}
                variant="outline"
                onClick={startManual}
              >
                Add links yourself
              </MainButton>
              <MainButton
                isDisabled={isBusy}
                isLoading={apply.isPending}
                onClick={applySelected}
              >
                {selectedIds.size > 0
                  ? `Add ${selectedIds.size} selected link${selectedIds.size === 1 ? "" : "s"}`
                  : "Finish without adding links"}
              </MainButton>
            </div>
          </div>
        ) : status === "IN_PROGRESS" || manualStarted ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <MainButton isDisabled={isBusy} variant="ghost" onClick={defer}>
              Later
            </MainButton>
            <MainButton isDisabled={isBusy} onClick={finishManual}>
              Mark setup complete
            </MainButton>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <MainButton isDisabled={isBusy} variant="ghost" onClick={defer}>
              Do this later
            </MainButton>
            <div className="flex flex-wrap justify-end gap-2">
              <MainButton
                isDisabled={isBusy}
                variant="outline"
                onClick={startManual}
              >
                Add links yourself
              </MainButton>
              <MainButton
                isDisabled={isBusy}
                isLoading={generate.isPending}
                onClick={startAi}
              >
                <Icon data-icon="inline-start" name="MagicStar" size={14} />
                {status === "AI_REVIEW"
                  ? "Regenerate suggestions"
                  : "Review AI suggestions"}
              </MainButton>
            </div>
          </div>
        )
      }
    >
      {showReview ? (
        <div className="flex flex-col gap-5">
          <InlineNotice
            icon={<Icon name="InfoCircle" size={16} />}
            title="Review package and service links"
            tone="info"
          >
            Some links start selected. Check both tabs and remove any that do
            not fit. Coordination shares information; a prerequisite holds the
            second team until the first work is ready.
          </InlineNotice>
          {suggestions.some((item) =>
            item.source?.startsWith("RULES_FALLBACK_"),
          ) && (
            <p className="m-0 text-xs text-foreground-muted">
              Some links were found by checking approved plans after the AI
              suggestions. They are marked on their cards and start unselected.
            </p>
          )}
          {suggestions.length === 0 ? (
            <InlineNotice
              icon={<Icon name="InfoCircle" size={16} />}
              title="No new links were suggested"
              tone="info"
            >
              You can add links yourself or finish without adding any.
            </InlineNotice>
          ) : (
            <Tabs
              className="gap-5"
              value={reviewKind}
              onValueChange={(value) => {
                setReviewKind(value as SuggestionKind);
                setVisibleLimit(REVIEW_PAGE_SIZE);
              }}
            >
              <TabsList
                aria-label="Suggestion type"
                className="w-fit max-w-full"
                variant="pill"
              >
                <TabsTrigger value="PACKAGE">
                  <Icon aria-hidden="true" name="Diagram" size={16} />
                  Packages ({packageSuggestionCount})
                </TabsTrigger>
                <TabsTrigger value="SERVICE">
                  <Icon aria-hidden="true" name="TaskSquare" size={16} />
                  Services ({serviceSuggestionCount})
                </TabsTrigger>
              </TabsList>
              <TabsContent value="PACKAGE">
                {renderReviewGroup("PACKAGE")}
              </TabsContent>
              <TabsContent value="SERVICE">
                {renderReviewGroup("SERVICE")}
              </TabsContent>
            </Tabs>
          )}
        </div>
      ) : status === "IN_PROGRESS" || manualStarted ? (
        <div className="flex flex-col gap-4">
          <InlineNotice
            icon={<Icon name="InfoCircle" size={16} />}
            title="Add connections from a package"
            tone="info"
          >
            Open a package and use its Dependencies tab to connect related work.
            Come back here when you are done.
          </InlineNotice>
          <div className="space-y-2">
            <Label htmlFor="dependency-manual-search">Find a package</Label>
            <div className="relative">
              <Icon
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-3 text-foreground-muted"
                name="SearchNormal"
                size={16}
              />
              <Input
                id="dependency-manual-search"
                className="pl-9"
                placeholder="Search packages"
                value={manualSearchTerm}
                onChange={(event) => setManualSearchTerm(event.target.value)}
              />
            </div>
            <p className="m-0 text-xs text-foreground-muted">
              Showing {manualPackages.length} of {packages.length} packages
            </p>
          </div>
          {manualPackages.length === 0 && (
            <p className="m-0 rounded-lg bg-surface-subtle p-4 text-sm text-foreground-muted">
              No packages match that search. Try another name.
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {manualPackages.map((item) => (
              <Link
                className="flex items-center justify-between gap-2 rounded-lg bg-surface-subtle p-3 text-sm font-medium text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                href={`/events/${eventId}/coordination/packages/${item.id}?tab=dependencies`}
                key={item.id}
                onClick={() => onOpenChange(false)}
              >
                <span className="min-w-0 truncate">{item.name}</span>
                <Icon aria-hidden="true" name="ArrowRight" size={16} />
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 text-sm text-foreground-muted">
          {status === "AI_REVIEW" && load.isError ? (
            <InlineNotice
              icon={<Icon name="InfoCircle" size={16} />}
              title="Suggestions need to be refreshed"
              tone="info"
            >
              The saved review could not be loaded. Regenerate suggestions or
              continue manually.
            </InlineNotice>
          ) : null}
          <p className="m-0">
            All package plans are approved. Choose how to connect the work:
          </p>
          <ul className="m-0 list-disc pl-5">
            <li>
              Get suggested connections between packages and service teams.
            </li>
            <li>Review each suggestion before it is added.</li>
            <li>
              Or add connections yourself from a package’s Dependencies tab.
            </li>
          </ul>
        </div>
      )}
    </AppDialog>
  );
}
