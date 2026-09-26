"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import { Textarea } from "@eventorch/ui/components/textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { formatCurrency } from "@eventorch/ui/lib/utils";
import { useUpdateUobSection } from "../../hooks/use-corporate-plan";
import { useBudget, useUpsertBudget } from "../../hooks/use-budget";
import type { CorporateEventNormalization } from "../../types/corporate-planning";
import { EditorShell } from "./editor-shell";
import { dietaryDetailsNeedClarification } from "./dietary-accommodation";

const CURRENCY_OPTIONS = [
  { value: "GBP", label: "GBP — Pound sterling" },
  { value: "USD", label: "USD — US dollar" },
  { value: "EUR", label: "EUR — Euro" },
  { value: "AED", label: "AED — UAE dirham" },
  { value: "NGN", label: "NGN — Nigerian naira" },
  { value: "SGD", label: "SGD — Singapore dollar" },
  { value: "AUD", label: "AUD — Australian dollar" },
  { value: "CAD", label: "CAD — Canadian dollar" },
];

const EVENT_TYPE_OPTIONS = [
  { value: "CONFERENCE", label: "Conference" },
  { value: "SUMMIT", label: "Summit" },
  { value: "GALA", label: "Gala / awards dinner" },
  { value: "EXHIBITION", label: "Exhibition / trade show" },
  { value: "PRODUCT_LAUNCH", label: "Product launch" },
  { value: "INCENTIVE", label: "Incentive / retreat" },
  { value: "TRAINING", label: "Training / workshop" },
  { value: "WEBINAR", label: "Webinar / virtual event" },
  { value: "HYBRID", label: "Hybrid event" },
  { value: "CORPORATE_PARTY", label: "Corporate party" },
  { value: "OTHER", label: "Other" },
];

// ─── Event Identity ───────────────────────────────────────────────────────────

interface EventIdentityEditorProps {
  readonly planId: string;
  readonly content: CorporateEventNormalization["eventIdentity"];
}

interface EventIdentityDraft {
  eventName: string;
  hostOrganisation: string;
  eventType: string;
  duration: string;
  timezone: string;
}

export function EventIdentityEditor({
  planId,
  content,
}: EventIdentityEditorProps) {
  const mutation = useUpdateUobSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EventIdentityDraft>({
    eventName: "",
    hostOrganisation: "",
    eventType: "",
    duration: "",
    timezone: "",
  });

  function startEditing() {
    mutation.reset();
    setDraft({
      eventName: content?.eventName ?? "",
      hostOrganisation: content?.hostOrganisation ?? "",
      eventType: content?.eventType ?? "",
      duration: content?.duration ?? "",
      timezone: content?.timezone ?? "",
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function handleSave() {
    mutation.mutate(
      {
        sectionKey: "eventIdentity",
        fields: {
          eventName: draft.eventName.trim() || null,
          hostOrganisation: draft.hostOrganisation.trim() || null,
          eventType: draft.eventType || null,
          duration: draft.duration.trim() || null,
          timezone: draft.timezone.trim() || null,
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  const field = (key: keyof EventIdentityDraft) => (value: string) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  return (
    <EditorShell
      editing={editing}
      error={
        mutation.isError ? "Your changes were not saved. Try again." : null
      }
      showControls
      isPending={mutation.isPending}
      label="Event identity"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-xs text-foreground-muted"
                htmlFor="brief-event-name"
              >
                Event name
              </label>
              <Input
                id="brief-event-name"
                className="h-9 border-border bg-surface-subtle text-sm shadow-none"
                onChange={(e) => field("eventName")(e.target.value)}
                placeholder="Event name"
                value={draft.eventName}
              />
            </div>
            <div>
              <label
                className="mb-1.5 block text-xs text-foreground-muted"
                htmlFor="brief-host-organisation"
              >
                Host organisation
              </label>
              <Input
                id="brief-host-organisation"
                className="h-9 border-border bg-surface-subtle text-sm shadow-none"
                onChange={(e) => field("hostOrganisation")(e.target.value)}
                placeholder="Host organisation"
                value={draft.hostOrganisation}
              />
            </div>
            <div>
              <label
                className="mb-1.5 block text-xs text-foreground-muted"
                htmlFor="brief-event-type"
              >
                Event type
              </label>
              <Select
                onValueChange={field("eventType")}
                value={draft.eventType || undefined}
              >
                <SelectTrigger
                  id="brief-event-type"
                  className="h-9 w-full border-border bg-surface-subtle text-sm shadow-none"
                >
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label
                className="mb-1.5 block text-xs text-foreground-muted"
                htmlFor="brief-duration"
              >
                Duration
              </label>
              <Input
                id="brief-duration"
                className="h-9 border-border bg-surface-subtle text-sm shadow-none"
                onChange={(e) => field("duration")(e.target.value)}
                placeholder="e.g. 1 day, 2.5 hours"
                value={draft.duration}
              />
            </div>
            <div className="sm:col-span-2">
              <label
                className="mb-1.5 block text-xs text-foreground-muted"
                htmlFor="brief-timezone"
              >
                Timezone
              </label>
              <Input
                id="brief-timezone"
                className="h-9 border-border bg-surface-subtle text-sm shadow-none"
                onChange={(e) => field("timezone")(e.target.value)}
                placeholder="e.g. Europe/London"
                value={draft.timezone}
              />
            </div>
          </div>
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── UOB Objectives ───────────────────────────────────────────────────────────

interface UobObjectivesEditorProps {
  readonly planId: string;
  readonly content: CorporateEventNormalization["objectives"];
}

interface ObjectivesDraft {
  primaryObjective: string;
  successCriteria: string;
}

export function UobObjectivesEditor({
  planId,
  content,
}: UobObjectivesEditorProps) {
  const mutation = useUpdateUobSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ObjectivesDraft>({
    primaryObjective: "",
    successCriteria: "",
  });

  function startEditing() {
    mutation.reset();
    setDraft({
      primaryObjective:
        (content?.["primaryObjective"] as string | null | undefined) ?? "",
      successCriteria:
        (content?.["successCriteria"] as string | null | undefined) ?? "",
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function handleSave() {
    mutation.mutate(
      {
        sectionKey: "objectives",
        fields: {
          primaryObjective: draft.primaryObjective.trim() || null,
          successCriteria: draft.successCriteria.trim() || null,
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      editing={editing}
      error={
        mutation.isError ? "Your changes were not saved. Try again." : null
      }
      showControls
      isPending={mutation.isPending}
      label="Objectives"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-3">
          <div>
            <label
              className="mb-1.5 block text-xs text-foreground-muted"
              htmlFor="brief-primary-objective"
            >
              Primary objective
            </label>
            <Textarea
              id="brief-primary-objective"
              className="min-h-20 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted"
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  primaryObjective: e.target.value,
                }))
              }
              placeholder="The primary objective of this event…"
              value={draft.primaryObjective}
            />
          </div>
          <div>
            <label
              className="mb-1.5 block text-xs text-foreground-muted"
              htmlFor="brief-success-criteria"
            >
              Success criteria
            </label>
            <Textarea
              id="brief-success-criteria"
              className="min-h-20 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted"
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  successCriteria: e.target.value,
                }))
              }
              placeholder="How success will be measured…"
              value={draft.successCriteria}
            />
          </div>
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── Scope ────────────────────────────────────────────────────────────────

interface UobScopeEditorProps {
  readonly planId: string;
  readonly content: CorporateEventNormalization["scope"];
}

interface ScopeDraft {
  inclusions: string[];
  exclusions: string[];
  deliverables: string[];
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

interface ScopeListEditorProps {
  readonly label: string;
  readonly placeholder: string;
  readonly items: readonly string[];
  readonly onChange: (items: string[]) => void;
}

function ScopeListEditor({
  label,
  placeholder,
  items,
  onChange,
}: ScopeListEditorProps) {
  function updateItem(index: number, value: string) {
    onChange(items.map((item, i) => (i === index ? value : item)));
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  function addItem() {
    onChange([...items, ""]);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <p className="m-0 text-xs text-foreground-muted">{label}</p>
        <MainButton
          ariaLabel={`Add ${label} item`}
          className="ml-auto h-6 text-xs"
          onClick={addItem}
          size="sm"
          type="button"
          variant="ghost"
        >
          <Icon name="Add" size={12} />
          Add
        </MainButton>
      </div>
      <div className="space-y-2">
        {items.length === 0 ? (
          <p className="m-0 text-xs text-foreground-muted">No items yet.</p>
        ) : (
          items.map((item, index) => (
            <div className="flex items-center gap-2" key={index}>
              <Input
                aria-label={`${label} item ${index + 1}`}
                className="h-9 flex-1 border-border bg-surface-subtle text-sm shadow-none"
                onChange={(e) => updateItem(index, e.target.value)}
                placeholder={placeholder}
                value={item}
              />
              <MainButton
                ariaLabel={`Remove ${label} item ${index + 1}`}
                className="shrink-0"
                onClick={() => removeItem(index)}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Icon name="CloseCircle" size={14} />
              </MainButton>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function UobScopeEditor({ planId, content }: UobScopeEditorProps) {
  const mutation = useUpdateUobSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ScopeDraft>({
    inclusions: [],
    exclusions: [],
    deliverables: [],
  });

  function startEditing() {
    mutation.reset();
    setDraft({
      inclusions: toStringArray(content?.["inclusions"]),
      exclusions: toStringArray(content?.["exclusions"]),
      deliverables: toStringArray(content?.["deliverables"]),
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function handleSave() {
    const clean = (items: readonly string[]) =>
      items.map((item) => item.trim()).filter(Boolean);
    mutation.mutate(
      {
        sectionKey: "scope",
        fields: {
          inclusions: clean(draft.inclusions),
          exclusions: clean(draft.exclusions),
          deliverables: clean(draft.deliverables),
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      editing={editing}
      error={
        mutation.isError ? "Your changes were not saved. Try again." : null
      }
      showControls
      isPending={mutation.isPending}
      label="Scope"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-4">
          <ScopeListEditor
            items={draft.inclusions}
            label="In scope"
            onChange={(items) =>
              setDraft((prev) => ({ ...prev, inclusions: items }))
            }
            placeholder="Keynote stage…"
          />
          <ScopeListEditor
            items={draft.exclusions}
            label="Out of scope"
            onChange={(items) =>
              setDraft((prev) => ({ ...prev, exclusions: items }))
            }
            placeholder="Post-event content editing…"
          />
          <ScopeListEditor
            items={draft.deliverables}
            label="Deliverables"
            onChange={(items) =>
              setDraft((prev) => ({ ...prev, deliverables: items }))
            }
            placeholder="Final run-of-show document…"
          />
        </div>
      ) : null}
    </EditorShell>
  );
}

interface UobDietaryNeedsEditorProps {
  readonly planId: string;
  readonly content: CorporateEventNormalization["accessibilityAndInclusion"];
}

export function UobDietaryNeedsEditor({
  planId,
  content,
}: UobDietaryNeedsEditorProps) {
  const mutation = useUpdateUobSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  function startEditing() {
    mutation.reset();
    setValidationError(null);
    const current = content?.["dietaryAccommodation"];
    setDraft(
      typeof current === "string" && !dietaryDetailsNeedClarification(current)
        ? current
        : "",
    );
    setEditing(true);
  }

  function handleSave() {
    const detail = draft.trim();
    if (dietaryDetailsNeedClarification(detail)) {
      setValidationError(
        "Describe the dietary needs, or leave this empty if the brief gives no details.",
      );
      return;
    }
    setValidationError(null);
    const current = content?.["dietaryAccommodation"];
    if (detail === current) {
      setEditing(false);
      return;
    }
    mutation.mutate(
      {
        sectionKey: "accessibilityAndInclusion",
        fields: { dietaryAccommodation: detail || null },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      editing={editing}
      error={mutation.isError ? "Your changes were not saved. Try again." : null}
      isPending={mutation.isPending}
      label="dietary needs"
      onCancel={() => setEditing(false)}
      onEdit={startEditing}
      onSave={handleSave}
      showControls
    >
      {editing ? (
        <div className="mb-4">
          <label
            className="mb-1.5 block text-xs font-medium text-foreground"
            htmlFor="brief-dietary-needs"
          >
            Dietary needs
          </label>
          <Textarea
            aria-describedby={
              validationError
                ? "brief-dietary-needs-help brief-dietary-needs-error"
                : "brief-dietary-needs-help"
            }
            aria-invalid={Boolean(validationError)}
            autoFocus
            className="min-h-20 resize-y border-border bg-surface-subtle text-sm shadow-none"
            id="brief-dietary-needs"
            onChange={(event) => {
              setDraft(event.target.value);
              setValidationError(null);
            }}
            placeholder="For example, gluten-free meals or nut allergies"
            value={draft}
          />
          <p
            className="mb-0 mt-1.5 text-xs text-foreground-muted"
            id="brief-dietary-needs-help"
          >
            Describe what is known. Leave this empty if the brief gives no details.
          </p>
          {validationError ? (
            <p
              className="mb-0 mt-1.5 text-xs text-danger"
              id="brief-dietary-needs-error"
              role="alert"
            >
              {validationError}
            </p>
          ) : null}
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── UOB Audience ─────────────────────────────────────────────────────────────

interface UobAudienceEditorProps {
  readonly planId: string;
  readonly content: CorporateEventNormalization["audience"];
}

interface AudienceSegmentDraft {
  label: string;
  count: string;
}

interface AudienceDraft {
  audienceProfile: string;
  onsitePlanningCount: string;
  segments: readonly AudienceSegmentDraft[];
}

/**
 * When the brief carries an audience breakdown, the segments are the source
 * of truth: the planner edits segment counts and the backend recomputes the
 * derived values (on-site attendees, online audience, total reach). Only
 * briefs without a breakdown expose the single on-site count directly.
 */
export function UobAudienceEditor({ planId, content }: UobAudienceEditorProps) {
  const mutation = useUpdateUobSection(planId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AudienceDraft>({
    audienceProfile: "",
    onsitePlanningCount: "",
    segments: [],
  });
  const breakdown = content?.breakdown ?? [];
  const hasBreakdown = breakdown.length > 0;

  function startEditing() {
    mutation.reset();
    setDraft({
      audienceProfile: content?.audienceProfile ?? "",
      onsitePlanningCount:
        content?.onsitePlanningCount != null
          ? String(content.onsitePlanningCount)
          : "",
      segments: breakdown.map((segment) => ({
        label: segment.label ?? "",
        count: segment.count != null ? String(segment.count) : "",
      })),
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function updateSegment(index: number, patch: Partial<AudienceSegmentDraft>) {
    setDraft((prev) => ({
      ...prev,
      segments: prev.segments.map((segment, segmentIndex) =>
        segmentIndex === index ? { ...segment, ...patch } : segment,
      ),
    }));
  }

  function handleSave() {
    if (hasBreakdown) {
      mutation.mutate(
        {
          sectionKey: "audience",
          fields: {
            audienceProfile: draft.audienceProfile.trim() || null,
            breakdown: breakdown.map((segment, index) => {
              const edited = draft.segments[index];
              const parsedCount = edited?.count.trim()
                ? parseInt(edited.count, 10)
                : null;
              return {
                label: edited?.label.trim() || segment.label,
                count:
                  parsedCount != null && !isNaN(parsedCount)
                    ? parsedCount
                    : null,
                mode: segment.mode,
                planningUses: segment.planningUses,
              };
            }),
          },
        },
        { onSuccess: () => setEditing(false) },
      );
      return;
    }

    const parsedAttendance = draft.onsitePlanningCount.trim()
      ? parseInt(draft.onsitePlanningCount, 10)
      : null;
    mutation.mutate(
      {
        sectionKey: "audience",
        fields: {
          audienceProfile: draft.audienceProfile.trim() || null,
          onsitePlanningCount:
            parsedAttendance != null && !isNaN(parsedAttendance)
              ? parsedAttendance
              : null,
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      editing={editing}
      error={
        mutation.isError ? "Your changes were not saved. Try again." : null
      }
      showControls
      isPending={mutation.isPending}
      label="Audience"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-3">
          <div>
            <label
              className="mb-1.5 block text-xs text-foreground-muted"
              htmlFor="brief-audience-profile"
            >
              Audience profile
            </label>
            <Textarea
              id="brief-audience-profile"
              className="min-h-20 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted"
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  audienceProfile: e.target.value,
                }))
              }
              placeholder="Describe the target audience…"
              value={draft.audienceProfile}
            />
          </div>
          {hasBreakdown ? (
            <div>
              <p className="mb-1.5 text-xs text-foreground-muted">
                Audience segments — derived counts recompute from these
              </p>
              <div className="space-y-2">
                {draft.segments.map((segment, index) => (
                  <div className="flex items-center gap-2" key={index}>
                    <Input
                      aria-label={`Segment ${index + 1} label`}
                      className="h-9 flex-1 border-border bg-surface-subtle text-sm shadow-none"
                      onChange={(e) =>
                        updateSegment(index, { label: e.target.value })
                      }
                      placeholder="Segment"
                      value={segment.label}
                    />
                    <Input
                      aria-label={`Segment ${index + 1} count`}
                      className="h-9 w-32 border-border bg-surface-subtle text-sm shadow-none"
                      inputMode="numeric"
                      onChange={(e) =>
                        updateSegment(index, {
                          count: e.target.value.replace(/\D/g, ""),
                        })
                      }
                      placeholder="Count"
                      value={segment.count}
                    />
                    <span className="w-16 shrink-0 text-xs text-foreground-muted">
                      {breakdown[index]?.mode ?? "ONSITE"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label
                className="mb-1.5 block text-xs text-foreground-muted"
                htmlFor="brief-onsite-attendees"
              >
                On-site attendees
              </label>
              <Input
                id="brief-onsite-attendees"
                className="h-9 w-40 border-border bg-surface-subtle text-sm shadow-none"
                inputMode="numeric"
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    onsitePlanningCount: e.target.value.replace(/\D/g, ""),
                  }))
                }
                placeholder="e.g. 250"
                value={draft.onsitePlanningCount}
              />
            </div>
          )}
        </div>
      ) : null}
    </EditorShell>
  );
}

// ─── Budget ───────────────────────────────────────────────────────────────────

interface BudgetDraft {
  total: string;
  currency: string;
  notes: string;
}

function formatBudgetAmount(amount: number | null, currency: string): string {
  if (amount === null) return "—";
  return formatCurrency(amount, currency);
}

/**
 * Budget is a shared, single-source-of-truth domain: this section edits the
 * exact same canonical record as the Budget page and the Event details form
 * (same query cache, same mutation). It intentionally has no link into
 * budget-line/financial-record management — planners should not be able to
 * manipulate the budget from the Understanding-of-Brief view; that stays
 * scoped to the dedicated Budget page.
 *
 * Reads the event identifier from the URL rather than a prop: pages
 * canonicalize between the event's UUID and slug, and this must stay on
 * whichever identifier the Budget page and Event details form also use so
 * all three share one cache entry.
 */
export function BudgetEditor() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const { data: budget } = useBudget(eventId);
  const mutation = useUpsertBudget(eventId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<BudgetDraft>({
    total: "",
    currency: "GBP",
    notes: "",
  });

  function startEditing() {
    mutation.reset();
    setDraft({
      total: budget?.totalAmount != null ? String(budget.totalAmount) : "",
      currency: budget?.currency ?? "GBP",
      notes: budget?.notes ?? "",
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function handleSave() {
    const parsedTotal = draft.total.trim()
      ? parseFloat(draft.total.replace(/,/g, ""))
      : null;
    mutation.mutate(
      {
        totalAmount:
          parsedTotal != null && !isNaN(parsedTotal) ? parsedTotal : null,
        currency: draft.currency || undefined,
        notes: draft.notes.trim() || null,
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <EditorShell
      editing={editing}
      isPending={mutation.isPending}
      label="Planning budget"
      onCancel={cancelEditing}
      onEdit={startEditing}
      onSave={handleSave}
    >
      {editing ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs text-foreground-muted">
                Total budget
              </p>
              <Input
                className="h-9 border-border bg-surface-subtle text-sm shadow-none"
                inputMode="decimal"
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, total: e.target.value }))
                }
                placeholder="e.g. 150000"
                value={draft.total}
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs text-foreground-muted">Currency</p>
              <Select
                onValueChange={(v) =>
                  setDraft((prev) => ({ ...prev, currency: v }))
                }
                value={draft.currency}
              >
                <SelectTrigger className="h-9 w-full border-border bg-surface-subtle text-sm shadow-none">
                  <SelectValue placeholder="Currency" />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-foreground-muted">Budget notes</p>
            <Textarea
              className="min-h-16 resize-none border-border bg-surface-subtle text-sm shadow-none placeholder:text-foreground-muted"
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Any notes or caveats about the budget…"
              value={draft.notes}
            />
          </div>
        </div>
      ) : (
        <div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs text-foreground-muted">
                Total budget
              </p>
              <p className="m-0 text-sm text-foreground">
                {formatBudgetAmount(
                  budget?.totalAmount ?? null,
                  budget?.currency ?? "GBP",
                )}
              </p>
            </div>
            <div>
              <p className="mb-1.5 text-xs text-foreground-muted">Currency</p>
              <p className="m-0 text-sm text-foreground">
                {budget?.currency ?? "—"}
              </p>
            </div>
          </div>
          {budget?.notes ? (
            <div className="mt-3">
              <p className="mb-1.5 text-xs text-foreground-muted">
                Budget notes
              </p>
              <p className="m-0 text-sm text-foreground">{budget.notes}</p>
            </div>
          ) : null}
        </div>
      )}
    </EditorShell>
  );
}
